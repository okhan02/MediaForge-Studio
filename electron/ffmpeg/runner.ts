import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AppSettings,
  FfmpegEnvironment,
  OperationConfig,
  ProgressUpdate,
  QueueJob,
  VerificationSummary,
} from '../../shared/types';
import {
  buildFfmpegCommand,
  buildTwoPassArgsFromSinglePass,
  parseTimestampToSec,
  selectPathImpl,
} from './commandBuilder';
import {
  assertValidLocalInputFile,
  assertValidOutputTarget,
  canonicalizeForCompare,
  existsOrSymlink,
  validateLocalInputFile,
  validateOutputTarget,
} from '../security/pathSafety';
import { probeFile } from './prober';

export const MAX_LOG_LINES = 500;
export const MAX_LOG_LINE_LENGTH = 4096;
export const MAX_LOG_BYTES = 512 * 1024;
const MAX_STDERR_REMAINDER_LENGTH = 16 * 1024;
const MAX_PROGRESS_REMAINDER_LENGTH = 16 * 1024;
const MAX_PROGRESS_BLOCK_LINES = 200;

function parseOutTimeStringToUs(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'N/A') return undefined;
  const match = trimmed.match(/^(-?)(\d+):([0-5]\d):([0-5]\d(?:\.\d+)?)$/);
  if (!match) return undefined;
  const sign = match[1] === '-' ? -1 : 1;
  const h = Number(match[2]);
  const m = Number(match[3]);
  const s = Number(match[4]);
  const totalSec = h * 3600 + m * 60 + s;
  if (!Number.isFinite(totalSec)) return undefined;
  return Math.max(0, Math.round(sign * totalSec * 1_000_000));
}

function parseOptionalInt(value?: string): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'N/A') return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseOptionalFloat(value?: string): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'N/A') return undefined;
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseProgressBlock(
  lines: string[],
  jobId: string,
  totalDurationSec?: number
): ProgressUpdate | null {
  if (lines.length === 0) return null;

  const kv = new Map<string, string>();
  for (const rawLine of lines) {
    const idx = rawLine.indexOf('=');
    if (idx <= 0) continue;
    const key = rawLine.slice(0, idx).trim();
    const val = rawLine.slice(idx + 1).trim();
    if (key) {
      kv.set(key, val);
    }
  }

  const progressVal = kv.get('progress');
  if (progressVal !== 'continue' && progressVal !== 'end') {
    return null;
  }

  // Both out_time_us and out_time_ms in FFmpeg -progress are in microseconds
  let outTimeUs =
    parseOptionalInt(kv.get('out_time_us')) ??
    parseOptionalInt(kv.get('out_time_ms')) ??
    parseOutTimeStringToUs(kv.get('out_time') ?? '');

  if (outTimeUs === undefined || outTimeUs < 0) {
    outTimeUs = 0;
  }

  const outTimeSec = outTimeUs / 1_000_000;
  const frame = parseOptionalInt(kv.get('frame'));
  const fps = parseOptionalFloat(kv.get('fps'));
  const totalSizeBytes = parseOptionalInt(kv.get('total_size'));

  const rawBitrate = kv.get('bitrate');
  const bitrate = rawBitrate && rawBitrate !== 'N/A' ? rawBitrate : undefined;

  const rawSpeed = kv.get('speed');
  let speed: number | undefined;
  let speedText: string | undefined;
  if (rawSpeed && rawSpeed !== 'N/A') {
    speedText = rawSpeed;
    const numMatch = rawSpeed.match(/([0-9]+(?:\.[0-9]+)?)/);
    if (numMatch) {
      const parsedSpeed = Number.parseFloat(numMatch[1]);
      if (Number.isFinite(parsedSpeed) && parsedSpeed > 0) {
        speed = parsedSpeed;
      }
    }
  }

  const state: 'continue' | 'end' = progressVal === 'end' ? 'end' : 'continue';
  let percent = 0;
  if (state === 'end') {
    percent = 100;
  } else if (totalDurationSec !== undefined && totalDurationSec > 0) {
    percent = Math.min(99.9, Math.max(0, (outTimeSec / totalDurationSec) * 100));
  }

  let etaSec: number | undefined;
  if (
    state === 'continue' &&
    totalDurationSec !== undefined &&
    totalDurationSec > 0 &&
    speed !== undefined &&
    speed > 0
  ) {
    etaSec = Math.max(0, (totalDurationSec - outTimeSec) / speed);
  }

  return {
    jobId,
    frame,
    fps,
    bitrate,
    totalSizeBytes,
    outTimeUs,
    outTimeSec,
    speed,
    speedText,
    percent: Math.round(percent * 10) / 10,
    etaSec: etaSec !== undefined ? Math.round(etaSec * 10) / 10 : undefined,
    state,
  };
}

export class ProgressLineParser {
  private readonly jobId: string;
  private readonly totalDurationSec?: number;
  private remainder = '';
  private blockLines: string[] = [];

  constructor(jobId: string, totalDurationSec?: number) {
    this.jobId = jobId;
    this.totalDurationSec = totalDurationSec;
  }

