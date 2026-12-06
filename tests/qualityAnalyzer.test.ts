import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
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

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('R14-B qualityAnalyzer & IPC validation', () => {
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

    const vmafAvailable = buildQualityFilterGraph(['ssim', 'psnr', 'vmaf'], true);
    expect(vmafAvailable.filterGraph).toBe(
      `${prefix}[d_norm]split=3[d0][d1][d2];[r_norm]split=3[r0][r1][r2];[d0][r0]ssim;[d1][r1]psnr;[d2][r2]libvmaf`
    );
  });

  it('extracts actionable FFmpeg error reasons and timeout messages without raw command dumps', () => {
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
  });

  it('analyzeQuality surfaces concise error when ffmpeg executable cannot be spawned', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-quality-err-'));
    tempDirs.push(dir);
    const ref = path.join(dir, 'ref.mp4');
    const dist = path.join(dir, 'dist.mp4');
    fs.writeFileSync(ref, 'ref');
    fs.writeFileSync(dist, 'dist');

    await expect(
      analyzeQuality('nonexistent-ffmpeg-binary-xyz', {
        referencePath: ref,
        distortedPath: dist,
        metrics: ['ssim'],
      })
    ).rejects.toThrow(/ENOENT|not found|failed|spawn/i);
  });

  it('parses SSIM, PSNR, and VMAF outputs with finite bounds', () => {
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
    expect(parsePsnrOutput('PSNR average:inf')).toBeUndefined();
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
