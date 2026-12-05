import { app } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatHistoryCsvReport,
  formatHistoryJsonReport,
  formatHistoryTextReport,
} from '../shared/historyReport';
import { stripPrototypePollution } from '../shared/presets';
import type {
  AudioCodecOption,
  HistoryExportFormat,
  HistoryJobStatus,
  OutputContainer,
  ProcessingHistoryEntry,
  QueueJob,
  VideoCodecOption,
} from '../shared/types';
import {
  AUDIO_CODECS,
  OUTPUT_CONTAINERS,
  VIDEO_CODECS,
} from './security/ipcValidator';

export const HISTORY_SCHEMA_VERSION = 1;
export const MAX_HISTORY_ENTRIES = 500;
export const MAX_HISTORY_FILE_BYTES = 4 * 1024 * 1024;

const VALID_HISTORY_STATUSES: ReadonlySet<HistoryJobStatus> = new Set([
  'completed',
  'failed',
  'cancelled',
  'interrupted',
]);

export function getHistoryFilePath(): string {
  return path.join(app.getPath('userData'), 'history.json');
}

function writeFileAtomic(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function asBoundedString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/\0/g, '');
  return cleaned.length <= maxLength ? cleaned : cleaned.slice(0, maxLength);
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function validateHistoryEntry(rawItem: unknown): ProcessingHistoryEntry | null {
  if (typeof rawItem !== 'object' || rawItem === null || Array.isArray(rawItem)) {
    return null;
  }
  const obj = rawItem as Record<string, unknown>;
  const id = asBoundedString(obj.id, 128)?.trim();
  const jobId = asBoundedString(obj.jobId, 128)?.trim();
  const label = asBoundedString(obj.label, 512);
  const status = obj.status;
  const createdAt = asBoundedString(obj.createdAt, 64)?.trim();
  const finishedAt = asBoundedString(obj.finishedAt, 64)?.trim();
  const inputPath = asBoundedString(obj.inputPath, 4096);
  const outputPath = asBoundedString(obj.outputPath, 4096);
  const videoCodec = obj.videoCodec;
  const audioCodec = obj.audioCodec;

  if (
    !id ||
    !jobId ||
    label === undefined ||
    typeof status !== 'string' ||
    !VALID_HISTORY_STATUSES.has(status as HistoryJobStatus) ||
    !createdAt ||
    !finishedAt ||
    !inputPath ||
    !outputPath ||
    typeof videoCodec !== 'string' ||
    !VIDEO_CODECS.has(videoCodec as VideoCodecOption) ||
    typeof audioCodec !== 'string' ||
    !AUDIO_CODECS.has(audioCodec as AudioCodecOption)
  ) {
    return null;
  }

  const startedAt = asBoundedString(obj.startedAt, 64);
  const recipeId = asBoundedString(obj.recipeId, 128);
  const outputContainer =
    typeof obj.outputContainer === 'string' &&
    OUTPUT_CONTAINERS.has(obj.outputContainer as OutputContainer)
      ? (obj.outputContainer as OutputContainer)
      : undefined;
  const errorMessage = asBoundedString(obj.errorMessage, 1024);

  return {
    id,
    jobId,
    label,
    status: status as HistoryJobStatus,
    createdAt,
    ...(startedAt ? { startedAt } : {}),
    finishedAt,
    inputPath,
    outputPath,
    ...(recipeId ? { recipeId } : {}),
    videoCodec: videoCodec as VideoCodecOption,
    audioCodec: audioCodec as AudioCodecOption,
    ...(outputContainer ? { outputContainer } : {}),
    ...(asFiniteNumber(obj.durationSec) !== undefined
      ? { durationSec: asFiniteNumber(obj.durationSec) }
      : {}),
    ...(asFiniteNumber(obj.outputDurationSec) !== undefined
      ? { outputDurationSec: asFiniteNumber(obj.outputDurationSec) }
      : {}),
    ...(asFiniteNumber(obj.inputSizeBytes) !== undefined
      ? { inputSizeBytes: asFiniteNumber(obj.inputSizeBytes) }
      : {}),
    ...(asFiniteNumber(obj.outputSizeBytes) !== undefined
      ? { outputSizeBytes: asFiniteNumber(obj.outputSizeBytes) }
      : {}),
    ...(asFiniteNumber(obj.targetSizeBytes) !== undefined
      ? { targetSizeBytes: asFiniteNumber(obj.targetSizeBytes) }
      : {}),
    ...(typeof obj.targetAchieved === 'boolean'
      ? { targetAchieved: obj.targetAchieved }
      : {}),
    ...(errorMessage ? { errorMessage } : {}),
  };
}

/**
 * Converts a terminal QueueJob into a ProcessingHistoryEntry.
 * Returns null if the job is still queued or running.
 */
