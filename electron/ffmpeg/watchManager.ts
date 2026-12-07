import fs from 'node:fs';
import path from 'node:path';
import type {
  OperationConfig,
  QueueJob,
  WatchFolderRule,
  WatchFolderStatus,
  WatchScanResult,
  WorkflowDefinition,
} from '../../shared/types';
import { compileWorkflowToConfig } from '../../shared/workflows';
import { validateWatchFolderPaths } from '../security/pathSafety';
import {
  getWatchFoldersFilePath,
  loadProcessedFileKeys,
  loadWatchRules,
  recordProcessedFileKey,
} from '../store/watchStore';

const IGNORED_TEMP_SUFFIXES = ['.tmp', '.part', '.crdownload', '.partial'];

export interface WatchQueueAdapter {
  enqueue: (items: Array<{ label?: string; config: OperationConfig }>) => Promise<QueueJob[]> | QueueJob[];
  startQueue: () => Promise<void> | void;
}

export interface WatchManagerOptions {
  queueManager: WatchQueueAdapter;
  getWorkflowById: (workflowId: string) => WorkflowDefinition | undefined;
  storeFilePath?: string;
}

export function isWatchCandidateFilename(
  fileName: string,
  allowedExtensions: string[]
): boolean {
  if (!fileName || fileName.startsWith('.')) {
    return false;
  }
  const lower = fileName.toLowerCase();
  if (IGNORED_TEMP_SUFFIXES.some((suffix) => lower.endsWith(suffix))) {
    return false;
  }
  const ext = path.extname(lower).replace(/^\./, '');
  if (!ext) {
    return false;
  }
  const allowed = new Set(allowedExtensions.map((e) => e.toLowerCase().replace(/^\./, '')));
  return allowed.has(ext);
}

function makeProcessedKey(
  ruleId: string,
  filePath: string,
  size: number,
  mtimeMs: number
): string {
  return `${ruleId}::${path.resolve(filePath)}::${size}::${Math.round(mtimeMs)}`;
}

function deriveOutputBaseName(filePath: string, workflow: WorkflowDefinition): string {
  const base = path.basename(filePath, path.extname(filePath)) || 'media';
  const outputNode = workflow.nodes.find((n) => n.type === 'output');
  const rawSuffix =
    typeof outputNode?.params?.outputSuffix === 'string' && outputNode.params.outputSuffix.trim()
      ? outputNode.params.outputSuffix.trim()
      : '_watch';
  return `${base}${rawSuffix}`;
}

export class WatchFolderManager {
  private readonly queueManager: WatchQueueAdapter;
  private readonly getWorkflowById: (workflowId: string) => WorkflowDefinition | undefined;
  private readonly storeFilePath: string;
  private readonly watchers = new Map<string, fs.FSWatcher>();
  private readonly pendingTimers = new Map<string, NodeJS.Timeout>();
  private readonly statusByRule = new Map<string, WatchFolderStatus>();
  private readonly processedKeys: Set<string>;
  private closed = false;

  constructor(options: WatchManagerOptions) {
    this.queueManager = options.queueManager;
    this.getWorkflowById = options.getWorkflowById;
    this.storeFilePath = options.storeFilePath ?? getWatchFoldersFilePath();
    this.processedKeys = loadProcessedFileKeys(this.storeFilePath);
  }

  private ensureStatus(ruleId: string): WatchFolderStatus {
    const existing = this.statusByRule.get(ruleId);
    if (existing) return existing;
    const created: WatchFolderStatus = {
      ruleId,
      watching: this.watchers.has(ruleId),
      pendingFiles: 0,
      processedCount: this.countProcessedForRule(ruleId),
    };
    this.statusByRule.set(ruleId, created);
    return created;
  }

  private countProcessedForRule(ruleId: string): number {
    const prefix = `${ruleId}::`;
    let count = 0;
    for (const k of this.processedKeys) {
      if (k.startsWith(prefix)) count += 1;
    }
    return count;
  }

