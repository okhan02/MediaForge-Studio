import { createDefaultOperationConfig, RECIPE_CATEGORIES } from './recipes';
import type {
  AudioCodecOption,
  CustomPreset,
  EncodingPreset,
  OperationConfig,
  OutputContainer,
  PresetBundle,
  PresetImportSkippedItem,
  RecipeCategory,
  ResolutionPreset,
  SavePresetInput,
  SubtitleMode,
  VideoCodecOption,
  VideoRotation,
  VideoTransformConfig,
} from './types';

export const PRESET_BUNDLE_SCHEMA_VERSION = 1 as const;
export const MAX_PRESET_NAME_LENGTH = 80;
export const MAX_PRESET_DESCRIPTION_LENGTH = 500;
export const MAX_PRESET_ID_LENGTH = 80;
export const MAX_PRESET_SUFFIX_LENGTH = 64;
export const MAX_PRESETS_STORED = 500;
export const MAX_PRESETS_PER_BUNDLE = 200;
export const MAX_PRESET_BUNDLE_BYTES = 1024 * 1024; // 1 MiB

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;
const PRESET_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const VIDEO_TAG_RE = /^[A-Za-z0-9]{1,8}$/;
const INVALID_SUFFIX_CHARS_RE = /[\\/:"*?<>|]/;

const VALID_CATEGORIES = new Set<RecipeCategory>(RECIPE_CATEGORIES.map((c) => c.id));

const VIDEO_CODECS = new Set<VideoCodecOption>([
  'copy',
  'libx264',
  'libx265',
  'h264_nvenc',
  'hevc_nvenc',
  'h264_qsv',
  'hevc_qsv',
  'h264_amf',
  'hevc_amf',
  'libvpx-vp9',
  'libaom-av1',
  'av1_nvenc',
  'av1_qsv',
  'av1_amf',
  'none',
]);

const AUDIO_CODECS = new Set<AudioCodecOption>([
  'copy',
  'aac',
  'libmp3lame',
  'libopus',
  'flac',
  'none',
]);

const SUBTITLE_MODES = new Set<SubtitleMode>(['keep', 'none', 'soft_mux', 'burn_in']);

const RESOLUTION_PRESETS = new Set<ResolutionPreset>([
  'original',
  '2160p',
  '1080p',
  '720p',
  '480p',
  'custom',
]);

const ENCODING_PRESETS = new Set<EncodingPreset>([
  'ultrafast',
  'superfast',
  'veryfast',
  'faster',
  'fast',
  'medium',
  'slow',
  'slower',
  'veryslow',
  'p1',
  'p2',
  'p3',
  'p4',
  'p5',
  'p6',
  'p7',
  'speed',
  'balanced',
  'quality',
  'high_quality',
]);

const OUTPUT_CONTAINERS = new Set<OutputContainer>([
  'mp4',
  'mkv',
  'mov',
  'webm',
  'm4a',
  'mp3',
  'opus',
  'flac',
  'wav',
]);

const PIXEL_FORMATS = new Set<'yuv420p' | 'yuv420p10le' | 'auto'>([
  'yuv420p',
  'yuv420p10le',
  'auto',
]);

const ALLOWED_PATCH_KEYS = new Set([
  'outputContainer',
  'mapAllStreams',
  'fastStart',
  'trim',
  'video',
  'audio',
  'subtitles',
  'compression',
  'transform',
  'overwrite',
]);
const VIDEO_ROTATIONS = new Set<VideoRotation>([0, 90, 180, 270]);
const CROP_ASPECT_PRESETS = new Set(['free', '16:9', '9:16', '4:3', '1:1'] as const);

export class PresetValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PresetValidationError';
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively clones plain JSON structures while stripping `__proto__`, `constructor`,
 * and `prototype` keys and rejecting excessive nesting depth.
 */
export function stripPrototypePollution(value: unknown, depth = 0): unknown {
  if (depth > 12) {
    throw new PresetValidationError('Preset payload exceeds maximum nesting depth.');
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripPrototypePollution(item, depth + 1));
  }
  if (isPlainObject(value)) {
    const clean: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      clean[key] = stripPrototypePollution(value[key], depth + 1);
    }
    return { ...clean };
  }
  return value;
}

