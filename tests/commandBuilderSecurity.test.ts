import { describe, expect, it } from 'vitest';
import {
  buildAtempoFilters,
  buildFfmpegCommand,
  escapeFilterPath,
  validateOutputFileName,
  validateSafePath,
} from '../electron/ffmpeg/commandBuilder';
import { createDefaultOperationConfig } from '../shared/recipes';
import type { OperationConfig } from '../shared/types';

function makeConfig(overrides: Partial<OperationConfig> = {}): OperationConfig {
  const base = createDefaultOperationConfig('C:\\Media\\sample.mp4', false);
  return {
    ...base,
    ...overrides,
    trim: overrides.trim ? { ...base.trim, ...overrides.trim } : base.trim,
    video: overrides.video ? { ...base.video, ...overrides.video } : base.video,
    audio: overrides.audio ? { ...base.audio, ...overrides.audio } : base.audio,
    subtitles: overrides.subtitles
      ? { ...base.subtitles, ...overrides.subtitles }
      : base.subtitles,
  };
}

function expectErrorCode(cmd: ReturnType<typeof buildFfmpegCommand>, code: string): void {
  expect(cmd.valid).toBe(false);
  expect(cmd.warnings.some((w) => w.level === 'error' && w.code === code)).toBe(true);
}

describe('commandBuilder security — enum and allowlist enforcement', () => {
  it('rejects invalid video, audio, container, resolution, pixelFormat, and subtitle mode enums', () => {
    expectErrorCode(
      buildFfmpegCommand(makeConfig({ video: { codec: 'evil_codec' as never, resolution: 'original' } })),
      'INVALID_VIDEO_CODEC'
    );
    expectErrorCode(
      buildFfmpegCommand(makeConfig({ audio: { codec: 'evil_audio' as never } })),
      'INVALID_AUDIO_CODEC'
    );
    expectErrorCode(
      buildFfmpegCommand(makeConfig({ outputContainer: 'exe' as never })),
      'INVALID_OUTPUT_CONTAINER'
    );
    expectErrorCode(
      buildFfmpegCommand(makeConfig({ video: { codec: 'libx264', resolution: '9999p' as never } })),
      'INVALID_RESOLUTION'
    );
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ video: { codec: 'libx264', resolution: 'original', pixelFormat: 'rgb24' as never } })
      ),
      'INVALID_PIXEL_FORMAT'
    );
    expectErrorCode(
      buildFfmpegCommand(makeConfig({ subtitles: { mode: 'exec' as never } })),
      'INVALID_SUBTITLE_MODE'
    );
  });

  it('enforces audio channels and sampleRate allowlists when provided', () => {
    const validAudio = buildFfmpegCommand(
      makeConfig({
        audio: { codec: 'aac', bitrateKbps: 192, channels: 2, sampleRate: 48000 } as never,
      })
    );
    expect(validAudio.valid).toBe(true);
    expect(validAudio.args).toEqual(expect.arrayContaining(['-ac', '2', '-ar', '48000']));

    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ audio: { codec: 'aac', channels: 5 } as never })
      ),
      'INVALID_AUDIO_CHANNELS'
    );
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ audio: { codec: 'aac', sampleRate: 12345 } as never })
      ),
      'INVALID_AUDIO_SAMPLE_RATE'
    );
  });
});

describe('commandBuilder security — hardware & software encoder preset allowlists', () => {
  it('enforces NVENC preset allowlist (p1-p7) and rejects cross-encoder or arbitrary presets', () => {
    for (const p of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'] as const) {
      const ok = buildFfmpegCommand(
        makeConfig({ video: { codec: 'h264_nvenc', preset: p, cq: 23, resolution: 'original' } })
      );
      expect(ok.valid).toBe(true);
    }

    for (const bad of ['medium', 'quality', 'p8', '-vf evil']) {
      expectErrorCode(
        buildFfmpegCommand(
          makeConfig({ video: { codec: 'hevc_nvenc', preset: bad as never, resolution: 'original' } })
        ),
        'INVALID_VIDEO_PRESET'
      );
    }
  });

  it('rejects invalid presets for QSV, AMF, and software encoders', () => {
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ video: { codec: 'h264_qsv', preset: 'p5', resolution: 'original' } })
      ),
      'INVALID_VIDEO_PRESET'
    );
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ video: { codec: 'h264_amf', preset: 'medium', resolution: 'original' } })
      ),
      'INVALID_VIDEO_PRESET'
    );
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ video: { codec: 'libx264', preset: 'p5', resolution: 'original' } })
      ),
      'INVALID_VIDEO_PRESET'
    );
  });
});