  private clearTimersForRule(ruleId: string): void {
    const prefix = `${ruleId}::`;
    for (const [key, timer] of this.pendingTimers.entries()) {
      if (key.startsWith(prefix)) {
        clearTimeout(timer);
        this.pendingTimers.delete(key);
      }
    }
  }

  private stopWatcher(ruleId: string): void {
    this.clearTimersForRule(ruleId);
    const watcher = this.watchers.get(ruleId);
    if (watcher) {
      try {
        watcher.close();
      } catch {
        // Ignore close errors
      }
      this.watchers.delete(ruleId);
    }
    const status = this.ensureStatus(ruleId);
    status.watching = false;
    status.pendingFiles = 0;
  }

  public syncWatchers(): void {
    if (this.closed) return;
    const rules = loadWatchRules(this.storeFilePath);
    const activeIds = new Set(rules.map((r) => r.id));

    for (const existingId of Array.from(this.watchers.keys())) {
      if (!activeIds.has(existingId)) {
        this.stopWatcher(existingId);
        this.statusByRule.delete(existingId);
      }
    }

    for (const rule of rules) {
      this.stopWatcher(rule.id);
      const status = this.ensureStatus(rule.id);
      status.lastError = undefined;

      if (!rule.enabled) {
        status.watching = false;
        continue;
      }

      const pathCheck = validateWatchFolderPaths(rule.folderPath, rule.outputDir);
      if (!pathCheck.valid) {
        status.watching = false;
        status.lastError = pathCheck.error;
        continue;
      }

      try {
        const watcher = fs.watch(
          pathCheck.canonicalWatchDir,
          { recursive: false },
          (_eventType, filename) => {
            if (this.closed || !filename) return;
            const nameStr = typeof filename === 'string' ? filename : String(filename);
            if (!isWatchCandidateFilename(nameStr, rule.extensions)) {
              return;
            }
            const fullPath = path.join(pathCheck.canonicalWatchDir, nameStr);
            this.scheduleStabilityCheck(rule, fullPath);
          }
        );
        watcher.on('error', (err) => {
          const st = this.ensureStatus(rule.id);
          st.watching = false;
          st.lastError = err instanceof Error ? err.message : String(err);
        });
        this.watchers.set(rule.id, watcher);
        status.watching = true;
      } catch (err) {
        status.watching = false;
        status.lastError = err instanceof Error ? err.message : String(err);
      }
    }
  }

  private scheduleStabilityCheck(rule: WatchFolderRule, filePath: string): void {
    if (this.closed) return;
    const timerKey = `${rule.id}::${path.resolve(filePath)}`;
    const existingTimer = this.pendingTimers.get(timerKey);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.pendingTimers.delete(timerKey);
    }

    let initialStat: fs.Stats;
    try {
      initialStat = fs.statSync(filePath);
    } catch {
      return;
    }
    if (!initialStat.isFile()) {
      return;
    }

    const timer = setTimeout(() => {
      this.pendingTimers.delete(timerKey);
      this.updatePendingCount(rule.id);
      if (this.closed) return;

      let finalStat: fs.Stats;
      try {
        finalStat = fs.statSync(filePath);
      } catch {
        return;
      }
      if (!finalStat.isFile() || finalStat.size <= 0) {
        if (finalStat.isFile() && finalStat.size === 0) {
          this.scheduleStabilityCheck(rule, filePath);
        }
        return;
      }

      if (
        finalStat.size !== initialStat.size ||
        Math.round(finalStat.mtimeMs) !== Math.round(initialStat.mtimeMs)
      ) {
        this.scheduleStabilityCheck(rule, filePath);
        return;
      }

      this.enqueueStableFile(rule, filePath, finalStat);
    }, rule.stabilityMs);

