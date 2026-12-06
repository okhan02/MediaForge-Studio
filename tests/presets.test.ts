import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IpcValidationError,
  validatePresetId,
  validatePresetIdList,
  validateSavePresetPayload,
} from '../electron/security/ipcValidator';
import {
  MAX_PRESET_BUNDLE_BYTES,
  PresetValidationError,
  applyPresetToConfig,
  buildPresetConfigPatch,
  stripPrototypePollution,
  validatePresetBundlePayload,
  validateSavePresetInput,
} from '../shared/presets';
import { createDefaultOperationConfig } from '../shared/recipes';

let tempUserDataDir = '';

vi.mock('electron', () => ({
  app: {
    getPath: () => tempUserDataDir,
  },
}));

import {
  deletePreset,
  exportPresetsToFile,
  importPresetsFromFile,
  loadPresets,
  savePreset,
} from '../electron/presets';

describe('shared/presets validation & sanitization', () => {
  it('validates clean SavePresetInput and applies preset without forcing overwrite', () => {
    const validated = validateSavePresetInput({
      name: '  Web 1080p  ',
      description: 'Clean web MP4',
      category: 'social-web',
      defaultSuffix: 'web1080',
      configPatch: {
        outputContainer: 'mp4',
        fastStart: true,
        video: { codec: 'libx264', crf: 21, resolution: '1080p' },
        audio: { codec: 'aac', bitrateKbps: 128 },
        subtitles: { mode: 'none' },
      },
    });

    expect(validated.name).toBe('Web 1080p');
    expect(validated.defaultSuffix).toBe('_web1080');

    const base = createDefaultOperationConfig('C:\\Media\\clip.mkv', false);
    const applied = applyPresetToConfig(base, {
      ...validated,
      id: 'web-1080p',
      description: validated.description ?? '',
      category: validated.category ?? 'social-web',
      defaultSuffix: validated.defaultSuffix ?? '_web1080',
      createdAt: '2026-12-05T00:00:00.000Z',
      updatedAt: '2026-12-05T00:00:00.000Z',
    });
    expect(applied.overwrite).toBe(false);
    expect(applied.outputContainer).toBe('mp4');
    expect(applied.video.crf).toBe(21);
  });

  it('buildPresetConfigPatch strips file/session fields (outputDir, outputFileName, recipeId, sourceMeta) so savePreset succeeds', () => {
    const base = createDefaultOperationConfig('C:\\Media\\demo_1080p.mp4', false);
    const fullConfig = {
      ...base,
      recipeId: 'h264-compat',
      outputContainer: 'mp4' as const,
      outputDir: 'C:\\Media\\out',
      outputFileName: 'demo_1080p_h264',
      sourceMeta: { durationSec: 10, width: 1920, height: 1080 },
    };

    const configPatch = buildPresetConfigPatch(fullConfig);
    expect(configPatch).not.toHaveProperty('inputPath');
    expect(configPatch).not.toHaveProperty('outputDir');
    expect(configPatch).not.toHaveProperty('outputFileName');
    expect(configPatch).not.toHaveProperty('recipeId');
    expect(configPatch).not.toHaveProperty('sourceMeta');

    const validated = validateSavePresetInput({
      name: 'Web 1080p Balanced',
      description: 'H.264 CRF 21',
      category: 'convert',
      defaultSuffix: '_web1080p',
      configPatch,
    });
    expect(validated.configPatch.outputContainer).toBe('mp4');
  });

  it('strips prototype-pollution keys and rejects invalid codecs, ranges, and extra fields', () => {
    const pollutedJson = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"x":1}},"name":"Safe","configPatch":{"video":{"codec":"libx264","resolution":"original"}}}'
    ) as unknown;

    const stripped = stripPrototypePollution(pollutedJson) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(stripped, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(stripped, 'constructor')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const validated = validateSavePresetInput(pollutedJson);
    expect(validated.name).toBe('Safe');

    expect(() =>
      validateSavePresetInput({
        name: 'Bad Codec',
        configPatch: { video: { codec: 'rm -rf /', resolution: 'original' } },
      })
    ).toThrowError(PresetValidationError);

    expect(() =>
      validateSavePresetInput({
        name: 'Bad CRF',
        configPatch: { video: { codec: 'libx264', resolution: 'original', crf: 999 } },
      })
    ).toThrowError(PresetValidationError);

    expect(() =>
      validateSavePresetInput({
        name: 'Bad InputPath Injection',
        configPatch: { inputPath: 'C:\\evil.mp4', video: { codec: 'copy', resolution: 'original' } },
      })
    ).toThrowError(PresetValidationError);

    expect(() =>
      validateSavePresetInput({
        name: 'Bad\0Name',
        configPatch: { video: { codec: 'copy', resolution: 'original' } },
      })
    ).toThrowError(PresetValidationError);
  });

  it('validates PresetBundle schemaVersion and collects invalid entries in skipped', () => {
    expect(() =>
      validatePresetBundlePayload({ schemaVersion: 99, presets: [] })
    ).toThrowError(PresetValidationError);

    const parsed = validatePresetBundlePayload({
      schemaVersion: 1,
      exportedAt: '2026-12-05T00:00:00.000Z',
      presets: [
        {
          id: 'good-1',
          name: 'Good Preset',
          description: 'Valid',
          category: 'compression',
          defaultSuffix: '_good',
          configPatch: { video: { codec: 'libx264', resolution: '1080p' } },
        },
        {
          id: 'bad-codec',
          name: 'Evil Codec',
          description: '',
          category: 'compression',
          defaultSuffix: '_bad',
          configPatch: { video: { codec: 'not_a_codec', resolution: 'original' } },
        },
      ],
    });

    expect(parsed.validPresets).toHaveLength(1);
    expect(parsed.validPresets[0].id).toBe('good-1');
    expect(parsed.skipped).toHaveLength(1);
    expect(parsed.skipped[0].name).toBe('Evil Codec');
  });
});

