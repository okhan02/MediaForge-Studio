import { describe, expect, it } from 'vitest';
import { buildFfmpegCommand } from '../electron/ffmpeg/commandBuilder';
import { validateOperationConfig } from '../electron/security/ipcValidator';
import {
  applyRecipeToConfig,
  checkRecipeCompatibility,
  createDefaultOperationConfig,
  RECIPE_CATEGORIES,
  STARTER_RECIPES,
} from '../shared/recipes';
import type { FfmpegEnvironment, MediaProbeResult } from '../shared/types';

function makeEnvironment(overrides: Partial<FfmpegEnvironment> = {}): FfmpegEnvironment {
  return {
    ffmpeg: { available: true, path: 'C:\\ffmpeg\\bin\\ffmpeg.exe', version: '7.1', source: 'path' },
    ffprobe: { available: true, path: 'C:\\ffmpeg\\bin\\ffprobe.exe', version: '7.1', source: 'path' },
    ffplay: { available: true, path: 'C:\\ffmpeg\\bin\\ffplay.exe', version: '7.1', source: 'path' },
    encoders: [
      { name: 'libx264', codec: 'h264', type: 'video', hardware: false, vendor: 'software', description: 'H.264' },
      { name: 'libx265', codec: 'hevc', type: 'video', hardware: false, vendor: 'software', description: 'H.265' },
      { name: 'libvpx-vp9', codec: 'vp9', type: 'video', hardware: false, vendor: 'software', description: 'VP9' },
      { name: 'libaom-av1', codec: 'av1', type: 'video', hardware: false, vendor: 'software', description: 'AV1' },
      { name: 'h264_nvenc', codec: 'h264', type: 'video', hardware: true, vendor: 'nvidia', description: 'NVENC H.264' },
      { name: 'hevc_nvenc', codec: 'hevc', type: 'video', hardware: true, vendor: 'nvidia', description: 'NVENC HEVC' },
      { name: 'av1_nvenc', codec: 'av1', type: 'video', hardware: true, vendor: 'nvidia', description: 'NVENC AV1' },
      { name: 'h264_qsv', codec: 'h264', type: 'video', hardware: true, vendor: 'intel', description: 'QSV H.264' },
      { name: 'h264_amf', codec: 'h264', type: 'video', hardware: true, vendor: 'amd', description: 'AMF H.264' },
      { name: 'aac', codec: 'aac', type: 'audio', hardware: false, vendor: 'software', description: 'AAC' },
      { name: 'libmp3lame', codec: 'mp3', type: 'audio', hardware: false, vendor: 'software', description: 'MP3' },
      { name: 'libopus', codec: 'opus', type: 'audio', hardware: false, vendor: 'software', description: 'Opus' },
      { name: 'flac', codec: 'flac', type: 'audio', hardware: false, vendor: 'software', description: 'FLAC' },
      { name: 'mov_text', codec: 'mov_text', type: 'subtitle', hardware: false, vendor: 'software', description: 'MOV text' },
    ],
    hardwareEncoders: { nvenc: true, qsv: true, amf: true },
    checkedAt: '2026-12-05T00:00:00.000Z',
    ...overrides,
  };
}

function makeProbeResult(overrides: Partial<MediaProbeResult> = {}): MediaProbeResult {
  return {
    filePath: 'C:\\Media\\demo.mkv',
    fileName: 'demo.mkv',
    fileSizeBytes: 10_000_000,
    format: {
      filename: 'C:\\Media\\demo.mkv',
      formatName: 'matroska,webm',
      durationSec: 60,
      sizeBytes: 10_000_000,
      nbStreams: 2,
    },
    streams: [],
    videoStreams: [
      { index: 0, codecType: 'video', codecName: 'h264', width: 1920, height: 1080, isDefault: true },
    ],
    audioStreams: [
      { index: 1, codecType: 'audio', codecName: 'aac', sampleRate: 48000, channels: 2, isDefault: true },
    ],
    subtitleStreams: [],
    chapters: [],
    rawCommand: 'ffprobe ...',
    probedAt: '2026-12-05T00:00:00.000Z',
    ...overrides,
  };
}

