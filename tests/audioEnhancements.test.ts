import { describe, expect, it } from 'vitest';
import { buildFfmpegCommand } from '../electron/ffmpeg/commandBuilder';
import { downsamplePcmPeaks } from '../electron/ffmpeg/previewAssets';
import { IpcValidationError, validateOperationConfig } from '../electron/security/ipcValidator';
import { createDefaultOperationConfig } from '../shared/recipes';

describe('R13-D audio enhancements & previewAssets', () => {
  it('emits -map 0:v:0? -map 0:a:<index>? when audio.streamIndex is set and mapAllStreams is false', () => {
    const base = createDefaultOperationConfig('C:\\Media\\sample.mkv', false);
    const built = buildFfmpegCommand({
      ...base,
      mapAllStreams: false,
      video: { ...base.video, codec: 'copy' },
      audio: { ...base.audio, codec: 'copy', streamIndex: 1 },
    });

    expect(built.valid).toBe(true);
    const mapIdx = built.args.indexOf('-map');
    expect(mapIdx).toBeGreaterThan(-1);
    expect(built.args.slice(mapIdx, mapIdx + 4)).toEqual([
      '-map',
      '0:v:0?',
      '-map',
      '0:a:1?',
    ]);
  });

  it('builds volume and afade in/out filters using trimmed or source duration', () => {
    const base = createDefaultOperationConfig('C:\\Media\\sample.mp4', false);
    const built = buildFfmpegCommand({
      ...base,
      sourceMeta: { durationSec: 30 },
      trim: { enabled: true, start: '00:00:05', end: '00:00:20', accurate: false },
      video: { ...base.video, codec: 'copy' },
      audio: {
        ...base.audio,
        codec: 'aac',
        volume: 1.5,
        fadeInSec: 2,
        fadeOutSec: 3,
      },
    });

    expect(built.valid).toBe(true);
    const afIdx = built.args.indexOf('-af');
    expect(afIdx).toBeGreaterThan(-1);
    // Trimmed duration = 20 - 5 = 15s, so fade-out st = 15 - 3 = 12
    expect(built.args[afIdx + 1]).toBe(
      'volume=1.5,afade=t=in:st=0:d=2,afade=t=out:st=12:d=3'
    );
  });

  it('requires known duration for fadeOutSec and rejects audio filters with copy/none', () => {
    const base = createDefaultOperationConfig('C:\\Media\\sample.mp4', false);

    const noDuration = buildFfmpegCommand({
      ...base,
      video: { ...base.video, codec: 'copy' },
      audio: { ...base.audio, codec: 'aac', fadeOutSec: 2 },
    });
    expect(noDuration.valid).toBe(false);
    expect(noDuration.warnings.some((w) => w.code === 'FADE_OUT_REQUIRES_DURATION')).toBe(true);

    const copyCodec = buildFfmpegCommand({
      ...base,
      sourceMeta: { durationSec: 10 },
      video: { ...base.video, codec: 'copy' },
      audio: { ...base.audio, codec: 'copy', volume: 2, fadeInSec: 1 },
    });
    expect(copyCodec.valid).toBe(false);
    expect(copyCodec.warnings.some((w) => w.code === 'AUDIO_FILTER_WITH_COPY')).toBe(true);
  });

  it('validates audio streamIndex, volume, fadeInSec, fadeOutSec in ipcValidator', () => {
    const base = createDefaultOperationConfig('C:\\Media\\sample.mp4', false);
    const valid = validateOperationConfig({
      ...base,
      audio: {
        codec: 'aac',
        streamIndex: 0,
        volume: 2.5,
        fadeInSec: 1.5,
        fadeOutSec: 2,
      },
    });
    expect(valid.audio.volume).toBe(2.5);

    expect(() =>
      validateOperationConfig({
        ...base,
        audio: { codec: 'aac', volume: 6 },
      })
    ).toThrow(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        audio: { codec: 'aac', streamIndex: -1 },
      })
    ).toThrow(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        audio: { codec: 'aac', fadeInSec: -0.5 },
      })
    ).toThrow(IpcValidationError);
  });

  it('downsamples 16-bit signed LE PCM buffer into normalized [0..1] peaks', () => {
    const buf = Buffer.alloc(16); // 8 samples
    buf.writeInt16LE(0, 0);
    buf.writeInt16LE(16384, 2); // ~0.5
    buf.writeInt16LE(-32768, 4); // 1.0
    buf.writeInt16LE(8192, 6); // 0.25
    buf.writeInt16LE(0, 8);
    buf.writeInt16LE(0, 10);
    buf.writeInt16LE(16384, 12);
    buf.writeInt16LE(0, 14);

    const peaks = downsamplePcmPeaks(buf, 4);
    expect(peaks).toEqual([0.5, 1, 0, 0.5]);
    expect(downsamplePcmPeaks(Buffer.alloc(0), 10)).toEqual([]);
  });
});