describe('commandBuilder security — numeric finite and range checks', () => {
  it('rejects NaN, Infinity, and out-of-range crf and cq values', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1, 52]) {
      expectErrorCode(
        buildFfmpegCommand(
          makeConfig({ video: { codec: 'libx264', crf: bad, resolution: 'original' } })
        ),
        'INVALID_CRF'
      );
      expectErrorCode(
        buildFfmpegCommand(
          makeConfig({ video: { codec: 'h264_nvenc', cq: bad, resolution: 'original' } })
        ),
        'INVALID_CQ'
      );
      expectErrorCode(
        buildFfmpegCommand(
          makeConfig({ video: { codec: 'h264_qsv', cq: bad, resolution: 'original' } })
        ),
        'INVALID_CQ'
      );
      expectErrorCode(
        buildFfmpegCommand(
          makeConfig({ video: { codec: 'h264_amf', cq: bad, resolution: 'original' } })
        ),
        'INVALID_CQ'
      );
    }

    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ outputContainer: 'webm', video: { codec: 'libvpx-vp9', crf: 64, resolution: 'original' } })
      ),
      'INVALID_CRF'
    );
  });

  it('rejects NaN, Infinity, and out-of-range audio bitrateKbps, fps, width, height, speed, trim, and loudnorm params', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, 0, -64, 2000]) {
      expectErrorCode(
        buildFfmpegCommand(makeConfig({ audio: { codec: 'aac', bitrateKbps: bad } })),
        'INVALID_AUDIO_BITRATE'
      );
    }

    for (const badDim of [Number.NaN, Number.POSITIVE_INFINITY, 0, 1, -3, 20000, 1280.5]) {
      expectErrorCode(
        buildFfmpegCommand(
          makeConfig({
            video: { codec: 'libx264', resolution: 'custom', customWidth: badDim, customHeight: 720 },
          })
        ),
        'INVALID_CUSTOM_RESOLUTION'
      );
    }

    for (const badFps of [Number.NaN, Number.POSITIVE_INFINITY, 0, -24, 300]) {
      expectErrorCode(
        buildFfmpegCommand(
          makeConfig({ video: { codec: 'libx264', resolution: 'original', fps: badFps } as never })
        ),
        'INVALID_FPS'
      );
    }

    for (const badSpeed of [Number.NaN, Number.POSITIVE_INFINITY, 0, -1, 0.05, 150]) {
      expectErrorCode(
        buildFfmpegCommand(
          makeConfig({ video: { codec: 'libx264', resolution: 'original', speedFactor: badSpeed } })
        ),
        'INVALID_SPEED_FACTOR'
      );
      expectErrorCode(
        buildFfmpegCommand(makeConfig({ audio: { codec: 'aac', speedFactor: badSpeed } })),
        'INVALID_SPEED_FACTOR'
      );
    }
    expect(buildAtempoFilters(Number.NaN)).toEqual([]);
    expect(buildAtempoFilters(Number.POSITIVE_INFINITY)).toEqual([]);

    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ trim: { enabled: true, start: '0', startSec: Number.NaN } as never })
      ),
      'INVALID_TRIM_TIMESTAMP'
    );
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ trim: { enabled: true, start: '0', durationSec: 0 } as never })
      ),
      'INVALID_TRIM_RANGE'
    );

    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({
          audio: { codec: 'aac', loudnorm: true, loudnormParams: { i: Number.NaN } } as never,
        })
      ),
      'INVALID_LOUDNORM_PARAMS'
    );
  });
});

describe('commandBuilder security — outputFileName traversal & reserved names', () => {
  const dangerousNames = [
    '..',
    '.',
    '../evil.mp4',
    '..\\evil.mp4',
    'sub/file.mp4',
    'sub\\file.mp4',
    'C:evil.mp4',
    'C:\\evil.mp4',
    '-flag.mp4',
    'bad\0name.mp4',
    'bad\nname.mp4',
    'bad\rname.mp4',
    'trailing.',
    'CON',
    'con.mp4',
    'PRN',
    'AUX.mkv',
    'NUL.txt',
    'COM1',
    'com9.mp4',
    'LPT1',
    'lpt9.mp4',
  ];

  it.each(dangerousNames)('rejects dangerous outputFileName: %s', (outputFileName) => {
    expect(validateOutputFileName(outputFileName)).not.toBeNull();
    const cmd = buildFfmpegCommand(makeConfig({ outputFileName }));
    expectErrorCode(cmd, 'INVALID_OUTPUT_FILENAME');
    expect(cmd.outputPath).toBe('');
  });
});

