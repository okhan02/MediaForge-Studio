import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings, FfmpegEnvironment, QueueJob } from '../shared/types';
import { createDefaultOperationConfig } from '../shared/recipes';
import {
  IpcValidationError,
  validateSettingsPatch,
} from '../electron/security/ipcValidator';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

class FakeStream extends EventEmitter {
  setEncoding(_encoding: BufferEncoding): this {
    return this;
  }
}

class FakeChildProcess extends EventEmitter {
  stdout = new FakeStream();
  stderr = new FakeStream();
  exitCode: number | null = null;
  signalCode: NodeJS.Signals | null = null;
  killCalls: Array<NodeJS.Signals | number | undefined> = [];

  kill(signal?: NodeJS.Signals | number): boolean {
    this.killCalls.push(signal);
    if (signal === 'SIGINT' || signal === 'SIGKILL') {
      this.signalCode = signal;
      this.exitCode = 1;
      setImmediate(() => {
        this.emit('close', 1, signal);
      });
    }
    return true;
  }
}

const activeChildren: FakeChildProcess[] = [];
let peakActive = 0;
let autoComplete = true;

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return {
    ...actual,
    spawn: vi.fn((_cmd: string, args: string[]) => {
      const child = new FakeChildProcess();
      activeChildren.push(child);
      peakActive = Math.max(peakActive, activeChildren.length);

      const outputPath = args[args.length - 1];
      if (autoComplete) {
        setTimeout(() => {
          if (
            outputPath &&
            outputPath !== 'NUL' &&
            outputPath !== '/dev/null' &&
            fs.existsSync(path.dirname(outputPath))
          ) {
            fs.writeFileSync(outputPath, 'fake-mp4-data');
          }
          const idx = activeChildren.indexOf(child);
          if (idx !== -1) activeChildren.splice(idx, 1);
          child.exitCode = 0;
          child.emit('close', 0, null);
        }, 40);
      }

      return child;
    }),
  };
});

import { JobQueueManager, isHardwareJob } from '../electron/ffmpeg/runner';

