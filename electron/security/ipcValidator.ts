import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AppSettings,
  AudioCodecOption,
  EncodingPreset,
  FileDialogFilter,
  HistoryExportFormat,
  OperationConfig,
  OutputContainer,
  QualityAnalysisRequest,
  QualityMetric,
  ResolutionPreset,
  SavePresetInput,
  ShellSyntax,
  SourceStreamMeta,
  SubtitleMode,
  VideoCodecOption,
  VideoRotation,
  VideoTransformConfig,
  WatchFolderRule,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
} from '../../shared/types';
import { validateWatchFolderPaths } from './pathSafety';
import { PresetValidationError, stripPrototypePollution, validateSavePresetInput } from '../../shared/presets';
import {
  MAX_WORKFLOW_DESCRIPTION_LENGTH,
  MAX_WORKFLOW_EDGES,
  MAX_WORKFLOW_ID_LENGTH,
  MAX_WORKFLOW_NAME_LENGTH,
  MAX_WORKFLOW_NODES,
  WORKFLOW_NODE_TYPES,
  validateWorkflowGraph,
} from '../../shared/workflows';
import { STARTER_RECIPES } from '../../shared/recipes';

export const MAX_PATH_LENGTH = 4096;
export const MAX_SHORT_STRING_LENGTH = 256;
export const MAX_SUFFIX_LENGTH = 64;
export const MAX_ARRAY_ITEMS = 500;
export const MAX_DIALOG_FILTERS = 50;
export const MAX_FILTER_EXTENSIONS = 50;

