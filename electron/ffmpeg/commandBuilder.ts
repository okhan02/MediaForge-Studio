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
const MP4_COMPATIBLE_SUB_CODECS = new Set(['mov_text', 'tx3g', 'eia_608', 'bin_data']);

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
  const level1 = filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");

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
  if (config.video.codec === 'h264_nvenc' || config.video.codec === 'hevc_nvenc') {
    return '_nvenc';
  }
  if (config.video.codec === 'h264_qsv' || config.video.codec === 'hevc_qsv') {
    return '_qsv';
  }
  if (config.video.codec === 'h264_amf' || config.video.codec === 'hevc_amf') {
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
    const hasExt = dirPathImpl.extname(explicitFileName).length > 0;
    const finalName = hasExt ? explicitFileName : `${explicitFileName}.${ext}`;
    const candidate = dirPathImpl.isAbsolute(finalName)
      ? dirPathImpl.normalize(finalName)
      : dirPathImpl.join(targetDirRaw, finalName);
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
  }

  const { outputPath, ext } = resolveDistinctOutputPath(config, options);

  if (inputPath && outputPath && normalizeComparePath(outputPath) === normalizeComparePath(inputPath)) {
    addError(
      'OUTPUT_EQUALS_INPUT',
      'Output path must be distinct from the input path to preserve source media.'
    );
  }

  if (!config.overwrite && outputPath && options?.fileExists?.(outputPath)) {
    addError(
      'OUTPUT_EXISTS_NO_OVERWRITE',
      'Destination file already exists and overwrite (-y) is disabled. Choose a different filename or enable overwrite.'
    );
  }

  // Overwrite protection flag
  if (config.overwrite) {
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

  if (trimEnabled) {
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

  if ((subMode === 'soft_mux' || subMode === 'burn_in') && !subFilePath) {
    addError(
      'MISSING_SUBTITLE_FILE',
      'An external subtitle file is required for soft-mux or burn-in subtitle modes.'
    );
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
  }

  // Video filters
  const vfFilters: string[] = [];
  if (config.video.resolution !== 'original') {
    if (config.video.resolution === '2160p') vfFilters.push('scale=-2:2160');
    else if (config.video.resolution === '1080p') vfFilters.push('scale=-2:1080');
    else if (config.video.resolution === '720p') vfFilters.push('scale=-2:720');
    else if (config.video.resolution === '480p') vfFilters.push('scale=-2:480');
    else if (config.video.resolution === 'custom') {
      const w = config.video.customWidth;
      const h = config.video.customHeight;
      const validDim = (d: number | undefined): boolean =>
        d === undefined || d === -2 || (Number.isInteger(d) && d >= 2);
      if ((w === undefined && h === undefined) || !validDim(w) || !validDim(h)) {
        addError(
          'INVALID_CUSTOM_RESOLUTION',
          'Custom resolution requires positive even/integer dimensions (or -2 for auto aspect).'
        );
      } else {
        vfFilters.push(`scale=${w ?? -2}:${h ?? -2}`);
      }
    }
  }

  if (config.video.speedFactor !== undefined && config.video.speedFactor !== 1) {
    if (!Number.isFinite(config.video.speedFactor) || config.video.speedFactor <= 0) {
      addError('INVALID_SPEED_FACTOR', 'Video speed factor must be greater than 0.');
    } else {
      vfFilters.push(`setpts=PTS/${config.video.speedFactor}`);
    }
  }

  if (subMode === 'burn_in' && subFilePath) {
    vfFilters.push(`subtitles=${escapeFilterPath(subFilePath)}`);
  }

  if (vfFilters.length > 0 && (config.video.codec === 'copy' || config.video.codec === 'none')) {
    addError(
      'VIDEO_FILTER_WITH_COPY',
      'Video filters (scale, speed, burn-in subtitles) require re-encoding and cannot be used with -c:v copy or -vn.'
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

    if (config.video.codec !== 'copy') {
      const vc = config.video.codec;
      const preset = config.video.preset;

      if (vc === 'h264_nvenc' || vc === 'hevc_nvenc') {
        if (preset) {
          args.push('-preset', preset);
          explanations.push({
            flag: `-preset ${preset}`,
            description: 'NVENC speed/quality preset (p1 fastest to p7 highest quality).',
            category: 'video',
          });
        }
        if (config.video.cq !== undefined) {
          args.push('-cq', String(config.video.cq), '-rc', 'vbr');
          explanations.push({
            flag: `-cq ${config.video.cq} -rc vbr`,
            description: 'NVENC constant-quality target with variable bitrate rate control.',
            category: 'video',
          });
        }
      } else if (vc === 'h264_qsv' || vc === 'hevc_qsv') {
        if (preset && QSV_PRESETS.has(preset)) {
          args.push('-preset', preset);
          explanations.push({
            flag: `-preset ${preset}`,
            description: 'Intel Quick Sync encoding speed/quality preset.',
            category: 'video',
          });
        }
        if (config.video.cq !== undefined) {
          args.push('-global_quality', String(config.video.cq));
          explanations.push({
            flag: `-global_quality ${config.video.cq}`,
            description: 'Intel Quick Sync intelligent constant quality target.',
            category: 'video',
          });
        }
      } else if (vc === 'h264_amf' || vc === 'hevc_amf') {
        if (preset && AMF_PRESETS.has(preset)) {
          args.push('-quality', preset);
          explanations.push({
            flag: `-quality ${preset}`,
            description: 'AMD AMF encoder quality preset.',
            category: 'video',
          });
        }
        if (config.video.cq !== undefined) {
          const qp = String(config.video.cq);
          args.push('-rc', 'cqp', '-qp_i', qp, '-qp_p', qp);
          explanations.push({
            flag: `-rc cqp -qp_i ${qp} -qp_p ${qp}`,
            description: 'AMD AMF constant quantization parameter rate control.',
            category: 'video',
          });
        }
      } else if (vc === 'libx264' || vc === 'libx265') {
        if (config.video.crf !== undefined) {
          args.push('-crf', String(config.video.crf));
          explanations.push({
            flag: `-crf ${config.video.crf}`,
            description: 'Constant Rate Factor quality target (lower = higher quality / larger file).',
            category: 'video',
          });
        }
        if (preset && SOFTWARE_PRESETS.has(preset)) {
          args.push('-preset', preset);
          explanations.push({
            flag: `-preset ${preset}`,
            description: 'Encoding speed vs compression efficiency trade-off.',
            category: 'video',
          });
        }
      } else if (vc === 'libvpx-vp9' || vc === 'libaom-av1') {
        if (config.video.crf !== undefined) {
          args.push('-crf', String(config.video.crf), '-b:v', '0');
          explanations.push({
            flag: `-crf ${config.video.crf} -b:v 0`,
            description: 'Constant-quality mode for VP9/AV1 (-b:v 0 unlocks unconstrained CRF).',
            category: 'video',
          });
        }
      }

      if (config.video.pixelFormat && config.video.pixelFormat !== 'auto') {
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

      if (config.video.tag?.trim()) {
        const tag = config.video.tag.trim();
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

  // Audio filters & options
  const afFilters: string[] = [];
  if (config.audio.loudnorm) {
    afFilters.push('loudnorm=I=-16:TP=-1.5:LRA=11');
  }
  if (config.audio.speedFactor !== undefined && config.audio.speedFactor !== 1) {
    if (!Number.isFinite(config.audio.speedFactor) || config.audio.speedFactor <= 0) {
      addError('INVALID_SPEED_FACTOR', 'Audio speed factor must be greater than 0.');
    } else {
      afFilters.push(...buildAtempoFilters(config.audio.speedFactor));
    }
  }

  if (afFilters.length > 0 && (config.audio.codec === 'copy' || config.audio.codec === 'none')) {
    addError(
      'AUDIO_FILTER_WITH_COPY',
      'Audio filters (loudnorm, speed) require re-encoding and cannot be used with -c:a copy or -an.'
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

    if (
      config.audio.codec !== 'copy' &&
      config.audio.codec !== 'flac' &&
      config.audio.bitrateKbps &&
      config.audio.bitrateKbps > 0
    ) {
      const br = `${config.audio.bitrateKbps}k`;
      args.push('-b:a', br);
      explanations.push({
        flag: `-b:a ${br}`,
        description: `Target audio bitrate of ${br}.`,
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
    const lang = config.subtitles.language?.trim() || 'eng';
    args.push('-c:s', subCodec, '-metadata:s:s:0', `language=${lang}`);
    explanations.push({
      flag: `-c:s ${subCodec} -metadata:s:s:0 language=${lang}`,
      description: `Encode soft subtitle track as ${subCodec} and tag language metadata (${lang}).`,
      category: 'subtitle',
    });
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

  const requiresReencode =
    (config.video.codec !== 'copy' && config.video.codec !== 'none') ||
    (config.audio.codec !== 'copy' && config.audio.codec !== 'none') ||
    vfFilters.length > 0 ||
    afFilters.length > 0;

  return {
    executable,
    args,
    commandLine: formatCommandLine(executable, args, shellSyntax),
    shellSyntax,
    inputPath,
    outputPath,
    overwrite: config.overwrite,
    requiresReencode,
    explanations,
    warnings,
    valid,
  };
}