    this.pendingTimers.set(timerKey, timer);
    this.updatePendingCount(rule.id);
  }

  private updatePendingCount(ruleId: string): void {
    const prefix = `${ruleId}::`;
    let pending = 0;
    for (const k of this.pendingTimers.keys()) {
      if (k.startsWith(prefix)) pending += 1;
    }
    this.ensureStatus(ruleId).pendingFiles = pending;
  }

  private enqueueStableFile(
    rule: WatchFolderRule,
    filePath: string,
    stat: fs.Stats
  ): boolean {
    const processedKey = makeProcessedKey(rule.id, filePath, stat.size, stat.mtimeMs);
    if (this.processedKeys.has(processedKey)) {
      return false;
    }

    const workflow = this.getWorkflowById(rule.workflowId);
    if (!workflow) {
      this.ensureStatus(rule.id).lastError = `Workflow "${rule.workflowId}" not found.`;
      return false;
    }

    const compiled = compileWorkflowToConfig(workflow, {
      inputPath: filePath,
      outputDir: rule.outputDir,
      outputFileName: deriveOutputBaseName(filePath, workflow),
    });

    if (!compiled.valid || !compiled.config) {
      this.ensureStatus(rule.id).lastError =
        compiled.errors[0] ?? 'Failed to compile workflow for watch file.';
      return false;
    }

    // Enforce -n no-overwrite safety invariant
    const safeConfig: OperationConfig = {
      ...compiled.config,
      overwrite: false,
    };

    const label = `[Watch: ${rule.name}] ${path.basename(filePath)}`;
    this.queueManager.enqueue([{ label, config: safeConfig }]);

    this.processedKeys.add(processedKey);
    recordProcessedFileKey(processedKey, this.storeFilePath);

    const status = this.ensureStatus(rule.id);
    status.processedCount = this.countProcessedForRule(rule.id);
    status.lastError = undefined;

    if (rule.autoStart === true) {
      void this.queueManager.startQueue();
    }
    return true;
  }

  public scanRuleNow(ruleId: string): WatchScanResult {
    const rules = loadWatchRules(this.storeFilePath);
    const rule = rules.find((r) => r.id === ruleId);
    if (!rule) {
      return {
        ruleId,
        enqueuedCount: 0,
        skippedCount: 0,
        error: `Watch rule "${ruleId}" not found.`,
      };
    }

    const pathCheck = validateWatchFolderPaths(rule.folderPath, rule.outputDir);
    if (!pathCheck.valid) {
      const status = this.ensureStatus(rule.id);
      status.lastError = pathCheck.error;
      return {
        ruleId,
        enqueuedCount: 0,
        skippedCount: 0,
        error: pathCheck.error,
      };
    }

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(pathCheck.canonicalWatchDir, { withFileTypes: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.ensureStatus(rule.id).lastError = msg;
      return { ruleId, enqueuedCount: 0, skippedCount: 0, error: msg };
    }

    let enqueuedCount = 0;
    let skippedCount = 0;

    for (const entry of entries) {
      if (!entry.isFile() || !isWatchCandidateFilename(entry.name, rule.extensions)) {
        continue;
      }
      const fullPath = path.join(pathCheck.canonicalWatchDir, entry.name);
      let stat: fs.Stats;
      try {
        stat = fs.statSync(fullPath);
      } catch {
        skippedCount += 1;
        continue;
      }
      if (!stat.isFile() || stat.size <= 0) {
        skippedCount += 1;
        continue;
      }
      const enqueued = this.enqueueStableFile(rule, fullPath, stat);
      if (enqueued) {
        enqueuedCount += 1;
      } else {
        skippedCount += 1;
      }
    }

    const status = this.ensureStatus(rule.id);
    status.lastScanAt = new Date().toISOString();

    return {
      ruleId,
      enqueuedCount,
      skippedCount,
    };
  }

  public getStatus(): WatchFolderStatus[] {
    const rules = loadWatchRules(this.storeFilePath);
    return rules.map((r) => ({ ...this.ensureStatus(r.id) }));
  }

  public closeAll(): void {
    this.closed = true;
    for (const ruleId of Array.from(this.watchers.keys())) {
      this.stopWatcher(ruleId);
    }
    for (const timer of this.pendingTimers.values()) {
      clearTimeout(timer);
    }
    this.pendingTimers.clear();
  }
}
