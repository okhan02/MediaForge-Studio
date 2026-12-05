import { app } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { stripPrototypePollution } from '../shared/presets';
import type { JobStatus, ProgressUpdate, QueueJob, VerificationSummary } from '../shared/types';
import { MAX_LOG_LINE_LENGTH, MAX_LOG_LINES } from './ffmpeg/runner';
import { validateOperationConfig } from './security/ipcValidator';

export const QUEUE_SCHEMA_VERSION = 1;
export const MAX_QUEUE_JOBS_STORED = 200;
export const MAX_QUEUE_FILE_BYTES = 4 * 1024 * 1024;
export const INTERRUPTED_JOB_MESSAGE = 'Interrupted when app closed; ready to retry';

const VALID_JOB_STATUSES: ReadonlySet<JobStatus> = new Set([
  'queued',
  'running',
  'completed',
  'failed',
  'cancelled',
  'interrupted',
]);

export function getQueueFilePath(): string {
  return path.join(app.getPath('userData'), 'queue.json');
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function asBoundedString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/\0/g, '');
  return cleaned.length <= maxLength ? cleaned : cleaned.slice(0, maxLength);
}

function sanitizeProgress(raw: unknown): ProgressUpdate | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.jobId !== 'string' ||
    typeof obj.outTimeUs !== 'number' ||
    !Number.isFinite(obj.outTimeUs) ||
    typeof obj.outTimeSec !== 'number' ||
    !Number.isFinite(obj.outTimeSec) ||
    typeof obj.percent !== 'number' ||
    !Number.isFinite(obj.percent) ||
    (obj.state !== 'continue' && obj.state !== 'end')
  ) {
    return null;
  }
  return {
    jobId: obj.jobId,
    frame: typeof obj.frame === 'number' && Number.isFinite(obj.frame) ? obj.frame : undefined,
    fps: typeof obj.fps === 'number' && Number.isFinite(obj.fps) ? obj.fps : undefined,
    bitrate: asBoundedString(obj.bitrate, 64),
    totalSizeBytes:
      typeof obj.totalSizeBytes === 'number' && Number.isFinite(obj.totalSizeBytes)
        ? obj.totalSizeBytes
        : undefined,
    outTimeUs: obj.outTimeUs,
    outTimeSec: obj.outTimeSec,
    speed: typeof obj.speed === 'number' && Number.isFinite(obj.speed) ? obj.speed : undefined,
    speedText: asBoundedString(obj.speedText, 64),
    percent: obj.percent,
    etaSec: typeof obj.etaSec === 'number' && Number.isFinite(obj.etaSec) ? obj.etaSec : undefined,
    state: obj.state,
    pass: obj.pass === 1 || obj.pass === 2 ? obj.pass : undefined,
    totalPasses: obj.totalPasses === 1 || obj.totalPasses === 2 ? obj.totalPasses : undefined,
  };
}

function sanitizeVerification(raw: unknown): VerificationSummary | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.verified !== 'boolean' ||
    typeof obj.outputExists !== 'boolean' ||
    typeof obj.outputSizeBytes !== 'number' ||
    !Number.isFinite(obj.outputSizeBytes) ||
    typeof obj.outputDurationSec !== 'number' ||
    !Number.isFinite(obj.outputDurationSec)
  ) {
    return undefined;
  }
  return {
    verified: obj.verified,
    outputExists: obj.outputExists,
    inputSizeBytes:
      typeof obj.inputSizeBytes === 'number' && Number.isFinite(obj.inputSizeBytes)
        ? obj.inputSizeBytes
        : undefined,
    outputSizeBytes: obj.outputSizeBytes,
    sizeDeltaBytes:
      typeof obj.sizeDeltaBytes === 'number' && Number.isFinite(obj.sizeDeltaBytes)
        ? obj.sizeDeltaBytes
        : undefined,
    sizeReductionPercent:
      typeof obj.sizeReductionPercent === 'number' && Number.isFinite(obj.sizeReductionPercent)
        ? obj.sizeReductionPercent
        : undefined,
    inputDurationSec:
      typeof obj.inputDurationSec === 'number' && Number.isFinite(obj.inputDurationSec)
        ? obj.inputDurationSec
        : undefined,
    outputDurationSec: obj.outputDurationSec,
    durationDeltaSec:
      typeof obj.durationDeltaSec === 'number' && Number.isFinite(obj.durationDeltaSec)
        ? obj.durationDeltaSec
        : undefined,
    videoCodec: asBoundedString(obj.videoCodec, 64),
    audioCodec: asBoundedString(obj.audioCodec, 64),
    resolution: asBoundedString(obj.resolution, 64),
    probeError: asBoundedString(obj.probeError, 512),
    targetSizeBytes:
      typeof obj.targetSizeBytes === 'number' && Number.isFinite(obj.targetSizeBytes)
        ? obj.targetSizeBytes
        : undefined,
    targetAchieved: typeof obj.targetAchieved === 'boolean' ? obj.targetAchieved : undefined,
    targetDeltaBytes:
      typeof obj.targetDeltaBytes === 'number' && Number.isFinite(obj.targetDeltaBytes)
        ? obj.targetDeltaBytes
        : undefined,
  };
}

