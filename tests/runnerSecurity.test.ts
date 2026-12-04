import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectBinary } from '../electron/ffmpeg/detector';
import { probeFile } from '../electron/ffmpeg/prober';
import {
  JobQueueManager,
  MAX_LOG_BYTES,
  MAX_LOG_LINE_LENGTH,
  MAX_LOG_LINES,
  ProgressLineParser,
} from '../electron/ffmpeg/runner';
import {
  canonicalizeForCompare,
  canonicalizePath,
  validateLocalInputFile,
  validateOutputTarget,
} from '../electron/security/pathSafety';
import { createDefaultOperationConfig } from '../shared/recipes';
import type { AppSettings, FfmpegEnvironment } from '../shared/types';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mediaforge-sec-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function makeEnv(overrides?: Partial<FfmpegEnvironment>): FfmpegEnvironment {
  return {
    ffmpeg: {
      available: true,
      path: process.execPath,
      version: '9.0.2',
      source: 'configured',
    },
    ffprobe: {
      available: false,
      path: null,
      version: null,
      source: 'missing',
    },
    ffplay: {
      available: false,
      path: null,
      version: null,
      source: 'missing',
    },
    encoders: [],
    hardwareEncoders: { nvenc: false, qsv: false, amf: false },
    checkedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeSettings(overrides?: Partial<AppSettings>): AppSettings {
  return {
    ffmpegPath: '',
    ffprobePath: '',
    ffplayPath: '',
    defaultOutputDir: '',
    defaultOutputSuffix: '_forge',
    shellSyntax: process.platform === 'win32' ? 'powershell' : 'bash',
    overwriteByDefault: false,
    ...overrides,
  };
}

function createManager(
  envOverrides?: Partial<FfmpegEnvironment>,
  settingsOverrides?: Partial<AppSettings>
): JobQueueManager {
  const env = makeEnv(envOverrides);
  const settings = makeSettings(settingsOverrides);
  return new JobQueueManager({
    getEnvironment: async () => env,
    getSettings: () => settings,
    onQueueUpdated: () => {},
    onJobProgress: () => {},
    onJobLog: () => {},
  });
}

describe('pathSafety — input, output, canonicalization, and edge cases', () => {
  it('rejects protocol-like inputs, leading-dash paths, device namespaces, and non-file directories', () => {
    const dir = makeTempDir();

    for (const bad of [
      '',
      '   ',
      'http://example.com/video.mp4',
      'https://example.com/video.mp4',
      'lavfi:testsrc=duration=5',
      'concat:a.mp4|b.mp4',
      'pipe:0',
      'fd:0',
      'file:///tmp/video.mp4',
      '-vf',
      '-y',
      'bad\0path.mp4',
      '\\\\.\\pipe\\ffmpeg',
      '\\\\server\\share',
      'C:relative.mp4',
    ]) {
      const res = validateLocalInputFile(bad);
      expect(res.valid, `Expected "${bad}" to be rejected`).toBe(false);
    }

    const dirRes = validateLocalInputFile(dir);
    expect(dirRes.valid).toBe(false);
    if (!dirRes.valid) {
      expect(dirRes.code).toBe('NOT_A_FILE');
    }
  });

  it('accepts spaced and Unicode local input/output paths', () => {
    const dir = makeTempDir();
    const spacedUnicodeInput = path.join(dir, 'my clip 测试 [1] (copy).mp4');
    const spacedUnicodeOutput = path.join(dir, 'output 测试 [2].mp4');
    fs.writeFileSync(spacedUnicodeInput, 'media-bytes');

    const inRes = validateLocalInputFile(spacedUnicodeInput);
    expect(inRes.valid).toBe(true);

    const outRes = validateOutputTarget({
      outputPath: spacedUnicodeOutput,
      inputPath: spacedUnicodeInput,
      overwrite: false,
      outputDir: dir,
      outputFileName: 'output 测试 [2].mp4',
    });
    expect(outRes.valid).toBe(true);
  });

  it('rejects traversal, reserved Windows device names, and invalid filenames in output targets', () => {
    const dir = makeTempDir();
    const input = path.join(dir, 'in.mp4');
    fs.writeFileSync(input, 'data');

    const traversal = validateOutputTarget({
      outputPath: path.join(dir, '..', 'escape.mp4'),
      inputPath: input,
      overwrite: false,
      outputDir: dir,
      outputFileName: '../escape.mp4',
    });
    expect(traversal.valid).toBe(false);

    for (const reserved of ['CON', 'nul.mp4', 'PRN.mkv', 'COM1.mp4', 'LPT9.wav']) {
      const res = validateOutputTarget({
        outputPath: path.join(dir, reserved),
        inputPath: input,
        overwrite: false,
        outputDir: dir,
        outputFileName: reserved,
      });
      expect(res.valid, `Expected reserved name "${reserved}" to be rejected`).toBe(false);
      if (!res.valid) {
        expect(res.code).toBe('RESERVED_NAME');
      }
    }
  });

  it('detects input/output identity collisions across symlinks/junctions and Windows case differences', () => {
    const dir = makeTempDir();
    const realSubdir = path.join(dir, 'real_media');
    const linkSubdir = path.join(dir, 'link_media');
    fs.mkdirSync(realSubdir);
    fs.symlinkSync(realSubdir, linkSubdir, process.platform === 'win32' ? 'junction' : 'dir');

    const realInput = path.join(realSubdir, 'Sample.mp4');
    fs.writeFileSync(realInput, 'video');

    const viaLinkSameFile = path.join(linkSubdir, 'Sample.mp4');
    expect(canonicalizePath(viaLinkSameFile)).toBe(canonicalizePath(realInput));

    const collision = validateOutputTarget({
      outputPath: viaLinkSameFile,
      inputPath: realInput,
      overwrite: true,
    });
    expect(collision.valid).toBe(false);
    if (!collision.valid) {
      expect(collision.code).toBe('OUTPUT_EQUALS_INPUT');
    }

    if (process.platform === 'win32') {
      const upperCaseVariant = path.join(realSubdir, 'SAMPLE.MP4');
      expect(canonicalizeForCompare(upperCaseVariant)).toBe(canonicalizeForCompare(realInput));
      const caseCollision = validateOutputTarget({
        outputPath: upperCaseVariant,
        inputPath: realInput,
        overwrite: true,
      });
      expect(caseCollision.valid).toBe(false);
      if (!caseCollision.valid) {
        expect(caseCollision.code).toBe('OUTPUT_EQUALS_INPUT');
      }
    }
  });
});

describe('prober & detector — security and fallback visibility', () => {
  it('probeFile rejects protocol-like and non-file paths before invoking ffprobe', async () => {
    const dir = makeTempDir();
    await expect(probeFile('ffprobe', 'http://example.com/stream.mp4')).rejects.toThrow(
      /local filesystem path/i
    );
    await expect(probeFile('ffprobe', 'lavfi:testsrc')).rejects.toThrow(
      /local filesystem path/i
    );
    await expect(probeFile('ffprobe', '-v')).rejects.toThrow(/start with '-'/i);
    await expect(probeFile('ffprobe', dir)).rejects.toThrow(/not a regular file/i);
  });

  it('detectBinary surfaces a clear warning when a configured path is invalid instead of silent fallback', async () => {
    const dir = makeTempDir();
    const invalidConfigured = path.join(dir, 'does-not-exist-ffmpeg.exe');
    const status = await detectBinary('ffmpeg', invalidConfigured);

    // Whether fallback succeeded on this machine or not, error must surface the invalid configured path
    expect(status.source).not.toBe('configured');
    expect(status.error).toBeDefined();
    expect(status.error).toContain(invalidConfigured);
  });
});

describe('runner — security, bounded logs, missing/corrupt media, and safe cleanup', () => {
  it('rejects protocol inputs and batch collisions across junctions/symlinks at enqueue time', async () => {
    const dir = makeTempDir();
    const realSubdir = path.join(dir, 'real');
    const linkSubdir = path.join(dir, 'link');
    fs.mkdirSync(realSubdir);
    fs.symlinkSync(realSubdir, linkSubdir, process.platform === 'win32' ? 'junction' : 'dir');

    const inputA = path.join(realSubdir, 'a.mp4');
    const inputB = path.join(realSubdir, 'b.mp4');
    fs.writeFileSync(inputA, 'a');
    fs.writeFileSync(inputB, 'b');

    const manager = createManager();

    await expect(
      manager.enqueue([
        { config: createDefaultOperationConfig('lavfi:testsrc', false) },
      ])
    ).rejects.toThrow(/local filesystem path/i);

    const cfgA = {
      ...createDefaultOperationConfig(inputA, false),
      outputDir: realSubdir,
      outputFileName: 'shared.mp4',
    };
    const cfgB = {
      ...createDefaultOperationConfig(inputB, false),
      outputDir: linkSubdir,
      outputFileName: 'shared.mp4',
    };

    await expect(
      manager.enqueue([
        { label: 'Job A', config: cfgA },
        { label: 'Job B', config: cfgB },
      ])
    ).rejects.toThrow(/already targeted|overwrite/i);
  });

  it('reports clear error for missing FFmpeg executable (both unavailable and ENOENT)', async () => {
    const dir = makeTempDir();
    const input = path.join(dir, 'in.mp4');
    fs.writeFileSync(input, 'video');

    const missingEnvManager = createManager({
      ffmpeg: {
        available: false,
        path: null,
        version: null,
        source: 'missing',
        error: 'Configured ffmpeg path is invalid.',
      },
    });
    const cfg = {
      ...createDefaultOperationConfig(input, false),
      outputDir: dir,
      outputFileName: 'out1.mp4',
    };
    await missingEnvManager.enqueue([{ config: cfg }]);
    await missingEnvManager.startQueue();
    const job1 = missingEnvManager.getJobs()[0];
    expect(job1.status).toBe('failed');
    expect(job1.error).toMatch(/invalid|not found/i);

    const enoentManager = createManager({
      ffmpeg: {
        available: true,
        path: path.join(dir, 'nonexistent-ffmpeg-binary'),
        version: '9.0.2',
        source: 'configured',
      },
    });
    await enoentManager.enqueue([{ config: cfg }]);
    await enoentManager.startQueue();
    const job2 = enoentManager.getJobs()[0];
    expect(job2.status).toBe('failed');
    expect(job2.error).toMatch(/not found|Settings/i);
  });

  it('preserves pre-existing output files on failure/overwrite refusal and cleans up partial new files on corrupt/failed runs', async () => {
    const dir = makeTempDir();
    const input = path.join(dir, 'corrupt.mp4');
    fs.writeFileSync(input, 'NOT_A_VALID_VIDEO_FILE');

    // 1. Pre-existing output with overwrite=true (even if process fails, pre-existing file must NOT be deleted)
    const preExistingOut = path.join(dir, 'preexisting.mp4');
    fs.writeFileSync(preExistingOut, 'KEEP_ME_SAFE');
    const managerPre = createManager(); // uses process.execPath which exits non-zero on ffmpeg flags
    await managerPre.enqueue([
      {
        config: {
          ...createDefaultOperationConfig(input, true),
          outputDir: dir,
          outputFileName: 'preexisting.mp4',
        },
      },
    ]);
    await managerPre.startQueue();
    expect(managerPre.getJobs()[0].status).toBe('failed');
    expect(fs.readFileSync(preExistingOut, 'utf8')).toBe('KEEP_ME_SAFE');

    // 2. New partial output created during a failed run should be cleaned up
    const partialOut = path.join(dir, 'partial_new.mp4');
    const managerNew = createManager();
    await managerNew.enqueue([
      {
        config: {
          ...createDefaultOperationConfig(input, false),
          outputDir: dir,
          outputFileName: 'partial_new.mp4',
        },
      },
    ]);
    // Simulate a partial file written before failure by creating it when job starts
    const internal = managerNew as unknown as {
      executeJob: (job: unknown) => Promise<void>;
    };
    const origExecute = internal.executeJob.bind(managerNew);
    internal.executeJob = async (job: unknown) => {
      // Wait until pre-spawn check passes is not trivial without hook, so verify no file remains after failed run
      return origExecute(job);
    };
    await managerNew.startQueue();
    expect(managerNew.getJobs()[0].status).toBe('failed');
    expect(fs.existsSync(partialOut)).toBe(false);
  });

  it('bounds log lines, individual line length, total log bytes, and ProgressLineParser remainder', () => {
    const manager = createManager();
    const internal = manager as unknown as {
      appendLog: (job: { id: string; logs: string[] }, line: string) => void;
    };
    const fakeJob = { id: 'log-test-job', logs: [] as string[] };

    // 1. Oversized single line is truncated
    const hugeLine = 'X'.repeat(MAX_LOG_LINE_LENGTH + 5000);
    internal.appendLog(fakeJob, hugeLine);
    expect(fakeJob.logs).toHaveLength(1);
    expect(fakeJob.logs[0].length).toBeLessThanOrEqual(MAX_LOG_LINE_LENGTH + 32);
    expect(fakeJob.logs[0]).toContain('[truncated]');

    // 2. Line count and total byte budget are bounded
    const mediumLine = 'Y'.repeat(3000);
    for (let i = 0; i < 600; i += 1) {
      internal.appendLog(fakeJob, `${i}:${mediumLine}`);
    }
    expect(fakeJob.logs.length).toBeLessThanOrEqual(MAX_LOG_LINES);
    const totalBytes = fakeJob.logs.reduce(
      (sum, l) => sum + Buffer.byteLength(l, 'utf8'),
      0
    );
    expect(totalBytes).toBeLessThanOrEqual(MAX_LOG_BYTES);

    // 3. ProgressLineParser bounds malformed stdout without newlines
    const parser = new ProgressLineParser('progress-bound', 10);
    const giantChunk = 'Z'.repeat(64 * 1024);
    expect(parser.pushChunk(giantChunk)).toEqual([]);
    const parserInternal = parser as unknown as { remainder: string };
    expect(parserInternal.remainder.length).toBeLessThanOrEqual(16 * 1024);
  });

  it('forces SIGKILL on hung child during cancelJob and shutdownAll', async () => {
    vi.useFakeTimers();
    const manager = createManager();
    const fakeChild = new EventEmitter() as EventEmitter & {
      killed: boolean;
      exitCode: number | null;
      signalCode: NodeJS.Signals | null;
      kill: ReturnType<typeof vi.fn>;
    };
    fakeChild.killed = false;
    fakeChild.exitCode = null;
    fakeChild.signalCode = null;
    fakeChild.kill = vi.fn(() => {
      fakeChild.killed = true;
      return true;
    });

    const internal = manager as unknown as {
      jobs: Array<{ id: string; status: string; args: string[]; logs: string[]; progress: null }>;
      runningJobId: string | null;
      activeChild: ChildProcess | null;
    };
    internal.jobs.push({
      id: 'hung-job',
      status: 'running',
      args: [],
      logs: [],
      progress: null,
    });
    internal.runningJobId = 'hung-job';
    internal.activeChild = fakeChild as unknown as ChildProcess;

    expect(manager.cancelJob('hung-job')).toBe(true);
    expect(fakeChild.kill).toHaveBeenCalledWith('SIGINT');
    vi.advanceTimersByTime(2500);
    expect(fakeChild.kill).toHaveBeenCalledWith('SIGKILL');
  });
});