function assertPlainObject(value: unknown, label: string): Record<string, unknown> {
  if (!isPlainObject(value)) {
    throw new PresetValidationError(`${label} must be a plain object.`);
  }
  return value;
}

function assertCleanString(
  value: unknown,
  label: string,
  opts: { allowEmpty?: boolean; maxLength: number }
): string {
  if (typeof value !== 'string') {
    throw new PresetValidationError(`${label} must be a string.`);
  }
  if (CONTROL_CHAR_RE.test(value)) {
    throw new PresetValidationError(`${label} contains invalid control characters.`);
  }
  const trimmed = value.trim();
  if (!opts.allowEmpty && trimmed.length === 0) {
    throw new PresetValidationError(`${label} must not be empty.`);
  }
  if (trimmed.length > opts.maxLength) {
    throw new PresetValidationError(
      `${label} exceeds maximum length of ${opts.maxLength} characters.`
    );
  }
  return trimmed;
}

function assertFiniteNumberInRange(
  value: unknown,
  label: string,
  min: number,
  max: number,
  integer = false
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new PresetValidationError(`${label} must be a finite number.`);
  }
  if (integer && !Number.isInteger(value)) {
    throw new PresetValidationError(`${label} must be an integer.`);
  }
  if (value < min || value > max) {
    throw new PresetValidationError(`${label} must be between ${min} and ${max}.`);
  }
  return value;
}

function assertEnum<T extends string>(value: unknown, label: string, allowed: ReadonlySet<T>): T {
  if (typeof value !== 'string' || !allowed.has(value as T)) {
    throw new PresetValidationError(`${label} has an unsupported value.`);
  }
  return value as T;
}

export function sanitizePresetSuffix(raw: unknown): string {
  if (raw === undefined || raw === null) {
    return '_custom';
  }
  const str = assertCleanString(raw, 'defaultSuffix', {
    allowEmpty: true,
    maxLength: MAX_PRESET_SUFFIX_LENGTH,
  });
  if (!str) return '_custom';
  if (INVALID_SUFFIX_CHARS_RE.test(str) || str.includes('..')) {
    throw new PresetValidationError('defaultSuffix contains invalid path or filename characters.');
  }
  return str.startsWith('_') ? str : `_${str}`;
}

export function buildPresetConfigPatch(
  config: OperationConfig
): Omit<Partial<OperationConfig>, 'inputPath'> {
  const patch: Record<string, unknown> = {};
  const record = config as unknown as Record<string, unknown>;
  for (const key of ALLOWED_PATCH_KEYS) {
    if (record[key] !== undefined) {
      patch[key] = record[key];
    }
  }
  return patch as Omit<Partial<OperationConfig>, 'inputPath'>;
}

