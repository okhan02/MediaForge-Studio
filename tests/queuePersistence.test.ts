import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultOperationConfig } from '../shared/recipes';
import type { AppSettings, FfmpegEnvironment, QueueJob } from '../shared/types';

let tempUserDataDir = '';

vi.mock('electron', () => ({
  app: {
    getPath: () => tempUserDataDir,
  },
}));

import { JobQueueManager } from '../electron/ffmpeg/runner';
import {
  INTERRUPTED_JOB_MESSAGE,
  loadPersistedQueue,
  savePersistedQueue,
} from '../electron/queueStore';

function makeSettings(): AppSettings {
  return {
    ffmpegPath: '',
    ffprobePath: '',
    ffplayPath: '',
    defaultOutputDir: '',
    defaultOutputSuffix: '_forge',
    shellSyntax: 'powershell',
    overwriteByDefault: false,
  };
}

function makeMissingEnv(): FfmpegEnvironment {
  return {
    ffmpeg: { available: false, path: null, version: null, source: 'missing', error: 'missing' },
    ffprobe: { available: false, path: null, version: null, source: 'missing' },
    ffplay: { available: false, path: null, version: null, source: 'missing' },
    encoders: [],
    hardwareEncoders: { nvenc: false, qsv: false, amf: false },
    checkedAt: '2026-12-06T00:00:00.000Z',
  };
}

function makeSampleJob(
  id: string,
  status: QueueJob['status'],
  inputPath: string,
  outputPath: string
): QueueJob {
  const config = createDefaultOperationConfig(inputPath, false);
  return {
    id,
    createdAt: '2026-12-06T00:00:00.000Z',
    label: `${id} label`,
    inputPath,
    outputPath,
    config,
    args: ['-n', '-i', inputPath, outputPath],
    commandLine: `ffmpeg -n -i "${inputPath}" "${outputPath}"`,
    status,
    progress: null,
    logs: [],
  };
}

