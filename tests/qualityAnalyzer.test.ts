import { describe, expect, it } from 'vitest';
import {
  buildQualityFilterGraph,
  parsePsnrOutput,
  parseSsimOutput,
  parseVmafOutput,
} from '../electron/ffmpeg/qualityAnalyzer';
import {
  IpcValidationError,
  validateQualityAnalysisInput,
} from '../electron/security/ipcValidator';

describe('R14-B qualityAnalyzer & IPC validation', () => {
  it('builds single and multi-metric split filtergraphs from enum metrics', () => {
    expect(buildQualityFilterGraph(['ssim'], false)).toEqual({
      filterGraph: '[0:v][1:v]ssim',
      activeMetrics: ['ssim'],
      warnings: [],
    });

    expect(buildQualityFilterGraph(['ssim', 'psnr'], false)).toEqual({
      filterGraph: '[0:v]split=2[d0][d1];[1:v]split=2[r0][r1];[d0][r0]ssim;[d1][r1]psnr',
      activeMetrics: ['ssim', 'psnr'],
      warnings: [],
    });

    const vmafUnavailable = buildQualityFilterGraph(['ssim', 'vmaf'], false);
    expect(vmafUnavailable.filterGraph).toBe('[0:v][1:v]ssim');
    expect(vmafUnavailable.activeMetrics).toEqual(['ssim']);
    expect(vmafUnavailable.warnings).toHaveLength(1);

    const vmafAvailable = buildQualityFilterGraph(['ssim', 'psnr', 'vmaf'], true);
    expect(vmafAvailable.filterGraph).toBe(
      '[0:v]split=3[d0][d1][d2];[1:v]split=3[r0][r1][r2];[d0][r0]ssim;[d1][r1]psnr;[d2][r2]libvmaf'
    );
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