export function validatePresetConfigPatch(
  rawPatch: unknown
): Omit<Partial<OperationConfig>, 'inputPath'> {
  const sanitized = stripPrototypePollution(rawPatch);
  const obj = assertPlainObject(sanitized, 'configPatch');

  for (const key of Object.keys(obj)) {
    if (!ALLOWED_PATCH_KEYS.has(key)) {
      throw new PresetValidationError(`Unsupported configPatch field: "${key}".`);
    }
  }

  const result: Omit<Partial<OperationConfig>, 'inputPath'> = {};

  if (obj.outputContainer !== undefined) {
    result.outputContainer = assertEnum(
      obj.outputContainer,
      'configPatch.outputContainer',
      OUTPUT_CONTAINERS
    );
  }

  if (obj.mapAllStreams !== undefined) {
    if (typeof obj.mapAllStreams !== 'boolean') {
      throw new PresetValidationError('configPatch.mapAllStreams must be a boolean.');
    }
    result.mapAllStreams = obj.mapAllStreams;
  }

  if (obj.fastStart !== undefined) {
    if (typeof obj.fastStart !== 'boolean') {
      throw new PresetValidationError('configPatch.fastStart must be a boolean.');
    }
    result.fastStart = obj.fastStart;
  }

  if (obj.trim !== undefined) {
    const trimObj = assertPlainObject(obj.trim, 'configPatch.trim');
    if (typeof trimObj.enabled !== 'boolean') {
      throw new PresetValidationError('configPatch.trim.enabled must be a boolean.');
    }
    result.trim = {
      enabled: trimObj.enabled,
      start:
        trimObj.start !== undefined
          ? assertCleanString(trimObj.start, 'configPatch.trim.start', {
              allowEmpty: true,
              maxLength: 64,
            })
          : undefined,
      end:
        trimObj.end !== undefined
          ? assertCleanString(trimObj.end, 'configPatch.trim.end', {
              allowEmpty: true,
              maxLength: 64,
            })
          : undefined,
      accurate:
        trimObj.accurate !== undefined
          ? (() => {
              if (typeof trimObj.accurate !== 'boolean') {
                throw new PresetValidationError('configPatch.trim.accurate must be a boolean.');
              }
              return trimObj.accurate;
            })()
          : undefined,
    };
  }

  if (obj.video !== undefined) {
    const vObj = assertPlainObject(obj.video, 'configPatch.video');
    const codec = assertEnum(vObj.codec, 'configPatch.video.codec', VIDEO_CODECS);
    const resolution = assertEnum(
      vObj.resolution,
      'configPatch.video.resolution',
      RESOLUTION_PRESETS
    );

    const validateDim = (val: unknown, label: string): number | undefined => {
      if (val === undefined) return undefined;
      if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val)) {
        throw new PresetValidationError(`${label} must be a finite integer.`);
      }
      if (val === -2 || val === -1) return val;
      if (val < 16 || val > 16384) {
        throw new PresetValidationError(`${label} must be -2, -1, or between 16 and 16384.`);
      }
      return val;
    };

    const tag =
      vObj.tag !== undefined
        ? assertCleanString(vObj.tag, 'configPatch.video.tag', {
            allowEmpty: true,
            maxLength: 32,
          })
        : undefined;
    if (tag && !VIDEO_TAG_RE.test(tag)) {
      throw new PresetValidationError(
        'configPatch.video.tag must be 1 to 8 alphanumeric characters.'
      );
    }

    result.video = {
      codec,
      resolution,
      crf:
        vObj.crf !== undefined
          ? assertFiniteNumberInRange(vObj.crf, 'configPatch.video.crf', 0, 63)
          : undefined,
      cq:
        vObj.cq !== undefined
          ? assertFiniteNumberInRange(vObj.cq, 'configPatch.video.cq', 0, 63)
          : undefined,
      targetBitrateKbps:
        vObj.targetBitrateKbps !== undefined
          ? assertFiniteNumberInRange(
              vObj.targetBitrateKbps,
              'configPatch.video.targetBitrateKbps',
              50,
              500_000
            )
          : undefined,
      twoPass:
        vObj.twoPass !== undefined
          ? (() => {
              if (typeof vObj.twoPass !== 'boolean') {
                throw new PresetValidationError('configPatch.video.twoPass must be a boolean.');
              }
              return vObj.twoPass;
            })()
          : undefined,
      preset:
        vObj.preset !== undefined
          ? assertEnum(vObj.preset, 'configPatch.video.preset', ENCODING_PRESETS)
          : undefined,
      pixelFormat:
        vObj.pixelFormat !== undefined
          ? assertEnum(vObj.pixelFormat, 'configPatch.video.pixelFormat', PIXEL_FORMATS)
          : undefined,
      tag: tag || undefined,
      customWidth: validateDim(vObj.customWidth, 'configPatch.video.customWidth'),
      customHeight: validateDim(vObj.customHeight, 'configPatch.video.customHeight'),
      speedFactor:
        vObj.speedFactor !== undefined
          ? assertFiniteNumberInRange(vObj.speedFactor, 'configPatch.video.speedFactor', 0.1, 100)
          : undefined,
    };
  }

  if (obj.audio !== undefined) {
    const aObj = assertPlainObject(obj.audio, 'configPatch.audio');
    result.audio = {
      codec: assertEnum(aObj.codec, 'configPatch.audio.codec', AUDIO_CODECS),
      streamIndex:
        aObj.streamIndex !== undefined
          ? (() => {
              const idx = assertFiniteNumberInRange(
                aObj.streamIndex,
                'configPatch.audio.streamIndex',
                0,
                255
              );
              if (!Number.isInteger(idx)) {
                throw new PresetValidationError('configPatch.audio.streamIndex must be an integer.');
              }
              return idx;
            })()
          : undefined,
      bitrateKbps:
        aObj.bitrateKbps !== undefined
          ? assertFiniteNumberInRange(aObj.bitrateKbps, 'configPatch.audio.bitrateKbps', 8, 2048)
          : undefined,
      volume:
        aObj.volume !== undefined
          ? assertFiniteNumberInRange(aObj.volume, 'configPatch.audio.volume', 0, 5)
          : undefined,
      fadeInSec:
        aObj.fadeInSec !== undefined
          ? assertFiniteNumberInRange(aObj.fadeInSec, 'configPatch.audio.fadeInSec', 0, 3600)
          : undefined,
      fadeOutSec:
        aObj.fadeOutSec !== undefined
          ? assertFiniteNumberInRange(aObj.fadeOutSec, 'configPatch.audio.fadeOutSec', 0, 3600)
          : undefined,
      loudnorm:
        aObj.loudnorm !== undefined
          ? (() => {
              if (typeof aObj.loudnorm !== 'boolean') {
                throw new PresetValidationError('configPatch.audio.loudnorm must be a boolean.');
              }
              return aObj.loudnorm;
            })()
          : undefined,
      speedFactor:
        aObj.speedFactor !== undefined
          ? assertFiniteNumberInRange(aObj.speedFactor, 'configPatch.audio.speedFactor', 0.1, 100)
          : undefined,
    };
  }

  if (obj.subtitles !== undefined) {
    const sObj = assertPlainObject(obj.subtitles, 'configPatch.subtitles');
    result.subtitles = {
      mode: assertEnum(sObj.mode, 'configPatch.subtitles.mode', SUBTITLE_MODES),
      language:
        sObj.language !== undefined
          ? assertCleanString(sObj.language, 'configPatch.subtitles.language', {
              allowEmpty: true,
              maxLength: 32,
            })
          : undefined,
    };
  }

  if (obj.compression !== undefined) {
    const cObj = assertPlainObject(obj.compression, 'configPatch.compression');
    const targetSizeUnit = assertEnum(
      cObj.targetSizeUnit,
      'configPatch.compression.targetSizeUnit',
      new Set(['MB', 'GB'] as const)
    );
    const targetSizeValue = assertFiniteNumberInRange(
      cObj.targetSizeValue,
      'configPatch.compression.targetSizeValue',
      0.001,
      1_000_000
    );
    const targetSizeBytes = assertFiniteNumberInRange(
      cObj.targetSizeBytes,
      'configPatch.compression.targetSizeBytes',
      1,
      1024 * 1024 * 1024 * 1024
    );
    const containerOverheadPercent =
      cObj.containerOverheadPercent !== undefined
        ? assertFiniteNumberInRange(
            cObj.containerOverheadPercent,
            'configPatch.compression.containerOverheadPercent',
            0,
            50
          )
        : undefined;
    result.compression = {
      targetSizeValue,
      targetSizeUnit,
      targetSizeBytes,
      containerOverheadPercent,
    };
  }

  if (obj.transform !== undefined) {
    const tObj = assertPlainObject(obj.transform, 'configPatch.transform');
    const rotate = tObj.rotate as VideoRotation;
    if (typeof rotate !== 'number' || !VIDEO_ROTATIONS.has(rotate)) {
      throw new PresetValidationError('configPatch.transform.rotate must be 0, 90, 180, or 270.');
    }
    if (typeof tObj.flipHorizontal !== 'boolean') {
      throw new PresetValidationError('configPatch.transform.flipHorizontal must be a boolean.');
    }
    if (typeof tObj.flipVertical !== 'boolean') {
      throw new PresetValidationError('configPatch.transform.flipVertical must be a boolean.');
    }
    const cropObj = assertPlainObject(tObj.crop, 'configPatch.transform.crop');
    if (typeof cropObj.enabled !== 'boolean') {
      throw new PresetValidationError('configPatch.transform.crop.enabled must be a boolean.');
    }
    const assertIntMin = (val: unknown, label: string, min: number): number => {
      if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val) || val < min) {
        throw new PresetValidationError(`${label} must be a finite integer >= ${min}.`);
      }
      return val;
    };
    const transform: VideoTransformConfig = {
      rotate,
      flipHorizontal: tObj.flipHorizontal,
      flipVertical: tObj.flipVertical,
      crop: {
        enabled: cropObj.enabled,
        x: assertIntMin(cropObj.x, 'configPatch.transform.crop.x', 0),
        y: assertIntMin(cropObj.y, 'configPatch.transform.crop.y', 0),
        width: assertIntMin(cropObj.width, 'configPatch.transform.crop.width', 2),
        height: assertIntMin(cropObj.height, 'configPatch.transform.crop.height', 2),
        aspectPreset:
          cropObj.aspectPreset !== undefined
            ? assertEnum(
                cropObj.aspectPreset,
                'configPatch.transform.crop.aspectPreset',
                CROP_ASPECT_PRESETS
              )
            : undefined,
      },
    };
    result.transform = transform;
  }

  return result;
}