describe('queueStore — persistence & interrupted-job recovery', () => {
  let workDir = '';

  beforeEach(() => {
    tempUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-queue-userdata-'));
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-queue-work-'));
  });

  afterEach(() => {
    fs.rmSync(tempUserDataDir, { recursive: true, force: true });
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  it('recovers running jobs as interrupted with clear error message and preserves queued jobs', () => {
    const inputA = path.join(workDir, 'a.mp4');
    const inputB = path.join(workDir, 'b.mp4');
    fs.writeFileSync(inputA, 'dummy');
    fs.writeFileSync(inputB, 'dummy');

    const runningJob = makeSampleJob('job-running', 'running', inputA, path.join(workDir, 'a_forge.mp4'));
    const queuedJob = makeSampleJob('job-queued', 'queued', inputB, path.join(workDir, 'b_forge.mp4'));

    savePersistedQueue([runningJob, queuedJob]);

    const { jobs, recoveredInterruptedJobs } = loadPersistedQueue();
    expect(jobs).toHaveLength(2);
    expect(recoveredInterruptedJobs).toHaveLength(1);
    expect(recoveredInterruptedJobs[0].id).toBe('job-running');
    expect(jobs[0].status).toBe('interrupted');
    expect(jobs[0].error).toBe(INTERRUPTED_JOB_MESSAGE);
    expect(jobs[1].status).toBe('queued');
  });

  it('strips prototype pollution keys and skips corrupt entries on load', () => {
    const inputA = path.join(workDir, 'a.mp4');
    fs.writeFileSync(inputA, 'dummy');
    const validJob = makeSampleJob('job-valid', 'queued', inputA, path.join(workDir, 'a_forge.mp4'));

    const queueFile = path.join(tempUserDataDir, 'queue.json');
    fs.writeFileSync(
      queueFile,
      JSON.stringify({
        __proto__: { polluted: true },
        jobs: [
          { id: 'corrupt-missing-fields' },
          validJob,
        ],
      }),
      'utf8'
    );

    const { jobs } = loadPersistedQueue(queueFile);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].id).toBe('job-valid');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('JobQueueManager — recovery without auto-start, resume, retry & reorder', () => {
  let workDir = '';

  beforeEach(() => {
    tempUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-runner-userdata-'));
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-runner-work-'));
  });

  afterEach(() => {
    fs.rmSync(tempUserDataDir, { recursive: true, force: true });
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  it('loads persisted jobs without auto-executing FFmpeg and records recovered interrupted jobs', async () => {
    const inputA = path.join(workDir, 'a.mp4');
    fs.writeFileSync(inputA, 'dummy');
    const interrupted = makeSampleJob('job-int', 'interrupted', inputA, path.join(workDir, 'a_forge.mp4'));
    interrupted.error = INTERRUPTED_JOB_MESSAGE;
    const queued = makeSampleJob('job-q', 'queued', inputA, path.join(workDir, 'a_2_forge.mp4'));

    const getEnvironment = vi.fn(async () => makeMissingEnv());
    const onJobTerminal = vi.fn();
    const persistedSnapshots: QueueJob[][] = [];

    const manager = new JobQueueManager({
      getEnvironment,
      getSettings: makeSettings,
      onQueueUpdated: () => {},
      onJobProgress: () => {},
      onJobLog: () => {},
      persistQueue: (jobs) => persistedSnapshots.push(jobs),
      onJobTerminal,
    });

    manager.loadPersistedJobs([interrupted, queued], [interrupted]);

    // Safety invariant: must NOT auto-execute FFmpeg on startup
    expect(getEnvironment).not.toHaveBeenCalled();
    expect(onJobTerminal).toHaveBeenCalledTimes(1);
    expect(onJobTerminal.mock.calls[0][0].id).toBe('job-int');
    expect(manager.getJobs().map((j) => j.status)).toEqual(['interrupted', 'queued']);

    // Explicit resumeQueue triggers execution
    await manager.resumeQueue();
    expect(getEnvironment).toHaveBeenCalledTimes(1);
    // Missing ffmpeg fails the queued job cleanly and records terminal outcome
    expect(manager.getJobs()[1].status).toBe('failed');
    expect(persistedSnapshots.length).toBeGreaterThan(0);
  });

  it('retries failed/cancelled/interrupted jobs and enforces -n overwrite safety', async () => {
    const inputA = path.join(workDir, 'a.mp4');
    const outputA = path.join(workDir, 'a_forge.mp4');
    fs.writeFileSync(inputA, 'dummy');

    const interrupted = makeSampleJob('job-1', 'interrupted', inputA, outputA);
    interrupted.error = INTERRUPTED_JOB_MESSAGE;
    interrupted.logs = ['old log'];

    const manager = new JobQueueManager({
      getEnvironment: async () => makeMissingEnv(),
      getSettings: makeSettings,
      onQueueUpdated: () => {},
      onJobProgress: () => {},
      onJobLog: () => {},
    });

    manager.loadPersistedJobs([interrupted]);

    const retried = await manager.retryJob('job-1');
    expect(retried).not.toBeNull();
    expect(retried?.status).toBe('queued');
    expect(retried?.error).toBeUndefined();
    expect(retried?.logs).toEqual([]);

    // Now simulate that output file already exists on disk while explicit outputFileName + overwrite=false (-n)
    fs.writeFileSync(outputA, 'existing-output');
    const failedJob = makeSampleJob('job-2', 'failed', inputA, outputA);
    failedJob.config.outputFileName = 'a_forge';
    failedJob.error = 'Some failure';
    manager.loadPersistedJobs([failedJob]);

    await expect(manager.retryJob('job-2')).rejects.toThrow();
    expect(manager.getJobs()[0].status).toBe('failed');
  });

  it('reorders queued jobs safely without moving running or terminal jobs', () => {
    const inputA = path.join(workDir, 'a.mp4');
    fs.writeFileSync(inputA, 'dummy');

    const running = makeSampleJob('job-run', 'running', inputA, path.join(workDir, 'r.mp4'));
    const q1 = makeSampleJob('q-1', 'queued', inputA, path.join(workDir, 'q1.mp4'));
    const done = makeSampleJob('job-done', 'completed', inputA, path.join(workDir, 'd.mp4'));
    const q2 = makeSampleJob('q-2', 'queued', inputA, path.join(workDir, 'q2.mp4'));
    const q3 = makeSampleJob('q-3', 'queued', inputA, path.join(workDir, 'q3.mp4'));

    const manager = new JobQueueManager({
      getEnvironment: async () => makeMissingEnv(),
      getSettings: makeSettings,
      onQueueUpdated: () => {},
      onJobProgress: () => {},
      onJobLog: () => {},
    });

    manager.loadPersistedJobs([running, q1, done, q2, q3]);

    // Attempt to pass running/completed IDs too; only queued jobs should be reordered
    const updated = manager.reorderQueue(['q-3', 'job-run', 'q-1', 'q-2']);
    expect(updated.map((j) => j.id)).toEqual(['job-run', 'q-3', 'job-done', 'q-1', 'q-2']);
    expect(updated[0].status).toBe('running');
    expect(updated[2].status).toBe('completed');
  });
});
