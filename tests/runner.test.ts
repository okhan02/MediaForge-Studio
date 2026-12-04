import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseFrameRate, parseFfprobeJson } from '../electron/ffmpeg/prober';
import {
  computeExpectedOutputDurationSec,
  JobQueueManager,
  parseProgressBlock,
  ProgressLineParser,
} from '../electron/ffmpeg/runner';
import { createDefaultOperationConfig } from '../shared/recipes';
import type { AppSettings, FfmpegEnvironment } from '../shared/types';

describe('runner — parseProgressBlock', () => {
  it('parses out_time_us and out_time_ms (both as microseconds), whitespace-padded speed, percent, and ETA', () => {
    const blockWithUs = [
      'frame=90',
      'fps=60.5',
      'bitrate=1250.4kbits/s',
      'total_size=524288',
      'out_time_us=3000000',
      'out_time_ms=3000000',
      'out_time=00:00:03.000000',
      'speed= 104x',
      'progress=continue',
    ];

    const p1 = parseProgressBlock(blockWithUs, 'job-1', 10);
    expect(p1).not.toBeNull();
    expect(p1?.jobId).toBe('job-1');
    expect(p1?.frame).toBe(90);
    expect(p1?.fps).toBe(60.5);
    expect(p1?.bitrate).toBe('1250.4kbits/s');
    expect(p1?.totalSizeBytes).toBe(524288);
    expect(p1?.outTimeUs).toBe(3_000_000);
    expect(p1?.outTimeSec).toBe(3);
    expect(p1?.speed).toBe(104);
    expect(p1?.speedText).toBe('104x');
    expect(p1?.percent).toBe(30);
    expect(p1?.etaSec).toBe(0.1);
    expect(p1?.state).toBe('continue');

    // out_time_ms fallback (microseconds, NOT milliseconds)
    const blockWithMsOnly = [
      'out_time_ms=5000000',
      'speed= 2.0x',
      'progress=continue',
    ];
    const p2 = parseProgressBlock(blockWithMsOnly, 'job-2', 10);
    expect(p2?.outTimeUs).toBe(5_000_000);
    expect(p2?.outTimeSec).toBe(5);
    expect(p2?.percent).toBe(50);
    expect(p2?.etaSec).toBe(2.5);
  });

  it('falls back to out_time HH:MM:SS.ffffff when numeric fields are absent or N/A', () => {
    const block = [
      'frame=N/A',
      'fps=N/A',
      'bitrate=N/A',
      'total_size=N/A',
      'out_time_us=N/A',
      'out_time_ms=N/A',
      'out_time=00:00:04.500000',
      'speed=N/A',
      'progress=continue',
    ];

    const parsed = parseProgressBlock(block, 'job-3', 9);
    expect(parsed).not.toBeNull();
    expect(parsed?.frame).toBeUndefined();
    expect(parsed?.fps).toBeUndefined();
    expect(parsed?.bitrate).toBeUndefined();
    expect(parsed?.totalSizeBytes).toBeUndefined();
    expect(parsed?.speed).toBeUndefined();
    expect(parsed?.speedText).toBeUndefined();
    expect(parsed?.etaSec).toBeUndefined();
    expect(parsed?.outTimeUs).toBe(4_500_000);
    expect(parsed?.outTimeSec).toBe(4.5);
    expect(parsed?.percent).toBe(50);
  });

  it('reports 100% and clears ETA when progress=end', () => {
    const block = [
      'out_time_us=9800000',
      'speed= 4.0x',
      'progress=end',
    ];

    const parsed = parseProgressBlock(block, 'job-4', 10);
    expect(parsed?.state).toBe('end');
    expect(parsed?.percent).toBe(100);
    expect(parsed?.etaSec).toBeUndefined();
  });

  it('returns null for empty or incomplete blocks without progress=', () => {
    expect(parseProgressBlock([], 'job-5', 10)).toBeNull();
    expect(parseProgressBlock(['frame=10', 'fps=30'], 'job-5', 10)).toBeNull();
  });
});

