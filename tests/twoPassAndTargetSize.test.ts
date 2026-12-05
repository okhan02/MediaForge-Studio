import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { spawnMock, execFileMock } = vi.hoisted(() => ({
  spawnMock: vi.fn(),
  execFileMock: vi.fn(),
}));

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return {
    ...actual,
    spawn: spawnMock,
    execFile: execFileMock,
  };
});

import { buildFfmpegCommand, buildTwoPassArgsFromSinglePass } from '../electron/ffmpeg/commandBuilder';
import { JobQueueManager } from '../electron/ffmpeg/runner';
import { validateOperationConfig } from '../electron/security/ipcValidator';
import { applyRecipeToConfig, createDefaultOperationConfig, findRecipeById } from '../shared/recipes';
import type { AppSettings, FfmpegEnvironment, ProgressUpdate, QueueJob } from '../shared/types';

const tempDirs: string[] = [];

function makeTempDir(prefix = 'mf-r10a-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  spawnMock.mockReset();
  execFileMock.mockReset();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors in Windows temp dirs
    }
  }
});

describe('commandBuilder & ipcValidator — R10.2 Target-Size & Two-Pass', () => {
  it('builds PowerShell and Bash two-pass previews for compress-target-size recipe', () => {
    const recipe = findRecipeById('compress-target-size')!;
    expect(recipe).toBeDefined();

    const base = createDefaultOperationConfig('C:\\Media\\my clip.mp4', false);
    const config = applyRecipeToConfig(base, recipe);
    config.video.targetBitrateKbps = 1200;
    config.video.twoPass = true;
    config.compression = {
      targetSizeValue: 15,
      targetSizeUnit: 'MB',
      targetSizeBytes: 15 * 1024 * 1024,
      containerOverheadPercent: 1.5,
    };

    const psBuilt = buildFfmpegCommand(config, { shellSyntax: 'powershell' });
    expect(psBuilt.valid).toBe(true);
    expect(psBuilt.args[0]).toBe('-n');
    expect(psBuilt.args).toContain('-b:v');
    expect(psBuilt.args).toContain('1200k');
    expect(psBuilt.args).not.toContain('-crf');
    expect(psBuilt.twoPass?.enabled).toBe(true);
    expect(psBuilt.twoPass?.pass1Args).toContain('-pass');
    expect(psBuilt.twoPass?.pass1Args).toContain('1');
    expect(psBuilt.twoPass?.pass1Args).toContain('-an');
    expect(psBuilt.twoPass?.pass1Args).toContain('NUL');
    expect(psBuilt.twoPass?.pass2Args[0]).toBe('-n');
    expect(psBuilt.twoPass?.pass2Args).toContain('2');
    expect(psBuilt.twoPass?.combinedCommandLine).toContain('; ');

    const bashBuilt = buildFfmpegCommand(config, { shellSyntax: 'bash' });
    expect(bashBuilt.valid).toBe(true);
    expect(bashBuilt.twoPass?.pass1Args).toContain('/dev/null');
    expect(bashBuilt.twoPass?.combinedCommandLine).toContain(' && ');
  });

  it('rejects invalid two-pass and target-bitrate combinations in commandBuilder', () => {
    const copyConfig = createDefaultOperationConfig('C:\\Media\\demo.mp4', false);
    copyConfig.video.codec = 'copy';
    copyConfig.video.targetBitrateKbps = 1000;
    const builtCopy = buildFfmpegCommand(copyConfig);
    expect(builtCopy.valid).toBe(false);
    expect(builtCopy.warnings.some((w) => w.code === 'TARGET_BITRATE_WITH_COPY')).toBe(true);

    const noBitrateTwoPass = createDefaultOperationConfig('C:\\Media\\demo.mp4', false);
    noBitrateTwoPass.video.twoPass = true;
    const builtNoBr = buildFfmpegCommand(noBitrateTwoPass);
    expect(builtNoBr.valid).toBe(false);
    expect(builtNoBr.warnings.some((w) => w.code === 'TWO_PASS_REQUIRES_BITRATE')).toBe(true);

    const hwTwoPass = createDefaultOperationConfig('C:\\Media\\demo.mp4', false);
    hwTwoPass.video.codec = 'h264_nvenc';
    hwTwoPass.video.targetBitrateKbps = 1500;
    hwTwoPass.video.twoPass = true;
    const builtHw = buildFfmpegCommand(hwTwoPass);
    expect(builtHw.valid).toBe(false);
    expect(builtHw.warnings.some((w) => w.code === 'TWO_PASS_UNSUPPORTED_CODEC')).toBe(true);
  });

  it('validates targetBitrateKbps, twoPass, and compression fields at the IPC boundary', () => {
    const valid = createDefaultOperationConfig('C:\\Media\\demo.mp4', false);
    valid.recipeId = 'compress-target-size';
    valid.video.targetBitrateKbps = 1400;
    valid.video.twoPass = true;
    valid.compression = {
      targetSizeValue: 20,
      targetSizeUnit: 'MB',
      targetSizeBytes: 20 * 1024 * 1024,
      containerOverheadPercent: 1.5,
    };

    const validated = validateOperationConfig(valid);
    expect(validated.video.targetBitrateKbps).toBe(1400);
    expect(validated.video.twoPass).toBe(true);
    expect(validated.compression?.targetSizeBytes).toBe(20 * 1024 * 1024);

    const badBitrate = structuredClone(valid);
    badBitrate.video.targetBitrateKbps = 10; // below 50
    expect(() => validateOperationConfig(badBitrate)).toThrow();

    const badCompression = structuredClone(valid);
    badCompression.compression!.targetSizeValue = Number.NaN;
    expect(() => validateOperationConfig(badCompression)).toThrow();
  });

  it('builds pass1 and pass2 args with unique passlogfile prefix without mutating -n on pass2', () => {
    const cfg = createDefaultOperationConfig('C:\\Media\\clip.mp4', false);
    cfg.video.codec = 'libx264';
    cfg.video.crf = undefined;
    cfg.video.targetBitrateKbps = 800;
    cfg.video.twoPass = true;
    cfg.fastStart = true;

    const built = buildFfmpegCommand(cfg);
    const p1 = buildTwoPassArgsFromSinglePass(built.args, {
      pass: 1,
      passLogPrefix: 'C:\\Temp\\job-123\\ffmpeg2pass',
      nullSink: 'NUL',
    });
    const p2 = buildTwoPassArgsFromSinglePass(built.args, {
      pass: 2,
      passLogPrefix: 'C:\\Temp\\job-123\\ffmpeg2pass',
    });

    expect(p1.args[0]).toBe('-y');
    expect(p1.args).toContain('-passlogfile');
    expect(p1.args).toContain('C:\\Temp\\job-123\\ffmpeg2pass');
    expect(p1.args).not.toContain('+faststart');
    expect(p2.args[0]).toBe('-n');
    expect(p2.args).toContain('-pass');
    expect(p2.args).toContain('2');
    expect(p2.args[p2.args.length - 1]).toBe(built.outputPath);
  });
});