  pushChunk(chunk: string): ProgressUpdate[] {
    const updates: ProgressUpdate[] = [];
    let combined = this.remainder + chunk;
    if (combined.length > MAX_PROGRESS_REMAINDER_LENGTH && !combined.includes('\n')) {
      this.remainder = combined.slice(-MAX_PROGRESS_REMAINDER_LENGTH);
      return updates;
    }
    const lines = combined.split(/\r?\n/);
    this.remainder = lines.pop() ?? '';
    if (this.remainder.length > MAX_PROGRESS_REMAINDER_LENGTH) {
      this.remainder = this.remainder.slice(-MAX_PROGRESS_REMAINDER_LENGTH);
    }

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (this.blockLines.length >= MAX_PROGRESS_BLOCK_LINES) {
        this.blockLines.shift();
      }
      this.blockLines.push(trimmed);

      if (trimmed.startsWith('progress=')) {
        const parsed = parseProgressBlock(
          this.blockLines,
          this.jobId,
          this.totalDurationSec
        );
        this.blockLines = [];
        if (parsed) {
          updates.push(parsed);
        }
      }
    }

    return updates;
  }

  flush(): ProgressUpdate[] {
    const updates: ProgressUpdate[] = [];
    if (this.remainder.trim()) {
      this.blockLines.push(this.remainder.trim());
      this.remainder = '';
    }
    if (this.blockLines.length > 0) {
      const parsed = parseProgressBlock(
        this.blockLines,
        this.jobId,
        this.totalDurationSec
      );
      this.blockLines = [];
      if (parsed) {
        updates.push(parsed);
      }
    }
    return updates;
  }
}

export function computeExpectedOutputDurationSec(
  inputDurationSec: number | undefined,
  config: OperationConfig
): number | undefined {
  let effectiveDuration: number | undefined =
    inputDurationSec !== undefined && Number.isFinite(inputDurationSec) && inputDurationSec > 0
      ? inputDurationSec
      : undefined;

  if (config.trim?.enabled) {
    const startSec = config.trim.start?.trim()
      ? parseTimestampToSec(config.trim.start) ?? 0
      : 0;
    const endSec = config.trim.end?.trim()
      ? parseTimestampToSec(config.trim.end)
      : null;

    if (endSec !== null && endSec > startSec) {
      effectiveDuration =
        effectiveDuration !== undefined
          ? Math.max(0.01, Math.min(effectiveDuration, endSec) - startSec)
          : endSec - startSec;
    } else if (effectiveDuration !== undefined) {
      effectiveDuration = Math.max(0.01, effectiveDuration - startSec);
    }
  }

  if (effectiveDuration === undefined || effectiveDuration <= 0) {
    return undefined;
  }

  const speedFactor =
    config.video.codec !== 'none'
      ? config.video.speedFactor
      : config.audio.speedFactor;

  if (speedFactor !== undefined && Number.isFinite(speedFactor) && speedFactor > 0) {
    return effectiveDuration / speedFactor;
  }

  return effectiveDuration;
}

export interface JobQueueDependencies {
  getEnvironment: () => Promise<FfmpegEnvironment>;
  getSettings: () => AppSettings;
  onQueueUpdated: (jobs: QueueJob[]) => void;
  onJobProgress: (progress: ProgressUpdate) => void;
  onJobLog: (payload: { jobId: string; line: string }) => void;
  persistQueue?: (jobs: QueueJob[]) => void;
  onJobTerminal?: (job: QueueJob) => void;
}

function hasChildExited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

function cleanupPartialOutput(
  outputPath: string,
  inputPath: string,
  outputExistedBeforeSpawn: boolean
): void {
  if (outputExistedBeforeSpawn) return;
  try {
    if (!existsOrSymlink(outputPath)) return;
    if (canonicalizeForCompare(outputPath) === canonicalizeForCompare(inputPath)) {
      return;
    }
    const lstat = fs.lstatSync(outputPath);
    if (lstat.isFile()) {
      fs.unlinkSync(outputPath);
    }
  } catch {
    // Best-effort cleanup; ignore errors
  }
}

export function isHardwareJob(job: Pick<QueueJob, 'config'>): boolean {
  const codec = job.config.video.codec;
  return (
    codec.endsWith('_nvenc') ||
    codec.endsWith('_qsv') ||
    codec.endsWith('_amf') ||
    codec.endsWith('_vaapi') ||
    codec.endsWith('_videotoolbox')
  );
}

interface ActiveJobRuntime {
  jobId: string;
  child: ChildProcess | null;
  killTimer: NodeJS.Timeout | null;
  isHardware: boolean;
  cancelled: boolean;
}

export class JobQueueManager {
  private readonly deps: JobQueueDependencies;
  private jobs: QueueJob[] = [];
  private jobLogBytes = new Map<string, number>();
  private activeJobs = new Map<string, ActiveJobRuntime>();
  private maxConcurrency = 1;
  private maxHardwareConcurrency = 1;
  private isProcessing = false;
  private isShuttingDown = false;

  constructor(deps: JobQueueDependencies) {
    this.deps = deps;
  }

  // Backward-compatible accessors for existing single-worker unit test hooks
  private get runningJobId(): string | null {
    return this.activeJobs.keys().next().value ?? null;
  }

  private set runningJobId(jobId: string | null) {
    if (!jobId) {
      this.activeJobs.clear();
      return;
    }
    if (!this.activeJobs.has(jobId)) {
      this.activeJobs.set(jobId, {
        jobId,
        child: null,
        killTimer: null,
        isHardware: false,
        cancelled: false,
      });
    }
  }

  private get activeChild(): ChildProcess | null {
    return this.activeJobs.values().next().value?.child ?? null;
  }

