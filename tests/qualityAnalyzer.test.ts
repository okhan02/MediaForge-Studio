import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';

const spawnMockState = vi.hoisted(() => ({
  handler: null as
    | null
    | ((
        command: string,
        args: readonly string[]
      ) => {
        stdout?: string;
        stderr?: string;
        code?: number | null;
        hang?: boolean;
        onKill?: (signal?: string) => void;
      }),
}));

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return {
    ...actual,
    spawn: (command: string, args: readonly string[], options?: unknown) => {
      if (!spawnMockState.handler) {
        return actual.spawn(command, args, options as Parameters<typeof actual.spawn>[2]);
      }
      const spec = spawnMockState.handler(command, args);
      const child = new EventEmitter() as EventEmitter & {
        stdout: PassThrough;
        stderr: PassThrough;
        exitCode: number | null;
        signalCode: string | null;
        kill: (signal?: string) => boolean;
      };
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.exitCode = null;
      child.signalCode = null;
      child.kill = (signal?: string) => {
        spec.onKill?.(signal);
        child.signalCode = signal ?? 'SIGTERM';
        queueMicrotask(() => {
          child.emit('close', null);
        });
        return true;
      };

      if (!spec.hang) {
        queueMicrotask(() => {
          if (spec.stdout) child.stdout.write(spec.stdout);
          if (spec.stderr) child.stderr.write(spec.stderr);
          child.stdout.end();
          child.stderr.end();
          child.exitCode = spec.code ?? 0;
          child.emit('close', child.exitCode);
        });
      }
      return child;
    },
  };
});

import {
  analyzeQuality,
  buildQualityFilterGraph,
  extractQualityErrorReason,
  parsePsnrOutput,
  parseSsimOutput,
  parseVmafOutput,
} from '../electron/ffmpeg/qualityAnalyzer';
import {
  IpcValidationError,
  validateQualityAnalysisInput,
} from '../electron/security/ipcValidator';

const tempDirs: string[] = [];

function createTempMediaPair(): { ref: string; dist: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-quality-'));
  tempDirs.push(dir);
  const ref = path.join(dir, 'ref.mp4');
  const dist = path.join(dir, 'dist.mp4');
  fs.writeFileSync(ref, 'ref');
  fs.writeFileSync(dist, 'dist');
  return { ref, dist };
}