export function jobToHistoryEntry(job: QueueJob): ProcessingHistoryEntry | null {
  if (
    job.status !== 'completed' &&
    job.status !== 'failed' &&
    job.status !== 'cancelled' &&
    job.status !== 'interrupted'
  ) {
    return null;
  }

  const finishedAt = job.finishedAt ?? new Date().toISOString();
  let durationSec: number | undefined;
  if (job.startedAt) {
    const startMs = Date.parse(job.startedAt);
    const endMs = Date.parse(finishedAt);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      durationSec = Math.round(((endMs - startMs) / 1000) * 100) / 100;
    }
  }

  return {
    id: `${job.id}-${job.status}-${Date.parse(finishedAt) || Date.now()}`,
    jobId: job.id,
    label: job.label,
    status: job.status,
    createdAt: job.createdAt,
    ...(job.startedAt ? { startedAt: job.startedAt } : {}),
    finishedAt,
    inputPath: job.inputPath,
    outputPath: job.outputPath,
    ...(job.config.recipeId ? { recipeId: job.config.recipeId } : {}),
    videoCodec: job.config.video.codec,
    audioCodec: job.config.audio.codec,
    ...(job.config.outputContainer ? { outputContainer: job.config.outputContainer } : {}),
    ...(durationSec !== undefined ? { durationSec } : {}),
    ...(job.verification?.outputDurationSec !== undefined
      ? { outputDurationSec: job.verification.outputDurationSec }
      : {}),
    ...(job.verification?.inputSizeBytes !== undefined
      ? { inputSizeBytes: job.verification.inputSizeBytes }
      : {}),
    ...(job.verification?.outputSizeBytes !== undefined
      ? { outputSizeBytes: job.verification.outputSizeBytes }
      : {}),
    ...(job.verification?.targetSizeBytes !== undefined
      ? { targetSizeBytes: job.verification.targetSizeBytes }
      : {}),
    ...(job.verification?.targetAchieved !== undefined
      ? { targetAchieved: job.verification.targetAchieved }
      : {}),
    ...(job.error ? { errorMessage: job.error } : {}),
  };
}

/**
 * Loads processing history entries from disk (newest first), skipping corrupt entries.
 */
export function loadHistory(
  filePath: string = getHistoryFilePath()
): ProcessingHistoryEntry[] {
  try {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_HISTORY_FILE_BYTES) {
      return [];
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = stripPrototypePollution(JSON.parse(raw) as unknown);
    const rawList = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { entries?: unknown }).entries)
        ? (parsed as { entries: unknown[] }).entries
        : [];

    const entries: ProcessingHistoryEntry[] = [];
    const seenIds = new Set<string>();
    for (const item of rawList) {
      if (entries.length >= MAX_HISTORY_ENTRIES) break;
      const valid = validateHistoryEntry(item);
      if (valid && !seenIds.has(valid.id)) {
        seenIds.add(valid.id);
        entries.push(valid);
      }
    }
    return entries;
  } catch {
    return [];
  }
}

function saveHistory(
  entries: ProcessingHistoryEntry[],
  filePath: string = getHistoryFilePath()
): void {
  const bounded = entries.slice(0, MAX_HISTORY_ENTRIES);
  writeFileAtomic(
    filePath,
    JSON.stringify(
      {
        schemaVersion: HISTORY_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        entries: bounded,
      },
      null,
      2
    )
  );
}

/**
 * Records a terminal job entry at the head of processing history, bounded to MAX_HISTORY_ENTRIES.
 */
export function recordHistoryEntry(
  entry: ProcessingHistoryEntry,
  filePath: string = getHistoryFilePath()
): ProcessingHistoryEntry[] {
  const existing = loadHistory(filePath);
  const filtered = existing.filter((item) => item.id !== entry.id);
  const next = [entry, ...filtered].slice(0, MAX_HISTORY_ENTRIES);
  saveHistory(next, filePath);
  return next;
}

/**
 * Removes a single history entry by ID.
 */
export function removeHistoryEntry(
  entryId: string,
  filePath: string = getHistoryFilePath()
): boolean {
  const existing = loadHistory(filePath);
  const next = existing.filter((item) => item.id !== entryId);
  if (next.length === existing.length) {
    return false;
  }
  saveHistory(next, filePath);
  return true;
}

/**
 * Clears all processing history entries.
 */
export function clearHistory(filePath: string = getHistoryFilePath()): void {
  saveHistory([], filePath);
}

/**
 * Exports processing history to a target file in JSON, plain-text, or CSV format.
 */
export function exportHistoryToFile(
  targetPath: string,
  format: HistoryExportFormat = 'json',
  filePath: string = getHistoryFilePath()
): number {
  const entries = loadHistory(filePath);
  let content: string;
  if (format === 'txt') {
    content = formatHistoryTextReport(entries);
  } else if (format === 'csv') {
    content = formatHistoryCsvReport(entries);
  } else {
    content = formatHistoryJsonReport(entries);
  }
  writeFileAtomic(targetPath, content);
  return entries.length;
}