afterEach(() => {
  activeChildren.length = 0;
  peakActive = 0;
  autoComplete = true;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function makeManager(settingsPatch: Partial<AppSettings> = {}) {
  const settings: AppSettings = {
    ffmpegPath: 'ffmpeg',
    ffprobePath: '',
    ffplayPath: '',
    defaultOutputDir: '',
    defaultOutputSuffix: '_forge',
    shellSyntax: 'powershell',
    overwriteByDefault: false,
    maxConcurrency: 2,
    maxHardwareConcurrency: 1,
    ...settingsPatch,
  };
  const env: FfmpegEnvironment = {
    ffmpeg: { available: true, path: 'ffmpeg', version: '9.0.2', source: 'path' },
    ffprobe: { available: false, path: null, version: null, source: 'missing' },
    ffplay: { available: false, path: null, version: null, source: 'missing' },
    encoders: [],
    hardwareEncoders: { nvenc: true, qsv: false, amf: false },
    checkedAt: new Date().toISOString(),
  };

  const updates: QueueJob[][] = [];
  const manager = new JobQueueManager({
    getEnvironment: async () => env,
    getSettings: () => settings,
    onQueueUpdated: (jobs) => updates.push(jobs),
    onJobProgress: () => undefined,
    onJobLog: () => undefined,
  });

  return { manager, updates };
}

describe('R14-C parallel JobQueueManager & settings validation', () => {
  it('identifies hardware-accelerated video jobs correctly', () => {
    const base = createDefaultOperationConfig('C:\\Media\\a.mp4', false);
    expect(isHardwareJob({ config: { ...base, video: { ...base.video, codec: 'libx264' } } })).toBe(false);
    expect(isHardwareJob({ config: { ...base, video: { ...base.video, codec: 'h264_nvenc' } } })).toBe(true);
    expect(isHardwareJob({ config: { ...base, video: { ...base.video, codec: 'hevc_qsv' } } })).toBe(true);
    expect(isHardwareJob({ config: { ...base, video: { ...base.video, codec: 'h264_amf' } } })).toBe(true);
  });

  it('runs up to maxConcurrency CPU jobs concurrently and completes all', async () => {
    const dir = makeTempDir('mf-parallel-cpu-');
    const in1 = path.join(dir, 'in1.mp4');
    const in2 = path.join(dir, 'in2.mp4');
    fs.writeFileSync(in1, 'source-1');
    fs.writeFileSync(in2, 'source-2');

    const { manager } = makeManager({ maxConcurrency: 2 });
    const c1 = createDefaultOperationConfig(in1, false);
    const c2 = createDefaultOperationConfig(in2, false);
    c1.video.codec = 'libx264';
    c2.video.codec = 'libx264';
    c1.outputContainer = 'mp4';
    c2.outputContainer = 'mp4';

    await manager.enqueue([{ config: c1 }, { config: c2 }]);
    await manager.startQueue();

    expect(peakActive).toBe(2);
    expect(manager.getJobs().every((j) => j.status === 'completed')).toBe(true);
  });

  it('caps concurrent hardware GPU jobs at maxHardwareConcurrency even when maxConcurrency is higher', async () => {
    const dir = makeTempDir('mf-parallel-gpu-');
    const in1 = path.join(dir, 'gpu1.mp4');
    const in2 = path.join(dir, 'gpu2.mp4');
    fs.writeFileSync(in1, 'source-1');
    fs.writeFileSync(in2, 'source-2');

    const { manager } = makeManager({ maxConcurrency: 3, maxHardwareConcurrency: 1 });
    const c1 = createDefaultOperationConfig(in1, false);
    const c2 = createDefaultOperationConfig(in2, false);
    c1.video.codec = 'h264_nvenc';
    c2.video.codec = 'h264_nvenc';
    c1.video.preset = 'p4';
    c2.video.preset = 'p4';
    c1.outputContainer = 'mp4';
    c2.outputContainer = 'mp4';

    await manager.enqueue([{ config: c1 }, { config: c2 }]);
    await manager.startQueue();

    expect(peakActive).toBe(1);
    expect(manager.getJobs().every((j) => j.status === 'completed')).toBe(true);
  });

  it('cancels a specific running job without cancelling sibling workers, and shutdownAll interrupts all active workers', async () => {
    autoComplete = false;
    const dir = makeTempDir('mf-parallel-cancel-');
    const in1 = path.join(dir, 'c1.mp4');
    const in2 = path.join(dir, 'c2.mp4');
    fs.writeFileSync(in1, 'source-1');
    fs.writeFileSync(in2, 'source-2');

    const { manager } = makeManager({ maxConcurrency: 2 });
    const c1 = createDefaultOperationConfig(in1, false);
    const c2 = createDefaultOperationConfig(in2, false);
    c1.video.codec = 'libx264';
    c2.video.codec = 'libx264';
    c1.outputContainer = 'mp4';
    c2.outputContainer = 'mp4';

    const [job1, job2] = await manager.enqueue([{ config: c1 }, { config: c2 }]);
    const queuePromise = manager.startQueue();

    // Wait for both workers to spawn
    await new Promise((r) => setTimeout(r, 30));
    expect(manager.getActiveWorkerCount()).toBe(2);

    expect(manager.cancelJob(job1.id)).toBe(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(manager.getJobs().find((j) => j.id === job1.id)?.status).toBe('cancelled');
    expect(manager.getJobs().find((j) => j.id === job2.id)?.status).toBe('running');

    await manager.shutdownAll();
    await queuePromise;

    expect(manager.getJobs().find((j) => j.id === job2.id)?.status).toBe('interrupted');
  });

  it('validates maxConcurrency (1..4) and maxHardwareConcurrency (1..2) in validateSettingsPatch', () => {
    expect(validateSettingsPatch({ maxConcurrency: 3, maxHardwareConcurrency: 2 })).toEqual({
      maxConcurrency: 3,
      maxHardwareConcurrency: 2,
    });

    expect(() => validateSettingsPatch({ maxConcurrency: 0 })).toThrow(IpcValidationError);
    expect(() => validateSettingsPatch({ maxConcurrency: 5 })).toThrow(IpcValidationError);
    expect(() => validateSettingsPatch({ maxConcurrency: 1.5 })).toThrow(IpcValidationError);
    expect(() => validateSettingsPatch({ maxHardwareConcurrency: 3 })).toThrow(IpcValidationError);
  });
});