describe('runner — ProgressLineParser', () => {
  it('handles partial and chunked stdout lines including CRLF splits', () => {
    const parser = new ProgressLineParser('job-stream', 10);

    expect(parser.pushChunk('frame=30\r\nfps=30.0\r\nout_time_')).toEqual([]);
    const firstBatch = parser.pushChunk('us=2000000\r\nspeed= 2.0x\r\nprogress=continue\r\nframe=60\n');
    expect(firstBatch).toHaveLength(1);
    expect(firstBatch[0].frame).toBe(30);
    expect(firstBatch[0].outTimeSec).toBe(2);
    expect(firstBatch[0].percent).toBe(20);
    expect(firstBatch[0].etaSec).toBe(4);

    // Second block split before progress=end without trailing newline, flushed via flush()
    expect(parser.pushChunk('out_time_us=10000000\nprogress=end')).toEqual([]);
    const flushed = parser.flush();
    expect(flushed).toHaveLength(1);
    expect(flushed[0].state).toBe('end');
    expect(flushed[0].percent).toBe(100);
  });
});

describe('runner — computeExpectedOutputDurationSec', () => {
  it('adjusts duration for trim bounds and speedFactor', () => {
    const base = createDefaultOperationConfig('C:\\Media\\in.mp4', false);
    expect(computeExpectedOutputDurationSec(30, base)).toBe(30);

    const trimmed = {
      ...base,
      trim: { enabled: true, start: '00:00:05', end: '00:00:20', accurate: true },
    };
    expect(computeExpectedOutputDurationSec(30, trimmed)).toBe(15);

    const trimmedAndSpedUp = {
      ...trimmed,
      video: { ...base.video, speedFactor: 2 },
    };
    expect(computeExpectedOutputDurationSec(30, trimmedAndSpedUp)).toBe(7.5);

    const audioOnlySlow = {
      ...base,
      video: { ...base.video, codec: 'none' as const },
      audio: { ...base.audio, speedFactor: 0.5 },
    };
    expect(computeExpectedOutputDurationSec(12, audioOnlySlow)).toBe(24);
  });
});

describe('prober — parseFfprobeJson & parseFrameRate', () => {
  it('parses string numbers, splits video/audio/subtitle streams, and handles 0/0 frame rates', () => {
    const rawJson = JSON.stringify({
      format: {
        filename: 'C:\\Media\\sample.mkv',
        format_name: 'matroska,webm',
        format_long_name: 'Matroska / WebM',
        duration: '12.345',
        size: '2048000',
        bit_rate: '1327177',
        nb_streams: 3,
      },
      streams: [
        {
          index: 0,
          codec_type: 'video',
          codec_name: 'h264',
          width: 1920,
          height: 1080,
          pix_fmt: 'yuv420p',
          avg_frame_rate: '30000/1001',
          r_frame_rate: '30/1',
          disposition: { default: 1 },
        },
        {
          index: 1,
          codec_type: 'audio',
          codec_name: 'aac',
          sample_rate: '48000',
          channels: 2,
          channel_layout: 'stereo',
          bit_rate: '192000',
          tags: { language: 'eng', title: 'Stereo' },
          disposition: { default: 1 },
        },
        {
          index: 2,
          codec_type: 'subtitle',
          codec_name: 'subrip',
          avg_frame_rate: '0/0',
          r_frame_rate: '0/0',
          tags: { language: 'spa' },
          disposition: { default: 0 },
        },
      ],
    });

    const parsed = parseFfprobeJson(
      rawJson,
      'C:\\Media\\sample.mkv',
      2048000,
      '"ffprobe" -v error -show_format -show_streams -of json C:\\Media\\sample.mkv'
    );

    expect(parsed.fileName).toBe('sample.mkv');
    expect(parsed.format.durationSec).toBe(12.345);
    expect(parsed.format.sizeBytes).toBe(2048000);
    expect(parsed.videoStreams).toHaveLength(1);
    expect(parsed.videoStreams[0].fps).toBe(29.97);
    expect(parsed.videoStreams[0].isDefault).toBe(true);
    expect(parsed.audioStreams).toHaveLength(1);
    expect(parsed.audioStreams[0].sampleRate).toBe(48000);
    expect(parsed.audioStreams[0].language).toBe('eng');
    expect(parsed.audioStreams[0].title).toBe('Stereo');
    expect(parsed.subtitleStreams).toHaveLength(1);
    expect(parsed.subtitleStreams[0].fps).toBeUndefined();
    expect(parsed.subtitleStreams[0].isDefault).toBe(false);

    expect(parseFrameRate('0/0')).toBeUndefined();
    expect(parseFrameRate('N/A')).toBeUndefined();
    expect(parseFrameRate('24/1')).toBe(24);
  });

  it('extracts fileName consistently for both POSIX and Windows paths on any host OS', () => {
    const posixParsed = parseFfprobeJson(
      JSON.stringify({ format: {}, streams: [] }),
      '/home/user/media/clip.mp4',
      1024,
      'ffprobe -of json /home/user/media/clip.mp4'
    );
    expect(posixParsed.fileName).toBe('clip.mp4');

    const winParsed = parseFfprobeJson(
      JSON.stringify({ format: {}, streams: [] }),
      'D:\\Videos\\archive\\clip.webm',
      2048,
      'ffprobe -of json D:\\Videos\\archive\\clip.webm'
    );
    expect(winParsed.fileName).toBe('clip.webm');
  });
});

