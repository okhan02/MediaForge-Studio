import { describe, expect, it } from 'vitest';
import {
  buildAtempoFilters,
  buildFfmpegCommand,
  escapeFilterPath,
  formatCommandLine,
  parseTimestampToSec,
  quoteArg,
  resolveDistinctOutputPath,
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

describe('commandBuilder — overwrite protection & output path resolution', () => {
  it('enforces -n overwrite protection by default and emits -y only with explicit opt-in + warning', () => {
    const safeCmd = buildFfmpegCommand(makeConfig({ overwrite: false }));
    expect(safeCmd.valid).toBe(true);
    expect(safeCmd.overwrite).toBe(false);
    expect(safeCmd.args[0]).toBe('-n');
    expect(safeCmd.args).not.toContain('-y');
    expect(safeCmd.warnings.some((w) => w.code === 'OVERWRITE_ENABLED')).toBe(false);

    const overwriteCmd = buildFfmpegCommand(makeConfig({ overwrite: true }));
    expect(overwriteCmd.valid).toBe(true);
    expect(overwriteCmd.overwrite).toBe(true);
    expect(overwriteCmd.args[0]).toBe('-y');
    expect(overwriteCmd.args).not.toContain('-n');
    const warn = overwriteCmd.warnings.find((w) => w.code === 'OVERWRITE_ENABLED');
    expect(warn).toBeDefined();
    expect(warn?.level).toBe('warning');
  });

  it('generates a distinct output path and honors defaultOutputDir and defaultOutputSuffix fallbacks', () => {
    const cfg = makeConfig({
      inputPath: 'C:\\Media\\clip.mp4',
      video: { codec: 'copy', resolution: 'original' },
      audio: { codec: 'copy' },
    });

    const resolved = resolveDistinctOutputPath(cfg, {
      defaultOutputDir: 'D:\\Exports',
      defaultOutputSuffix: '_custom',
    });

    expect(resolved.outputPath).toBe('D:\\Exports\\clip_custom.mp4');
    expect(resolved.outputPath).not.toBe(cfg.inputPath);

    // Explicit config.outputDir overrides defaultOutputDir
    const overrideRes = resolveDistinctOutputPath(
      makeConfig({
        inputPath: 'C:\\Media\\clip.mp4',
        outputDir: 'E:\\Overrides',
        video: { codec: 'copy', resolution: 'original' },
        audio: { codec: 'copy' },
      }),
      {
        defaultOutputDir: 'D:\\Exports',
        defaultOutputSuffix: '_custom',
      }
    );
    expect(overrideRes.outputPath).toBe('E:\\Overrides\\clip_custom.mp4');
  });

  it('avoids collisions with existing files using _1, _2 suffixes when overwrite is false', () => {
    const existing = new Set([
      'C:\\Media\\clip_h264.mp4',
      'C:\\Media\\clip_h264_1.mp4',
    ]);

    const cmd = buildFfmpegCommand(
      makeConfig({ inputPath: 'C:\\Media\\clip.mp4' }),
      {
        fileExists: (candidate) => existing.has(candidate),
      }
    );

    expect(cmd.valid).toBe(true);
    expect(cmd.outputPath).toBe('C:\\Media\\clip_h264_2.mp4');
  });

  it('rejects outputPath === inputPath case-insensitively on Windows paths with OUTPUT_EQUALS_INPUT', () => {
    const cmd = buildFfmpegCommand(
      makeConfig({
        inputPath: 'C:\\Media\\Sample.MP4',
        outputFileName: 'sample.mp4',
        overwrite: true,
      })
    );

    expect(cmd.valid).toBe(false);
    const err = cmd.warnings.find((w) => w.code === 'OUTPUT_EQUALS_INPUT');
    expect(err).toBeDefined();
    expect(err?.level).toBe('error');
  });

  it('rejects missing input path with MISSING_INPUT', () => {
    const cmd = buildFfmpegCommand(makeConfig({ inputPath: '   ' }));
    expect(cmd.valid).toBe(false);
    expect(cmd.warnings.some((w) => w.code === 'MISSING_INPUT' && w.level === 'error')).toBe(true);
  });

  it('rejects explicit outputFileName when destination exists and overwrite is false (OUTPUT_EXISTS_NO_OVERWRITE)', () => {
    const cfg = makeConfig({
      inputPath: 'C:\\Media\\clip.mp4',
      outputFileName: 'existing_out.mp4',
      overwrite: false,
    });
    const blocked = buildFfmpegCommand(cfg, {
      fileExists: (candidate) => candidate === 'C:\\Media\\existing_out.mp4',
    });

    expect(blocked.valid).toBe(false);
    expect(blocked.outputPath).toBe('C:\\Media\\existing_out.mp4');
    expect(
      blocked.warnings.some(
        (w) => w.code === 'OUTPUT_EXISTS_NO_OVERWRITE' && w.level === 'error'
      )
    ).toBe(true);

    const allowed = buildFfmpegCommand(
      { ...cfg, overwrite: true },
      {
        fileExists: (candidate) => candidate === 'C:\\Media\\existing_out.mp4',
      }
    );
    expect(allowed.valid).toBe(true);
    expect(allowed.args[0]).toBe('-y');
    expect(
      allowed.warnings.some(
        (w) => w.code === 'OVERWRITE_ENABLED' && w.level === 'warning'
      )
    ).toBe(true);
  });
});

describe('commandBuilder — extract-audio container selection', () => {
  const cases: Array<{ audioCodec: string; expectedExt: string }> = [
    { audioCodec: 'aac', expectedExt: '.m4a' },
    { audioCodec: 'mp3', expectedExt: '.mp3' },
    { audioCodec: 'mp3float', expectedExt: '.mp3' },
    { audioCodec: 'opus', expectedExt: '.opus' },
    { audioCodec: 'flac', expectedExt: '.flac' },
    { audioCodec: 'vorbis', expectedExt: '.ogg' },
    { audioCodec: 'pcm_s16le', expectedExt: '.wav' },
  ];

  it.each(cases)(
    'selects $expectedExt for extract-audio when sourceMeta.audioCodec is $audioCodec',
    ({ audioCodec, expectedExt }) => {
      const cmd = buildFfmpegCommand(
        makeConfig({
          recipeId: 'extract-audio',
          inputPath: 'C:\\Media\\movie.mkv',
          sourceMeta: { audioCodec },
          video: { codec: 'none', resolution: 'original' },
          audio: { codec: 'copy' },
          subtitles: { mode: 'none' },
        })
      );

      expect(cmd.valid).toBe(true);
      expect(cmd.args).toContain('-vn');
      expect(cmd.args).toContain('-c:a');
      expect(cmd.args).toContain('copy');
      expect(cmd.outputPath.endsWith(expectedExt)).toBe(true);
    }
  );
});

describe('commandBuilder — stream copy vs filters validation', () => {
  it('rejects video filters when video.codec is copy or none (VIDEO_FILTER_WITH_COPY)', () => {
    const copyWithScale = buildFfmpegCommand(
      makeConfig({
        video: { codec: 'copy', resolution: '1080p' },
      })
    );
    expect(copyWithScale.valid).toBe(false);
    expect(copyWithScale.warnings.some((w) => w.code === 'VIDEO_FILTER_WITH_COPY')).toBe(true);

    const noneWithBurn = buildFfmpegCommand(
      makeConfig({
        video: { codec: 'none', resolution: 'original' },
        subtitles: { mode: 'burn_in', subtitleFilePath: 'C:\\Media\\sub.srt' },
      })
    );
    expect(noneWithBurn.valid).toBe(false);
    expect(noneWithBurn.warnings.some((w) => w.code === 'VIDEO_FILTER_WITH_COPY')).toBe(true);
  });

  it('rejects audio filters when audio.codec is copy or none (AUDIO_FILTER_WITH_COPY)', () => {
    const copyWithLoudnorm = buildFfmpegCommand(
      makeConfig({
        audio: { codec: 'copy', loudnorm: true },
      })
    );
    expect(copyWithLoudnorm.valid).toBe(false);
    expect(copyWithLoudnorm.warnings.some((w) => w.code === 'AUDIO_FILTER_WITH_COPY')).toBe(true);

    const noneWithSpeed = buildFfmpegCommand(
      makeConfig({
        audio: { codec: 'none', speedFactor: 1.5 },
      })
    );
    expect(noneWithSpeed.valid).toBe(false);
    expect(noneWithSpeed.warnings.some((w) => w.code === 'AUDIO_FILTER_WITH_COPY')).toBe(true);
  });
});

describe('commandBuilder — stream mapping & soft subtitles compatibility', () => {
  it('emits -map 0 -map 1:0 when mapAllStreams and soft_mux are enabled', () => {
    const cmd = buildFfmpegCommand(
      makeConfig({
        inputPath: 'C:\\Media\\movie.mkv',
        outputContainer: 'mp4',
        mapAllStreams: true,
        video: { codec: 'copy', resolution: 'original' },
        audio: { codec: 'copy' },
        subtitles: {
          mode: 'soft_mux',
          subtitleFilePath: 'C:\\Media\\subs.srt',
          language: 'eng',
        },
      })
    );

    expect(cmd.valid).toBe(true);
    const firstMap = cmd.args.indexOf('-map');
    expect(firstMap).toBeGreaterThan(-1);
    expect(cmd.args.slice(firstMap, firstMap + 4)).toEqual(['-map', '0', '-map', '1:0']);
    expect(cmd.args).toContain('-c:s');
    expect(cmd.args[cmd.args.indexOf('-c:s') + 1]).toBe('mov_text');
  });

  it('emits MP4_SUBTITLE_COMPAT warning when mapAllStreams + keep + mp4 has incompatible source subtitle codecs', () => {
    const cmd = buildFfmpegCommand(
      makeConfig({
        inputPath: 'C:\\Media\\anime.mkv',
        outputContainer: 'mp4',
        mapAllStreams: true,
        sourceMeta: { subtitleCodecs: ['ass', 'hdmv_pgs_subtitle'] },
        video: { codec: 'copy', resolution: 'original' },
        audio: { codec: 'copy' },
        subtitles: { mode: 'keep' },
      })
    );

    expect(cmd.valid).toBe(true);
    expect(cmd.args).toContain('-map');
    const warn = cmd.warnings.find((w) => w.code === 'MP4_SUBTITLE_COMPAT');
    expect(warn).toBeDefined();
    expect(warn?.level).toBe('warning');
    expect(warn?.message).toContain('ass');
  });
});

describe('commandBuilder — codec-family flags', () => {
  it('emits -crf and -preset for libx264 and libx265 (with optional -tag:v)', () => {
    const x264 = buildFfmpegCommand(
      makeConfig({
        video: { codec: 'libx264', crf: 20, preset: 'slow', resolution: 'original' },
      })
    );
    expect(x264.args).toEqual(expect.arrayContaining(['-c:v', 'libx264', '-crf', '20', '-preset', 'slow']));

    const x265 = buildFfmpegCommand(
      makeConfig({
        video: {
          codec: 'libx265',
          crf: 24,
          preset: 'medium',
          tag: 'hvc1',
          resolution: 'original',
        },
      })
    );
    expect(x265.args).toEqual(
      expect.arrayContaining(['-c:v', 'libx265', '-crf', '24', '-preset', 'medium', '-tag:v', 'hvc1'])
    );
  });

  it('emits -preset, -cq, and -rc vbr for h264_nvenc', () => {
    const nvenc = buildFfmpegCommand(
      makeConfig({
        video: { codec: 'h264_nvenc', preset: 'p5', cq: 23, resolution: 'original' },
      })
    );
    expect(nvenc.valid).toBe(true);
    expect(nvenc.args).toEqual(
      expect.arrayContaining(['-c:v', 'h264_nvenc', '-preset', 'p5', '-cq', '23', '-rc', 'vbr'])
    );
  });

  it('emits -preset and -global_quality for h264_qsv', () => {
    const qsv = buildFfmpegCommand(
      makeConfig({
        video: { codec: 'h264_qsv', preset: 'medium', cq: 22, resolution: 'original' },
      })
    );
    expect(qsv.valid).toBe(true);
    expect(qsv.args).toEqual(
      expect.arrayContaining(['-c:v', 'h264_qsv', '-preset', 'medium', '-global_quality', '22'])
    );
  });

  it('emits -quality, -rc cqp, -qp_i, -qp_p for h264_amf', () => {
    const amf = buildFfmpegCommand(
      makeConfig({
        video: { codec: 'h264_amf', preset: 'quality', cq: 21, resolution: 'original' },
      })
    );
    expect(amf.valid).toBe(true);
    expect(amf.args).toEqual(
      expect.arrayContaining([
        '-c:v',
        'h264_amf',
        '-quality',
        'quality',
        '-rc',
        'cqp',
        '-qp_i',
        '21',
        '-qp_p',
        '21',
      ])
    );
  });

  it('emits -crf and -b:v 0 for libvpx-vp9 and libaom-av1', () => {
    const vp9 = buildFfmpegCommand(
      makeConfig({
        outputContainer: 'webm',
        video: { codec: 'libvpx-vp9', crf: 31, resolution: 'original' },
        audio: { codec: 'libopus', bitrateKbps: 128 },
      })
    );
    expect(vp9.valid).toBe(true);
    expect(vp9.args).toEqual(
      expect.arrayContaining(['-c:v', 'libvpx-vp9', '-crf', '31', '-b:v', '0'])
    );

    const av1 = buildFfmpegCommand(
      makeConfig({
        outputContainer: 'mp4',
        video: { codec: 'libaom-av1', crf: 30, resolution: 'original' },
      })
    );
    expect(av1.valid).toBe(true);
    expect(av1.args).toEqual(
      expect.arrayContaining(['-c:v', 'libaom-av1', '-crf', '30', '-b:v', '0'])
    );
  });
});

describe('commandBuilder — trim placement & validation', () => {
  it('places fast trim -ss/-to before -i', () => {
    const cmd = buildFfmpegCommand(
      makeConfig({
        trim: { enabled: true, start: '00:00:05', end: '00:00:15', accurate: false },
        video: { codec: 'copy', resolution: 'original' },
        audio: { codec: 'copy' },
      })
    );
    expect(cmd.valid).toBe(true);
    const ssIdx = cmd.args.indexOf('-ss');
    const toIdx = cmd.args.indexOf('-to');
    const iIdx = cmd.args.indexOf('-i');
    expect(ssIdx).toBeGreaterThan(-1);
    expect(toIdx).toBeGreaterThan(ssIdx);
    expect(iIdx).toBeGreaterThan(toIdx);
  });

  it('places accurate trim -ss/-to after -i and warns with ACCURATE_TRIM_COPY when video.codec is copy', () => {
    const cmd = buildFfmpegCommand(
      makeConfig({
        trim: { enabled: true, start: '1.5', end: '12.5', accurate: true },
        video: { codec: 'copy', resolution: 'original' },
        audio: { codec: 'copy' },
      })
    );
    expect(cmd.valid).toBe(true);
    const iIdx = cmd.args.indexOf('-i');
    const ssIdx = cmd.args.indexOf('-ss');
    const toIdx = cmd.args.indexOf('-to');
    expect(iIdx).toBeGreaterThan(-1);
    expect(ssIdx).toBeGreaterThan(iIdx);
    expect(toIdx).toBeGreaterThan(ssIdx);
    expect(cmd.warnings.some((w) => w.code === 'ACCURATE_TRIM_COPY' && w.level === 'warning')).toBe(
      true
    );
  });

  it('validates MISSING_TRIM_BOUNDS, INVALID_TRIM_TIMESTAMP, and INVALID_TRIM_RANGE', () => {
    const missing = buildFfmpegCommand(
      makeConfig({ trim: { enabled: true, start: ' ', end: '' } })
    );
    expect(missing.valid).toBe(false);
    expect(missing.warnings.some((w) => w.code === 'MISSING_TRIM_BOUNDS')).toBe(true);

    const invalidTs = buildFfmpegCommand(
      makeConfig({ trim: { enabled: true, start: 'not-a-time', end: '00:99:00' } })
    );
    expect(invalidTs.valid).toBe(false);
    expect(
      invalidTs.warnings.filter((w) => w.code === 'INVALID_TRIM_TIMESTAMP').length
    ).toBe(2);

    const invalidRange = buildFfmpegCommand(
      makeConfig({ trim: { enabled: true, start: '00:00:20', end: '00:00:10' } })
    );
    expect(invalidRange.valid).toBe(false);
    expect(invalidRange.warnings.some((w) => w.code === 'INVALID_TRIM_RANGE')).toBe(true);

    expect(parseTimestampToSec('01:02:03.5')).toBe(3723.5);
    expect(parseTimestampToSec('02:30')).toBe(150);
    expect(parseTimestampToSec('42.25')).toBe(42.25);
    expect(parseTimestampToSec('-5')).toBeNull();
  });
});

describe('commandBuilder — subtitle filter escaping & atempo chaining', () => {
  it('escapes Windows drive letters, spaces, commas, brackets, and apostrophes in two-level subtitles= filter', () => {
    const trickyPath = "C:\\Users\\O'Connor\\mf's test, [1].srt";
    const escaped = escapeFilterPath(trickyPath);
    expect(escaped).toBe("C\\\\:/Users/O\\\\\\'Connor/mf\\\\\\'s\\ test\\,\\ \\[1\\].srt");

    const cmd = buildFfmpegCommand(
      makeConfig({
        video: { codec: 'libx264', crf: 20, resolution: 'original' },
        subtitles: { mode: 'burn_in', subtitleFilePath: trickyPath },
      })
    );
    expect(cmd.valid).toBe(true);
    const vfIdx = cmd.args.indexOf('-vf');
    expect(vfIdx).toBeGreaterThan(-1);
    expect(cmd.args[vfIdx + 1]).toBe(`subtitles=${escaped}`);
  });

  it('chains atempo filters cleanly for 0.25 and 4 speed factors', () => {
    expect(buildAtempoFilters(0.25)).toEqual(['atempo=0.5', 'atempo=0.5']);
    expect(buildAtempoFilters(4)).toEqual(['atempo=2', 'atempo=2']);

    const slowCmd = buildFfmpegCommand(
      makeConfig({
        audio: { codec: 'aac', bitrateKbps: 192, speedFactor: 0.25 },
      })
    );
    expect(slowCmd.args[slowCmd.args.indexOf('-af') + 1]).toBe('atempo=0.5,atempo=0.5');

    const fastCmd = buildFfmpegCommand(
      makeConfig({
        audio: { codec: 'aac', bitrateKbps: 192, speedFactor: 4 },
      })
    );
    expect(fastCmd.args[fastCmd.args.indexOf('-af') + 1]).toBe('atempo=2,atempo=2');
  });
});

describe('commandBuilder — PowerShell & Bash quoting and flag explanations', () => {
  it('quotes PowerShell args properly (+faststart unquoted, spaces double-quoted, specials single-quoted with doubled quotes)', () => {
    expect(quoteArg('+faststart', 'powershell')).toBe('+faststart');
    expect(quoteArg('-n', 'powershell')).toBe('-n');
    expect(quoteArg('C:\\Media\\clip.mp4', 'powershell')).toBe('C:\\Media\\clip.mp4');
    expect(quoteArg('C:\\Media\\my video.mp4', 'powershell')).toBe('"C:\\Media\\my video.mp4"');
    expect(quoteArg("C:\\Media\\$var(1)[2]&'file'.srt", 'powershell')).toBe(
      "'C:\\Media\\$var(1)[2]&''file''.srt'"
    );
  });

  it('quotes Bash args properly', () => {
    expect(quoteArg('+faststart', 'bash')).toBe('+faststart');
    expect(quoteArg('/tmp/my video.mp4', 'bash')).toBe('"/tmp/my video.mp4"');
    expect(quoteArg("/tmp/$it's [1].srt", 'bash')).toBe("'/tmp/$it'\\''s [1].srt'");

    const line = formatCommandLine('ffmpeg', ['-n', '-i', '/tmp/my video.mp4'], 'bash');
    expect(line).toBe('ffmpeg -n -i "/tmp/my video.mp4"');
  });

  it('produces complete flag-by-flag explanations covering safety, input, filters, codecs, container, and output', () => {
    const cmd = buildFfmpegCommand(
      makeConfig({
        inputPath: 'C:\\Media\\input.mkv',
        outputContainer: 'mp4',
        mapAllStreams: true,
        fastStart: true,
        trim: { enabled: true, start: '00:00:01', end: '00:00:05', accurate: false },
        video: {
          codec: 'libx265',
          crf: 24,
          preset: 'medium',
          pixelFormat: 'yuv420p',
          tag: 'hvc1',
          resolution: '720p',
        },
        audio: { codec: 'aac', bitrateKbps: 160, loudnorm: true },
        subtitles: { mode: 'none' },
      })
    );

    expect(cmd.valid).toBe(true);
    const categories = new Set(cmd.explanations.map((e) => e.category));
    expect(categories).toEqual(
      new Set(['safety', 'input', 'container', 'filter', 'video', 'audio', 'subtitle', 'output'])
    );
    expect(cmd.explanations[0].flag).toBe('-n');
    expect(cmd.explanations[cmd.explanations.length - 1].flag).toBe(cmd.outputPath);
    for (const exp of cmd.explanations) {
      expect(exp.flag.trim().length).toBeGreaterThan(0);
      expect(exp.description.trim().length).toBeGreaterThan(0);
    }
  });
});