export function validateSavePresetInput(raw: unknown): SavePresetInput {
  const sanitized = stripPrototypePollution(raw);
  const obj = assertPlainObject(sanitized, 'preset');

  let id: string | undefined;
  if (obj.id !== undefined) {
    const trimmedId = assertCleanString(obj.id, 'preset.id', {
      allowEmpty: true,
      maxLength: MAX_PRESET_ID_LENGTH,
    });
    if (trimmedId.length > 0) {
      if (!PRESET_ID_RE.test(trimmedId)) {
        throw new PresetValidationError(
          'preset.id may only contain letters, numbers, hyphens, and underscores.'
        );
      }
      id = trimmedId;
    }
  }

  const name = assertCleanString(obj.name, 'preset.name', {
    allowEmpty: false,
    maxLength: MAX_PRESET_NAME_LENGTH,
  });

  const description =
    obj.description !== undefined
      ? assertCleanString(obj.description, 'preset.description', {
          allowEmpty: true,
          maxLength: MAX_PRESET_DESCRIPTION_LENGTH,
        })
      : '';

  const category =
    obj.category !== undefined
      ? assertEnum(obj.category, 'preset.category', VALID_CATEGORIES)
      : 'utilities';

  const defaultSuffix = sanitizePresetSuffix(obj.defaultSuffix);
  const configPatch = validatePresetConfigPatch(obj.configPatch);

  return {
    id,
    name,
    description,
    category,
    defaultSuffix,
    configPatch,
  };
}