export const VIDEO_CODECS: ReadonlySet<VideoCodecOption> = new Set([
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

export const AUDIO_CODECS: ReadonlySet<AudioCodecOption> = new Set([
  'copy',
  'aac',
  'libmp3lame',
  'libopus',
  'flac',
  'none',
]);

export const SUBTITLE_MODES: ReadonlySet<SubtitleMode> = new Set([
  'keep',
  'none',
  'soft_mux',
  'burn_in',
]);

export const RESOLUTION_PRESETS: ReadonlySet<ResolutionPreset> = new Set([
  'original',
  '2160p',
  '1080p',
  '720p',
  '480p',
  'custom',
]);

export const ENCODING_PRESETS: ReadonlySet<EncodingPreset> = new Set([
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

export const OUTPUT_CONTAINERS: ReadonlySet<OutputContainer> = new Set([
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

export const PIXEL_FORMATS: ReadonlySet<'yuv420p' | 'yuv420p10le' | 'auto'> = new Set([
  'yuv420p',
  'yuv420p10le',
  'auto',
]);

export const SHELL_SYNTAXES: ReadonlySet<ShellSyntax> = new Set(['powershell', 'bash']);

export const VIDEO_ROTATIONS: ReadonlySet<VideoRotation> = new Set([0, 90, 180, 270]);
export const CROP_ASPECT_PRESETS = new Set(['free', '16:9', '9:16', '4:3', '1:1'] as const);

export const HISTORY_EXPORT_FORMATS: ReadonlySet<HistoryExportFormat> = new Set([
  'json',
  'txt',
  'csv',
]);

export const RECIPE_IDS: ReadonlySet<string> = new Set(STARTER_RECIPES.map((r) => r.id));

const SETTINGS_KEYS: ReadonlySet<keyof AppSettings> = new Set([
  'ffmpegPath',
  'ffprobePath',
  'ffplayPath',
  'defaultOutputDir',
  'defaultOutputSuffix',
  'shellSyntax',
  'overwriteByDefault',
  'maxConcurrency',
  'maxHardwareConcurrency',
]);

const URL_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;
const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/;
const PATH_TRAVERSAL_RE = /(^|[\\/])\.\.([\\/]|$)/;

export type IpcValidationErrorCode =
  | 'INVALID_SENDER'
  | 'INVALID_PAYLOAD'
  | 'INVALID_ENUM'
  | 'OUT_OF_RANGE'
  | 'INVALID_PATH'
  | 'STRING_TOO_LONG';

/**
 * Structured validation error thrown by IPC boundary validators.
 * Messages are safe to surface to the renderer without stack traces.
 */
export class IpcValidationError extends Error {
  readonly code: IpcValidationErrorCode;

  constructor(code: IpcValidationErrorCode, message: string) {
    super(message);
    this.name = 'IpcValidationError';
    this.code = code;
  }
}

/**
 * Converts any thrown value into a clean Error with no stack trace or multi-line internal details.
 */
export function sanitizeIpcError(err: unknown): Error {
  if (err instanceof IpcValidationError) {
    const clean = new Error(err.message);
    clean.name = 'IpcValidationError';
    return clean;
  }
  const rawMessage = err instanceof Error ? err.message : String(err);
  const firstLine = rawMessage.split(/\r?\n/)[0]?.trim() || 'An unexpected error occurred.';
  const bounded = firstLine.length > 300 ? `${firstLine.slice(0, 297)}...` : firstLine;
  return new Error(bounded);
}

export interface SenderValidationOptions {
  devServerUrl?: string;
  appHtmlPath?: string;
}

/**
 * Verifies that an IPC sender frame URL belongs to the configured dev server origin
 * or the packaged app's local `file://` entry HTML file.
 */
export function isAuthorizedSenderFrame(
  frameUrl: string | null | undefined,
  options: SenderValidationOptions = {}
): boolean {
  if (!frameUrl || typeof frameUrl !== 'string') {
    return false;
  }

  let parsedSender: URL;
  try {
    parsedSender = new URL(frameUrl);
  } catch {
    return false;
  }

  if (options.devServerUrl) {
    try {
      const parsedDev = new URL(options.devServerUrl);
      if (parsedDev.protocol !== 'http:' && parsedDev.protocol !== 'https:') {
        return false;
      }
      return parsedSender.origin === parsedDev.origin;
    } catch {
      return false;
    }
  }

  if (parsedSender.protocol !== 'file:') {
    return false;
  }

  if (options.appHtmlPath) {
    try {
      const cleanUrl = new URL(parsedSender.href);
      cleanUrl.search = '';
      cleanUrl.hash = '';
      const senderPath = path.resolve(fileURLToPath(cleanUrl));
      const expectedPath = path.resolve(options.appHtmlPath);
      if (process.platform === 'win32') {
        return senderPath.toLowerCase() === expectedPath.toLowerCase();
      }
      return senderPath === expectedPath;
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Asserts that `event.senderFrame` is present and authorized; throws `IpcValidationError` otherwise.
 */
export function assertAuthorizedSender(
  senderFrame: { url?: string } | null | undefined,
  options: SenderValidationOptions = {}
): void {
  if (!senderFrame || !isAuthorizedSenderFrame(senderFrame.url, options)) {
    throw new IpcValidationError('INVALID_SENDER', 'Unauthorized IPC sender origin.');
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function assertPlainObject(value: unknown, fieldName: string): Record<string, unknown> {
  if (!isPlainObject(value)) {
    throw new IpcValidationError('INVALID_PAYLOAD', `${fieldName} must be a plain object.`);
  }
  return value;
}

function assertSafeString(
  value: unknown,
  fieldName: string,
  opts: { allowEmpty?: boolean; maxLength?: number; rejectControlChars?: boolean } = {}
): string {
  if (typeof value !== 'string') {
    throw new IpcValidationError('INVALID_PAYLOAD', `${fieldName} must be a string.`);
  }
  if (value.includes('\0')) {
    throw new IpcValidationError('INVALID_PATH', `${fieldName} contains invalid null bytes.`);
  }
  if (opts.rejectControlChars !== false && CONTROL_CHARS_RE.test(value)) {
    throw new IpcValidationError('INVALID_PAYLOAD', `${fieldName} contains invalid control characters.`);
  }
  const maxLength = opts.maxLength ?? MAX_SHORT_STRING_LENGTH;
  if (value.length > maxLength) {
    throw new IpcValidationError(
      'STRING_TOO_LONG',
      `${fieldName} exceeds maximum length of ${maxLength} characters.`
    );
  }
  if (!opts.allowEmpty && value.trim().length === 0) {
    throw new IpcValidationError('INVALID_PAYLOAD', `${fieldName} must not be empty.`);
  }
  return value;
}

function assertBoolean(value: unknown, fieldName: string): boolean {
  if (typeof value !== 'boolean') {
    throw new IpcValidationError('INVALID_PAYLOAD', `${fieldName} must be a boolean.`);
  }
  return value;
}

function assertFiniteNumberInRange(
  value: unknown,
  fieldName: string,
  min: number,
  max: number,
  opts: { integer?: boolean } = {}
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new IpcValidationError('OUT_OF_RANGE', `${fieldName} must be a finite number.`);
  }
  if (opts.integer && !Number.isInteger(value)) {
    throw new IpcValidationError('OUT_OF_RANGE', `${fieldName} must be an integer.`);
  }
  if (value < min || value > max) {
    throw new IpcValidationError(
      'OUT_OF_RANGE',
      `${fieldName} must be between ${min} and ${max}.`
    );
  }
  return value;
}

function assertEnum<T extends string>(
  value: unknown,
  fieldName: string,
  allowed: ReadonlySet<T>
): T {
  if (typeof value !== 'string' || !allowed.has(value as T)) {
    throw new IpcValidationError('INVALID_ENUM', `${fieldName} has an unsupported value.`);
  }
  return value as T;
}

/**
 * Validates a settings patch sent to `app:save-settings` or `ffmpeg:detect`.
 */
export function validateSettingsPatch(patch: unknown): Partial<AppSettings> {
  if (patch === undefined || patch === null) {
    return {};
  }
  const obj = assertPlainObject(patch, 'settings');
  const validated: Partial<AppSettings> = {};

  for (const key of Object.keys(obj)) {
    if (!SETTINGS_KEYS.has(key as keyof AppSettings)) {
      throw new IpcValidationError('INVALID_PAYLOAD', `Unknown setting key: ${key}.`);
    }
  }

  if (obj.ffmpegPath !== undefined) {
    validated.ffmpegPath = assertSafeString(obj.ffmpegPath, 'ffmpegPath', {
      allowEmpty: true,
      maxLength: MAX_PATH_LENGTH,
    });
  }
  if (obj.ffprobePath !== undefined) {
    validated.ffprobePath = assertSafeString(obj.ffprobePath, 'ffprobePath', {
      allowEmpty: true,
      maxLength: MAX_PATH_LENGTH,
    });
  }
  if (obj.ffplayPath !== undefined) {
    validated.ffplayPath = assertSafeString(obj.ffplayPath, 'ffplayPath', {
      allowEmpty: true,
      maxLength: MAX_PATH_LENGTH,
    });
  }
  if (obj.defaultOutputDir !== undefined) {
    validated.defaultOutputDir = assertSafeString(obj.defaultOutputDir, 'defaultOutputDir', {
      allowEmpty: true,
      maxLength: MAX_PATH_LENGTH,
    });
  }
  if (obj.defaultOutputSuffix !== undefined) {
    const suffix = assertSafeString(obj.defaultOutputSuffix, 'defaultOutputSuffix', {
      allowEmpty: true,
      maxLength: MAX_SUFFIX_LENGTH,
    });
    if (/[\\/]/.test(suffix)) {
      throw new IpcValidationError(
        'INVALID_PATH',
        'defaultOutputSuffix must not contain path separators.'
      );
    }
    validated.defaultOutputSuffix = suffix;
  }
  if (obj.shellSyntax !== undefined) {
    validated.shellSyntax = assertEnum(obj.shellSyntax, 'shellSyntax', SHELL_SYNTAXES);
  }
  if (obj.overwriteByDefault !== undefined) {
    validated.overwriteByDefault = assertBoolean(obj.overwriteByDefault, 'overwriteByDefault');
  }
  if (obj.maxConcurrency !== undefined) {
    const val = assertFiniteNumberInRange(obj.maxConcurrency, 'maxConcurrency', 1, 4);
    if (!Number.isInteger(val)) {
      throw new IpcValidationError('OUT_OF_RANGE', 'maxConcurrency must be an integer between 1 and 4.');
    }
    validated.maxConcurrency = val;
  }
  if (obj.maxHardwareConcurrency !== undefined) {
    const val = assertFiniteNumberInRange(
      obj.maxHardwareConcurrency,
      'maxHardwareConcurrency',
      1,
      2
    );
    if (!Number.isInteger(val)) {
      throw new IpcValidationError(
        'OUT_OF_RANGE',
        'maxHardwareConcurrency must be an integer between 1 and 2.'
      );
    }
    validated.maxHardwareConcurrency = val;
  }

  return validated;
}

/**
 * Validates `dialog:open-files` options.
 */
export function validateOpenFilesOptions(
  options: unknown
): { multiple?: boolean; filters?: FileDialogFilter[] } | undefined {
  if (options === undefined || options === null) {
    return undefined;
  }
  const obj = assertPlainObject(options, 'openFilesOptions');
  const result: { multiple?: boolean; filters?: FileDialogFilter[] } = {};

  if (obj.multiple !== undefined) {
    result.multiple = assertBoolean(obj.multiple, 'options.multiple');
  }

  if (obj.filters !== undefined) {
    if (!Array.isArray(obj.filters)) {
      throw new IpcValidationError('INVALID_PAYLOAD', 'options.filters must be an array.');
    }
    if (obj.filters.length > MAX_DIALOG_FILTERS) {
      throw new IpcValidationError(
        'OUT_OF_RANGE',
        `options.filters exceeds maximum of ${MAX_DIALOG_FILTERS} entries.`
      );
    }
    result.filters = obj.filters.map((entry, idx) => {
      const f = assertPlainObject(entry, `options.filters[${idx}]`);
      const name = assertSafeString(f.name, `options.filters[${idx}].name`, {
        maxLength: 100,
      });
      if (!Array.isArray(f.extensions) || f.extensions.length === 0) {
        throw new IpcValidationError(
          'INVALID_PAYLOAD',
          `options.filters[${idx}].extensions must be a non-empty array.`
        );
      }
      if (f.extensions.length > MAX_FILTER_EXTENSIONS) {
        throw new IpcValidationError(
          'OUT_OF_RANGE',
          `options.filters[${idx}].extensions exceeds maximum of ${MAX_FILTER_EXTENSIONS} items.`
        );
      }
      const extensions = f.extensions.map((ext, extIdx) => {
        const s = assertSafeString(
          ext,
          `options.filters[${idx}].extensions[${extIdx}]`,
          { maxLength: 20 }
        );
        if (!/^[a-zA-Z0-9*]+$/.test(s)) {
          throw new IpcValidationError(
            'INVALID_PAYLOAD',
            `options.filters[${idx}].extensions[${extIdx}] contains invalid characters.`
          );
        }
        return s;
      });
      return { name, extensions };
    });
  }

  return result;
}

/**
 * Validates `dialog:save-file` defaultPath argument.
 */
export function validateSaveFileDefaultPath(defaultPath: unknown): string | undefined {
  if (defaultPath === undefined || defaultPath === null) {
    return undefined;
  }
  return assertSafeString(defaultPath, 'defaultPath', {
    allowEmpty: true,
    maxLength: MAX_PATH_LENGTH,
  });
}

/**
 * Validates a media file path for `ffmpeg:probe` or `ffmpeg:preview-ffplay`.
 */
export function validateMediaFilePath(filePath: unknown, fieldName = 'filePath'): string {
  return assertSafeString(filePath, fieldName, {
    allowEmpty: false,
    maxLength: MAX_PATH_LENGTH,
  });
}

/**
 * Validates a job ID for `queue:cancel-job` and `queue:remove-job`.
 */
export function validateJobId(jobId: unknown): string {
  return assertSafeString(jobId, 'jobId', {
    allowEmpty: false,
    maxLength: 128,
  });
}

/**
 * Validates a file path for `shell:open-path-in-folder`.
 * Requires an absolute local path without URL schemes or `..` traversal segments.
 */
export function validateOpenPathInFolder(filePath: unknown): string {
  const raw = assertSafeString(filePath, 'filePath', {
    allowEmpty: false,
    maxLength: MAX_PATH_LENGTH,
  }).trim();

  if (URL_SCHEME_RE.test(raw) || /^[a-zA-Z][a-zA-Z0-9+.-]*:(?![\\/])/.test(raw)) {
    throw new IpcValidationError('INVALID_PATH', 'filePath must be a local filesystem path.');
  }
  if (PATH_TRAVERSAL_RE.test(raw)) {
    throw new IpcValidationError('INVALID_PATH', 'filePath must not contain path traversal segments.');
  }
  const normalized = path.normalize(raw);
  if (!path.isAbsolute(normalized)) {
    throw new IpcValidationError('INVALID_PATH', 'filePath must be an absolute path.');
  }
  return normalized;
}

function validateSourceMeta(meta: unknown): SourceStreamMeta {
  const obj = assertPlainObject(meta, 'config.sourceMeta');
  const result: SourceStreamMeta = {};

  if (obj.videoCodec !== undefined) {
    result.videoCodec = assertSafeString(obj.videoCodec, 'config.sourceMeta.videoCodec', {
      allowEmpty: true,
      maxLength: 64,
    });
  }
  if (obj.audioCodec !== undefined) {
    result.audioCodec = assertSafeString(obj.audioCodec, 'config.sourceMeta.audioCodec', {
      allowEmpty: true,
      maxLength: 64,
    });
  }
  if (obj.subtitleCodecs !== undefined) {
    if (!Array.isArray(obj.subtitleCodecs) || obj.subtitleCodecs.length > 64) {
      throw new IpcValidationError(
        'INVALID_PAYLOAD',
        'config.sourceMeta.subtitleCodecs must be an array of at most 64 items.'
      );
    }
    result.subtitleCodecs = obj.subtitleCodecs.map((c, idx) =>
      assertSafeString(c, `config.sourceMeta.subtitleCodecs[${idx}]`, {
        allowEmpty: true,
        maxLength: 64,
      })
    );
  }
  if (obj.durationSec !== undefined) {
    result.durationSec = assertFiniteNumberInRange(
      obj.durationSec,
      'config.sourceMeta.durationSec',
      0,
      86_400_000
    );
  }
  if (obj.sizeBytes !== undefined) {
    result.sizeBytes = assertFiniteNumberInRange(
      obj.sizeBytes,
      'config.sourceMeta.sizeBytes',
      0,
      Number.MAX_SAFE_INTEGER
    );
  }
  if (obj.width !== undefined) {
    const w = assertFiniteNumberInRange(obj.width, 'config.sourceMeta.width', 1, 16384);
    if (!Number.isInteger(w)) {
      throw new IpcValidationError('OUT_OF_RANGE', 'config.sourceMeta.width must be an integer.');
    }
    result.width = w;
  }
  if (obj.height !== undefined) {
    const h = assertFiniteNumberInRange(obj.height, 'config.sourceMeta.height', 1, 16384);
    if (!Number.isInteger(h)) {
      throw new IpcValidationError('OUT_OF_RANGE', 'config.sourceMeta.height must be an integer.');
    }
    result.height = h;
  }

  return result;
}

/**
 * Validates an `OperationConfig` payload for `ffmpeg:build-command` and `queue:enqueue`.
 */
export function validateOperationConfig(
  config: unknown,
  opts: { allowEmptyInput?: boolean } = {}
): OperationConfig {
  const obj = assertPlainObject(config, 'config');

  const inputPath = assertSafeString(obj.inputPath, 'config.inputPath', {
    allowEmpty: opts.allowEmptyInput ?? false,
    maxLength: MAX_PATH_LENGTH,
  });

  let recipeId: string | undefined;
  if (obj.recipeId !== undefined) {
    const rawRecipeId = assertSafeString(obj.recipeId, 'config.recipeId', {
      allowEmpty: true,
      maxLength: 64,
    });
    if (rawRecipeId.length > 0) {
      if (!RECIPE_IDS.has(rawRecipeId)) {
        throw new IpcValidationError('INVALID_ENUM', `Unknown recipeId: ${rawRecipeId}.`);
      }
      recipeId = rawRecipeId;
    }
  }

  const overwrite = assertBoolean(obj.overwrite, 'config.overwrite');

  let outputDir: string | undefined;
  if (obj.outputDir !== undefined) {
    outputDir = assertSafeString(obj.outputDir, 'config.outputDir', {
      allowEmpty: true,
      maxLength: MAX_PATH_LENGTH,
    });
  }

  let outputFileName: string | undefined;
  if (obj.outputFileName !== undefined) {
    outputFileName = assertSafeString(obj.outputFileName, 'config.outputFileName', {
      allowEmpty: true,
      maxLength: MAX_SHORT_STRING_LENGTH,
    });
    if (/[\\/]/.test(outputFileName)) {
      throw new IpcValidationError(
        'INVALID_PATH',
        'config.outputFileName must not contain path separators.'
      );
    }
  }

  let outputContainer: OutputContainer | undefined;
  if (obj.outputContainer !== undefined) {
    outputContainer = assertEnum(obj.outputContainer, 'config.outputContainer', OUTPUT_CONTAINERS);
  }

  const mapAllStreams =
    obj.mapAllStreams !== undefined
      ? assertBoolean(obj.mapAllStreams, 'config.mapAllStreams')
      : undefined;
  const fastStart =
    obj.fastStart !== undefined ? assertBoolean(obj.fastStart, 'config.fastStart') : undefined;

  let trim: OperationConfig['trim'];
  if (obj.trim !== undefined) {
    const trimObj = assertPlainObject(obj.trim, 'config.trim');
    trim = {
      enabled: assertBoolean(trimObj.enabled, 'config.trim.enabled'),
      start:
        trimObj.start !== undefined
          ? assertSafeString(trimObj.start, 'config.trim.start', {
              allowEmpty: true,
              maxLength: 64,
            })
          : undefined,
      end:
        trimObj.end !== undefined
          ? assertSafeString(trimObj.end, 'config.trim.end', {
              allowEmpty: true,
              maxLength: 64,
            })
          : undefined,
      accurate:
        trimObj.accurate !== undefined
          ? assertBoolean(trimObj.accurate, 'config.trim.accurate')
          : undefined,
    };
  }

  const videoObj = assertPlainObject(obj.video, 'config.video');
  const videoCodec = assertEnum(videoObj.codec, 'config.video.codec', VIDEO_CODECS);
  const resolution = assertEnum(videoObj.resolution, 'config.video.resolution', RESOLUTION_PRESETS);

  const validateDimension = (val: unknown, name: string): number | undefined => {
    if (val === undefined) return undefined;
    if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val)) {
      throw new IpcValidationError('OUT_OF_RANGE', `${name} must be a finite integer.`);
    }
    if (val === -2 || val === -1) return val;
    if (val < 16 || val > 16384) {
      throw new IpcValidationError('OUT_OF_RANGE', `${name} must be -2, -1, or between 16 and 16384.`);
    }
    return val;
  };

  const video: OperationConfig['video'] = {
    codec: videoCodec,
    resolution,
    crf:
      videoObj.crf !== undefined
        ? assertFiniteNumberInRange(videoObj.crf, 'config.video.crf', 0, 63)
        : undefined,
    cq:
      videoObj.cq !== undefined
        ? assertFiniteNumberInRange(videoObj.cq, 'config.video.cq', 0, 63)
        : undefined,
    targetBitrateKbps:
      videoObj.targetBitrateKbps !== undefined
        ? assertFiniteNumberInRange(
            videoObj.targetBitrateKbps,
            'config.video.targetBitrateKbps',
            50,
            500_000
          )
        : undefined,
    twoPass:
      videoObj.twoPass !== undefined
        ? assertBoolean(videoObj.twoPass, 'config.video.twoPass')
        : undefined,
    preset:
      videoObj.preset !== undefined
        ? assertEnum(videoObj.preset, 'config.video.preset', ENCODING_PRESETS)
        : undefined,
    pixelFormat:
      videoObj.pixelFormat !== undefined
        ? assertEnum(videoObj.pixelFormat, 'config.video.pixelFormat', PIXEL_FORMATS)
        : undefined,
    tag:
      videoObj.tag !== undefined
        ? assertSafeString(videoObj.tag, 'config.video.tag', {
            allowEmpty: true,
            maxLength: 32,
          })
        : undefined,
    customWidth: validateDimension(videoObj.customWidth, 'config.video.customWidth'),
    customHeight: validateDimension(videoObj.customHeight, 'config.video.customHeight'),
    speedFactor:
      videoObj.speedFactor !== undefined
        ? assertFiniteNumberInRange(videoObj.speedFactor, 'config.video.speedFactor', 0.1, 100)
        : undefined,
  };

  const audioObj = assertPlainObject(obj.audio, 'config.audio');
  let streamIndex: number | undefined;
  if (audioObj.streamIndex !== undefined) {
    const idx = assertFiniteNumberInRange(audioObj.streamIndex, 'config.audio.streamIndex', 0, 255);
    if (!Number.isInteger(idx)) {
      throw new IpcValidationError('OUT_OF_RANGE', 'config.audio.streamIndex must be a finite integer.');
    }
    streamIndex = idx;
  }
  const audio: OperationConfig['audio'] = {
    codec: assertEnum(audioObj.codec, 'config.audio.codec', AUDIO_CODECS),
    streamIndex,
    bitrateKbps:
      audioObj.bitrateKbps !== undefined
        ? assertFiniteNumberInRange(audioObj.bitrateKbps, 'config.audio.bitrateKbps', 8, 2048)
        : undefined,
    volume:
      audioObj.volume !== undefined
        ? assertFiniteNumberInRange(audioObj.volume, 'config.audio.volume', 0, 5)
        : undefined,
    fadeInSec:
      audioObj.fadeInSec !== undefined
        ? assertFiniteNumberInRange(audioObj.fadeInSec, 'config.audio.fadeInSec', 0, 3600)
        : undefined,
    fadeOutSec:
      audioObj.fadeOutSec !== undefined
        ? assertFiniteNumberInRange(audioObj.fadeOutSec, 'config.audio.fadeOutSec', 0, 3600)
        : undefined,
    loudnorm:
      audioObj.loudnorm !== undefined
        ? assertBoolean(audioObj.loudnorm, 'config.audio.loudnorm')
        : undefined,
    speedFactor:
      audioObj.speedFactor !== undefined
        ? assertFiniteNumberInRange(audioObj.speedFactor, 'config.audio.speedFactor', 0.1, 100)
        : undefined,
  };

  const subObj = assertPlainObject(obj.subtitles, 'config.subtitles');
  const subtitles: OperationConfig['subtitles'] = {
    mode: assertEnum(subObj.mode, 'config.subtitles.mode', SUBTITLE_MODES),
    subtitleFilePath:
      subObj.subtitleFilePath !== undefined
        ? assertSafeString(subObj.subtitleFilePath, 'config.subtitles.subtitleFilePath', {
            allowEmpty: true,
            maxLength: MAX_PATH_LENGTH,
          })
        : undefined,
    language:
      subObj.language !== undefined
        ? assertSafeString(subObj.language, 'config.subtitles.language', {
            allowEmpty: true,
            maxLength: 32,
          })
        : undefined,
  };

  let compression: OperationConfig['compression'];
  if (obj.compression !== undefined) {
    const compObj = assertPlainObject(obj.compression, 'config.compression');
    const targetSizeUnit = assertEnum(
      compObj.targetSizeUnit,
      'config.compression.targetSizeUnit',
      new Set(['MB', 'GB'] as const)
    );
    const targetSizeValue = assertFiniteNumberInRange(
      compObj.targetSizeValue,
      'config.compression.targetSizeValue',
      0.001,
      1_000_000
    );
    const targetSizeBytes = assertFiniteNumberInRange(
      compObj.targetSizeBytes,
      'config.compression.targetSizeBytes',
      1,
      1024 * 1024 * 1024 * 1024
    );
    const containerOverheadPercent =
      compObj.containerOverheadPercent !== undefined
        ? assertFiniteNumberInRange(
            compObj.containerOverheadPercent,
            'config.compression.containerOverheadPercent',
            0,
            50
          )
        : undefined;
    compression = {
      targetSizeValue,
      targetSizeUnit,
      targetSizeBytes,
      containerOverheadPercent,
    };
  }

  let transform: VideoTransformConfig | undefined;
  if (obj.transform !== undefined) {
    const tObj = assertPlainObject(obj.transform, 'config.transform');
    const rotate = tObj.rotate as VideoRotation;
    if (typeof rotate !== 'number' || !VIDEO_ROTATIONS.has(rotate)) {
      throw new IpcValidationError('INVALID_ENUM', 'config.transform.rotate must be 0, 90, 180, or 270.');
    }
    const flipHorizontal = assertBoolean(tObj.flipHorizontal, 'config.transform.flipHorizontal');
    const flipVertical = assertBoolean(tObj.flipVertical, 'config.transform.flipVertical');
    const cropObj = assertPlainObject(tObj.crop, 'config.transform.crop');
    const cropEnabled = assertBoolean(cropObj.enabled, 'config.transform.crop.enabled');

    const assertCropInt = (val: unknown, name: string, min: number, max: number): number => {
      const n = assertFiniteNumberInRange(val, name, min, max);
      if (!Number.isInteger(n)) {
        throw new IpcValidationError('OUT_OF_RANGE', `${name} must be a finite integer.`);
      }
      return n;
    };

    transform = {
      rotate,
      flipHorizontal,
      flipVertical,
      crop: {
        enabled: cropEnabled,
        x: assertCropInt(cropObj.x, 'config.transform.crop.x', 0, 16384),
        y: assertCropInt(cropObj.y, 'config.transform.crop.y', 0, 16384),
        width: assertCropInt(cropObj.width, 'config.transform.crop.width', 2, 16384),
        height: assertCropInt(cropObj.height, 'config.transform.crop.height', 2, 16384),
        aspectPreset:
          cropObj.aspectPreset !== undefined
            ? assertEnum(cropObj.aspectPreset, 'config.transform.crop.aspectPreset', CROP_ASPECT_PRESETS)
            : undefined,
      },
    };
  }

  return {
    recipeId,
    inputPath,
    sourceMeta: obj.sourceMeta !== undefined ? validateSourceMeta(obj.sourceMeta) : undefined,
    outputDir,
    outputFileName,
    outputContainer,
    overwrite,
    mapAllStreams,
    fastStart,
    trim,
    video,
    audio,
    subtitles,
    compression,
    transform,
  };
}

/**
 * Validates `ffmpeg:build-command` options.
 */
export function validateBuildCommandOptions(
  options: unknown
): { shellSyntax?: ShellSyntax; existingFilesCheck?: boolean } | undefined {
  if (options === undefined || options === null) {
    return undefined;
  }
  const obj = assertPlainObject(options, 'buildCommandOptions');
  const result: { shellSyntax?: ShellSyntax; existingFilesCheck?: boolean } = {};
  if (obj.shellSyntax !== undefined) {
    result.shellSyntax = assertEnum(obj.shellSyntax, 'options.shellSyntax', SHELL_SYNTAXES);
  }
  if (obj.existingFilesCheck !== undefined) {
    result.existingFilesCheck = assertBoolean(
      obj.existingFilesCheck,
      'options.existingFilesCheck'
    );
  }
  return result;
}

/**
 * Validates `queue:enqueue` items array.
 */
export function validateEnqueueItems(
  items: unknown
): Array<{ label?: string; config: OperationConfig }> {
  if (!Array.isArray(items) || items.length === 0) {
    throw new IpcValidationError('INVALID_PAYLOAD', 'items must be a non-empty array.');
  }
  if (items.length > MAX_ARRAY_ITEMS) {
    throw new IpcValidationError(
      'OUT_OF_RANGE',
      `items exceeds maximum batch size of ${MAX_ARRAY_ITEMS}.`
    );
  }
  return items.map((item, idx) => {
    const obj = assertPlainObject(item, `items[${idx}]`);
    const label =
      obj.label !== undefined
        ? assertSafeString(obj.label, `items[${idx}].label`, {
            allowEmpty: true,
            maxLength: MAX_SHORT_STRING_LENGTH,
          })
        : undefined;
    const config = validateOperationConfig(obj.config, { allowEmptyInput: false });
    return { label, config };
  });
}

const PRESET_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

/**
 * Validates a `presets:save` payload.
 */
export function validateSavePresetPayload(input: unknown): SavePresetInput {
  try {
    return validateSavePresetInput(input);
  } catch (err) {
    if (err instanceof PresetValidationError) {
      throw new IpcValidationError('INVALID_PAYLOAD', err.message);
    }
    throw err;
  }
}

/**
 * Validates a preset ID for `presets:delete` and `presets:export`.
 */
export function validatePresetId(presetId: unknown): string {
  const id = assertSafeString(presetId, 'presetId', {
    allowEmpty: false,
    maxLength: 80,
  }).trim();
  if (!PRESET_ID_RE.test(id)) {
    throw new IpcValidationError(
      'INVALID_PAYLOAD',
      'presetId may only contain letters, numbers, hyphens, and underscores.'
    );
  }
  return id;
}

/**
 * Validates optional preset IDs array for `presets:export`.
 */
export function validatePresetIdList(presetIds: unknown): string[] | undefined {
  if (presetIds === undefined || presetIds === null) {
    return undefined;
  }
  if (!Array.isArray(presetIds)) {
    throw new IpcValidationError('INVALID_PAYLOAD', 'presetIds must be an array.');
  }
  if (presetIds.length > MAX_ARRAY_ITEMS) {
    throw new IpcValidationError(
      'OUT_OF_RANGE',
      `presetIds exceeds maximum of ${MAX_ARRAY_ITEMS} entries.`
    );
  }
  return presetIds.map((id) => validatePresetId(id));
}

/**
 * Validates `queue:reorder` ordered job IDs array.
 */
export function validateReorderJobIds(jobIds: unknown): string[] {
  if (!Array.isArray(jobIds)) {
    throw new IpcValidationError('INVALID_PAYLOAD', 'orderedJobIds must be an array.');
  }
  if (jobIds.length > MAX_ARRAY_ITEMS) {
    throw new IpcValidationError(
      'OUT_OF_RANGE',
      `orderedJobIds exceeds maximum of ${MAX_ARRAY_ITEMS} entries.`
    );
  }
  return jobIds.map((id) => validateJobId(id));
}

/**
 * Validates a history entry ID for `history:remove`.
 */
export function validateHistoryEntryId(entryId: unknown): string {
  return assertSafeString(entryId, 'entryId', {
    allowEmpty: false,
    maxLength: 128,
  });
}

/**
 * Validates optional export format for `history:export`.
 */
export function validateHistoryExportFormat(format: unknown): HistoryExportFormat {
  if (format === undefined || format === null) {
    return 'json';
  }
  return assertEnum(format, 'format', HISTORY_EXPORT_FORMATS);
}

export const BENCHMARKABLE_VIDEO_ENCODERS: ReadonlySet<string> = new Set([
  'libx264',
  'libx265',
  'libvpx-vp9',
  'libaom-av1',
  'h264_nvenc',
  'hevc_nvenc',
  'av1_nvenc',
  'h264_qsv',
  'hevc_qsv',
  'av1_qsv',
  'h264_amf',
  'hevc_amf',
  'av1_amf',
  'h264_vaapi',
  'hevc_vaapi',
  'h264_videotoolbox',
  'hevc_videotoolbox',
]);

/**
 * Validates `ffmpeg:benchmark-encoders` input array against a strict video encoder allowlist.
 */
export function validateBenchmarkEncodersInput(raw: unknown): string[] | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (!Array.isArray(raw)) {
    throw new IpcValidationError('INVALID_PAYLOAD', 'encoders must be an array.');
  }
  if (raw.length > 20) {
    throw new IpcValidationError('OUT_OF_RANGE', 'encoders exceeds maximum of 20 items.');
  }
  const unique: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const val = raw[i];
    if (typeof val !== 'string' || !BENCHMARKABLE_VIDEO_ENCODERS.has(val)) {
      throw new IpcValidationError(
        'INVALID_ENUM',
        `Unsupported benchmark encoder at index ${i}.`
      );
    }
    if (!seen.has(val)) {
      seen.add(val);
      unique.push(val);
    }
  }
  return unique;
}

export const QUALITY_METRICS: ReadonlySet<QualityMetric> = new Set(['ssim', 'psnr', 'vmaf']);

/**
 * Validates `ffmpeg:analyze-quality` payload: both local paths, distinct files, and valid metric enums.
 */
export function validateQualityAnalysisInput(raw: unknown): QualityAnalysisRequest {
  const obj = assertPlainObject(raw, 'qualityRequest');
  const referencePath = validateMediaFilePath(obj.referencePath);
  const distortedPath = validateMediaFilePath(obj.distortedPath);

  const normRef = path.resolve(referencePath);
  const normDist = path.resolve(distortedPath);
  const samePath =
    process.platform === 'win32'
      ? normRef.toLowerCase() === normDist.toLowerCase()
      : normRef === normDist;
  if (samePath) {
    throw new IpcValidationError(
      'INVALID_PATH',
      'Reference and distorted media paths must point to different files.'
    );
  }

  if (!Array.isArray(obj.metrics) || obj.metrics.length === 0) {
    throw new IpcValidationError(
      'INVALID_PAYLOAD',
      'metrics must be a non-empty array of quality metrics.'
    );
  }
  if (obj.metrics.length > 3) {
    throw new IpcValidationError('OUT_OF_RANGE', 'metrics exceeds maximum of 3 items.');
  }

  const metrics: QualityMetric[] = [];
  const seen = new Set<QualityMetric>();
  for (const item of obj.metrics) {
    const metric = assertEnum(item, 'metrics[]', QUALITY_METRICS);
    if (!seen.has(metric)) {
      seen.add(metric);
      metrics.push(metric);
    }
  }

  return {
    referencePath,
    distortedPath,
    metrics,
  };
}

const WORKFLOW_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

/**
 * Validates a `WorkflowDefinition` payload at the IPC boundary:
 * strips prototype-pollution keys, enforces bounds, and runs DAG validation.
 */
export function validateWorkflowDefinition(raw: unknown): WorkflowDefinition {
  const sanitized = stripPrototypePollution(raw);
  const obj = assertPlainObject(sanitized, 'workflow');

  if (obj.schemaVersion !== 1) {
    throw new IpcValidationError('INVALID_PAYLOAD', 'workflow.schemaVersion must be 1.');
  }

  const id = assertSafeString(obj.id, 'workflow.id', {
    allowEmpty: false,
    maxLength: MAX_WORKFLOW_ID_LENGTH,
  }).trim();
  if (!WORKFLOW_ID_RE.test(id)) {
    throw new IpcValidationError(
      'INVALID_PAYLOAD',
      'workflow.id may only contain letters, numbers, hyphens, and underscores.'
    );
  }

  const name = assertSafeString(obj.name, 'workflow.name', {
    allowEmpty: false,
    maxLength: MAX_WORKFLOW_NAME_LENGTH,
  }).trim();

  const description =
    obj.description !== undefined
      ? assertSafeString(obj.description, 'workflow.description', {
          allowEmpty: true,
          maxLength: MAX_WORKFLOW_DESCRIPTION_LENGTH,
        }).trim()
      : '';

  if (!Array.isArray(obj.nodes) || obj.nodes.length === 0) {
    throw new IpcValidationError('INVALID_PAYLOAD', 'workflow.nodes must be a non-empty array.');
  }
  if (obj.nodes.length > MAX_WORKFLOW_NODES) {
    throw new IpcValidationError(
      'OUT_OF_RANGE',
      `workflow.nodes exceeds maximum of ${MAX_WORKFLOW_NODES} nodes.`
    );
  }

  if (!Array.isArray(obj.edges)) {
    throw new IpcValidationError('INVALID_PAYLOAD', 'workflow.edges must be an array.');
  }
  if (obj.edges.length > MAX_WORKFLOW_EDGES) {
    throw new IpcValidationError(
      'OUT_OF_RANGE',
      `workflow.edges exceeds maximum of ${MAX_WORKFLOW_EDGES} edges.`
    );
  }

  const nodes: WorkflowNode[] = obj.nodes.map((n, idx) => {
    const nObj = assertPlainObject(n, `workflow.nodes[${idx}]`);
    const nodeId = assertSafeString(nObj.id, `workflow.nodes[${idx}].id`, {
      allowEmpty: false,
      maxLength: MAX_WORKFLOW_ID_LENGTH,
    }).trim();
    const type = assertEnum(nObj.type, `workflow.nodes[${idx}].type`, WORKFLOW_NODE_TYPES);
    const label =
      nObj.label !== undefined
        ? assertSafeString(nObj.label, `workflow.nodes[${idx}].label`, {
            allowEmpty: true,
            maxLength: MAX_WORKFLOW_NAME_LENGTH,
          })
        : type;
    const posObj = assertPlainObject(nObj.position, `workflow.nodes[${idx}].position`);
    const x = assertFiniteNumberInRange(posObj.x, `workflow.nodes[${idx}].position.x`, -10000, 10000);
    const y = assertFiniteNumberInRange(posObj.y, `workflow.nodes[${idx}].position.y`, -10000, 10000);
    const params =
      nObj.params !== undefined
        ? assertPlainObject(nObj.params, `workflow.nodes[${idx}].params`)
        : {};
    const bypass =
      nObj.bypass !== undefined
        ? assertBoolean(nObj.bypass, `workflow.nodes[${idx}].bypass`)
        : undefined;
    const collapsed =
      nObj.collapsed !== undefined
        ? assertBoolean(nObj.collapsed, `workflow.nodes[${idx}].collapsed`)
        : undefined;
    const validatedNode: WorkflowNode = {
      id: nodeId,
      type,
      label,
      position: { x, y },
      params,
    };
    if (bypass !== undefined) {
      validatedNode.bypass = bypass;
    }
    if (collapsed !== undefined) {
      validatedNode.collapsed = collapsed;
    }
    return validatedNode;
  });

  const edges: WorkflowEdge[] = obj.edges.map((e, idx) => {
    const eObj = assertPlainObject(e, `workflow.edges[${idx}]`);
    const edgeId = assertSafeString(eObj.id, `workflow.edges[${idx}].id`, {
      allowEmpty: false,
      maxLength: MAX_WORKFLOW_ID_LENGTH,
    }).trim();
    const sourceNodeId = assertSafeString(
      eObj.sourceNodeId,
      `workflow.edges[${idx}].sourceNodeId`,
      { allowEmpty: false, maxLength: MAX_WORKFLOW_ID_LENGTH }
    ).trim();
    const targetNodeId = assertSafeString(
      eObj.targetNodeId,
      `workflow.edges[${idx}].targetNodeId`,
      { allowEmpty: false, maxLength: MAX_WORKFLOW_ID_LENGTH }
    ).trim();
    return { id: edgeId, sourceNodeId, targetNodeId };
  });

  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt.trim()
      ? obj.createdAt.trim()
      : new Date().toISOString();
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim()
      : createdAt;

  const workflow: WorkflowDefinition = {
    id,
    name,
    description,
    schemaVersion: 1,
    nodes,
    edges,
    createdAt,
    updatedAt,
  };

  const graphCheck = validateWorkflowGraph(workflow);
  if (!graphCheck.valid) {
    throw new IpcValidationError(
      'INVALID_PAYLOAD',
      graphCheck.errors[0] ?? 'Invalid workflow DAG.'
    );
  }

  return workflow;
}

export function validateWorkflowId(raw: unknown): string {
  return assertSafeString(raw, 'workflowId', {
    allowEmpty: false,
    maxLength: MAX_WORKFLOW_ID_LENGTH,
  }).trim();
}

const WATCH_EXTENSION_RE = /^[a-z0-9]{1,10}$/;
const IGNORED_TEMP_EXTENSIONS = new Set(['tmp', 'part', 'crdownload', 'partial']);
const MAX_WATCH_EXTENSIONS = 20;

export function validateWatchFolderId(raw: unknown): string {
  return assertSafeString(raw, 'ruleId', {
    allowEmpty: false,
    maxLength: MAX_WORKFLOW_ID_LENGTH,
  }).trim();
}

/**
 * Validates and canonicalizes a `WatchFolderRule` payload from the renderer.
 */
export function validateWatchFolderRuleInput(raw: unknown): WatchFolderRule {
  const clean = stripPrototypePollution(raw);
  const obj = assertPlainObject(clean, 'watchFolderRule');

  const id = assertSafeString(obj.id, 'rule.id', {
    allowEmpty: false,
    maxLength: MAX_WORKFLOW_ID_LENGTH,
  }).trim();
  const name = assertSafeString(obj.name, 'rule.name', {
    allowEmpty: false,
    maxLength: 80,
  }).trim();
  const workflowId = assertSafeString(obj.workflowId, 'rule.workflowId', {
    allowEmpty: false,
    maxLength: MAX_WORKFLOW_ID_LENGTH,
  }).trim();
  const rawFolderPath = assertSafeString(obj.folderPath, 'rule.folderPath', {
    allowEmpty: false,
    maxLength: MAX_PATH_LENGTH,
  }).trim();
  const rawOutputDir = assertSafeString(obj.outputDir, 'rule.outputDir', {
    allowEmpty: false,
    maxLength: MAX_PATH_LENGTH,
  }).trim();

  const pathCheck = validateWatchFolderPaths(rawFolderPath, rawOutputDir);
  if (!pathCheck.valid) {
    throw new IpcValidationError('INVALID_PAYLOAD', pathCheck.error);
  }

  if (!Array.isArray(obj.extensions) || obj.extensions.length === 0) {
    throw new IpcValidationError(
      'INVALID_PAYLOAD',
      'rule.extensions must be a non-empty array of file extensions.'
    );
  }
  if (obj.extensions.length > MAX_WATCH_EXTENSIONS) {
    throw new IpcValidationError(
      'OUT_OF_RANGE',
      `rule.extensions cannot exceed ${MAX_WATCH_EXTENSIONS} entries.`
    );
  }

  const extensions: string[] = [];
  const seenExt = new Set<string>();
  for (let i = 0; i < obj.extensions.length; i += 1) {
    const extRaw = assertSafeString(obj.extensions[i], `rule.extensions[${i}]`, {
      allowEmpty: false,
      maxLength: 16,
    })
      .trim()
      .replace(/^\.+/, '')
      .toLowerCase();
    if (!WATCH_EXTENSION_RE.test(extRaw) || IGNORED_TEMP_EXTENSIONS.has(extRaw)) {
      throw new IpcValidationError(
        'INVALID_PAYLOAD',
        `Invalid watch extension "${extRaw}".`
      );
    }
    if (!seenExt.has(extRaw)) {
      seenExt.add(extRaw);
      extensions.push(extRaw);
    }
  }

  let stabilityMs = 1500;
  if (obj.stabilityMs !== undefined) {
    const val = assertFiniteNumberInRange(obj.stabilityMs, 'rule.stabilityMs', 500, 60000);
    if (!Number.isInteger(val)) {
      throw new IpcValidationError(
        'OUT_OF_RANGE',
        'rule.stabilityMs must be an integer between 500 and 60000.'
      );
    }
    stabilityMs = val;
  }

  const enabled =
    obj.enabled !== undefined ? assertBoolean(obj.enabled, 'rule.enabled') : true;
  const autoStart =
    obj.autoStart !== undefined ? assertBoolean(obj.autoStart, 'rule.autoStart') : false;

  const now = new Date().toISOString();
  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt.trim()
      ? obj.createdAt.trim()
      : now;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim()
      : now;

  return {
    id,
    name,
    folderPath: pathCheck.canonicalWatchDir,
    outputDir: pathCheck.canonicalOutputDir,
    workflowId,
    extensions,
    stabilityMs,
    enabled,
    autoStart,
    createdAt,
    updatedAt,
  };
}

const KNOWLEDGE_ARTICLE_ID_RE = /^[a-z0-9-]+\/[a-z0-9-]+$/;

export function validateKnowledgeArticleId(raw: unknown): string {
  const id = assertSafeString(raw, 'articleId', { allowEmpty: false, maxLength: 128 }).trim();
  if (id.includes('..') || !KNOWLEDGE_ARTICLE_ID_RE.test(id)) {
    throw new IpcValidationError(
      'INVALID_PAYLOAD',
      'Knowledge article ID must be a lowercase "category/slug" identifier.'
    );
  }
  return id;
}

export function validateKnowledgeSearchQuery(raw: unknown): string {
  if (raw === undefined || raw === null) return '';
  return assertSafeString(raw, 'query', { allowEmpty: true, maxLength: 200 }).trim();
}