function validatePersistedJob(rawItem: unknown): { job: QueueJob; wasRunning: boolean } | null {
  if (typeof rawItem !== 'object' || rawItem === null || Array.isArray(rawItem)) {
    return null;
  }
  const obj = rawItem as Record<string, unknown>;
  const id = asBoundedString(obj.id, 128)?.trim();
  const createdAt = asBoundedString(obj.createdAt, 64)?.trim();
  const label = asBoundedString(obj.label, 512);
  const inputPath = asBoundedString(obj.inputPath, 4096);
  const outputPath = asBoundedString(obj.outputPath, 4096);
  const commandLine = asBoundedString(obj.commandLine, 16384);
  const rawStatus = obj.status;

  if (
    !id ||
    !createdAt ||
    label === undefined ||
    !inputPath ||
    !outputPath ||
    commandLine === undefined ||
    typeof rawStatus !== 'string' ||
    !VALID_JOB_STATUSES.has(rawStatus as JobStatus)
  ) {
    return null;
  }

  if (!Array.isArray(obj.args) || obj.args.length > 256) {
    return null;
  }
  const args: string[] = [];
  for (const arg of obj.args) {
    if (typeof arg !== 'string') return null;
    args.push(arg.replace(/\0/g, '').slice(0, 4096));
  }

  const config = validateOperationConfig(obj.config, { allowEmptyInput: false });

  const logs: string[] = [];
  if (Array.isArray(obj.logs)) {
    for (const line of obj.logs.slice(-MAX_LOG_LINES)) {
      if (typeof line === 'string') {
        logs.push(line.replace(/\0/g, '').slice(0, MAX_LOG_LINE_LENGTH));
      }
    }
  }

  const wasRunning = rawStatus === 'running';
  const status: JobStatus = wasRunning ? 'interrupted' : (rawStatus as JobStatus);
  const startedAt = asBoundedString(obj.startedAt, 64);
  const finishedAt = wasRunning
    ? asBoundedString(obj.finishedAt, 64) ?? new Date().toISOString()
    : asBoundedString(obj.finishedAt, 64);
  const error = wasRunning ? INTERRUPTED_JOB_MESSAGE : asBoundedString(obj.error, 1024);

  const job: QueueJob = {
    id,
    createdAt,
    ...(startedAt ? { startedAt } : {}),
    ...(finishedAt ? { finishedAt } : {}),
    label,
    inputPath,
    outputPath,
    config,
    args,
    commandLine,
    status,
    progress: sanitizeProgress(obj.progress),
    logs,
    ...(obj.exitCode === null || (typeof obj.exitCode === 'number' && Number.isFinite(obj.exitCode))
      ? { exitCode: obj.exitCode }
      : {}),
    ...(error ? { error } : {}),
    ...(obj.verification !== undefined
      ? { verification: sanitizeVerification(obj.verification) }
      : {}),
  };

  return { job, wasRunning };
}

export interface LoadedQueueResult {
  jobs: QueueJob[];
  recoveredInterruptedJobs: QueueJob[];
}

/**
 * Loads persisted queue jobs from disk, recovering any previously `running` jobs
 * as `interrupted` without auto-starting FFmpeg execution.
 */
export function loadPersistedQueue(filePath: string = getQueueFilePath()): LoadedQueueResult {
  try {
    if (!fs.existsSync(filePath)) {
      return { jobs: [], recoveredInterruptedJobs: [] };
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_QUEUE_FILE_BYTES) {
      return { jobs: [], recoveredInterruptedJobs: [] };
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = stripPrototypePollution(JSON.parse(raw) as unknown);

    const rawList = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { jobs?: unknown }).jobs)
        ? (parsed as { jobs: unknown[] }).jobs
        : [];

    const jobs: QueueJob[] = [];
    const recoveredInterruptedJobs: QueueJob[] = [];
    const seenIds = new Set<string>();

    for (const item of rawList) {
      if (jobs.length >= MAX_QUEUE_JOBS_STORED) break;
      try {
        const validated = validatePersistedJob(item);
        if (!validated || seenIds.has(validated.job.id)) {
          continue;
        }
        seenIds.add(validated.job.id);
        jobs.push(validated.job);
        if (validated.wasRunning) {
          recoveredInterruptedJobs.push(validated.job);
        }
      } catch {
        // Skip corrupt entries while preserving valid ones
      }
    }

    if (recoveredInterruptedJobs.length > 0) {
      savePersistedQueue(jobs, filePath);
    }

    return { jobs, recoveredInterruptedJobs };
  } catch {
    return { jobs: [], recoveredInterruptedJobs: [] };
  }
}

/**
 * Persists the current queue atomically to disk with bounded entry count.
 */
export function savePersistedQueue(
  jobs: QueueJob[],
  filePath: string = getQueueFilePath()
): void {
  const bounded =
    jobs.length <= MAX_QUEUE_JOBS_STORED
      ? jobs
      : [
          ...jobs.filter((j) => j.status === 'queued' || j.status === 'running'),
          ...jobs.filter((j) => j.status !== 'queued' && j.status !== 'running'),
        ].slice(0, MAX_QUEUE_JOBS_STORED);

  writeJsonAtomic(filePath, {
    schemaVersion: QUEUE_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    jobs: bounded,
  });
}