export function validateStoredPreset(raw: unknown): CustomPreset {
  const sanitized = stripPrototypePollution(raw);
  const obj = assertPlainObject(sanitized, 'preset');

  const id = assertCleanString(obj.id, 'preset.id', {
    allowEmpty: false,
    maxLength: MAX_PRESET_ID_LENGTH,
  });
  if (!PRESET_ID_RE.test(id)) {
    throw new PresetValidationError(
      'preset.id may only contain letters, numbers, hyphens, and underscores.'
    );
  }

  const name = assertCleanString(obj.name, 'preset.name', {
    allowEmpty: false,
    maxLength: MAX_PRESET_NAME_LENGTH,
  });

  const description =
    obj.description !== undefined
      ? assertCleanString(obj.description, 'preset.description', {
          allowEmpty: true,
          maxLength: MAX_PRESET_DESCRIPTION_LENGTH,
        })
      : '';

  const category = assertEnum(obj.category, 'preset.category', VALID_CATEGORIES);
  const defaultSuffix = sanitizePresetSuffix(obj.defaultSuffix);
  const configPatch = validatePresetConfigPatch(obj.configPatch);

  const nowIso = new Date().toISOString();
  const createdAt =
    typeof obj.createdAt === 'string' && !Number.isNaN(Date.parse(obj.createdAt))
      ? obj.createdAt
      : nowIso;
  const updatedAt =
    typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? obj.updatedAt
      : createdAt;

  return {
    id,
    name,
    description,
    category,
    defaultSuffix,
    configPatch,
    createdAt,
    updatedAt,
  };
}