function createMockChild(): ChildProcess & {
  stdout: EventEmitter;
  stderr: EventEmitter;
  kill: ReturnType<typeof vi.fn>;
} {
  const child = new EventEmitter() as unknown as ChildProcess & {
    stdout: EventEmitter;
    stderr: EventEmitter;
    kill: ReturnType<typeof vi.fn>;
  };
  (child as unknown as { stdout: unknown }).stdout = Object.assign(new EventEmitter(), {
    setEncoding: () => {},
  });
  (child as unknown as { stderr: unknown }).stderr = Object.assign(new EventEmitter(), {
    setEncoding: () => {},
  });
  Object.defineProperty(child, 'exitCode', { value: null, writable: true, configurable: true });
  Object.defineProperty(child, 'signalCode', { value: null, writable: true, configurable: true });
  (child as unknown as { kill: unknown }).kill = vi.fn();
  return child;
}

describe('JobQueueManager — Two-Pass Execution, Cleanup & Target-Size Verification', () => {
  it('executes Pass 1 then Pass 2, cleans up pass-log temp dir, and verifies targetAchieved=true/false', async () => {
    const workDir = makeTempDir('mf-twopass-');
    const inputPath = path.join(workDir, 'input.mp4');
    fs.writeFileSync(inputPath, Buffer.alloc(1024 * 1024, 1));

    const invocations: string[][] = [];
    let nextOutputSize = 400_000;

    spawnMock.mockImplementation((_exe: string, args: string[]) => {
      invocations.push(args);
      const child = createMockChild();

      queueMicrotask(() => {
        const passIdx = args.indexOf('-pass');
        const passNum = passIdx >= 0 ? args[passIdx + 1] : null;
        const logPrefixIdx = args.indexOf('-passlogfile');
        const logPrefix = logPrefixIdx >= 0 ? args[logPrefixIdx + 1] : null;

        if (passNum === '1' && logPrefix) {
          fs.writeFileSync(`${logPrefix}-0.log`, 'pass1-stats', 'utf8');
        } else if (passNum === '2') {
          const outPath = args[args.length - 1];
          fs.writeFileSync(outPath, Buffer.alloc(nextOutputSize, 2));
        }

        child.stdout.emit('data', 'out_time_us=5000000\nprogress=end\n');
        Object.defineProperty(child, 'exitCode', { value: 0, configurable: true });
        child.emit('close', 0);
      });

      return child;
    });

    execFileMock.mockImplementation(
      (
        _exe: string,
        args: string[],
        _opts: unknown,
        cb: (err: Error | null, res: { stdout: string; stderr: string }) => void
      ) => {
        const target = args[args.length - 1];
        const stat = fs.statSync(target);
        cb(null, {
          stdout: JSON.stringify({
            format: {
              filename: target,
              format_name: 'mp4',
              duration: '10.0',
              size: String(stat.size),
              bit_rate: '320000',
              nb_streams: 2,
            },
            streams: [
              { index: 0, codec_type: 'video', codec_name: 'h264', width: 1280, height: 720, pix_fmt: 'yuv420p' },
              { index: 1, codec_type: 'audio', codec_name: 'aac', sample_rate: '48000', channels: 2 },
            ],
          }),
          stderr: '',
        });
      }
    );

    const env: FfmpegEnvironment = {
      ffmpeg: { available: true, path: 'C:\\ffmpeg\\bin\\ffmpeg.exe', version: '7.0', source: 'configured' },
      ffprobe: { available: true, path: 'C:\\ffmpeg\\bin\\ffprobe.exe', version: '7.0', source: 'configured' },
      ffplay: { available: false, path: null, version: null, source: 'missing' },
      encoders: [],
      hardwareEncoders: { nvenc: false, qsv: false, amf: false },
      checkedAt: new Date().toISOString(),
    };

    const settings: AppSettings = {
      ffmpegPath: env.ffmpeg.path!,
      ffprobePath: env.ffprobe.path!,
      ffplayPath: '',
      defaultOutputDir: workDir,
      defaultOutputSuffix: '_compressed',
      shellSyntax: 'powershell',
      overwriteByDefault: false,
    };

    const progressEvents: ProgressUpdate[] = [];
    let latestJobs: QueueJob[] = [];

    const queue = new JobQueueManager({
      getEnvironment: async () => env,
      getSettings: () => settings,
      onQueueUpdated: (jobs) => {
        latestJobs = jobs;
      },
      onJobProgress: (p) => progressEvents.push(p),
      onJobLog: () => {},
    });

    const cfg = createDefaultOperationConfig(inputPath, false);
    cfg.recipeId = 'compress-target-size';
    cfg.video.codec = 'libx264';
    cfg.video.crf = undefined;
    cfg.video.targetBitrateKbps = 300;
    cfg.video.twoPass = true;
    cfg.compression = {
      targetSizeValue: 0.5,
      targetSizeUnit: 'MB',
      targetSizeBytes: 500_000,
      containerOverheadPercent: 1.5,
    };

    await queue.enqueue([{ label: 'Target 500KB', config: cfg }]);
    await queue.startQueue();

    expect(latestJobs).toHaveLength(1);
    const job1 = latestJobs[0];
    expect(job1.status).toBe('completed');
    expect(job1.verification?.verified).toBe(true);
    expect(job1.verification?.outputSizeBytes).toBe(400_000);
    expect(job1.verification?.targetSizeBytes).toBe(500_000);
    expect(job1.verification?.targetAchieved).toBe(true);
    expect(job1.verification?.targetDeltaBytes).toBe(-100_000);

    expect(invocations).toHaveLength(2);
    const pass1LogPrefix = invocations[0][invocations[0].indexOf('-passlogfile') + 1];
    expect(pass1LogPrefix).toContain('mediaforge-passlog-');
    expect(fs.existsSync(path.dirname(pass1LogPrefix))).toBe(false);

    expect(progressEvents.some((p) => p.pass === 1 && p.totalPasses === 2)).toBe(true);
    expect(progressEvents.some((p) => p.pass === 2 && p.totalPasses === 2)).toBe(true);

    // Target missed (> targetSizeBytes)
    nextOutputSize = 650_000;
    await queue.enqueue([{ label: 'Target Missed', config: cfg }]);
    await queue.startQueue();
    const job2 = latestJobs[1];
    expect(job2.status).toBe('completed');
    expect(job2.verification?.outputSizeBytes).toBe(650_000);
    expect(job2.verification?.targetAchieved).toBe(false);
    expect(job2.verification?.targetDeltaBytes).toBe(150_000);
    expect(job2.outputPath).not.toBe(job1.outputPath);
  });

  it('cleans up pass-log temp dir on cancellation without deleting pre-existing files', async () => {
    const workDir = makeTempDir('mf-cancel-');
    const inputPath = path.join(workDir, 'input.mp4');
    const preExistingOut = path.join(workDir, 'existing.mp4');
    fs.writeFileSync(inputPath, 'input-bytes', 'utf8');
    fs.writeFileSync(preExistingOut, 'precious-existing-content', 'utf8');

    let createdPassLogDir = '';

    spawnMock.mockImplementation((_exe: string, args: string[]) => {
      const child = createMockChild();
      const idx = args.indexOf('-passlogfile');
      if (idx >= 0) {
        createdPassLogDir = path.dirname(args[idx + 1]);
        fs.writeFileSync(`${args[idx + 1]}-0.log`, 'temp-log', 'utf8');
      }
      child.kill.mockImplementation(() => {
        Object.defineProperty(child, 'exitCode', { value: 1, configurable: true });
        child.emit('close', 1);
      });
      return child;
    });

    const env: FfmpegEnvironment = {
      ffmpeg: { available: true, path: 'C:\\ffmpeg\\bin\\ffmpeg.exe', version: '7.0', source: 'configured' },
      ffprobe: { available: false, path: null, version: null, source: 'missing' },
      ffplay: { available: false, path: null, version: null, source: 'missing' },
      encoders: [],
      hardwareEncoders: { nvenc: false, qsv: false, amf: false },
      checkedAt: new Date().toISOString(),
    };

    const settings: AppSettings = {
      ffmpegPath: env.ffmpeg.path!,
      ffprobePath: '',
      ffplayPath: '',
      defaultOutputDir: workDir,
      defaultOutputSuffix: '_compressed',
      shellSyntax: 'powershell',
      overwriteByDefault: false,
    };

    let latestJobs: QueueJob[] = [];
    const queue = new JobQueueManager({
      getEnvironment: async () => env,
      getSettings: () => settings,
      onQueueUpdated: (jobs) => {
        latestJobs = jobs;
      },
      onJobProgress: () => {},
      onJobLog: () => {},
    });

    const cfg = createDefaultOperationConfig(inputPath, false);
    cfg.video.codec = 'libx264';
    cfg.video.crf = undefined;
    cfg.video.targetBitrateKbps = 500;
    cfg.video.twoPass = true;

    const [enqueued] = await queue.enqueue([{ label: 'Cancel Two-Pass', config: cfg }]);
    const runPromise = queue.startQueue();

    await new Promise((r) => setTimeout(r, 20));
    expect(createdPassLogDir).not.toBe('');
    expect(fs.existsSync(createdPassLogDir)).toBe(true);

    expect(queue.cancelJob(enqueued.id)).toBe(true);
    await runPromise;

    expect(latestJobs[0].status).toBe('cancelled');
    expect(fs.existsSync(createdPassLogDir)).toBe(false);
    expect(fs.readFileSync(preExistingOut, 'utf8')).toBe('precious-existing-content');
    // Pass 2 must never have been spawned
    expect(spawnMock).toHaveBeenCalledTimes(1);
  });
});