describe('runner — JobQueueManager overwrite & collision regression guards', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  function makeTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mediaforge-runner-test-'));
    tempDirs.push(dir);
    return dir;
  }

  function createManager(): JobQueueManager {
    const env: FfmpegEnvironment = {
      ffmpeg: {
        available: true,
        path: process.platform === 'win32' ? 'C:\\ffmpeg\\bin\\ffmpeg.exe' : 'ffmpeg',
        version: '9.0.2',
        source: 'fallback',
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
    };

    const settings: AppSettings = {
      ffmpegPath: '',
      ffprobePath: '',
      ffplayPath: '',
      defaultOutputDir: '',
      defaultOutputSuffix: '_forge',
      shellSyntax: process.platform === 'win32' ? 'powershell' : 'bash',
      overwriteByDefault: false,
    };

    return new JobQueueManager({
      getEnvironment: async () => env,
      getSettings: () => settings,
      onQueueUpdated: () => {},
      onJobProgress: () => {},
      onJobLog: () => {},
    });
  }

  it('rejects colliding second job when two jobs share the same explicit outputFileName with overwrite=false', async () => {
    const dir = makeTempDir();
    const inputA = path.join(dir, 'clipA.mp4');
    const inputB = path.join(dir, 'clipB.mp4');
    fs.writeFileSync(inputA, 'a');
    fs.writeFileSync(inputB, 'b');

    const cfgA = {
      ...createDefaultOperationConfig(inputA, false),
      outputDir: dir,
      outputFileName: 'shared_target.mp4',
    };
    const cfgB = {
      ...createDefaultOperationConfig(inputB, false),
      outputDir: dir,
      outputFileName: 'shared_target.mp4',
    };

    const batchManager = createManager();
    await expect(
      batchManager.enqueue([
        { label: 'Job A', config: cfgA },
        { label: 'Job B', config: cfgB },
      ])
    ).rejects.toThrow(/already exists|overwrite/i);
    expect(batchManager.getJobs()).toHaveLength(0);

    const seqManager = createManager();
    const first = await seqManager.enqueue([{ label: 'Job A', config: cfgA }]);
    expect(first).toHaveLength(1);
    await expect(
      seqManager.enqueue([{ label: 'Job B', config: cfgB }])
    ).rejects.toThrow(/already exists|overwrite/i);
    expect(seqManager.getJobs()).toHaveLength(1);
  });

  it('marks job failed (not completed/verified) and preserves sentinel file when outputPath exists and overwrite=false', async () => {
    const dir = makeTempDir();
    const inputPath = path.join(dir, 'source.mp4');
    const targetName = 'sentinel_out.mp4';
    const targetPath = path.join(dir, targetName);
    fs.writeFileSync(inputPath, 'dummy-source');

    const manager = createManager();
    const cfg = {
      ...createDefaultOperationConfig(inputPath, false),
      outputDir: dir,
      outputFileName: targetName,
    };

    const [job] = await manager.enqueue([{ label: 'Sentinel Guard Job', config: cfg }]);
    expect(job.status).toBe('queued');
    expect(job.outputPath).toBe(targetPath);

    // Create sentinel file on disk after enqueueing and before startQueue()
    const sentinelContent = 'SENTINEL_DO_NOT_OVERWRITE';
    fs.writeFileSync(targetPath, sentinelContent, 'utf8');

    await manager.startQueue();

    const jobs = manager.getJobs();
    expect(jobs).toHaveLength(1);
    expect(jobs[0].status).toBe('failed');
    expect(jobs[0].verification).toBeUndefined();
    expect(jobs[0].error).toMatch(/already exists|overwrite/i);
    expect(fs.readFileSync(targetPath, 'utf8')).toBe(sentinelContent);
  });
});