  private set activeChild(child: ChildProcess | null) {
    const first = this.activeJobs.values().next().value;
    if (first) {
      first.child = child;
    }
  }

  setConcurrency(options: { maxConcurrency?: number; maxHardwareConcurrency?: number }): void {
    if (
      typeof options.maxConcurrency === 'number' &&
      Number.isInteger(options.maxConcurrency)
    ) {
      this.maxConcurrency = Math.max(1, Math.min(4, options.maxConcurrency));
    }
    if (
      typeof options.maxHardwareConcurrency === 'number' &&
      Number.isInteger(options.maxHardwareConcurrency)
    ) {
      this.maxHardwareConcurrency = Math.max(1, Math.min(2, options.maxHardwareConcurrency));
    }
  }

  getActiveWorkerCount(): number {
    return this.activeJobs.size;
  }

  private cloneJob(job: QueueJob): QueueJob {
    return {
      ...job,
      args: Array.isArray(job.args) ? [...job.args] : [],
      logs: Array.isArray(job.logs) ? [...job.logs] : [],
      progress: job.progress ? { ...job.progress } : null,
      verification: job.verification ? { ...job.verification } : undefined,
    };
  }

  private emitQueueUpdated(): void {
    const snapshot = this.getJobs();
    this.deps.persistQueue?.(snapshot);
    this.deps.onQueueUpdated(snapshot);
  }

  private notifyJobTerminal(job: QueueJob): void {
    this.deps.onJobTerminal?.(this.cloneJob(job));
  }

  private appendLog(job: QueueJob, rawLine: string): void {
    const line =
      rawLine.length > MAX_LOG_LINE_LENGTH
        ? `${rawLine.slice(0, MAX_LOG_LINE_LENGTH)}... [truncated]`
        : rawLine;
    job.logs.push(line);
    let totalBytes = (this.jobLogBytes.get(job.id) ?? 0) + Buffer.byteLength(line, 'utf8');

    while (
      job.logs.length > 0 &&
      (job.logs.length > MAX_LOG_LINES || totalBytes > MAX_LOG_BYTES)
    ) {
      const removed = job.logs.shift();
      if (removed !== undefined) {
        totalBytes -= Buffer.byteLength(removed, 'utf8');
      }
    }

    this.jobLogBytes.set(job.id, Math.max(0, totalBytes));
    this.deps.onJobLog({ jobId: job.id, line });
  }

  getJobs(): QueueJob[] {
    return this.jobs.map((job) => this.cloneJob(job));
  }

  /**
   * Hydrates the queue from persisted storage on startup without auto-starting FFmpeg.
   */
  loadPersistedJobs(jobs: QueueJob[], recoveredInterruptedJobs: QueueJob[] = []): void {
    this.jobs = jobs.map((job) => this.cloneJob(job));
    this.jobLogBytes.clear();
    for (const job of this.jobs) {
      let bytes = 0;
      for (const line of job.logs) {
        bytes += Buffer.byteLength(line, 'utf8');
      }
      this.jobLogBytes.set(job.id, bytes);
    }
    for (const interrupted of recoveredInterruptedJobs) {
      this.notifyJobTerminal(interrupted);
    }
    this.deps.onQueueUpdated(this.getJobs());
  }

  async enqueue(
    items: Array<{ label?: string; config: OperationConfig }>
  ): Promise<QueueJob[]> {
    const env = await this.deps.getEnvironment();
    const settings = this.deps.getSettings();
    const ffmpegExe = env.ffmpeg.path ?? 'ffmpeg';

    const reserved = new Set<string>();
    for (const existing of this.jobs) {
      if (existing.status === 'queued' || existing.status === 'running') {
        reserved.add(canonicalizeForCompare(existing.outputPath));
      }
    }

    const created: QueueJob[] = [];
    for (const item of items) {
      const validInput = assertValidLocalInputFile(item.config.inputPath);
      if (
        (item.config.subtitles.mode === 'soft_mux' ||
          item.config.subtitles.mode === 'burn_in') &&
        item.config.subtitles.subtitleFilePath?.trim()
      ) {
        assertValidLocalInputFile(item.config.subtitles.subtitleFilePath);
      }

      const built = buildFfmpegCommand(item.config, {
        ffmpegExecutable: ffmpegExe,
        shellSyntax: settings.shellSyntax,
        defaultOutputDir: settings.defaultOutputDir,
        defaultOutputSuffix: settings.defaultOutputSuffix,
        fileExists: (candidate) =>
          existsOrSymlink(candidate) || reserved.has(canonicalizeForCompare(candidate)),
      });

      if (!built.valid || !built.outputPath) {
        const firstError =
          built.warnings.find((w) => w.level === 'error')?.message ??
          'Invalid FFmpeg operation configuration.';
        throw new Error(firstError);
      }

      const validOutput = assertValidOutputTarget({
        outputPath: built.outputPath,
        inputPath: validInput.resolvedPath,
        overwrite: item.config.overwrite,
        outputDir: item.config.outputDir,
        outputFileName: item.config.outputFileName,
      });

      if (!item.config.overwrite && reserved.has(validOutput.compareKey)) {
        throw new Error(
          'Destination file is already targeted by another pending or running job and overwrite (-y) is disabled.'
        );
      }

      reserved.add(validOutput.compareKey);

      const job: QueueJob = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        label:
          item.label?.trim() ||
          `${selectPathImpl(built.inputPath).basename(built.inputPath)} -> ${selectPathImpl(built.outputPath).basename(built.outputPath)}`,
        inputPath: built.inputPath,
        outputPath: built.outputPath,
        config: item.config,
        args: built.args,
        commandLine: built.commandLine,
        status: 'queued',
        progress: null,
        logs: [],
      };
      created.push(job);
    }

