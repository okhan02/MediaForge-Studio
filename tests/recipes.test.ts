import { describe, expect, it } from 'vitest';
import { buildFfmpegCommand } from '../electron/ffmpeg/commandBuilder';
import {
  applyRecipeToConfig,
  createDefaultOperationConfig,
  STARTER_RECIPES,
} from '../shared/recipes';

describe('recipes — STARTER_RECIPES validation', () => {
  it('defines all 12 starter recipes with unique IDs and non-empty metadata', () => {
    expect(STARTER_RECIPES).toHaveLength(12);
    const ids = STARTER_RECIPES.map((r) => r.id);
    expect(new Set(ids).size).toBe(12);
    expect(ids).toContain('compress-target-size');

    for (const recipe of STARTER_RECIPES) {
      expect(recipe.title.trim().length).toBeGreaterThan(0);
      expect(recipe.summary.trim().length).toBeGreaterThan(0);
      expect(recipe.defaultSuffix.startsWith('_')).toBe(true);
    }
  });

  it('produces valid -n commands with distinct output paths for every starter recipe', () => {
    const inputPath = 'C:\\Media\\demo.mkv';
    const syntheticSrt = "C:\\Media\\mf's test, [1].srt";

    for (const recipe of STARTER_RECIPES) {
      const base = createDefaultOperationConfig(inputPath, false);
      const applied = applyRecipeToConfig(base, recipe);
      if (recipe.requiresSubtitleFile) {
        applied.subtitles.subtitleFilePath = syntheticSrt;
      }

      const built = buildFfmpegCommand(applied);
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
