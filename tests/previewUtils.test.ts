import { describe, expect, it } from 'vitest';
import type { MediaProbeResult } from '../shared/types';
import {
  formatMediaTimestamp,
  getPreviewErrorMessage,
  hasAudioOnlyStreams,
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
