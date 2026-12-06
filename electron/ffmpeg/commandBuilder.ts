import path from 'node:path';
import { findRecipeById } from '../../shared/recipes';
import type {
  BuiltCommand,
  CommandBuildWarning,
  CommandFlagExplanation,
  OperationConfig,
  ShellSyntax,
} from '../../shared/types';

export interface BuildCommandOptions {
  ffmpegExecutable?: string;
  shellSyntax?: ShellSyntax;
  defaultOutputDir?: string;
  defaultOutputSuffix?: string;
  fileExists?: (candidatePath: string) => boolean;
}

const WINDOWS_PATH_RE = /^[A-Za-z]:[\\/]|^\\\\|\\/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const PROTOCOL_PREFIX_RE = /^[A-Za-z][A-Za-z0-9+.-]+:/;
const WINDOWS_RESERVED_DEVICE_RE = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;
const VIDEO_TAG_RE = /^[A-Za-z0-9]{1,8}$/;
const SUBTITLE_LANG_RE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/;

const VIDEO_CODECS = new Set([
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
const TWO_PASS_VIDEO_CODECS = new Set([
  'libx264',
  'libx265',
  'libvpx-vp9',
  'libaom-av1',
]);
const AUDIO_CODECS = new Set(['copy', 'aac', 'libmp3lame', 'libopus', 'flac', 'none']);
const AUDIO_CHANNELS = new Set([1, 2, 6, 8]);
const AUDIO_SAMPLE_RATES = new Set([
  8000, 11025, 16000, 22050, 32000, 44100, 48000, 88200, 96000, 192000,
]);
const SOFTWARE_PRESETS = new Set([
  'ultrafast',
  'superfast',
  'veryfast',
  'faster',
  'fast',
  'medium',
  'slow',
  'slower',
  'veryslow',
]);
const NVENC_PRESETS = new Set(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']);
const QSV_PRESETS = new Set([
  'veryfast',
  'faster',
  'fast',
  'medium',
  'slow',
  'slower',
  'veryslow',
]);
const AMF_PRESETS = new Set(['speed', 'balanced', 'quality', 'high_quality']);
const PIXEL_FORMATS = new Set(['yuv420p', 'yuv420p10le', 'auto']);
const RESOLUTION_PRESETS = new Set(['original', '2160p', '1080p', '720p', '480p', 'custom']);
const SUBTITLE_MODES = new Set(['keep', 'none', 'soft_mux', 'burn_in']);
const OUTPUT_CONTAINERS = new Set([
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
const MP4_COMPATIBLE_SUB_CODECS = new Set(['mov_text', 'tx3g', 'eia_608', 'bin_data']);

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function validateSafePath(rawPath: string, label: string): string | null {
  if (CONTROL_CHAR_RE.test(rawPath)) {
    return `${label} contains forbidden control characters.`;
  }
  const trimmed = rawPath.trim();
  if (trimmed.startsWith('-')) {
    return `${label} must not start with '-'.`;
  }
  if (PROTOCOL_PREFIX_RE.test(trimmed)) {
    return `${label} must be a local file path, not a protocol or URI.`;
  }
  return null;
}

export function validateOutputFileName(rawFileName: string): string | null {
  if (CONTROL_CHAR_RE.test(rawFileName)) {
    return 'Output filename contains forbidden control characters.';
  }
  const trimmed = rawFileName.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith('-')) {
    return "Output filename must not start with '-'.";
  }
  if (/[\\/]/.test(trimmed)) {
    return 'Output filename must not contain path separators.';
  }
  if (/^[A-Za-z]:/.test(trimmed)) {
    return 'Output filename must not contain a drive prefix.';
  }
  if (trimmed === '.' || trimmed === '..' || trimmed.includes('..')) {
    return 'Output filename must not contain path traversal segments.';
  }
  if (/[<>:"|?*]/.test(trimmed)) {
    return 'Output filename contains invalid characters.';
  }
  if (trimmed.endsWith('.')) {
    return 'Output filename must not end with a dot.';
  }
  const baseName = trimmed.split('.')[0];
  if (WINDOWS_RESERVED_DEVICE_RE.test(baseName)) {
    return 'Output filename uses a reserved Windows device name.';
  }
  return null;
}

export function isWindowsPath(p: string): boolean {
  return WINDOWS_PATH_RE.test(p);
}

export function selectPathImpl(p: string): typeof path.win32 | typeof path.posix {
  return isWindowsPath(p) ? path.win32 : path.posix;
}

export function normalizeComparePath(p: string): string {
  const pathImpl = selectPathImpl(p);
  const normalized = pathImpl.normalize(p);
  return isWindowsPath(p) ? normalized.toLowerCase() : normalized;
}

export function parseTimestampToSec(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  const hmsMatch = trimmed.match(/^(\d{1,3}):([0-5]\d):([0-5]\d(?:\.\d+)?)$/);
  if (hmsMatch) {
    const h = Number(hmsMatch[1]);
    const m = Number(hmsMatch[2]);
    const s = Number(hmsMatch[3]);
    const total = h * 3600 + m * 60 + s;
    return Number.isFinite(total) ? total : null;
  }

  const msMatch = trimmed.match(/^([0-5]?\d):([0-5]\d(?:\.\d+)?)$/);
  if (msMatch) {
    const m = Number(msMatch[1]);
    const s = Number(msMatch[2]);
    const total = m * 60 + s;
    return Number.isFinite(total) ? total : null;
  }

  return null;
}

/**
 * Two-level unquoted FFmpeg filtergraph escaping (verified against FFmpeg 9.0.2):
 * Level 1 (filter option): `\` -> `/`, `:` -> `\:`, `'` -> `\'`
 * Level 2 (filtergraph):   `\` -> `\\`, `,` -> `\,`, `;` -> `\;`, `[` -> `\[`, `]` -> `\]`, `'` -> `\'`, `' '` -> `\ `
 */
export function escapeFilterPath(filePath: string): string {
  if (CONTROL_CHAR_RE.test(filePath)) {
    throw new Error('Filter path contains forbidden control characters.');
  }

  const level1 = filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/=/g, '\\=');

  return level1.replace(/[\\,;[\]' ]/g, (ch) => {
    switch (ch) {
      case '\\':
        return '\\\\';
      case ',':
        return '\\,';
      case ';':
        return '\\;';
      case '[':
        return '\\[';
      case ']':
        return '\\]';
      case "'":
        return "\\'";
      case ' ':
        return '\\ ';
      default:
        return ch;
    }
  });
}

function resolveAudioCopyExtension(audioCodec?: string): string {
  const codec = (audioCodec ?? '').trim().toLowerCase();
  if (!codec) return 'm4a';
  if (codec === 'aac') return 'm4a';
  if (codec === 'mp3' || codec === 'mp3float') return 'mp3';
  if (codec === 'opus') return 'opus';
  if (codec === 'flac') return 'flac';
  if (codec === 'vorbis') return 'ogg';
  if (codec.startsWith('pcm_')) return 'wav';
  return 'm4a';
}

export function resolveOutputContainer(config: OperationConfig): string {
  if (config.outputContainer) {
    return config.outputContainer;
  }

  if (config.video.codec === 'none') {
    switch (config.audio.codec) {
      case 'aac':
        return 'm4a';
      case 'libmp3lame':
        return 'mp3';
      case 'libopus':
        return 'opus';
      case 'flac':
        return 'flac';
      case 'copy':
        return resolveAudioCopyExtension(config.sourceMeta?.audioCodec);
      default:
        return 'm4a';
    }
  }

  const inputPath = config.inputPath.trim();
  if (inputPath) {
    const p = selectPathImpl(inputPath);
    const rawExt = p.extname(inputPath).replace(/^\./, '').toLowerCase();
    if (rawExt) return rawExt;
  }

  return 'mp4';
}

function deriveSmartSuffix(
  config: OperationConfig,
  ext: string,
  defaultOutputSuffix?: string
): string {
  const recipe = findRecipeById(config.recipeId);
  if (recipe?.defaultSuffix) {
    return recipe.defaultSuffix;
  }

  if (config.video.codec === 'none') {
    return config.audio.loudnorm ? '_normalized' : '_audio';
  }
  if (config.subtitles.mode === 'burn_in') {
    return '_burned';
  }
  if (config.subtitles.mode === 'soft_mux') {
    return '_subbed';
  }
  if (config.trim?.enabled) {
    return '_trimmed';
  }
  if (config.video.resolution && config.video.resolution !== 'original') {
    return config.video.resolution === 'custom'
      ? `_${config.video.customWidth || 'auto'}x${config.video.customHeight || 'auto'}`
      : `_${config.video.resolution}`;
  }
  if (config.video.codec === 'libx264') return '_h264';
  if (config.video.codec === 'libx265') return '_h265';
  if (config.video.codec === 'h264_nvenc' || config.video.codec === 'hevc_nvenc' || config.video.codec === 'av1_nvenc') {
    return '_nvenc';
  }
  if (config.video.codec === 'h264_qsv' || config.video.codec === 'hevc_qsv' || config.video.codec === 'av1_qsv') {
    return '_qsv';
  }
  if (config.video.codec === 'h264_amf' || config.video.codec === 'hevc_amf' || config.video.codec === 'av1_amf') {
    return '_amf';
  }
  if (config.video.codec === 'libvpx-vp9') return '_vp9';
  if (config.video.codec === 'libaom-av1') return '_av1';

  const inputPath = config.inputPath.trim();
  if (inputPath && config.video.codec === 'copy') {
    const p = selectPathImpl(inputPath);
    const inputExt = p.extname(inputPath).replace(/^\./, '').toLowerCase();
    if (inputExt && inputExt !== ext.toLowerCase()) {
      return '_remuxed';
    }
  }

  const trimmedDefault = (defaultOutputSuffix ?? '').trim();
  return trimmedDefault.length > 0 ? trimmedDefault : '_forge';
}

export function resolveDistinctOutputPath(
  config: OperationConfig,
  options?: BuildCommandOptions
): { outputPath: string; ext: string } {
  const inputPath = config.inputPath.trim();
  const ext = resolveOutputContainer(config);
  if (!inputPath) {
    return { outputPath: '', ext };
  }

  const targetDirRaw =
    config.outputDir?.trim() ||
    options?.defaultOutputDir?.trim() ||
    selectPathImpl(inputPath).dirname(inputPath);

  const dirPathImpl = selectPathImpl(targetDirRaw || inputPath);
  const inputPathImpl = selectPathImpl(inputPath);

  const explicitFileName = config.outputFileName?.trim();
  if (explicitFileName) {
    if (validateOutputFileName(config.outputFileName ?? '') !== null) {
      return { outputPath: '', ext };
    }
    const hasExt = dirPathImpl.extname(explicitFileName).length > 0;
    const finalName = hasExt ? explicitFileName : `${explicitFileName}.${ext}`;
    const candidate = dirPathImpl.join(targetDirRaw, finalName);
    return { outputPath: candidate, ext };
  }

  const inputExt = inputPathImpl.extname(inputPath);
  const inputStem = inputPathImpl.basename(inputPath, inputExt) || 'output';
  const suffix = deriveSmartSuffix(config, ext, options?.defaultOutputSuffix);

  const normalizedInput = normalizeComparePath(inputPath);
  let candidate = dirPathImpl.join(targetDirRaw, `${inputStem}${suffix}.${ext}`);

  if (!config.overwrite) {
    const collides = (p: string): boolean =>
      Boolean(options?.fileExists?.(p)) || normalizeComparePath(p) === normalizedInput;

    if (collides(candidate)) {
      for (let i = 1; i <= 999; i += 1) {
        const nextCandidate = dirPathImpl.join(
          targetDirRaw,
          `${inputStem}${suffix}_${i}.${ext}`
        );
        if (!collides(nextCandidate)) {
          candidate = nextCandidate;
          break;
        }
      }
    }
  }

  return { outputPath: candidate, ext };
}

export function quoteArg(arg: string, shellSyntax: ShellSyntax): string {
  if (arg.length === 0) {
    return shellSyntax === 'powershell' ? '""' : "''";
  }

  if (shellSyntax === 'powershell') {
    if (/^[A-Za-z0-9_./:\\+-]+$/.test(arg)) {
      return arg;
    }
    if (!/[$`;,'=()&[\]{}|<>"]/.test(arg)) {
      return `"${arg}"`;
    }
    return `'${arg.replace(/'/g, "''")}'`;
  }

  // Bash quoting
  if (/^[A-Za-z0-9_./:=+-]+$/.test(arg)) {
    return arg;
  }
  if (!/[$`!\\"']/.test(arg)) {
    return `"${arg}"`;
  }
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

export function formatCommandLine(
  executable: string,
  args: string[],
  shellSyntax: ShellSyntax
): string {
  const quotedExe = quoteArg(executable, shellSyntax);
  const quotedArgs = args.map((arg) => quoteArg(arg, shellSyntax));
  return [quotedExe, ...quotedArgs].join(' ');
}

export function buildAtempoFilters(factor: number): string[] {
  if (!isFiniteInRange(factor, 0.1, 100)) {
    return [];
  }
  const filters: string[] = [];
  let remaining = factor;

  while (remaining > 2.0 + 1e-6) {
    filters.push('atempo=2');
    remaining /= 2.0;
  }
  while (remaining < 0.5 - 1e-6) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }
  if (Math.abs(remaining - 1) > 1e-6) {
    filters.push(`atempo=${Number(remaining.toFixed(4))}`);
  }
  return filters;
}

export function buildFfmpegCommand(
  config: OperationConfig,
  options?: BuildCommandOptions
): BuiltCommand {
  const executable = options?.ffmpegExecutable?.trim() || 'ffmpeg';
  const shellSyntax: ShellSyntax = options?.shellSyntax ?? 'powershell';
  const inputPath = config.inputPath.trim();

  const args: string[] = [];
  const explanations: CommandFlagExplanation[] = [];
  const warnings: CommandBuildWarning[] = [];
  let valid = true;

  const addError = (code: string, message: string): void => {
    valid = false;
    warnings.push({ level: 'error', code, message });
  };

  if (!inputPath) {
    addError('MISSING_INPUT', 'Input file path is required.');
  } else {
    const inputPathErr = validateSafePath(config.inputPath, 'Input file path');
    if (inputPathErr) {
      addError('INVALID_INPUT_PATH', inputPathErr);
    }
  }

  if (config.outputDir !== undefined && config.outputDir.trim().length > 0) {
    const outputDirErr = validateSafePath(config.outputDir, 'Output directory');
    if (outputDirErr) {
      addError('INVALID_OUTPUT_DIR', outputDirErr);
    }
  }

  if (config.outputFileName !== undefined) {
    const fileNameErr = validateOutputFileName(config.outputFileName);
    if (fileNameErr) {
      addError('INVALID_OUTPUT_FILENAME', fileNameErr);
    }
  }

  if (config.outputContainer !== undefined && !OUTPUT_CONTAINERS.has(config.outputContainer)) {
    addError(
      'INVALID_OUTPUT_CONTAINER',
      `Unsupported output container "${String(config.outputContainer)}".`
    );
  }

  const { outputPath, ext } = resolveDistinctOutputPath(config, options);

  if (outputPath) {
    const outputPathErr = validateSafePath(outputPath, 'Output file path');
    if (outputPathErr) {
      addError('INVALID_OUTPUT_PATH', outputPathErr);
    }
  }

  const overwrite = config.overwrite === true;

  if (inputPath && outputPath && normalizeComparePath(outputPath) === normalizeComparePath(inputPath)) {
    addError(
      'OUTPUT_EQUALS_INPUT',
      'Output path must be distinct from the input path to preserve source media.'
    );
  }

  if (!overwrite && outputPath && options?.fileExists?.(outputPath)) {
    addError(
      'OUTPUT_EXISTS_NO_OVERWRITE',
      'Destination file already exists and overwrite (-y) is disabled. Choose a different filename or enable overwrite.'
    );
  }

  // Overwrite protection flag
  if (overwrite) {
    args.push('-y');
    explanations.push({
      flag: '-y',
      description: 'Overwrite existing output file without prompting (explicitly enabled).',
      category: 'safety',
    });
    warnings.push({
      level: 'warning',
      code: 'OVERWRITE_ENABLED',
      message: 'Overwrite (-y) is enabled; existing destination files will be replaced.',
    });
  } else {
    args.push('-n');
    explanations.push({
      flag: '-n',
      description: 'Refuse to overwrite an existing output file (safety default).',
      category: 'safety',
    });
  }

  // Trim validation & placement
  const trimEnabled = Boolean(config.trim?.enabled);
  const trimStart = config.trim?.start?.trim() ?? '';
  const trimEnd = config.trim?.end?.trim() ?? '';
  const trimAccurate = Boolean(config.trim?.accurate);
  const trimFlags: string[] = [];

  const trimExtra = config.trim as
    | { startSec?: unknown; durationSec?: unknown }
    | undefined;
  if (trimEnabled) {
    if (trimExtra?.startSec !== undefined && !isFiniteInRange(trimExtra.startSec, 0, 31_536_000)) {
      addError('INVALID_TRIM_TIMESTAMP', 'Trim startSec must be a finite non-negative number.');
    }
    if (
      trimExtra?.durationSec !== undefined &&
      (!isFiniteInRange(trimExtra.durationSec, 0, 31_536_000) || trimExtra.durationSec <= 0)
    ) {
      addError('INVALID_TRIM_RANGE', 'Trim durationSec must be a finite positive number.');
    }
    if (!trimStart && !trimEnd) {
      addError('MISSING_TRIM_BOUNDS', 'Specify a trim start time, end time, or both.');
    } else {
      const startSec = trimStart ? parseTimestampToSec(trimStart) : null;
      const endSec = trimEnd ? parseTimestampToSec(trimEnd) : null;

      if (trimStart && startSec === null) {
        addError(
          'INVALID_TRIM_TIMESTAMP',
          `Invalid trim start timestamp "${trimStart}". Use HH:MM:SS, MM:SS, or seconds.`
        );
      }
      if (trimEnd && endSec === null) {
        addError(
          'INVALID_TRIM_TIMESTAMP',
          `Invalid trim end timestamp "${trimEnd}". Use HH:MM:SS, MM:SS, or seconds.`
        );
      }
      if (startSec !== null && endSec !== null && endSec <= startSec) {
        addError('INVALID_TRIM_RANGE', 'Trim end time must be after start time.');
      }

      if (trimStart) {
        trimFlags.push('-ss', trimStart);
      }
      if (trimEnd) {
        trimFlags.push('-to', trimEnd);
      }

      if (trimAccurate && config.video.codec === 'copy') {
        warnings.push({
          level: 'warning',
          code: 'ACCURATE_TRIM_COPY',
          message:
            'Frame-accurate trim requires re-encoding; stream copy cuts on keyframes.',
        });
      }
    }
  }

  if (trimEnabled && !trimAccurate && trimFlags.length > 0) {
    args.push(...trimFlags);
    explanations.push({
      flag: trimFlags.join(' '),
      description:
        'Fast keyframe-seeking trim placed before -i so FFmpeg jumps directly to the start point.',
      category: 'input',
    });
  }

  // Primary input
  if (inputPath) {
    args.push('-i', inputPath);
    explanations.push({
      flag: `-i ${inputPath}`,
      description: 'Primary input media file.',
      category: 'input',
    });
  }

  if (trimEnabled && trimAccurate && trimFlags.length > 0) {
    args.push(...trimFlags);
    explanations.push({
      flag: trimFlags.join(' '),
      description:
        'Frame-accurate trim placed after -i (decodes frames up to the exact target timestamp).',
      category: 'input',
    });
  }

  // Subtitle inputs validation
  const subMode = config.subtitles.mode;
  const subFilePath = config.subtitles.subtitleFilePath?.trim() ?? '';

  if (!SUBTITLE_MODES.has(subMode)) {
    addError('INVALID_SUBTITLE_MODE', `Unsupported subtitle mode "${String(subMode)}".`);
  }

  if ((subMode === 'soft_mux' || subMode === 'burn_in') && !subFilePath) {
    addError(
      'MISSING_SUBTITLE_FILE',
      'An external subtitle file is required for soft-mux or burn-in subtitle modes.'
    );
  }

  if ((subMode === 'soft_mux' || subMode === 'burn_in') && subFilePath) {
    const subPathErr = validateSafePath(config.subtitles.subtitleFilePath ?? '', 'Subtitle file path');
    if (subPathErr) {
      addError('INVALID_SUBTITLE_PATH', subPathErr);
    }
  }

  if (subMode === 'soft_mux' && subFilePath) {
    args.push('-i', subFilePath);
    explanations.push({
      flag: `-i ${subFilePath}`,
      description: 'External subtitle file input to mux as a separate track.',
      category: 'subtitle',
    });
  }

  // Stream mapping
  if (config.mapAllStreams) {
    if (subMode === 'soft_mux') {
      args.push('-map', '0', '-map', '1:0');
      explanations.push({
        flag: '-map 0 -map 1:0',
        description:
          'Map all streams from the primary input plus the subtitle stream from the second input.',
        category: 'container',
      });
    } else {
      args.push('-map', '0');
      explanations.push({
        flag: '-map 0',
        description: 'Map all video, audio, subtitle, and metadata streams from the primary input.',
        category: 'container',
      });
    }

    if (ext === 'mp4' && config.sourceMeta?.subtitleCodecs?.length) {
      const incompatible = config.sourceMeta.subtitleCodecs.filter(
        (c) => !MP4_COMPATIBLE_SUB_CODECS.has(c.toLowerCase())
      );
      if (incompatible.length > 0 && subMode === 'keep') {
        warnings.push({
          level: 'warning',
          code: 'MP4_SUBTITLE_COMPAT',
          message: `Source subtitle codec(s) (${incompatible.join(', ')}) may not be supported in MP4 with -map 0; consider MKV or disabling subtitles.`,
        });
      }
    }
  } else if (
    config.audio.streamIndex !== undefined &&
    config.audio.codec !== 'none'
  ) {
    if (
      typeof config.audio.streamIndex !== 'number' ||
      !Number.isInteger(config.audio.streamIndex) ||
      config.audio.streamIndex < 0
    ) {
      addError('INVALID_AUDIO_STREAM_INDEX', 'Audio stream index must be a non-negative integer.');
    } else {
      args.push('-map', '0:v:0?', '-map', `0:a:${config.audio.streamIndex}?`);
      explanations.push({
        flag: `-map 0:v:0? -map 0:a:${config.audio.streamIndex}?`,
        description: `Select primary video stream and audio track #${config.audio.streamIndex}.`,
        category: 'audio',
      });
    }
  }

  // Video filters
  if (!VIDEO_CODECS.has(config.video.codec)) {
    addError('INVALID_VIDEO_CODEC', `Unsupported video codec "${String(config.video.codec)}".`);
  }
  if (!RESOLUTION_PRESETS.has(config.video.resolution)) {
    addError(
      'INVALID_RESOLUTION',
      `Unsupported resolution preset "${String(config.video.resolution)}".`
    );
  }

  const videoExtra = config.video as { fps?: unknown };
  if (videoExtra.fps !== undefined && (!isFiniteInRange(videoExtra.fps, 0, 240) || videoExtra.fps <= 0)) {
    addError('INVALID_FPS', 'Video fps must be a finite number between 0 (exclusive) and 240.');
  }

  const vfFilters: string[] = [];

  if (config.transform) {
    const { rotate, flipHorizontal, flipVertical, crop } = config.transform;

    if (rotate === 90) {
      vfFilters.push('transpose=1');
    } else if (rotate === 180) {
      vfFilters.push('hflip', 'vflip');
    } else if (rotate === 270) {
      vfFilters.push('transpose=2');
    }

    if (flipHorizontal) {
      vfFilters.push('hflip');
    }
    if (flipVertical) {
      vfFilters.push('vflip');
    }

    if (crop?.enabled) {
      const { x, y, width, height } = crop;
      const validInts =
        Number.isInteger(x) &&
        Number.isInteger(y) &&
        Number.isInteger(width) &&
        Number.isInteger(height) &&
        x >= 0 &&
        y >= 0 &&
        width >= 2 &&
        height >= 2;
      if (!validInts) {
        addError(
          'INVALID_CROP_PARAMS',
          'Crop requires finite integers with x >= 0, y >= 0, width >= 2, and height >= 2.'
        );
      } else {
        const rawW = config.sourceMeta?.width;
        const rawH = config.sourceMeta?.height;
        const effectiveW = rotate === 90 || rotate === 270 ? rawH : rawW;
        const effectiveH = rotate === 90 || rotate === 270 ? rawW : rawH;
        if (
          (effectiveW !== undefined && x + width > effectiveW) ||
          (effectiveH !== undefined && y + height > effectiveH)
        ) {
          addError(
            'CROP_OUT_OF_BOUNDS',
            `Crop rectangle (${width}x${height} at ${x},${y}) exceeds source dimensions (${effectiveW ?? '?'}x${effectiveH ?? '?'}).`
          );
        } else {
          vfFilters.push(`crop=${width}:${height}:${x}:${y}`);
        }
      }
    }
  }

  if (config.video.resolution !== 'original' && RESOLUTION_PRESETS.has(config.video.resolution)) {
    if (config.video.resolution === '2160p') vfFilters.push('scale=-2:2160');
    else if (config.video.resolution === '1080p') vfFilters.push('scale=-2:1080');
    else if (config.video.resolution === '720p') vfFilters.push('scale=-2:720');
    else if (config.video.resolution === '480p') vfFilters.push('scale=-2:480');
    else if (config.video.resolution === 'custom') {
      const w = config.video.customWidth;
      const h = config.video.customHeight;
      const validDim = (d: number | undefined): boolean =>
        d === undefined ||
        d === -2 ||
        (typeof d === 'number' && Number.isFinite(d) && Number.isInteger(d) && d >= 2 && d <= 16384);
      if ((w === undefined && h === undefined) || !validDim(w) || !validDim(h)) {
        addError(
          'INVALID_CUSTOM_RESOLUTION',
          'Custom resolution requires positive integer dimensions between 2 and 16384 (or -2 for auto aspect).'
        );
      } else {
        vfFilters.push(`scale=${w ?? -2}:${h ?? -2}`);
      }
    }
  }

  if (config.video.speedFactor !== undefined && config.video.speedFactor !== 1) {
    if (!isFiniteInRange(config.video.speedFactor, 0.1, 100)) {
      addError('INVALID_SPEED_FACTOR', 'Video speed factor must be a finite number between 0.1 and 100.');
    } else {
      vfFilters.push(`setpts=PTS/${config.video.speedFactor}`);
    }
  }

  if (subMode === 'burn_in' && subFilePath) {
    try {
      vfFilters.push(`subtitles=${escapeFilterPath(subFilePath)}`);
    } catch (err) {
      addError(
        'INVALID_SUBTITLE_PATH',
        err instanceof Error ? err.message : 'Subtitle filter path is invalid.'
      );
    }
  }

  if (vfFilters.length > 0 && (config.video.codec === 'copy' || config.video.codec === 'none')) {
    addError(
      'VIDEO_FILTER_WITH_COPY',
      'Video filters (crop, rotate, flip, scale, speed, burn-in subtitles) require re-encoding and cannot be used with -c:v copy or -vn.'
    );
  }

  // Video flags
  if (config.video.codec === 'none') {
    args.push('-vn');
    explanations.push({
      flag: '-vn',
      description: 'Disable video stream output (audio-only / extraction mode).',
      category: 'video',
    });
  } else {
    if (vfFilters.length > 0 && config.video.codec !== 'copy') {
      const vfValue = vfFilters.join(',');
      args.push('-vf', vfValue);
      explanations.push({
        flag: `-vf ${vfValue}`,
        description: 'Apply video filtergraph (scaling, speed adjustment, or burned-in subtitles).',
        category: 'filter',
      });
    }

    args.push('-c:v', config.video.codec);
    explanations.push({
      flag: `-c:v ${config.video.codec}`,
      description:
        config.video.codec === 'copy'
          ? 'Stream-copy video without re-encoding (lossless and instantaneous).'
          : `Encode video using ${config.video.codec}.`,
      category: 'video',
    });

    if (config.video.codec !== 'copy' && VIDEO_CODECS.has(config.video.codec)) {
      const vc = config.video.codec;
      const preset = config.video.preset;
      const hasTargetBitrate = config.video.targetBitrateKbps !== undefined;

      if (hasTargetBitrate) {
        if (!isFiniteInRange(config.video.targetBitrateKbps, 50, 500_000)) {
          addError(
            'INVALID_TARGET_BITRATE',
            'Video targetBitrateKbps must be a finite number between 50 and 500000.'
          );
        } else {
          const targetBr = `${Math.round(config.video.targetBitrateKbps)}k`;
          args.push('-b:v', targetBr);
          explanations.push({
            flag: `-b:v ${targetBr}`,
            description: `Target average video bitrate of ${targetBr} for target-size compression.`,
            category: 'video',
          });
        }
      }

      if (config.video.twoPass === true) {
        if (!hasTargetBitrate) {
          addError(
            'TWO_PASS_REQUIRES_BITRATE',
            'Two-pass encoding requires a target video bitrate (targetBitrateKbps).'
          );
        } else if (!TWO_PASS_VIDEO_CODECS.has(vc)) {
          addError(
            'TWO_PASS_UNSUPPORTED_CODEC',
            `Two-pass encoding is not supported for encoder "${vc}".`
          );
        }
      }

      if (vc === 'h264_nvenc' || vc === 'hevc_nvenc' || vc === 'av1_nvenc') {
        if (preset !== undefined) {
          if (!NVENC_PRESETS.has(preset)) {
            addError('INVALID_VIDEO_PRESET', `Invalid NVENC preset "${String(preset)}".`);
          } else {
            args.push('-preset', preset);
            explanations.push({
              flag: `-preset ${preset}`,
              description: 'NVENC speed/quality preset (p1 fastest to p7 highest quality).',
              category: 'video',
            });
          }
        }
        if (!hasTargetBitrate && config.video.cq !== undefined) {
          if (!isFiniteInRange(config.video.cq, 0, 51)) {
            addError('INVALID_CQ', 'NVENC CQ must be a finite number between 0 and 51.');
          } else {
            args.push('-cq', String(config.video.cq), '-rc', 'vbr');
            explanations.push({
              flag: `-cq ${config.video.cq} -rc vbr`,
              description: 'NVENC constant-quality target with variable bitrate rate control.',
              category: 'video',
            });
          }
        }
      } else if (vc === 'h264_qsv' || vc === 'hevc_qsv' || vc === 'av1_qsv') {
        if (preset !== undefined) {
          if (!QSV_PRESETS.has(preset)) {
            addError('INVALID_VIDEO_PRESET', `Invalid QSV preset "${String(preset)}".`);
          } else {
            args.push('-preset', preset);
            explanations.push({
              flag: `-preset ${preset}`,
              description: 'Intel Quick Sync encoding speed/quality preset.',
              category: 'video',
            });
          }
        }
        if (!hasTargetBitrate && config.video.cq !== undefined) {
          if (!isFiniteInRange(config.video.cq, 0, 51)) {
            addError('INVALID_CQ', 'QSV global_quality must be a finite number between 0 and 51.');
          } else {
            args.push('-global_quality', String(config.video.cq));
            explanations.push({
              flag: `-global_quality ${config.video.cq}`,
              description: 'Intel Quick Sync intelligent constant quality target.',
              category: 'video',
            });
          }
        }
      } else if (vc === 'h264_amf' || vc === 'hevc_amf' || vc === 'av1_amf') {
        if (preset !== undefined) {
          if (!AMF_PRESETS.has(preset)) {
            addError('INVALID_VIDEO_PRESET', `Invalid AMF quality preset "${String(preset)}".`);
          } else {
            args.push('-quality', preset);
            explanations.push({
              flag: `-quality ${preset}`,
              description: 'AMD AMF encoder quality preset.',
              category: 'video',
            });
          }
        }
        if (!hasTargetBitrate && config.video.cq !== undefined) {
          if (!isFiniteInRange(config.video.cq, 0, 51)) {
            addError('INVALID_CQ', 'AMF QP must be a finite number between 0 and 51.');
          } else {
            const qp = String(config.video.cq);
            args.push('-rc', 'cqp', '-qp_i', qp, '-qp_p', qp);
            explanations.push({
              flag: `-rc cqp -qp_i ${qp} -qp_p ${qp}`,
              description: 'AMD AMF constant quantization parameter rate control.',
              category: 'video',
            });
          }
        }
      } else if (vc === 'libx264' || vc === 'libx265') {
        if (!hasTargetBitrate && config.video.crf !== undefined) {
          if (!isFiniteInRange(config.video.crf, 0, 51)) {
            addError('INVALID_CRF', 'CRF must be a finite number between 0 and 51.');
          } else {
            args.push('-crf', String(config.video.crf));
            explanations.push({
              flag: `-crf ${config.video.crf}`,
              description: 'Constant Rate Factor quality target (lower = higher quality / larger file).',
              category: 'video',
            });
          }
        }
        if (preset !== undefined) {
          if (!SOFTWARE_PRESETS.has(preset)) {
            addError('INVALID_VIDEO_PRESET', `Invalid software preset "${String(preset)}".`);
          } else {
            args.push('-preset', preset);
            explanations.push({
              flag: `-preset ${preset}`,
              description: 'Encoding speed vs compression efficiency trade-off.',
              category: 'video',
            });
          }
        }
      } else if (vc === 'libvpx-vp9' || vc === 'libaom-av1') {
        if (!hasTargetBitrate && config.video.crf !== undefined) {
          if (!isFiniteInRange(config.video.crf, 0, 63)) {
            addError('INVALID_CRF', 'VP9/AV1 CRF must be a finite number between 0 and 63.');
          } else {
            args.push('-crf', String(config.video.crf), '-b:v', '0');
            explanations.push({
              flag: `-crf ${config.video.crf} -b:v 0`,
              description: 'Constant-quality mode for VP9/AV1 (-b:v 0 unlocks unconstrained CRF).',
              category: 'video',
            });
          }
        }
      }

      if (config.video.pixelFormat !== undefined) {
        if (!PIXEL_FORMATS.has(config.video.pixelFormat)) {
          addError(
            'INVALID_PIXEL_FORMAT',
            `Unsupported pixel format "${String(config.video.pixelFormat)}".`
          );
        } else if (config.video.pixelFormat !== 'auto') {
          args.push('-pix_fmt', config.video.pixelFormat);
          explanations.push({
            flag: `-pix_fmt ${config.video.pixelFormat}`,
            description:
              config.video.pixelFormat === 'yuv420p'
                ? 'Use 8-bit 4:2:0 chroma subsampling for broad player and browser compatibility.'
                : `Use ${config.video.pixelFormat} pixel format.`,
            category: 'video',
          });
        }
      }

      if (config.video.tag !== undefined && config.video.tag.trim().length > 0) {
        const tag = config.video.tag.trim();
        if (!VIDEO_TAG_RE.test(tag)) {
          addError(
            'INVALID_VIDEO_TAG',
            'Video stream tag must be 1 to 8 alphanumeric characters (e.g., hvc1).'
          );
        } else {
          args.push('-tag:v', tag);
          explanations.push({
            flag: `-tag:v ${tag}`,
            description:
              tag === 'hvc1'
                ? 'Tag HEVC stream as hvc1 for Apple QuickTime/Safari compatibility.'
                : `Set video stream FourCC tag to ${tag}.`,
            category: 'video',
          });
        }
      }
    }
  }

  // Audio filters & options
  if (!AUDIO_CODECS.has(config.audio.codec)) {
    addError('INVALID_AUDIO_CODEC', `Unsupported audio codec "${String(config.audio.codec)}".`);
  }

  const audioExtra = config.audio as {
    channels?: unknown;
    sampleRate?: unknown;
    loudnormParams?: { i?: unknown; tp?: unknown; lra?: unknown };
  };
  if (
    audioExtra.channels !== undefined &&
    (typeof audioExtra.channels !== 'number' || !AUDIO_CHANNELS.has(audioExtra.channels))
  ) {
    addError('INVALID_AUDIO_CHANNELS', 'Audio channels must be one of 1, 2, 6, or 8.');
  }
  if (
    audioExtra.sampleRate !== undefined &&
    (typeof audioExtra.sampleRate !== 'number' || !AUDIO_SAMPLE_RATES.has(audioExtra.sampleRate))
  ) {
    addError(
      'INVALID_AUDIO_SAMPLE_RATE',
      'Audio sample rate must be a supported standard rate (8000-192000 Hz).'
    );
  }

  const afFilters: string[] = [];
  if (config.audio.volume !== undefined && config.audio.volume !== 1) {
    if (!isFiniteInRange(config.audio.volume, 0, 5)) {
      addError('INVALID_AUDIO_VOLUME', 'Audio volume multiplier must be a finite number between 0 and 5.');
    } else {
      afFilters.push(`volume=${config.audio.volume}`);
    }
  }

  if (config.audio.fadeInSec !== undefined && config.audio.fadeInSec > 0) {
    if (!isFiniteInRange(config.audio.fadeInSec, 0, 3600)) {
      addError('INVALID_AUDIO_FADE', 'Audio fade-in duration must be between 0 and 3600 seconds.');
    } else {
      afFilters.push(`afade=t=in:st=0:d=${config.audio.fadeInSec}`);
    }
  }

  if (config.audio.fadeOutSec !== undefined && config.audio.fadeOutSec > 0) {
    if (!isFiniteInRange(config.audio.fadeOutSec, 0, 3600)) {
      addError('INVALID_AUDIO_FADE', 'Audio fade-out duration must be between 0 and 3600 seconds.');
    } else {
      const metaDur = config.sourceMeta?.durationSec;
      let effDuration =
        typeof metaDur === 'number' && Number.isFinite(metaDur) && metaDur > 0 ? metaDur : undefined;
      if (config.trim?.enabled) {
        const s = config.trim.start?.trim() ? parseTimestampToSec(config.trim.start) : 0;
        const e = config.trim.end?.trim() ? parseTimestampToSec(config.trim.end) : effDuration ?? null;
        if (s !== null && e !== null && e > s) {
          effDuration = e - s;
        }
      }
      if (effDuration === undefined || effDuration <= 0) {
        addError(
          'FADE_OUT_REQUIRES_DURATION',
          'Audio fade-out requires a known media or trimmed duration.'
        );
      } else {
        const outStart = Math.max(
          0,
          Math.round((effDuration - config.audio.fadeOutSec) * 1000) / 1000
        );
        afFilters.push(`afade=t=out:st=${outStart}:d=${config.audio.fadeOutSec}`);
      }
    }
  }

  if (config.audio.loudnorm) {
    const ln = audioExtra.loudnormParams;
    const lnI = ln?.i ?? -16;
    const lnTp = ln?.tp ?? -1.5;
    const lnLra = ln?.lra ?? 11;
    if (
      !isFiniteInRange(lnI, -70, -5) ||
      !isFiniteInRange(lnTp, -9, 0) ||
      !isFiniteInRange(lnLra, 1, 50)
    ) {
      addError(
        'INVALID_LOUDNORM_PARAMS',
        'Loudnorm parameters must be finite numbers within safe EBU R128 bounds.'
      );
    } else {
      afFilters.push(`loudnorm=I=${lnI}:TP=${lnTp}:LRA=${lnLra}`);
    }
  }
  if (config.audio.speedFactor !== undefined && config.audio.speedFactor !== 1) {
    if (!isFiniteInRange(config.audio.speedFactor, 0.1, 100)) {
      addError('INVALID_SPEED_FACTOR', 'Audio speed factor must be a finite number between 0.1 and 100.');
    } else {
      afFilters.push(...buildAtempoFilters(config.audio.speedFactor));
    }
  }

  if (afFilters.length > 0 && (config.audio.codec === 'copy' || config.audio.codec === 'none')) {
    addError(
      'AUDIO_FILTER_WITH_COPY',
      'Audio filters (volume, fade, loudnorm, speed) require re-encoding and cannot be used with -c:a copy or -an.'
    );
  }

  if (config.audio.codec === 'none') {
    args.push('-an');
    explanations.push({
      flag: '-an',
      description: 'Strip all audio streams from output.',
      category: 'audio',
    });
  } else {
    if (afFilters.length > 0) {
      const afValue = afFilters.join(',');
      args.push('-af', afValue);
      explanations.push({
        flag: `-af ${afValue}`,
        description: 'Apply audio filtergraph (loudness normalization and/or tempo scaling).',
        category: 'filter',
      });
    }

    args.push('-c:a', config.audio.codec);
    explanations.push({
      flag: `-c:a ${config.audio.codec}`,
      description:
        config.audio.codec === 'copy'
          ? 'Stream-copy audio without re-encoding.'
          : `Encode audio using ${config.audio.codec}.`,
      category: 'audio',
    });

    if (config.audio.codec !== 'copy' && config.audio.bitrateKbps !== undefined) {
      if (!isFiniteInRange(config.audio.bitrateKbps, 8, 1536)) {
        addError(
          'INVALID_AUDIO_BITRATE',
          'Audio bitrateKbps must be a finite number between 8 and 1536.'
        );
      } else if (config.audio.codec !== 'flac') {
        const br = `${config.audio.bitrateKbps}k`;
        args.push('-b:a', br);
        explanations.push({
          flag: `-b:a ${br}`,
          description: `Target audio bitrate of ${br}.`,
          category: 'audio',
        });
      }
    }

    if (
      config.audio.codec !== 'copy' &&
      typeof audioExtra.channels === 'number' &&
      AUDIO_CHANNELS.has(audioExtra.channels)
    ) {
      args.push('-ac', String(audioExtra.channels));
      explanations.push({
        flag: `-ac ${audioExtra.channels}`,
        description: `Set output audio channels to ${audioExtra.channels}.`,
        category: 'audio',
      });
    }

    if (
      config.audio.codec !== 'copy' &&
      typeof audioExtra.sampleRate === 'number' &&
      AUDIO_SAMPLE_RATES.has(audioExtra.sampleRate)
    ) {
      args.push('-ar', String(audioExtra.sampleRate));
      explanations.push({
        flag: `-ar ${audioExtra.sampleRate}`,
        description: `Set output audio sample rate to ${audioExtra.sampleRate} Hz.`,
        category: 'audio',
      });
    }
  }

  // Subtitle options
  if (subMode === 'none') {
    args.push('-sn');
    explanations.push({
      flag: '-sn',
      description: 'Exclude subtitle streams from output.',
      category: 'subtitle',
    });
  } else if (subMode === 'soft_mux' && subFilePath) {
    const subCodec = ext === 'mkv' ? 'srt' : 'mov_text';
    const rawLang = config.subtitles.language?.trim();
    const lang = rawLang || 'eng';
    if (rawLang && !SUBTITLE_LANG_RE.test(rawLang)) {
      addError(
        'INVALID_SUBTITLE_LANGUAGE',
        'Subtitle language must be a valid 2-3 letter ISO language code (e.g., eng, en-US).'
      );
    } else {
      args.push('-c:s', subCodec, '-metadata:s:s:0', `language=${lang}`);
      explanations.push({
        flag: `-c:s ${subCodec} -metadata:s:s:0 language=${lang}`,
        description: `Encode soft subtitle track as ${subCodec} and tag language metadata (${lang}).`,
        category: 'subtitle',
      });
    }
  }

  // Container / muxing flags
  if (config.fastStart && (ext === 'mp4' || ext === 'mov' || ext === 'm4a')) {
    args.push('-movflags', '+faststart');
    explanations.push({
      flag: '-movflags +faststart',
      description:
        'Move the moov atom to the front of the file so web/streaming playback starts immediately.',
      category: 'container',
    });
  }

  // Final output path
  if (outputPath) {
    args.push(outputPath);
    explanations.push({
      flag: outputPath,
      description: 'Distinct destination output file path.',
      category: 'output',
    });
  }

  if (config.video.targetBitrateKbps !== undefined && config.video.codec === 'copy') {
    addError(
      'TARGET_BITRATE_WITH_COPY',
      'Target video bitrate requires re-encoding and cannot be used with -c:v copy.'
    );
  }

  const requiresReencode =
    (config.video.codec !== 'copy' && config.video.codec !== 'none') ||
    (config.audio.codec !== 'copy' && config.audio.codec !== 'none') ||
    vfFilters.length > 0 ||
    afFilters.length > 0;

  let twoPass: BuiltCommand['twoPass'];
  if (
    valid &&
    config.video.twoPass === true &&
    config.video.targetBitrateKbps !== undefined &&
    TWO_PASS_VIDEO_CODECS.has(config.video.codec) &&
    outputPath
  ) {
    const previewLogPrefix = 'ffmpeg2pass';
    const pass1 = buildTwoPassArgsFromSinglePass(args, {
      executable,
      shellSyntax,
      pass: 1,
      passLogPrefix: previewLogPrefix,
      nullSink: shellSyntax === 'powershell' ? 'NUL' : '/dev/null',
    });
    const pass2 = buildTwoPassArgsFromSinglePass(args, {
      executable,
      shellSyntax,
      pass: 2,
      passLogPrefix: previewLogPrefix,
    });
    const separator = shellSyntax === 'powershell' ? '; ' : ' && ';
    twoPass = {
      enabled: true,
      pass1Args: pass1.args,
      pass1CommandLine: pass1.commandLine,
      pass2Args: pass2.args,
      pass2CommandLine: pass2.commandLine,
      combinedCommandLine: `${pass1.commandLine}${separator}${pass2.commandLine}`,
    };
  }

  return {
    executable,
    args,
    commandLine: formatCommandLine(executable, args, shellSyntax),
    shellSyntax,
    inputPath,
    outputPath,
    overwrite,
    requiresReencode,
    explanations,
    warnings,
    valid,
    ...(twoPass ? { twoPass } : {}),
  };
}

export function buildTwoPassArgsFromSinglePass(
  baseArgs: string[],
  options: {
    executable?: string;
    shellSyntax?: ShellSyntax;
    pass: 1 | 2;
    passLogPrefix: string;
    nullSink?: string;
  }
): { args: string[]; commandLine: string } {
  const executable = options.executable?.trim() || 'ffmpeg';
  const shellSyntax = options.shellSyntax ?? 'powershell';

  if (options.pass === 2) {
    const pass2Args = [...baseArgs];
    const insertIdx = Math.max(0, pass2Args.length - 1);
    pass2Args.splice(insertIdx, 0, '-pass', '2', '-passlogfile', options.passLogPrefix);
    return {
      args: pass2Args,
      commandLine: formatCommandLine(executable, pass2Args, shellSyntax),
    };
  }

  // Pass 1: preserve -i, trim, -vf, -c:v, -b:v, -preset, -pix_fmt, -tag:v; strip audio/subtitles/faststart/output
  const pass1Args: string[] = ['-y'];
  for (let i = 0; i < baseArgs.length - 1; i += 1) {
    const token = baseArgs[i];
    if (token === '-n' || token === '-y') continue;

    // Skip audio, subtitle, and container muxing flags in Pass 1
    if (token === '-an' || token === '-sn') continue;
    if (
      token === '-c:a' ||
      token === '-b:a' ||
      token === '-ac' ||
      token === '-ar' ||
      token === '-af' ||
      token === '-c:s' ||
      token === '-movflags'
    ) {
      i += 1;
      continue;
    }
    if (token.startsWith('-metadata:s:s:')) {
      i += 1;
      continue;
    }

    pass1Args.push(token);
  }

  const nullSink = options.nullSink ?? (process.platform === 'win32' ? 'NUL' : '/dev/null');
  pass1Args.push('-pass', '1', '-passlogfile', options.passLogPrefix, '-an', '-sn', '-f', 'null', nullSink);

  return {
    args: pass1Args,
    commandLine: formatCommandLine(executable, pass1Args, shellSyntax),
  };
}