describe('recipes — STARTER_RECIPES validation', () => {
  it('defines 25-35 recipes with unique IDs, valid categories, and non-empty metadata', () => {
    expect(STARTER_RECIPES.length).toBeGreaterThanOrEqual(25);
    expect(STARTER_RECIPES.length).toBeLessThanOrEqual(35);

    const ids = STARTER_RECIPES.map((r) => r.id);
    expect(new Set(ids).size).toBe(STARTER_RECIPES.length);
    expect(ids).toContain('compress-target-size');

    const validCategories = new Set(RECIPE_CATEGORIES.map((c) => c.id));
    for (const recipe of STARTER_RECIPES) {
      expect(validCategories.has(recipe.category)).toBe(true);
      expect(recipe.title.trim().length).toBeGreaterThan(0);
      expect(recipe.summary.trim().length).toBeGreaterThan(0);
      expect(recipe.defaultSuffix.startsWith('_')).toBe(true);
    }
  });

  it('produces valid -n commands and passes ipcValidator for every starter recipe', () => {
    const inputPath = 'C:\\Media\\demo.mkv';
    const syntheticSrt = "C:\\Media\\mf's test, [1].srt";

    for (const recipe of STARTER_RECIPES) {
      const base = createDefaultOperationConfig(inputPath, false);
      const applied = applyRecipeToConfig(base, recipe);
      if (recipe.requiresSubtitleFile) {
        applied.subtitles.subtitleFilePath = syntheticSrt;
      }

      const validated = validateOperationConfig(applied, { allowEmptyInput: false });
      const built = buildFfmpegCommand(validated);
      expect(built.valid).toBe(true);
      expect(built.overwrite).toBe(false);
      expect(built.args[0]).toBe('-n');
      expect(built.args).not.toContain('-y');
      expect(built.outputPath).not.toBe(inputPath);
      expect(built.outputPath).toContain(recipe.defaultSuffix);
      expect(built.warnings.some((w) => w.level === 'error')).toBe(false);
    }
  });

  it('requires a subtitle file for subtitle recipes when none is supplied', () => {
    const subRecipes = STARTER_RECIPES.filter((r) => r.requiresSubtitleFile);
    expect(subRecipes.map((r) => r.id)).toEqual(['soft-subtitles', 'burn-subtitles']);

    for (const recipe of subRecipes) {
      const applied = applyRecipeToConfig(
        createDefaultOperationConfig('C:\\Media\\demo.mp4', false),
        recipe
      );
      const built = buildFfmpegCommand(applied);
      expect(built.valid).toBe(false);
      expect(built.warnings.some((w) => w.code === 'MISSING_SUBTITLE_FILE')).toBe(true);
    }
  });

  it('sets mapAllStreams: true on soft-subtitles and emits -map 0 -map 1:0 so external SRT is not dropped', () => {
    const softSub = STARTER_RECIPES.find((r) => r.id === 'soft-subtitles');
    expect(softSub).toBeDefined();

    const applied = applyRecipeToConfig(
      createDefaultOperationConfig('C:\\Media\\with_existing_subs.mkv', false),
      softSub!
    );
    expect(applied.mapAllStreams).toBe(true);

    applied.subtitles.subtitleFilePath = 'C:\\Media\\external.srt';
    const built = buildFfmpegCommand(applied);
    expect(built.valid).toBe(true);
    const mapIdx = built.args.indexOf('-map');
    expect(mapIdx).toBeGreaterThan(-1);
    expect(built.args.slice(mapIdx, mapIdx + 4)).toEqual(['-map', '0', '-map', '1:0']);
  });
});

describe('recipes — checkRecipeCompatibility', () => {
  it('returns compatible when environment and probeResult satisfy recipe requirements', () => {
    const recipe = STARTER_RECIPES.find((r) => r.id === 'h264-compat')!;
    const res = checkRecipeCompatibility(recipe, makeEnvironment(), makeProbeResult());
    expect(res.status).toBe('compatible');
    expect(res.errors).toHaveLength(0);
    expect(res.missingEncoders).toHaveLength(0);
  });

  it('flags missing required hardware/software encoder as incompatible', () => {
    const nvenc = STARTER_RECIPES.find((r) => r.id === 'nvenc-h264')!;
    const envNoNvenc = makeEnvironment({
      encoders: makeEnvironment().encoders.filter((e) => e.name !== 'h264_nvenc'),
      hardwareEncoders: { nvenc: false, qsv: true, amf: true },
    });
    const res = checkRecipeCompatibility(nvenc, envNoNvenc, makeProbeResult());
    expect(res.status).toBe('incompatible');
    expect(res.missingEncoders).toContain('h264_nvenc');
    expect(res.reasons.some((r) => r.includes('NVIDIA NVENC'))).toBe(true);
  });

  it('flags missing video stream or missing audio stream in probeResult', () => {
    const h264 = STARTER_RECIPES.find((r) => r.id === 'h264-compat')!;
    const audioOnlyProbe = makeProbeResult({ videoStreams: [] });
    const videoMissing = checkRecipeCompatibility(h264, makeEnvironment(), audioOnlyProbe);
    expect(videoMissing.status).toBe('incompatible');
    expect(videoMissing.errors.some((e) => e.includes('no video stream'))).toBe(true);

    const extractAudio = STARTER_RECIPES.find((r) => r.id === 'extract-audio')!;
    const videoOnlyProbe = makeProbeResult({ audioStreams: [] });
    const audioMissing = checkRecipeCompatibility(extractAudio, makeEnvironment(), videoOnlyProbe);
    expect(audioMissing.status).toBe('incompatible');
    expect(audioMissing.errors.some((e) => e.includes('no audio stream'))).toBe(true);
  });

  it('warns on incompatible MP4 subtitle streams during remux and flags VP9 stream-copy to MP4', () => {
    const remux = STARTER_RECIPES.find((r) => r.id === 'remux-mkv-mp4')!;
    const assSubProbe = makeProbeResult({
      subtitleStreams: [{ index: 2, codecType: 'subtitle', codecName: 'ass', isDefault: true }],
    });
    const subWarn = checkRecipeCompatibility(remux, makeEnvironment(), assSubProbe);
    expect(subWarn.status).toBe('warning');
    expect(subWarn.warnings.some((w) => w.includes('ass'))).toBe(true);

    const vp9Probe = makeProbeResult({
      videoStreams: [{ index: 0, codecType: 'video', codecName: 'vp9', isDefault: true }],
    });
    const vp9Err = checkRecipeCompatibility(remux, makeEnvironment(), vp9Probe);
    expect(vp9Err.status).toBe('incompatible');
    expect(vp9Err.errors.some((e) => e.includes('vp9'))).toBe(true);
  });
});
