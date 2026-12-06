import { describe, expect, it } from 'vitest';
import type { MediaProbeResult } from '../shared/types';
import { createDefaultOperationConfig } from '../shared/recipes';
import {
  computeSelectedDuration,
  computeStepTime,
  formatMediaTimestamp,
  formatSecondsForTrimInput,
  getEffectiveDurationSeconds,
  getPreviewErrorMessage,
  hasAudioOnlyStreams,
  parseTimestampToSeconds,
  shouldWarnKeyframeCopy,
} from '../src/utils/previewUtils';

describe('formatMediaTimestamp', () => {
  it('formats seconds as MM:SS.d and HH:MM:SS.d', () => {
    expect(formatMediaTimestamp(0)).toBe('00:00.0');
    expect(formatMediaTimestamp(5.4)).toBe('00:05.4');
    expect(formatMediaTimestamp(65.29)).toBe('01:05.2');
    expect(formatMediaTimestamp(3661.7)).toBe('01:01:01.7');
  });

  it('handles negative and non-finite inputs safely', () => {
    expect(formatMediaTimestamp(-3)).toBe('00:00.0');
    expect(formatMediaTimestamp(Number.NaN)).toBe('00:00.0');
    expect(formatMediaTimestamp(Number.POSITIVE_INFINITY)).toBe('00:00.0');
  });
});

describe('hasAudioOnlyStreams', () => {
  const baseProbe: MediaProbeResult = {
    filePath: 'C:\\Media\\sample.m4a',
    fileName: 'sample.m4a',
    fileSizeBytes: 1024,
    format: {
      filename: 'C:\\Media\\sample.m4a',
      formatName: 'mov,mp4,m4a',
      durationSec: 10,
      sizeBytes: 1024,
      nbStreams: 1,
    },
    streams: [],
    videoStreams: [],
    audioStreams: [],
    subtitleStreams: [],
    chapters: [],
    rawCommand: 'ffprobe',
    probedAt: '2026-12-06T00:00:00.000Z',
  };

  it('returns true only when audioStreams > 0 and videoStreams === 0', () => {
    expect(hasAudioOnlyStreams(null)).toBe(false);
    expect(hasAudioOnlyStreams(baseProbe)).toBe(false);
    expect(
      hasAudioOnlyStreams({
        ...baseProbe,
        audioStreams: [
          {
            index: 0,
            codecType: 'audio',
            codecName: 'aac',
            isDefault: true,
          },
        ],
      })
    ).toBe(true);
    expect(
      hasAudioOnlyStreams({
        ...baseProbe,
        videoStreams: [
          {
            index: 0,
            codecType: 'video',
            codecName: 'h264',
            isDefault: true,
          },
        ],
        audioStreams: [
          {
            index: 1,
            codecType: 'audio',
            codecName: 'aac',
            isDefault: true,
          },
        ],
      })
    ).toBe(false);
  });
});

describe('getPreviewErrorMessage', () => {
  it('returns actionable FFplay fallback guidance for unsupported/decode errors', () => {
    expect(getPreviewErrorMessage(3)).toContain('FFplay');
    expect(getPreviewErrorMessage(4)).toContain('FFplay');
    expect(getPreviewErrorMessage(1)).toContain('aborted');
    expect(getPreviewErrorMessage(2)).toContain('FFplay');
    expect(getPreviewErrorMessage(null)).toContain('FFplay');
  });
});

describe('R13-B timeline and trim helpers', () => {
  it('parses SS, MM:SS, and HH:MM:SS.ms timestamps', () => {
    expect(parseTimestampToSeconds('12.5')).toBe(12.5);
    expect(parseTimestampToSeconds('01:30')).toBe(90);
    expect(parseTimestampToSeconds('01:02:03.250')).toBe(3723.25);
    expect(parseTimestampToSeconds('')).toBeNull();
    expect(parseTimestampToSeconds('invalid')).toBeNull();
    expect(parseTimestampToSeconds('00:99')).toBeNull();
  });

  it('formats seconds as HH:MM:SS.mmm for trim inputs', () => {
    expect(formatSecondsForTrimInput(0)).toBe('00:00:00.000');
    expect(formatSecondsForTrimInput(83.45)).toBe('00:01:23.450');
    expect(formatSecondsForTrimInput(3661.005)).toBe('01:01:01.005');
    expect(formatSecondsForTrimInput(-5)).toBe('00:00:00.000');
  });

  it('clamps step times within [0, duration]', () => {
    expect(computeStepTime(5, -10, 20)).toBe(0);
    expect(computeStepTime(18, 5, 20)).toBe(20);
    expect(computeStepTime(10, 1 / 30, 20)).toBeCloseTo(10 + 1 / 30, 5);
  });

  it('computes selected trim duration and handles open/invalid bounds', () => {
    expect(computeSelectedDuration(null, null, 60)).toBeNull();
    expect(computeSelectedDuration(5, 20, 60)).toBe(15);
    expect(computeSelectedDuration(10, null, 60)).toBe(50);
    expect(computeSelectedDuration(null, 25, 60)).toBe(25);
    expect(computeSelectedDuration(30, 10, 60)).toBeNull();
  });

  it('detects keyframe-copy warning only when trim is enabled without accurate re-encode and codec is copy', () => {
    const base = createDefaultOperationConfig('C:\\Media\\clip.mp4', false);
    expect(shouldWarnKeyframeCopy(base)).toBe(false);

    expect(
      shouldWarnKeyframeCopy({
        ...base,
        trim: { enabled: true, start: '00:00:01.000', end: '00:00:05.000', accurate: false },
        video: { ...base.video, codec: 'copy' },
      })
    ).toBe(true);

    expect(
      shouldWarnKeyframeCopy({
        ...base,
        trim: { enabled: true, start: '00:00:01.000', end: '00:00:05.000', accurate: true },
        video: { ...base.video, codec: 'copy' },
      })
    ).toBe(false);

    expect(
      shouldWarnKeyframeCopy({
        ...base,
        trim: { enabled: true, start: '00:00:01.000', end: '00:00:05.000', accurate: false },
        video: { ...base.video, codec: 'libx264' },
      })
    ).toBe(false);
  });

  it('returns trimmed duration for effective duration when trim is active and valid', () => {
    expect(getEffectiveDurationSeconds(60, { enabled: false, start: '00:00:05.000', end: '00:00:25.000', accurate: false })).toBe(60);
    expect(getEffectiveDurationSeconds(60, { enabled: true, start: '00:00:05.000', end: '00:00:25.000', accurate: false })).toBe(20);
    expect(getEffectiveDurationSeconds(60, { enabled: true, start: '00:00:10.000', end: '', accurate: false })).toBe(50);
    expect(getEffectiveDurationSeconds(60, { enabled: true, start: 'bad', end: '00:00:25.000', accurate: false })).toBe(60);
  });
});