describe('commandBuilder security — leading-dash and protocol-like paths', () => {
  const dangerousPaths = [
    '-',
    '-vf',
    '--help',
    'http://example.com/video.mp4',
    'https://example.com/video.mp4',
    'lavfi:testsrc=duration=10',
    'concat:a.mp4|b.mp4',
    'pipe:0',
    'file:///etc/passwd',
    'tcp://127.0.0.1:9000',
    'bad\0path.mp4',
    'bad\npath.mp4',
  ];

  it.each(dangerousPaths)('rejects dangerous inputPath: %s', (inputPath) => {
    expect(validateSafePath(inputPath, 'Input file path')).not.toBeNull();
    expectErrorCode(buildFfmpegCommand(makeConfig({ inputPath })), 'INVALID_INPUT_PATH');
  });

  it('rejects leading-dash and protocol-like outputDir and subtitleFilePath', () => {
    expectErrorCode(
      buildFfmpegCommand(makeConfig({ outputDir: '-out' })),
      'INVALID_OUTPUT_DIR'
    );
    expectErrorCode(
      buildFfmpegCommand(makeConfig({ outputDir: 'http://evil.com/out' })),
      'INVALID_OUTPUT_DIR'
    );
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ subtitles: { mode: 'soft_mux', subtitleFilePath: 'lavfi:color' } })
      ),
      'INVALID_SUBTITLE_PATH'
    );
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ subtitles: { mode: 'burn_in', subtitleFilePath: '-evil.srt' } })
      ),
      'INVALID_SUBTITLE_PATH'
    );
  });

  it('allows valid Windows drive paths and POSIX paths with colons in filenames', () => {
    expect(validateSafePath('C:\\Media\\sample.mp4', 'Input')).toBeNull();
    expect(validateSafePath('D:/Exports/out.mp4', 'Output')).toBeNull();
    expect(validateSafePath('/tmp/clip 12:30.mp4', 'Input')).toBeNull();
  });
});

describe('commandBuilder security — filter escaping & metadata validation', () => {
  it('escapes =, :, \', \\, ;, [, ], , and space in escapeFilterPath', () => {
    const escaped = escapeFilterPath("a=b:c'd\\e;f[1],g h.srt");
    expect(escaped).toBe("a\\\\=b\\\\:c\\\\\\'d/e\\;f\\[1\\]\\,g\\ h.srt");
  });

  it('rejects control characters (\\r, \\n, \\0) in escapeFilterPath and burn-in subtitle paths', () => {
    expect(() => escapeFilterPath('sub\r.srt')).toThrow();
    expect(() => escapeFilterPath('sub\n.srt')).toThrow();
    expect(() => escapeFilterPath('sub\0.srt')).toThrow();

    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({
          video: { codec: 'libx264', resolution: 'original' },
          subtitles: { mode: 'burn_in', subtitleFilePath: 'C:\\Media\\sub\n.srt' },
        })
      ),
      'INVALID_SUBTITLE_PATH'
    );
  });

  it('validates video.tag and subtitles.language against injection', () => {
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({ video: { codec: 'libx265', resolution: 'original', tag: 'hvc1 -vf evil' } })
      ),
      'INVALID_VIDEO_TAG'
    );
    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({
          subtitles: {
            mode: 'soft_mux',
            subtitleFilePath: 'C:\\Media\\sub.srt',
            language: 'eng\n-vf evil',
          },
        })
      ),
      'INVALID_SUBTITLE_LANGUAGE'
    );

    const validLang = buildFfmpegCommand(
      makeConfig({
        subtitles: {
          mode: 'soft_mux',
          subtitleFilePath: 'C:\\Media\\sub.srt',
          language: 'en-US',
        },
      })
    );
    expect(validLang.valid).toBe(true);
    expect(validLang.args).toContain('language=en-US');
  });

  it('preserves -n default when overwrite is not strictly true and rejects OUTPUT_EQUALS_INPUT', () => {
    const coerced = buildFfmpegCommand(makeConfig({ overwrite: 'true' as unknown as boolean }));
    expect(coerced.overwrite).toBe(false);
    expect(coerced.args[0]).toBe('-n');
    expect(coerced.args).not.toContain('-y');

    expectErrorCode(
      buildFfmpegCommand(
        makeConfig({
          inputPath: 'C:\\Media\\sample.mp4',
          outputFileName: 'sample.mp4',
          overwrite: true,
        })
      ),
      'OUTPUT_EQUALS_INPUT'
    );
  });
});