describe('runner — SIGKILL fallback on cancelJob and shutdownAll', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function createFakeChild() {
    const emitter = new EventEmitter() as EventEmitter & {
      killed: boolean;
      exitCode: number | null;
      signalCode: NodeJS.Signals | null;
      kill: ReturnType<typeof vi.fn>;
    };
    emitter.killed = false;
    emitter.exitCode = null;
    emitter.signalCode = null;
    emitter.kill = vi.fn((_signal?: NodeJS.Signals) => {
      // Node.js sets child.killed = true immediately when kill() succeeds
      emitter.killed = true;
      return true;
    });
    return emitter;
  }

  function createBareManager(): JobQueueManager {
    return new JobQueueManager({
      getEnvironment: async () => ({
        ffmpeg: { available: true, path: 'ffmpeg', version: '9.0.2', source: 'fallback' },
        ffprobe: { available: false, path: null, version: null, source: 'missing' },
        ffplay: { available: false, path: null, version: null, source: 'missing' },
        encoders: [],
        hardwareEncoders: { nvenc: false, qsv: false, amf: false },
        checkedAt: new Date().toISOString(),
      }),
      getSettings: () => ({
        ffmpegPath: '',
        ffprobePath: '',
        ffplayPath: '',
        defaultOutputDir: '',
        defaultOutputSuffix: '_forge',
        shellSyntax: 'bash',
        overwriteByDefault: false,
      }),
      onQueueUpdated: () => {},
      onJobProgress: () => {},
      onJobLog: () => {},
    });
  }

  it('sends SIGKILL fallback in cancelJob even though SIGINT sets child.killed=true', () => {
    vi.useFakeTimers();
    const manager = createBareManager();
    const child = createFakeChild();
    const internal = manager as unknown as {
      jobs: Array<{
        id: string;
        status: string;
        args: string[];
        logs: string[];
        progress: null;
      }>;
      runningJobId: string | null;
      activeChild: ChildProcess | null;
    };
    internal.jobs.push({
      id: 'job-cancel',
      status: 'running',
      args: [],
      logs: [],
      progress: null,
    });
    internal.runningJobId = 'job-cancel';
    internal.activeChild = child as unknown as ChildProcess;

    expect(manager.cancelJob('job-cancel')).toBe(true);
    expect(child.kill).toHaveBeenCalledWith('SIGINT');
    expect(child.killed).toBe(true);

    vi.advanceTimersByTime(2500);
    expect(child.kill).toHaveBeenCalledWith('SIGKILL');
    expect(child.kill).toHaveBeenCalledTimes(2);
  });

  it('sends SIGKILL fallback in shutdownAll when child ignores SIGINT, and skips if already exited', async () => {
    vi.useFakeTimers();
    const manager = createBareManager();
    const child = createFakeChild();
    const internal = manager as unknown as {
      jobs: Array<{ id: string; status: string }>;
      runningJobId: string | null;
      activeChild: ChildProcess | null;
    };
    internal.jobs.push({ id: 'job-shutdown', status: 'running' });
    internal.runningJobId = 'job-shutdown';
    internal.activeChild = child as unknown as ChildProcess;

    const shutdownPromise = manager.shutdownAll();
    expect(child.kill).toHaveBeenCalledWith('SIGINT');

    vi.advanceTimersByTime(1000);
    await shutdownPromise;
    expect(child.kill).toHaveBeenCalledWith('SIGKILL');
    expect(child.kill).toHaveBeenCalledTimes(2);

    // If child already exited before fallback fires, SIGKILL is not sent
    const manager2 = createBareManager();
    const exitedChild = createFakeChild();
    const internal2 = manager2 as unknown as {
      jobs: Array<{ id: string; status: string }>;
      runningJobId: string | null;
      activeChild: ChildProcess | null;
    };
    internal2.jobs.push({ id: 'job-clean-exit', status: 'running' });
    internal2.runningJobId = 'job-clean-exit';
    internal2.activeChild = exitedChild as unknown as ChildProcess;

    const shutdownPromise2 = manager2.shutdownAll();
    exitedChild.exitCode = 0;
    exitedChild.emit('close', 0, null);
    await shutdownPromise2;
    vi.advanceTimersByTime(1000);
    expect(exitedChild.kill).toHaveBeenCalledTimes(1);
    expect(exitedChild.kill).toHaveBeenCalledWith('SIGINT');
  });
});
