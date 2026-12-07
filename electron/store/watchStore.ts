import { app } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WatchFolderRule } from '../../shared/types';
import {
  validateWatchFolderId,
  validateWatchFolderRuleInput,
} from '../security/ipcValidator';

export const MAX_WATCH_RULES = 20;
export const MAX_PROCESSED_LEDGER_ENTRIES = 5000;
export const MAX_WATCH_STORE_BYTES = 1024 * 1024;

export class WatchStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WatchStoreError';
  }
}

interface WatchStoreData {
  rules: WatchFolderRule[];
  processedKeys: string[];
}

export function getWatchFoldersFilePath(): string {
  return path.join(app.getPath('userData'), 'watch-folders.json');
}

function writeJsonAtomic(filePath: string, payload: WatchStoreData): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readWatchStoreData(
  filePath: string = getWatchFoldersFilePath()
): WatchStoreData {
  try {
    if (!fs.existsSync(filePath)) {
      return { rules: [], processedKeys: [] };
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_WATCH_STORE_BYTES) {
      return { rules: [], processedKeys: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
    const rawRules = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { rules?: unknown }).rules)
        ? (parsed as { rules: unknown[] }).rules
        : [];
    const rawProcessed =
      typeof parsed === 'object' &&
      parsed !== null &&
      Array.isArray((parsed as { processedKeys?: unknown }).processedKeys)
        ? (parsed as { processedKeys: unknown[] }).processedKeys
        : [];

    const rules: WatchFolderRule[] = [];
    const seenIds = new Set<string>();
    for (const item of rawRules) {
      if (rules.length >= MAX_WATCH_RULES) break;
      try {
        const validated = validateWatchFolderRuleInput(item);
        if (!seenIds.has(validated.id)) {
          seenIds.add(validated.id);
          rules.push(validated);
        }
      } catch {
        // Skip invalid or stale rules (e.g. deleted directory) safely
      }
    }

    const processedKeys: string[] = [];
    const seenKeys = new Set<string>();
    for (const k of rawProcessed) {
      if (typeof k === 'string' && k.length > 0 && k.length <= 1024 && !seenKeys.has(k)) {
        seenKeys.add(k);
        processedKeys.push(k);
      }
    }
    const boundedKeys =
      processedKeys.length > MAX_PROCESSED_LEDGER_ENTRIES
        ? processedKeys.slice(processedKeys.length - MAX_PROCESSED_LEDGER_ENTRIES)
        : processedKeys;

    return { rules, processedKeys: boundedKeys };
  } catch {
    return { rules: [], processedKeys: [] };
  }
}

export function loadWatchRules(
  filePath: string = getWatchFoldersFilePath()
): WatchFolderRule[] {
  return readWatchStoreData(filePath).rules;
}

export function saveWatchRule(
  rawRule: WatchFolderRule,
  filePath: string = getWatchFoldersFilePath()
): WatchFolderRule {
  const validated = validateWatchFolderRuleInput(rawRule);
  const store = readWatchStoreData(filePath);
  const now = new Date().toISOString();
  const idx = store.rules.findIndex((r) => r.id === validated.id);

  if (idx >= 0) {
    const updated: WatchFolderRule = {
      ...validated,
      createdAt: store.rules[idx].createdAt || validated.createdAt || now,
      updatedAt: now,
    };
    const nextRules = [...store.rules];
    nextRules[idx] = updated;
    writeJsonAtomic(filePath, { ...store, rules: nextRules });
    return updated;
  }

  if (store.rules.length >= MAX_WATCH_RULES) {
    throw new WatchStoreError(
      `Cannot save more than ${MAX_WATCH_RULES} watch folder rules.`
    );
  }

  const created: WatchFolderRule = {
    ...validated,
    createdAt: validated.createdAt || now,
    updatedAt: now,
  };
  writeJsonAtomic(filePath, {
    ...store,
    rules: [...store.rules, created],
  });
  return created;
}

export function deleteWatchRule(
  rawRuleId: string,
  filePath: string = getWatchFoldersFilePath()
): boolean {
  const ruleId = validateWatchFolderId(rawRuleId);
  const store = readWatchStoreData(filePath);
  const nextRules = store.rules.filter((r) => r.id !== ruleId);
  if (nextRules.length === store.rules.length) {
    return false;
  }
  const prefix = `${ruleId}::`;
  const nextKeys = store.processedKeys.filter((k) => !k.startsWith(prefix));
  writeJsonAtomic(filePath, { rules: nextRules, processedKeys: nextKeys });
  return true;
}

export function loadProcessedFileKeys(
  filePath: string = getWatchFoldersFilePath()
): Set<string> {
  return new Set(readWatchStoreData(filePath).processedKeys);
}

export function recordProcessedFileKey(
  key: string,
  filePath: string = getWatchFoldersFilePath()
): void {
  const store = readWatchStoreData(filePath);
  if (store.processedKeys.includes(key)) {
    return;
  }
  const nextKeys = [...store.processedKeys, key];
  const bounded =
    nextKeys.length > MAX_PROCESSED_LEDGER_ENTRIES
      ? nextKeys.slice(nextKeys.length - MAX_PROCESSED_LEDGER_ENTRIES)
      : nextKeys;
  writeJsonAtomic(filePath, { ...store, processedKeys: bounded });
}