describe('electron/presets CRUD, collision handling, and import/export security', () => {
  beforeEach(() => {
    tempUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-presets-test-'));
  });

  afterEach(() => {
    fs.rmSync(tempUserDataDir, { recursive: true, force: true });
  });

  it('supports create, update, name-collision disambiguation, and delete', () => {
    expect(loadPresets()).toEqual([]);

    const created = savePreset({
      name: 'My H264',
      description: 'First',
      category: 'compression',
      configPatch: { video: { codec: 'libx264', crf: 20, resolution: 'original' } },
    });
    expect(created.id).toBeTruthy();
    expect(created.name).toBe('My H264');
    expect(loadPresets()).toHaveLength(1);

    // Creating another preset with the same name disambiguates instead of overwriting
    const duplicate = savePreset({
      name: 'my h264',
      description: 'Second',
      category: 'compression',
      configPatch: { video: { codec: 'libx264', crf: 22, resolution: 'original' } },
    });
    expect(duplicate.id).not.toBe(created.id);
    expect(duplicate.name).toBe('my h264 (2)');
    expect(loadPresets()).toHaveLength(2);

    // Updating by ID preserves ID and updates fields
    const updated = savePreset({
      id: created.id,
      name: 'My H264 Updated',
      description: 'Updated desc',
      category: 'compression',
      configPatch: { video: { codec: 'libx264', crf: 18, resolution: 'original' } },
    });
    expect(updated.id).toBe(created.id);
    expect(updated.name).toBe('My H264 Updated');
    expect(loadPresets()).toHaveLength(2);

    expect(deletePreset(created.id)).toBe(true);
    expect(deletePreset('nonexistent-id')).toBe(false);
    expect(loadPresets()).toHaveLength(1);
  });

  it('exports and imports presets without silently overwriting existing presets', () => {
    const p1 = savePreset({
      name: 'Archive HEVC',
      category: 'convert',
      configPatch: { outputContainer: 'mkv', video: { codec: 'libx265', crf: 20, resolution: 'original' } },
    });

    const bundlePath = path.join(tempUserDataDir, 'export.json');
    const exportedCount = exportPresetsToFile(bundlePath, [p1.id], undefined, '0.1.0');
    expect(exportedCount).toBe(1);
    expect(fs.existsSync(bundlePath)).toBe(true);

    // Import into the same store: should NOT overwrite p1, should disambiguate ID & name
    const importedResult = importPresetsFromFile(bundlePath);
    expect(importedResult.imported).toHaveLength(1);
    expect(importedResult.skipped).toHaveLength(0);
    expect(importedResult.imported[0].id).not.toBe(p1.id);
    expect(importedResult.imported[0].name).toBe('Archive HEVC (2)');
    expect(importedResult.totalPresets).toBe(2);
  });

  it('rejects malformed JSON and oversized preset bundle files before parsing', () => {
    const malformedPath = path.join(tempUserDataDir, 'bad.json');
    fs.writeFileSync(malformedPath, '{ not valid json', 'utf8');
    expect(() => importPresetsFromFile(malformedPath)).toThrowError(PresetValidationError);

    const oversizedPath = path.join(tempUserDataDir, 'huge.json');
    const hugeBuf = Buffer.alloc(MAX_PRESET_BUNDLE_BYTES + 1024, ' ');
    fs.writeFileSync(oversizedPath, hugeBuf);
    expect(() => importPresetsFromFile(oversizedPath)).toThrowError(/exceeds maximum allowed size/);
  });
});

describe('ipcValidator preset boundary checks', () => {
  it('validates preset save payloads, preset IDs, and preset ID lists', () => {
    expect(validatePresetId('my-preset_1')).toBe('my-preset_1');
    expect(() => validatePresetId('../evil')).toThrowError(IpcValidationError);
    expect(() => validatePresetId('')).toThrowError(IpcValidationError);

    expect(validatePresetIdList(undefined)).toBeUndefined();
    expect(validatePresetIdList(['a-1', 'b_2'])).toEqual(['a-1', 'b_2']);
    expect(() => validatePresetIdList('not-an-array')).toThrowError(IpcValidationError);

    expect(() =>
      validateSavePresetPayload({
        name: 'Bad',
        configPatch: { video: { codec: 'evil', resolution: 'original' } },
      })
    ).toThrowError(IpcValidationError);
  });
});