afterEach(() => {
  spawnMockState.handler = null;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('R14-B / R17-A qualityAnalyzer & IPC validation', () => {
  it('builds single and multi-metric split filtergraphs with scale2ref + setsar=1 normalization', () => {
    const prefix =
      '[0:v][1:v]scale2ref=flags=bicubic[d_scaled][r_ref];[d_scaled]setsar=1[d_norm];[r_ref]setsar=1[r_norm];';

    const ssimOnly = buildQualityFilterGraph(['ssim'], false);
    expect(ssimOnly.filterGraph).toBe(`${prefix}[d_norm][r_norm]ssim`);
    expect(ssimOnly.activeMetrics).toEqual(['ssim']);
    expect(ssimOnly.warnings.some((w) => w.includes('scale2ref'))).toBe(true);

    const ssimPsnr = buildQualityFilterGraph(['ssim', 'psnr'], false);
    expect(ssimPsnr.filterGraph).toBe(
      `${prefix}[d_norm]split=2[d0][d1];[r_norm]split=2[r0][r1];[d0][r0]ssim;[d1][r1]psnr`
    );
    expect(ssimPsnr.activeMetrics).toEqual(['ssim', 'psnr']);

    const vmafUnavailable = buildQualityFilterGraph(['ssim', 'vmaf'], false);
    expect(vmafUnavailable.filterGraph).toBe(`${prefix}[d_norm][r_norm]ssim`);
    expect(vmafUnavailable.activeMetrics).toEqual(['ssim']);
    expect(vmafUnavailable.warnings.some((w) => w.includes('libvmaf'))).toBe(true);

    const vmafOnlyUnavailable = buildQualityFilterGraph(['vmaf'], false);
    expect(vmafOnlyUnavailable.filterGraph).toBe('');
    expect(vmafOnlyUnavailable.activeMetrics).toEqual([]);
    expect(vmafOnlyUnavailable.warnings[0]).toMatch(/libvmaf.*SSIM or PSNR/i);

    const vmafAvailable = buildQualityFilterGraph(['ssim', 'psnr', 'vmaf'], true);
    expect(vmafAvailable.filterGraph).toBe(
      `${prefix}[d_norm]split=3[d0][d1][d2];[r_norm]split=3[r0][r1][r2];[d0][r0]ssim;[d1][r1]psnr;[d2][r2]libvmaf`
    );
  });

  it('extracts actionable FFmpeg error reasons for timeout, audio-only, corrupted media, and missing filters', () => {
    expect(extractQualityErrorReason('anything', true)).toBe(
      'Quality analysis timed out after 10 minutes.'
    );
    expect(extractQualityErrorReason('', false)).toBe('Quality analysis failed.');

    const stderr = [
      'ffmpeg version 9.0.2',
      'Stream #0:0: Video: h264',
      '[Parsed_ssim_0 @ 000001] Width and height of input videos must be same.',
      'Error initializing complex filters: Invalid argument',
    ].join('\n');
    expect(extractQualityErrorReason(stderr, false)).toBe(
      'Error initializing complex filters: Invalid argument'
    );

    expect(
      extractQualityErrorReason(
        "Stream specifier ':v' in filtergraph description [0:v][1:v]scale2ref matches no streams.",
        false
      )
    ).toMatch(/video streams.*audio-only/i);

    expect(
      extractQualityErrorReason(
        '[mov,mp4,m4a @ 000001] moov atom not found\nInvalid data found when processing input',
        false
      )
    ).toMatch(/could not be decoded.*corrupted/i);

    expect(
      extractQualityErrorReason("No such filter: 'libvmaf'", false)
    ).toBe('Required FFmpeg filter "libvmaf" is not available in this FFmpeg build.');
  });

  it('analyzeQuality surfaces concise error when ffmpeg executable cannot be spawned', async () => {
    const { ref, dist } = createTempMediaPair();

    await expect(
      analyzeQuality('nonexistent-ffmpeg-binary-xyz', {
        referencePath: ref,
        distortedPath: dist,
        metrics: ['ssim'],
      })
    ).rejects.toThrow(/ENOENT|not found|failed|spawn/i);
  });

  it('parses SSIM, PSNR (including infinite PSNR for identical videos), and VMAF outputs', () => {
    const stderr = [
      '[Parsed_ssim_0 @ 000001] SSIM Y:0.981234 (17.266) U:0.990100 V:0.991200 All:0.984567 (18.115)',
      '[Parsed_psnr_1 @ 000002] PSNR y:40.12 u:44.56 v:45.10 average:41.345 min:38.00 max:46.20',
      '[Parsed_libvmaf_2 @ 000003] VMAF score: 94.6789',
    ].join('\n');

    expect(parseSsimOutput(stderr)).toBe(0.9846);
    expect(parsePsnrOutput(stderr)).toBe(41.35);
    expect(parseVmafOutput(stderr)).toBe(94.68);
    expect(parseVmafOutput('{"pooled_metrics":{"vmaf":{"mean":92.345}}}')).toBe(92.35);
    expect(parseSsimOutput('')).toBeUndefined();
    expect(
      parsePsnrOutput('[Parsed_psnr_1 @ 000002] PSNR y:inf u:inf v:inf average:inf min:inf max:inf')
    ).toBe(Number.POSITIVE_INFINITY);
    expect(parsePsnrOutput('PSNR average:Infinity')).toBe(Number.POSITIVE_INFINITY);
    expect(parsePsnrOutput('PSNR average:info')).toBeUndefined();
  });

  it('analyzeQuality returns JSON-safe psnrInfinite flag for identical videos with infinite PSNR', async () => {
    const { ref, dist } = createTempMediaPair();
    spawnMockState.handler = () => ({
      stderr: [
        '[Parsed_ssim_0 @ 000001] SSIM Y:1.000000 U:1.000000 V:1.000000 All:1.000000 (inf)',
        '[Parsed_psnr_1 @ 000002] PSNR y:inf u:inf v:inf average:inf min:inf max:inf',
      ].join('\n'),
      code: 0,
    });

    const result = await analyzeQuality('mock-ffmpeg', {
      referencePath: ref,
      distortedPath: dist,
      metrics: ['ssim', 'psnr'],
    });

    expect(result.ssimAll).toBe(1);
    expect(result.psnrAvg).toBeUndefined();
    expect(result.psnrInfinite).toBe(true);

    const roundTripped = JSON.parse(JSON.stringify(result)) as typeof result;
    expect(roundTripped.psnrInfinite).toBe(true);
    expect(roundTripped.psnrAvg).toBeUndefined();
  });

  it('analyzeQuality enforces timeout, kills hung FFmpeg process, and recovers on subsequent run', async () => {
    const { ref, dist } = createTempMediaPair();
    const signals: Array<string | undefined> = [];

    spawnMockState.handler = () => ({
      hang: true,
      onKill: (sig) => {
        signals.push(sig);
      },
    });

    await expect(
      analyzeQuality(
        'mock-ffmpeg',
        {
          referencePath: ref,
          distortedPath: dist,
          metrics: ['ssim'],
        },
        { timeoutMs: 40 }
      )
    ).rejects.toThrow('Quality analysis timed out after 10 minutes.');

    expect(signals).toContain('SIGTERM');

    // Subsequent call recovers cleanly
    spawnMockState.handler = () => ({
      stderr: '[Parsed_ssim_0 @ 000001] SSIM All:0.975000',
      code: 0,
    });

    const recovered = await analyzeQuality('mock-ffmpeg', {
      referencePath: ref,
      distortedPath: dist,
      metrics: ['ssim'],
    });
    expect(recovered.ssimAll).toBe(0.975);
  });

  it('analyzeQuality reports clear errors for audio-only and corrupted media inputs', async () => {
    const { ref, dist } = createTempMediaPair();

    spawnMockState.handler = () => ({
      stderr: "Stream specifier ':v' in filtergraph description matches no streams.",
      code: 1,
    });
    await expect(
      analyzeQuality('mock-ffmpeg', {
        referencePath: ref,
        distortedPath: dist,
        metrics: ['ssim'],
      })
    ).rejects.toThrow(/audio-only/i);

    spawnMockState.handler = () => ({
      stderr: 'Invalid data found when processing input',
      code: 1,
    });
    await expect(
      analyzeQuality('mock-ffmpeg', {
        referencePath: ref,
        distortedPath: dist,
        metrics: ['psnr'],
      })
    ).rejects.toThrow(/could not be decoded/i);
  });

  it('validates quality analysis request and rejects identical paths or invalid metrics', () => {
    const valid = validateQualityAnalysisInput({
      referencePath: 'C:\\Media\\orig.mp4',
      distortedPath: 'C:\\Media\\enc.mp4',
      metrics: ['ssim', 'psnr', 'ssim'],
    });
    expect(valid.metrics).toEqual(['ssim', 'psnr']);

    expect(() =>
      validateQualityAnalysisInput({
        referencePath: 'C:\\Media\\same.mp4',
        distortedPath: 'C:\\Media\\same.mp4',
        metrics: ['ssim'],
      })
    ).toThrow(IpcValidationError);

    expect(() =>
      validateQualityAnalysisInput({
        referencePath: 'C:\\Media\\orig.mp4',
        distortedPath: 'C:\\Media\\enc.mp4',
        metrics: [],
      })
    ).toThrow(IpcValidationError);

    expect(() =>
      validateQualityAnalysisInput({
        referencePath: 'C:\\Media\\orig.mp4',
        distortedPath: 'C:\\Media\\enc.mp4',
        metrics: ['bad_metric'],
      })
    ).toThrow(IpcValidationError);
  });
});