    this.jobs.push(...created);
    this.emitQueueUpdated();
    return created.map((j) => ({ ...j, args: [...j.args], logs: [...j.logs] }));
  }

  private pickNextEligibleJob(): QueueJob | undefined {
    if (this.isShuttingDown) return undefined;
    if (this.activeJobs.size >= this.maxConcurrency) return undefined;

    let activeHardware = 0;
    for (const runtime of this.activeJobs.values()) {
      if (runtime.isHardware) activeHardware += 1;
    }

    return this.jobs.find((job) => {
      if (job.status !== 'queued') return false;
      if (isHardwareJob(job) && activeHardware >= this.maxHardwareConcurrency) {
        return false;
      }
      return true;
    });
  }

  async startQueue(): Promise<void> {
    if (this.isProcessing || this.isShuttingDown) return;
    const settings = this.deps.getSettings();
    this.setConcurrency({
      maxConcurrency: settings.maxConcurrency,
      maxHardwareConcurrency: settings.maxHardwareConcurrency,
    });
    this.isProcessing = true;

    const inFlight = new Set<Promise<void>>();

    try {
      while (!this.isShuttingDown) {
        let launched = false;
        while (true) {
          const nextJob = this.pickNextEligibleJob();
          if (!nextJob) break;
          launched = true;
          const runtime: ActiveJobRuntime = {
            jobId: nextJob.id,
            child: null,
            killTimer: null,
            isHardware: isHardwareJob(nextJob),
            cancelled: false,
          };
          this.activeJobs.set(nextJob.id, runtime);
          const workerPromise = this.executeJob(nextJob).finally(() => {
            inFlight.delete(workerPromise);
          });
          inFlight.add(workerPromise);
        }

        if (inFlight.size === 0) {
          if (!launched) break;
          continue;
        }

        await Promise.race(inFlight);
      }
      if (inFlight.size > 0) {
        await Promise.allSettled(inFlight);
      }
    } finally {
      this.isProcessing = false;
      this.activeJobs.clear();
    }
  }

  async resumeQueue(): Promise<void> {
    await this.startQueue();
  }

  /**
   * Re-queues a failed, cancelled, or interrupted job with a reset state while
   * preserving `-n` overwrite safety and output collision checks.
   */
  async retryJob(jobId: string): Promise<QueueJob | null> {
    const job = this.jobs.find((j) => j.id === jobId);
    if (
      !job ||
      (job.status !== 'failed' &&
        job.status !== 'cancelled' &&
        job.status !== 'interrupted')
    ) {
      return null;
    }

    const env = await this.deps.getEnvironment();
    const settings = this.deps.getSettings();
    const ffmpegExe = env.ffmpeg.path ?? 'ffmpeg';

    const reserved = new Set<string>();
    for (const existing of this.jobs) {
      if (
        existing.id !== job.id &&
        (existing.status === 'queued' || existing.status === 'running')
      ) {
        reserved.add(canonicalizeForCompare(existing.outputPath));
      }
    }

    const validInput = assertValidLocalInputFile(job.config.inputPath);
    if (
      (job.config.subtitles.mode === 'soft_mux' ||
        job.config.subtitles.mode === 'burn_in') &&
      job.config.subtitles.subtitleFilePath?.trim()
    ) {
      assertValidLocalInputFile(job.config.subtitles.subtitleFilePath);
    }

    const built = buildFfmpegCommand(job.config, {
      ffmpegExecutable: ffmpegExe,
      shellSyntax: settings.shellSyntax,
      defaultOutputDir: settings.defaultOutputDir,
      defaultOutputSuffix: settings.defaultOutputSuffix,
      fileExists: (candidate) =>
        existsOrSymlink(candidate) || reserved.has(canonicalizeForCompare(candidate)),
    });

    if (!built.valid || !built.outputPath) {
      const firstError =
        built.warnings.find((w) => w.level === 'error')?.message ??
        'Invalid FFmpeg operation configuration.';
      throw new Error(firstError);
    }

    const validOutput = assertValidOutputTarget({
      outputPath: built.outputPath,
      inputPath: validInput.resolvedPath,
      overwrite: job.config.overwrite,
      outputDir: job.config.outputDir,
      outputFileName: job.config.outputFileName,
    });

    if (!job.config.overwrite && reserved.has(validOutput.compareKey)) {
      throw new Error(
        'Destination file is already targeted by another pending or running job and overwrite (-n) is disabled.'
      );
    }

    job.inputPath = built.inputPath;
    job.outputPath = built.outputPath;
    job.args = built.args;
    job.commandLine = built.commandLine;
    job.status = 'queued';
    job.startedAt = undefined;
    job.finishedAt = undefined;
    job.progress = null;
    job.logs = [];
    job.exitCode = undefined;
    job.error = undefined;
    job.verification = undefined;
    this.jobLogBytes.delete(job.id);

    this.emitQueueUpdated();
    return this.cloneJob(job);
  }

  /**
   * Reorders `queued` jobs according to `orderedJobIds` without moving `running`
   * or terminal jobs.
   */
  reorderQueue(orderedJobIds: string[]): QueueJob[] {
    const queuedMap = new Map<string, QueueJob>();
    const queuedOriginalOrder: QueueJob[] = [];
    for (const job of this.jobs) {
      if (job.status === 'queued') {
        queuedMap.set(job.id, job);
        queuedOriginalOrder.push(job);
      }
    }

    if (queuedOriginalOrder.length <= 1) {
      return this.getJobs();
    }

    const reorderedQueued: QueueJob[] = [];
    const seen = new Set<string>();
    for (const id of orderedJobIds) {
      const match = queuedMap.get(id);
      if (match && !seen.has(id)) {
        seen.add(id);
        reorderedQueued.push(match);
      }
    }
    for (const job of queuedOriginalOrder) {
      if (!seen.has(job.id)) {
        reorderedQueued.push(job);
      }
    }

    let cursor = 0;
    this.jobs = this.jobs.map((job) => {
      if (job.status === 'queued') {
        const next = reorderedQueued[cursor];
        cursor += 1;
        return next;
      }
      return job;
    });

    this.emitQueueUpdated();
    return this.getJobs();
  }

  private async executeJob(job: QueueJob): Promise<void> {
    try {
      if (job.status !== 'queued') return;
      await this.executeJobInternal(job);
      const status = job.status as string;
      if (
        status === 'completed' ||
        status === 'failed' ||
        status === 'cancelled' ||
        status === 'interrupted'
      ) {
        this.notifyJobTerminal(job);
      }
    } finally {
      const runtime = this.activeJobs.get(job.id);
      if (runtime?.killTimer) {
        clearTimeout(runtime.killTimer);
        runtime.killTimer = null;
      }
      this.activeJobs.delete(job.id);
    }
  }

  private async executeJobInternal(job: QueueJob): Promise<void> {
    if (job.status !== 'queued') return;

    job.status = 'running';
    job.startedAt = new Date().toISOString();
    job.error = undefined;
    this.emitQueueUpdated();

    const env = await this.deps.getEnvironment();
    if (!env.ffmpeg.available || !env.ffmpeg.path) {
      job.status = 'failed';
      job.error =
        env.ffmpeg.error ??
        'FFmpeg executable not found. Check Settings -> FFmpeg Path.';
      job.finishedAt = new Date().toISOString();
      this.appendLog(job, `[MediaForge] ${job.error}`);
      this.emitQueueUpdated();
      return;
    }

    const inputCheck = validateLocalInputFile(job.inputPath);
    if (!inputCheck.valid) {
      job.status = 'failed';
      job.error = inputCheck.error;
      job.finishedAt = new Date().toISOString();
      this.appendLog(job, `[MediaForge] ${job.error}`);
      this.emitQueueUpdated();
      return;
    }

    if (job.config.subtitles.mode !== 'none' && job.config.subtitles.subtitleFilePath) {
      const subCheck = validateLocalInputFile(job.config.subtitles.subtitleFilePath);
      if (!subCheck.valid) {
        job.status = 'failed';
        job.error = `Subtitle file invalid: ${subCheck.error}`;
        job.finishedAt = new Date().toISOString();
        this.appendLog(job, `[MediaForge] ${job.error}`);
        this.emitQueueUpdated();
        return;
      }
    }

    let inputDurationSec = job.config.sourceMeta?.durationSec;
    let inputSizeBytes = job.config.sourceMeta?.sizeBytes;

    if (
      (inputDurationSec === undefined || inputSizeBytes === undefined) &&
      env.ffprobe.available &&
      env.ffprobe.path
    ) {
      try {
        const probe = await probeFile(env.ffprobe.path, job.inputPath);
        if (inputDurationSec === undefined && probe.format.durationSec > 0) {
          inputDurationSec = probe.format.durationSec;
        }
        if (inputSizeBytes === undefined && probe.fileSizeBytes > 0) {
          inputSizeBytes = probe.fileSizeBytes;
        }
      } catch (err) {
        this.appendLog(
          job,
          `[MediaForge] Pre-run ffprobe warning: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    } else if (inputSizeBytes === undefined) {
      try {
        if (fs.existsSync(job.inputPath)) {
          inputSizeBytes = fs.statSync(job.inputPath).size;
        }
      } catch {
        // Ignore stat error
      }
    }

    // Pre-spawn race guard: do not spawn ffmpeg if cancelled or interrupted during probe
    if ((job.status as string) === 'cancelled' || (job.status as string) === 'interrupted') {
      job.finishedAt = job.finishedAt ?? new Date().toISOString();
      this.emitQueueUpdated();
      return;
    }

    // Pre-spawn execution-time revalidation: input/output identity, traversal, reserved names, and overwrite guard
    const outputCheck = validateOutputTarget({
      outputPath: job.outputPath,
      inputPath: job.inputPath,
      overwrite: job.config.overwrite,
      outputDir: job.config.outputDir,
      outputFileName: job.config.outputFileName,
    });
    if (!outputCheck.valid) {
      job.status = 'failed';
      job.error = outputCheck.error;
      job.finishedAt = new Date().toISOString();
      this.appendLog(job, `[MediaForge] ${job.error}`);
      this.emitQueueUpdated();
      return;
    }

    const outputExistedBeforeSpawn = existsOrSymlink(job.outputPath);

    const expectedOutputDurationSec = computeExpectedOutputDurationSec(
      inputDurationSec,
      job.config
    );

    try {
      fs.mkdirSync(path.dirname(job.outputPath), { recursive: true });
    } catch (err) {
      job.status = 'failed';
      job.error = `Unable to create output directory: ${err instanceof Error ? err.message : String(err)}`;
      job.finishedAt = new Date().toISOString();
      this.emitQueueUpdated();
      return;
    }

    const isTwoPass =
      job.config.video.twoPass === true &&
      job.config.video.targetBitrateKbps !== undefined;

    if (!isTwoPass) {
      const result = await this.runFfmpegPass(
        job,
        env.ffmpeg.path!,
        job.args,
        expectedOutputDurationSec,
        () => cleanupPartialOutput(job.outputPath, job.inputPath, outputExistedBeforeSpawn)
      );

      if (result.ok) {
        job.verification = await this.verifyOutput(
          env.ffprobe.available ? env.ffprobe.path : null,
          job.outputPath,
          inputSizeBytes,
          inputDurationSec,
          expectedOutputDurationSec,
          job.config.compression?.targetSizeBytes
        );
        if (job.progress && job.progress.state !== 'end') {
          job.progress = {
            ...job.progress,
            percent: 100,
            state: 'end',
            etaSec: undefined,
          };
          this.deps.onJobProgress(job.progress);
        }
        job.status = 'completed';
        this.emitQueueUpdated();
      }
      return;
    }

    let passLogDir: string | null = null;
    try {
      passLogDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mediaforge-passlog-'));
      const passLogPrefix = path.join(passLogDir, 'ffmpeg2pass');

      this.appendLog(job, '[MediaForge] Starting Pass 1 of 2 (video analysis)...');
      const pass1 = buildTwoPassArgsFromSinglePass(job.args, {
        executable: env.ffmpeg.path!,
        pass: 1,
        passLogPrefix,
      });

      const pass1Result = await this.runFfmpegPass(
        job,
        env.ffmpeg.path!,
        pass1.args,
        expectedOutputDurationSec,
        () => {},
        { pass: 1, totalPasses: 2, allowNoOutputFile: true }
      );

      if (!pass1Result.ok || (job.status as string) === 'cancelled') {
        return;
      }

      this.appendLog(job, '[MediaForge] Starting Pass 2 of 2 (final encode)...');
      const pass2 = buildTwoPassArgsFromSinglePass(job.args, {
        executable: env.ffmpeg.path!,
        pass: 2,
        passLogPrefix,
      });

      const pass2Result = await this.runFfmpegPass(
        job,
        env.ffmpeg.path!,
        pass2.args,
        expectedOutputDurationSec,
        () => cleanupPartialOutput(job.outputPath, job.inputPath, outputExistedBeforeSpawn),
        { pass: 2, totalPasses: 2 }
      );

      if (pass2Result.ok) {
        job.verification = await this.verifyOutput(
          env.ffprobe.available ? env.ffprobe.path : null,
          job.outputPath,
          inputSizeBytes,
          inputDurationSec,
          expectedOutputDurationSec,
          job.config.compression?.targetSizeBytes
        );
        if (job.progress && job.progress.state !== 'end') {
          job.progress = {
            ...job.progress,
            percent: 100,
            state: 'end',
            pass: 2,
            totalPasses: 2,
            etaSec: undefined,
          };
          this.deps.onJobProgress(job.progress);
        }
        job.status = 'completed';
        this.emitQueueUpdated();
      }
    } catch (err) {
      cleanupPartialOutput(job.outputPath, job.inputPath, outputExistedBeforeSpawn);
      job.status = 'failed';
      job.error = `Two-pass setup failed: ${err instanceof Error ? err.message : String(err)}`;
      job.finishedAt = new Date().toISOString();
      this.appendLog(job, `[MediaForge] ${job.error}`);
      this.emitQueueUpdated();
    } finally {
      if (passLogDir) {
        try {
          fs.rmSync(passLogDir, { recursive: true, force: true });
        } catch {
          // Best-effort cleanup of job-scoped passlog directory
        }
      }
    }
  }

  private runFfmpegPass(
    job: QueueJob,
    ffmpegPath: string,
    baseArgs: string[],
    expectedOutputDurationSec: number | undefined,
    onCleanupOutput: () => void,
    passOptions?: { pass: 1 | 2; totalPasses: 2; allowNoOutputFile?: boolean }
  ): Promise<{ ok: boolean }> {
    // Inject -progress pipe:1 and -nostdin right after -n / -y
    const spawnArgs = [...baseArgs];
    const insertIdx =
      spawnArgs[0] === '-n' || spawnArgs[0] === '-y' ? 1 : 0;
    spawnArgs.splice(insertIdx, 0, '-progress', 'pipe:1', '-nostdin');

    const progressParser = new ProgressLineParser(
      job.id,
      expectedOutputDurationSec
    );

    const scaleProgress = (update: ProgressUpdate): ProgressUpdate => {
      if (!passOptions) return update;
      const scaledPercent =
        passOptions.pass === 1
          ? Math.round((update.percent * 0.5) * 10) / 10
          : Math.round((50 + update.percent * 0.5) * 10) / 10;
      return {
        ...update,
        percent: passOptions.pass === 1 && update.state === 'end' ? 50 : scaledPercent,
        state: passOptions.pass === 1 && update.state === 'end' ? 'continue' : update.state,
        pass: passOptions.pass,
        totalPasses: passOptions.totalPasses,
      };
    };

    return new Promise<{ ok: boolean }>((resolve) => {
      const child = spawn(ffmpegPath, spawnArgs, {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        shell: false,
      });
      const runtime = this.activeJobs.get(job.id);
      if (runtime) {
        runtime.child = child;
      }

      let stderrRemainder = '';
      let settled = false;

      const finish = (ok: boolean): void => {
        if (settled) return;
        settled = true;
        const active = this.activeJobs.get(job.id);
        if (active?.killTimer) {
          clearTimeout(active.killTimer);
          active.killTimer = null;
        }
        if (active) {
          active.child = null;
        }
        resolve({ ok });
      };

      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', (chunk: string) => {
        const updates = progressParser.pushChunk(chunk);
        for (const rawUpdate of updates) {
          const update = scaleProgress(rawUpdate);
          job.progress = update;
          this.deps.onJobProgress(update);
        }
      });

      child.stderr?.setEncoding('utf8');
      child.stderr?.on('data', (chunk: string) => {
        const combined = stderrRemainder + chunk;
        const lines = combined.split(/\r\n|\n|\r/);
        stderrRemainder = lines.pop() ?? '';
        for (const line of lines) {
          if (line.length > 0) {
            this.appendLog(job, line);
          }
        }
        if (stderrRemainder.length > MAX_STDERR_REMAINDER_LENGTH) {
          this.appendLog(job, stderrRemainder);
          stderrRemainder = '';
        }
      });

      child.on('error', (err) => {
        const errCode = (err as NodeJS.ErrnoException).code;
        const detail =
          errCode === 'ENOENT'
            ? `FFmpeg executable not found at "${ffmpegPath}". Check Settings -> FFmpeg Path.`
            : errCode === 'EACCES'
              ? `FFmpeg executable at "${ffmpegPath}" is not executable (permission denied).`
              : `Failed to spawn ffmpeg: ${err.message}`;
        onCleanupOutput();
        job.status = 'failed';
        job.error = detail;
        job.finishedAt = new Date().toISOString();
        this.appendLog(job, `[MediaForge] Process error: ${detail}`);
        this.emitQueueUpdated();
        finish(false);
      });

      child.on('close', (code) => {
        if (stderrRemainder.trim().length > 0) {
          this.appendLog(job, stderrRemainder.trim());
          stderrRemainder = '';
        }
        const remainingUpdates = progressParser.flush();
        for (const rawUpdate of remainingUpdates) {
          const update = scaleProgress(rawUpdate);
          job.progress = update;
          this.deps.onJobProgress(update);
        }

        job.exitCode = code;

        if ((job.status as string) === 'cancelled' || (job.status as string) === 'interrupted') {
          onCleanupOutput();
          job.finishedAt = job.finishedAt ?? new Date().toISOString();
          this.appendLog(
            job,
            (job.status as string) === 'interrupted'
              ? '[MediaForge] Job interrupted by application shutdown.'
              : '[MediaForge] Job cancelled by user.'
          );
          this.emitQueueUpdated();
          finish(false);
          return;
        }

        // FFmpeg -n exits with code 0 after logging "File '...' already exists. Exiting."
        if (
          !passOptions?.allowNoOutputFile &&
          !job.config.overwrite &&
          job.logs.some((line) => /already exists\.\s*Exiting/i.test(line))
        ) {
          job.status = 'failed';
          job.error = 'FFmpeg refused to overwrite existing output file (-n).';
          job.finishedAt = new Date().toISOString();
          this.emitQueueUpdated();
          finish(false);
          return;
        }

        if (code === 0) {
          if (!passOptions || passOptions.pass === 2) {
            job.finishedAt = new Date().toISOString();
          }
          finish(true);
          return;
        }

        onCleanupOutput();
        job.status = 'failed';
        job.finishedAt = new Date().toISOString();
        const lastErrorLine = [...job.logs]
          .reverse()
          .find((l) => l.trim().length > 0);
        job.error =
          lastErrorLine ?? `FFmpeg exited with code ${code ?? 'unknown'}.`;
        this.emitQueueUpdated();
        finish(false);
      });
    });
  }

  private async verifyOutput(
    ffprobePath: string | null,
    outputPath: string,
    inputSizeBytes: number | undefined,
    inputDurationSec: number | undefined,
    expectedOutputDurationSec: number | undefined,
    targetSizeBytes?: number
  ): Promise<VerificationSummary> {
    const outputExists = fs.existsSync(outputPath);
    let outputSizeBytes = 0;
    if (outputExists) {
      try {
        outputSizeBytes = fs.statSync(outputPath).size;
      } catch {
        outputSizeBytes = 0;
      }
    }

    let outputDurationSec = 0;
    let videoCodec: string | undefined;
    let audioCodec: string | undefined;
    let resolution: string | undefined;
    let probeError: string | undefined;

    if (outputExists && outputSizeBytes > 0 && ffprobePath) {
      try {
        const probe = await probeFile(ffprobePath, outputPath);
        outputDurationSec = probe.format.durationSec;
        const firstVideo = probe.videoStreams[0];
        const firstAudio = probe.audioStreams[0];
        videoCodec = firstVideo?.codecName;
        audioCodec = firstAudio?.codecName;
        if (firstVideo?.width && firstVideo?.height) {
          resolution = `${firstVideo.width}x${firstVideo.height}`;
        }
      } catch (err) {
        probeError = err instanceof Error ? err.message : String(err);
      }
    } else if (!ffprobePath) {
      probeError = 'ffprobe is not available for output verification.';
    }

    const sizeDeltaBytes =
      inputSizeBytes !== undefined ? outputSizeBytes - inputSizeBytes : undefined;
    const sizeReductionPercent =
      inputSizeBytes !== undefined && inputSizeBytes > 0
        ? Math.round(((inputSizeBytes - outputSizeBytes) / inputSizeBytes) * 1000) / 10
        : undefined;
    const durationDeltaSec =
      inputDurationSec !== undefined
        ? Math.round((outputDurationSec - inputDurationSec) * 1000) / 1000
        : undefined;

    const durationValid =
      expectedOutputDurationSec !== undefined && expectedOutputDurationSec > 0
        ? outputDurationSec > 0
        : true;

    const verified =
      outputExists &&
      outputSizeBytes > 0 &&
      !probeError &&
      durationValid;

    const hasTargetSize =
      targetSizeBytes !== undefined &&
      Number.isFinite(targetSizeBytes) &&
      targetSizeBytes > 0;
    const targetDeltaBytes = hasTargetSize
      ? outputSizeBytes - targetSizeBytes!
      : undefined;
    const targetAchieved = hasTargetSize
      ? outputExists && outputSizeBytes > 0 && outputSizeBytes <= targetSizeBytes!
      : undefined;

    return {
      verified,
      outputExists,
      inputSizeBytes,
      outputSizeBytes,
      sizeDeltaBytes,
      sizeReductionPercent,
      inputDurationSec,
      outputDurationSec,
      durationDeltaSec,
      videoCodec,
      audioCodec,
      resolution,
      probeError,
      ...(hasTargetSize
        ? {
            targetSizeBytes,
            targetAchieved,
            targetDeltaBytes,
          }
        : {}),
    };
  }

  cancelJob(jobId: string): boolean {
    const job = this.jobs.find((j) => j.id === jobId);
    if (!job) return false;

    if (job.status === 'queued') {
      job.status = 'cancelled';
      job.finishedAt = new Date().toISOString();
      this.emitQueueUpdated();
      this.notifyJobTerminal(job);
      return true;
    }

    if (job.status === 'running') {
      job.status = 'cancelled';
      const runtime = this.activeJobs.get(job.id);
      if (runtime) {
        runtime.cancelled = true;
        if (runtime.child) {
          const child = runtime.child;
          try {
            child.kill('SIGINT');
          } catch {
            // Ignore kill error if process already exited
          }
          if (runtime.killTimer) {
            clearTimeout(runtime.killTimer);
          }
          runtime.killTimer = setTimeout(() => {
            try {
              if (!hasChildExited(child)) {
                child.kill('SIGKILL');
              }
            } catch {
              // Ignore
            }
          }, 2500);
        }
      }
      this.emitQueueUpdated();
      return true;
    }

    return false;
  }

  removeJob(jobId: string): boolean {
    const idx = this.jobs.findIndex((j) => j.id === jobId);
    if (idx === -1) return false;
    if (this.jobs[idx].status === 'running') return false;
    this.jobs.splice(idx, 1);
    this.jobLogBytes.delete(jobId);
    this.emitQueueUpdated();
    return true;
  }

  clearFinishedJobs(): void {
    const before = this.jobs.length;
    this.jobs = this.jobs.filter((j) => {
      const keep = j.status === 'queued' || j.status === 'running';
      if (!keep) {
        this.jobLogBytes.delete(j.id);
      }
      return keep;
    });
    if (this.jobs.length !== before) {
      this.emitQueueUpdated();
    }
  }

  async shutdownAll(): Promise<void> {
    this.isShuttingDown = true;
    const now = new Date().toISOString();
    const activeEntries = [...this.activeJobs.values()];
    const runningChildren: ChildProcess[] = [];

    let markedAny = false;
    for (const runtime of activeEntries) {
      if (runtime.killTimer) {
        clearTimeout(runtime.killTimer);
        runtime.killTimer = null;
      }
      if (runtime.child) {
        runningChildren.push(runtime.child);
      }
      const runningJob = this.jobs.find((j) => j.id === runtime.jobId);
      if (runningJob && runningJob.status === 'running') {
        runningJob.status = 'interrupted';
        runningJob.finishedAt = now;
        runningJob.error = 'Interrupted when app closed; ready to retry';
        markedAny = true;
        this.notifyJobTerminal(runningJob);
      }
    }

    if (markedAny) {
      this.emitQueueUpdated();
    } else {
      this.deps.persistQueue?.(this.getJobs());
    }

    if (runningChildren.length === 0) return;

    await Promise.all(
      runningChildren.map(
        (child) =>
          new Promise<void>((resolve) => {
            let done = false;
            let fallback: ReturnType<typeof setTimeout> | undefined;
            const finish = (): void => {
              if (done) return;
              done = true;
              if (fallback) {
                clearTimeout(fallback);
              }
              resolve();
            };

            if (hasChildExited(child)) {
              finish();
              return;
            }

            child.once('close', finish);

            try {
              child.kill('SIGINT');
            } catch {
              finish();
              return;
            }

            fallback = setTimeout(() => {
              try {
                if (!done && !hasChildExited(child)) {
                  child.kill('SIGKILL');
                }
              } catch {
                // Ignore
              }
              finish();
            }, 1000);
            fallback.unref();
          })
      )
    );
  }
}