export function validatePresetBundlePayload(raw: unknown): {
  validPresets: CustomPreset[];
  skipped: PresetImportSkippedItem[];
} {
  const sanitized = stripPrototypePollution(raw);
  const obj = assertPlainObject(sanitized, 'Preset bundle');

  if (obj.schemaVersion !== PRESET_BUNDLE_SCHEMA_VERSION) {
    throw new PresetValidationError(
      `Unsupported preset bundle schemaVersion: ${String(obj.schemaVersion)}. Expected ${PRESET_BUNDLE_SCHEMA_VERSION}.`
    );
  }

  if (!Array.isArray(obj.presets)) {
    throw new PresetValidationError('Preset bundle "presets" field must be an array.');
  }

  if (obj.presets.length > MAX_PRESETS_PER_BUNDLE) {
    throw new PresetValidationError(
      `Preset bundle exceeds maximum of ${MAX_PRESETS_PER_BUNDLE} presets.`
    );
  }

  const validPresets: CustomPreset[] = [];
  const skipped: PresetImportSkippedItem[] = [];

  obj.presets.forEach((entry, index) => {
    const maybeName =
      isPlainObject(entry) && typeof entry.name === 'string' ? entry.name.trim() : undefined;
    try {
      validPresets.push(validateStoredPreset(entry));
    } catch (err) {
      skipped.push({
        index,
        name: maybeName || undefined,
        reason: err instanceof Error ? err.message : 'Invalid preset entry.',
      });
    }
  });

  return { validPresets, skipped };
}

export function buildPresetBundle(presets: CustomPreset[], appVersion?: string): PresetBundle {
  return {
    schemaVersion: PRESET_BUNDLE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    ...(appVersion ? { appVersion } : {}),
    presets,
  };
}

export function applyPresetToConfig(
  current: OperationConfig,
  preset: CustomPreset
): OperationConfig {
  const base = createDefaultOperationConfig(current.inputPath, current.overwrite);
  const patch = preset.configPatch;

  return {
    ...base,
    sourceMeta: current.sourceMeta,
    outputDir: current.outputDir,
    recipeId: undefined,
    outputContainer: patch.outputContainer,
    outputFileName: undefined,
    overwrite: current.overwrite,
    mapAllStreams: patch.mapAllStreams ?? base.mapAllStreams,
    fastStart: patch.fastStart ?? base.fastStart,
    trim: patch.trim
      ? {
          ...base.trim,
          ...patch.trim,
        }
      : base.trim,
    video: {
      ...base.video,
      ...(patch.video ?? {}),
      ...(patch.video?.targetBitrateKbps !== undefined ? { crf: undefined } : {}),
    },
    audio: {
      ...base.audio,
      ...(patch.audio ?? {}),
    },
    subtitles: {
      ...base.subtitles,
      ...(patch.subtitles ?? {}),
      subtitleFilePath: undefined,
    },
    compression: patch.compression ? { ...patch.compression } : undefined,
  };
}
