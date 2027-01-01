import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OperationConfig, QueueJob, WatchFolderRule, WorkflowDefinition } from '../shared/types';
import { createStarterWorkflows } from '../shared/workflows';
import { validateWatchFolderPaths } from '../electron/security/pathSafety';
import {
  IpcValidationError,
  validateWatchFolderRuleInput,
} from '../electron/security/ipcValidator';

let tempUserDataDir = '';

vi.mock('electron', () => ({
  app: {
    getPath: () => tempUserDataDir,
  },
}));

import { saveWatchRule } from '../electron/store/watchStore';
import {
  WatchFolderManager,
  isWatchCandidateFilename,
} from '../electron/ffmpeg/watchManager';

function makeRule(
  id: string,
  folderPath: string,
  outputDir: string,
  overrides: Partial<WatchFolderRule> = {}
): WatchFolderRule {
  const now = new Date().toISOString();
  return {
    id,
    name: `Rule ${id}`,
    folderPath,
    outputDir,
    workflowId: createStarterWorkflows()[0].id,
    extensions: ['mp4', 'mkv'],
    stabilityMs: 500,
    enabled: true,
    autoStart: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('R15-D Watch Folders safety & manager', () => {
  let watchDir = '';
  let outDir = '';
  let storePath = '';
  let managers: WatchFolderManager[] = [];

  beforeEach(() => {
    tempUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mediaforge-watch-test-'));
    watchDir = path.join(tempUserDataDir, 'incoming');
    outDir = path.join(tempUserDataDir, 'processed');
    fs.mkdirSync(watchDir, { recursive: true });
    fs.mkdirSync(outDir, { recursive: true });
    storePath = path.join(tempUserDataDir, 'watch-folders.json');
    managers = [];
  });

  afterEach(() => {
    for (const m of managers) {
      m.closeAll();
    }
    try {
      fs.rmSync(tempUserDataDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors on Windows
    }
  });

  it('prevents infinite loops by rejecting outputDir equal to or inside watch folder', () => {
    expect(validateWatchFolderPaths(watchDir, watchDir).valid).toBe(false);
    expect(validateWatchFolderPaths(watchDir, path.join(watchDir, 'nested')).valid).toBe(
      false
    );
    expect(validateWatchFolderPaths(watchDir, outDir).valid).toBe(true);
  });

  it('validates watch rule inputs and rejects temp extensions or out-of-range stabilityMs', () => {
    expect(() =>
      validateWatchFolderRuleInput(makeRule('r-bad-ext', watchDir, outDir, { extensions: ['tmp'] }))
    ).toThrow(IpcValidationError);

    expect(() =>
      validateWatchFolderRuleInput(makeRule('r-bad-ms', watchDir, outDir, { stabilityMs: 100 }))
    ).toThrow(IpcValidationError);

    const valid = validateWatchFolderRuleInput({
      id: 'r-default',
      name: 'Default Rule',
      folderPath: watchDir,
      outputDir: outDir,
      workflowId: 'starter-web-1080p',
      extensions: ['.MP4', 'mkv'],
    });
    expect(valid.autoStart).toBe(false);
    expect(valid.extensions).toEqual(['mp4', 'mkv']);
    expect(valid.stabilityMs).toBe(1500);
  });

  it('filters dotfiles, temp suffixes, and non-matching extensions', () => {
    expect(isWatchCandidateFilename('clip.mp4', ['mp4', 'mkv'])).toBe(true);
    expect(isWatchCandidateFilename('.hidden.mp4', ['mp4'])).toBe(false);
    expect(isWatchCandidateFilename('clip.mp4.part', ['mp4'])).toBe(false);
    expect(isWatchCandidateFilename('download.crdownload', ['mp4'])).toBe(false);
    expect(isWatchCandidateFilename('notes.tmp', ['mp4', 'tmp'])).toBe(false);
    expect(isWatchCandidateFilename('readme.txt', ['mp4', 'mkv'])).toBe(false);
  });

  it('enqueues settled files with overwrite:false, deduplicates, and respects autoStart=false vs true', async () => {
    const enqueued: Array<{ label?: string; config: OperationConfig }> = [];
    let startCount = 0;

    const rule = makeRule('rule-1', watchDir, outDir, { autoStart: false, stabilityMs: 500 });
    saveWatchRule(rule, storePath);

    const starter = createStarterWorkflows()[0];
    const manager = new WatchFolderManager({
      storeFilePath: storePath,
      getWorkflowById: (id) => (id === starter.id ? starter : undefined),
      queueManager: {
        enqueue: (items) => {
          enqueued.push(...items);
          return [];
        },
        startQueue: () => {
          startCount += 1;
        },
      },
    });
    managers.push(manager);

    // Put valid file + ignored files before scan
    fs.writeFileSync(path.join(watchDir, 'video1.mp4'), 'synthetic-bytes');
    fs.writeFileSync(path.join(watchDir, '.dot.mp4'), 'ignored');
    fs.writeFileSync(path.join(watchDir, 'partial.mp4.part'), 'ignored');
    fs.writeFileSync(path.join(watchDir, 'empty.mp4'), '');

    const scan1 = manager.scanRuleNow('rule-1');
    expect(scan1.enqueuedCount).toBe(1);
    expect(enqueued).toHaveLength(1);
    expect(enqueued[0].config.overwrite).toBe(false);
    expect(startCount).toBe(0);

    // Second scan deduplicates already-processed file
    const scan2 = manager.scanRuleNow('rule-1');
    expect(scan2.enqueuedCount).toBe(0);
    expect(scan2.skippedCount).toBeGreaterThanOrEqual(1);

    // Auto-start rule triggers startQueue after stabilityMs via fs.watch
    const ruleAuto = makeRule('rule-auto', watchDir, outDir, {
      autoStart: true,
      stabilityMs: 500,
    });
    saveWatchRule(ruleAuto, storePath);
    manager.syncWatchers();

    fs.writeFileSync(path.join(watchDir, 'video2.mkv'), 'more-bytes');
    await new Promise((resolve) => setTimeout(resolve, 900));

    expect(enqueued.some((e) => e.config.inputPath.endsWith('video2.mkv'))).toBe(true);
    expect(startCount).toBeGreaterThanOrEqual(1);

    manager.closeAll();
  });

  it('rejects watch folder workflows with aspect crop when source dimensions are unknown (F-01)', () => {
    const cropWorkflow: WorkflowDefinition = {
      id: 'wf-crop-1x1',
      name: 'Square Crop Watch',
      description: 'Test workflow with aspect crop for F-01',
      schemaVersion: 1,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
      nodes: [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'xf',
          type: 'transform',
          label: 'Square Crop',
          position: { x: 120, y: 0 },
          params: { aspectCrop: '1:1' },
        },
        {
          id: 'out',
          type: 'output',
          label: 'Out',
          position: { x: 240, y: 0 },
          params: { outputContainer: 'mp4', overwrite: false },
        },
      ],
      edges: [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'xf' },
        { id: 'e2', sourceNodeId: 'xf', targetNodeId: 'out' },
      ],
    };

    const enqueued: Array<{ label?: string; config: OperationConfig }> = [];
    const rule = makeRule('rule-crop', watchDir, outDir, {
      workflowId: cropWorkflow.id,
      autoStart: false,
    });
    saveWatchRule(rule, storePath);

    const manager = new WatchFolderManager({
      storeFilePath: storePath,
      getWorkflowById: (id) => (id === cropWorkflow.id ? cropWorkflow : undefined),
      queueManager: {
        enqueue: (items) => {
          enqueued.push(...items);
          return [];
        },
        startQueue: () => {},
      },
    });
    managers.push(manager);

    fs.writeFileSync(path.join(watchDir, 'clip.mp4'), 'synthetic-bytes');
    const scan = manager.scanRuleNow('rule-crop');

    expect(scan.enqueuedCount).toBe(0);
    expect(scan.skippedCount).toBe(1);
    expect(enqueued).toHaveLength(0);

    const status = manager.getStatus().find((s) => s.ruleId === 'rule-crop');
    expect(status?.lastError).toMatch(/verified source video dimensions/i);
  });
});
