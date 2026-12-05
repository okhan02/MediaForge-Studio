import { describe, expect, it } from 'vitest';
import {
  calculateTargetSizeCompression,
  getAvailableTargetSizeCodecs,
  MIN_VIABLE_VIDEO_BITRATE_KBPS,
} from '../shared/compression';

describe('compression — R10.2 Target-Size Bitrate & Validation', () => {
  it('calculates video bitrate, container overhead, estimated size, and compression ratio for MB and GB targets', () => {
    const mbResult = calculateTargetSizeCompression({
      durationSec: 60,
      targetSizeValue: 25,
      targetSizeUnit: 'MB',
      videoCodec: 'libx264',
      audioMode: 'encode',
      audioCodec: 'aac',
      audioBitrateKbps: 128,
      container: 'mp4',
      sourceSizeBytes: 100 * 1024 * 1024,
      sourceWidth: 1920,
      sourceHeight: 1080,
      twoPass: true,
    });

    expect(mbResult.valid).toBe(true);
    expect(mbResult.targetSizeBytes).toBe(25 * 1024 * 1024);
    expect(mbResult.containerOverheadPercent).toBe(1.5);
    expect(mbResult.containerOverheadBytes).toBeGreaterThan(0);
    expect(mbResult.audioBitrateKbps).toBe(128);
    expect(mbResult.videoBitrateKbps).toBeGreaterThan(3000);
    expect(mbResult.estimatedOutputBytes).toBeLessThanOrEqual(mbResult.targetSizeBytes);
    expect(mbResult.estimatedCompressionRatio).toBeGreaterThan(3.5);
    expect(mbResult.twoPassSupported).toBe(true);
    expect(mbResult.twoPassEnabled).toBe(true);

    const gbResult = calculateTargetSizeCompression({
      durationSec: 3600,
      targetSizeValue: 1.5,
      targetSizeUnit: 'GB',
      videoCodec: 'libx265',
      audioMode: 'encode',
      audioCodec: 'aac',
      audioBitrateKbps: 192,
      container: 'mkv',
    });

    expect(gbResult.valid).toBe(true);
    expect(gbResult.targetSizeBytes).toBe(Math.round(1.5 * 1024 * 1024 * 1024));
    expect(gbResult.containerOverheadPercent).toBe(1);
    expect(gbResult.videoBitrateKbps).toBeGreaterThan(3000);
  });

  it('accounts for retained copied audio streams and warns when source audio bitrate is missing', () => {
    const knownStreams = calculateTargetSizeCompression({
      durationSec: 100,
      targetSizeValue: 50,
      targetSizeUnit: 'MB',
      videoCodec: 'libx264',
      audioMode: 'copy',
      retainedAudioStreams: [
        { index: 1, codecName: 'aac', bitrateBps: 192_000 },
        { index: 2, codecName: 'ac3', bitrateBps: 384_000 },
      ],
    });
    expect(knownStreams.valid).toBe(true);
    expect(knownStreams.audioBitrateKbps).toBe(576);
    expect(knownStreams.audioBitrateEstimated).toBe(false);

    const unknownStream = calculateTargetSizeCompression({
      durationSec: 100,
      targetSizeValue: 50,
      targetSizeUnit: 'MB',
      videoCodec: 'libx264',
      audioMode: 'copy',
      retainedAudioStreams: [{ index: 1, codecName: 'aac' }],
    });
    expect(unknownStream.valid).toBe(true);
    expect(unknownStream.audioBitrateKbps).toBe(192);
    expect(unknownStream.audioBitrateEstimated).toBe(true);
    expect(unknownStream.warnings.some((w) => w.code === 'AUDIO_BITRATE_ESTIMATED')).toBe(true);
  });

  it('rejects invalid numeric values (NaN, Infinity, <= 0 duration or target size)', () => {
    expect(
      calculateTargetSizeCompression({
        durationSec: 0,
        targetSizeValue: 10,
        targetSizeUnit: 'MB',
        videoCodec: 'libx264',
        audioMode: 'none',
      })
    ).toMatchObject({ valid: false, errorCode: 'INVALID_DURATION' });

    expect(
      calculateTargetSizeCompression({
        durationSec: Number.NaN,
        targetSizeValue: 10,
        targetSizeUnit: 'MB',
        videoCodec: 'libx264',
        audioMode: 'none',
      })
    ).toMatchObject({ valid: false, errorCode: 'INVALID_DURATION' });

    expect(
      calculateTargetSizeCompression({
        durationSec: 60,
        targetSizeValue: Number.POSITIVE_INFINITY,
        targetSizeUnit: 'MB',
        videoCodec: 'libx264',
        audioMode: 'none',
      })
    ).toMatchObject({ valid: false, errorCode: 'INVALID_TARGET_SIZE' });

    expect(
      calculateTargetSizeCompression({
        durationSec: 60,
        targetSizeValue: -5,
        targetSizeUnit: 'MB',
        videoCodec: 'libx264',
        audioMode: 'none',
      })
    ).toMatchObject({ valid: false, errorCode: 'INVALID_TARGET_SIZE' });
  });

  it('rejects impossible targets where audio/overhead exceed target or video bitrate is below minimum', () => {
    const impossible = calculateTargetSizeCompression({
      durationSec: 600,
      targetSizeValue: 5,
      targetSizeUnit: 'MB',
      videoCodec: 'libx264',
      audioMode: 'encode',
      audioCodec: 'aac',
      audioBitrateKbps: 320,
    });
    expect(impossible.valid).toBe(false);
    expect(impossible.errorCode).toBe('IMPOSSIBLE_TARGET');
    expect(impossible.minimumViableSizeBytes).toBeGreaterThan(5 * 1024 * 1024);

    const tooSmall = calculateTargetSizeCompression({
      durationSec: 600,
      targetSizeValue: 2,
      targetSizeUnit: 'MB',
      videoCodec: 'libx264',
      audioMode: 'none',
    });
    expect(tooSmall.valid).toBe(false);
    expect(tooSmall.errorCode).toBe('TARGET_TOO_SMALL');
    expect(tooSmall.videoBitrateKbps).toBe(0);
    expect(MIN_VIABLE_VIDEO_BITRATE_KBPS).toBe(50);
  });

  it('rejects unsupported or unavailable encoders and warns when two-pass is unavailable for hardware encoders', () => {
    const copyRes = calculateTargetSizeCompression({
      durationSec: 60,
      targetSizeValue: 20,
      targetSizeUnit: 'MB',
      videoCodec: 'copy',
      audioMode: 'none',
    });
    expect(copyRes.valid).toBe(false);
    expect(copyRes.errorCode).toBe('UNSUPPORTED_VIDEO_CODEC');

    const unavailableAv1 = calculateTargetSizeCompression({
      durationSec: 60,
      targetSizeValue: 20,
      targetSizeUnit: 'MB',
      videoCodec: 'libaom-av1',
      audioMode: 'none',
      availableEncoders: ['libx264', 'libx265'],
    });
    expect(unavailableAv1.valid).toBe(false);
    expect(unavailableAv1.errorCode).toBe('ENCODER_UNAVAILABLE');

    const hwTwoPass = calculateTargetSizeCompression({
      durationSec: 60,
      targetSizeValue: 20,
      targetSizeUnit: 'MB',
      videoCodec: 'h264_nvenc',
      audioMode: 'encode',
      audioBitrateKbps: 128,
      availableEncoders: ['libx264', 'h264_nvenc'],
      twoPass: true,
    });
    expect(hwTwoPass.valid).toBe(true);
    expect(hwTwoPass.twoPassSupported).toBe(false);
    expect(hwTwoPass.twoPassEnabled).toBe(false);
    expect(hwTwoPass.warnings.some((w) => w.code === 'TWO_PASS_UNSUPPORTED_FOR_ENCODER')).toBe(true);

    const availableCodecs = getAvailableTargetSizeCodecs(['libx264', 'av1_nvenc']);
    expect(availableCodecs.map((c) => c.codec)).toEqual(['libx264', 'av1_nvenc']);
  });

  it('emits excessive compression warnings for very low bitrates or severe size reductions', () => {
    const lowBitrate = calculateTargetSizeCompression({
      durationSec: 120,
      targetSizeValue: 4,
      targetSizeUnit: 'MB',
      videoCodec: 'libx264',
      audioMode: 'encode',
      audioBitrateKbps: 64,
      sourceSizeBytes: 100 * 1024 * 1024,
      sourceHeight: 1080,
      targetResolution: 'original',
    });

    expect(lowBitrate.valid).toBe(true);
    expect(lowBitrate.warnings.some((w) => w.code === 'EXCESSIVE_COMPRESSION')).toBe(true);
    expect(lowBitrate.warnings.some((w) => w.code === 'SEVERE_SIZE_REDUCTION')).toBe(true);
  });
});
