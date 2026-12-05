import type { OperationConfig, RecipeDefinition } from './types';

export function createDefaultOperationConfig(
  inputPath = '',
  overwrite = false
): OperationConfig {
  return {
    inputPath,
    overwrite,
    mapAllStreams: false,
    fastStart: false,
    trim: {
      enabled: false,
      start: '',
      end: '',
      accurate: false,
    },
    video: {
      codec: 'libx264',
      crf: 20,
      preset: 'medium',
      pixelFormat: 'yuv420p',
      resolution: 'original',
    },
    audio: {
      codec: 'aac',
      bitrateKbps: 192,
      loudnorm: false,
    },
    subtitles: {
      mode: 'keep',
      language: 'eng',
    },
  };
}

export const STARTER_RECIPES: RecipeDefinition[] = [
  {
    id: 'remux-mkv-mp4',
    title: 'Remux MKV to MP4',
    category: 'remux-trim',
    summary:
      'Losslessly repackage video, audio, and compatible streams from MKV (or another container) into MP4 with faststart.',
    badge: 'Lossless',
    caveat:
      'Only succeeds if the source streams (e.g., H.264/HEVC + AAC) are supported in the MP4 container. ASS/PGS subtitles may require conversion or omission.',
    defaultSuffix: '_remuxed',
    configPatch: {
      outputContainer: 'mp4',
      mapAllStreams: true,
      fastStart: true,
      video: {
        codec: 'copy',
        resolution: 'original',
      },
      audio: {
        codec: 'copy',
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'fast-trim-copy',
    title: 'Fast Trim (Stream Copy)',
    category: 'remux-trim',
    summary:
      'Cut a clip between start and end timestamps without re-encoding by placing -ss/-to before -i.',
    badge: 'Lossless',
    caveat:
      'Placing -ss before -i seeks quickly to the nearest keyframe. Cuts are keyframe-aligned when using stream copy; enable frame-accurate trim + re-encode for exact frames.',
    defaultSuffix: '_trimmed',
    configPatch: {
      trim: {
        enabled: true,
        start: '00:00:00',
        end: '00:00:10',
        accurate: false,
      },
      video: {
        codec: 'copy',
        resolution: 'original',
      },
      audio: {
        codec: 'copy',
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'h264-compat',
    title: 'High-Compatibility H.264 + AAC',
    category: 'compression',
    summary:
      'Encode universally playable MP4 video using libx264 (CRF 20, yuv420p) and AAC 192k audio with faststart.',
    badge: 'CPU',
    caveat:
      'Lower CRF gives higher visual quality and larger files (typically 18-23 for libx264). yuv420p maximizes browser and mobile playback compatibility.',
    defaultSuffix: '_h264',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        crf: 20,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        resolution: 'original',
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 192,
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'h265-hevc',
    title: 'Compact H.265 / HEVC',
    category: 'compression',
    summary:
      'Reduce file size with libx265 (CRF 24, medium), Apple-compatible hvc1 tag, AAC 160k audio, and faststart.',
    badge: 'CPU',
    caveat:
      'Slower to encode than H.264. The -tag:v hvc1 flag improves playback in Apple/QuickTime players.',
    defaultSuffix: '_h265',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx265',
        crf: 24,
        preset: 'medium',
        tag: 'hvc1',
        resolution: 'original',
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 160,
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'compress-target-size',
    title: 'Target-Size Compression Assistant',
    category: 'compression',
    summary:
      'Compress video to an approximate target file size (MB/GB) using calculated bitrate, container overhead allowance, and two-pass encoding where supported.',
    badge: 'Target Size',
    caveat:
      'Output size is an estimate based on calculated video/audio bitrates and container overhead. Two-pass encoding improves size accuracy for libx264, libx265, and libaom-av1.',
    defaultSuffix: '_compressed',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        targetBitrateKbps: 1500,
        twoPass: true,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        resolution: 'original',
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 128,
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'nvenc-h264',
    title: 'NVIDIA NVENC H.264',
    category: 'compression',
    summary:
      'Hardware-accelerated H.264 encode using h264_nvenc (preset p5, CQ 23, VBR) while copying the original audio.',
    badge: 'NVENC',
    requiresHardware: 'nvenc',
    caveat:
      'Requires an NVIDIA GPU, supported driver, and FFmpeg build with h264_nvenc. Faster than CPU libx264, though libx264 often achieves better compression efficiency per byte.',
    defaultSuffix: '_nvenc',
    configPatch: {
      outputContainer: 'mp4',
      video: {
        codec: 'h264_nvenc',
        preset: 'p5',
        cq: 23,
        resolution: 'original',
      },
      audio: {
        codec: 'copy',
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'scale-1080p',
    title: 'Scale to 1080p',
    category: 'editing',
    summary:
      'Resize video to 1080p height preserving aspect ratio (scale=-2:1080) with libx264 CRF 20 and copied audio.',
    badge: 'Editing',
    caveat:
      'Uses -2 for width so the computed dimension is divisible by 2 as required by yuv420p and H.264/H.265 encoders.',
    defaultSuffix: '_1080p',
    configPatch: {
      outputContainer: 'mp4',
      video: {
        codec: 'libx264',
        crf: 20,
        preset: 'medium',
        resolution: '1080p',
      },
      audio: {
        codec: 'copy',
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'scale-720p',
    title: 'Scale to 720p',
    category: 'editing',
    summary:
      'Resize video to compact 720p height preserving aspect ratio (scale=-2:720) with libx264 CRF 22 and copied audio.',
    badge: 'Editing',
    caveat:
      'Ideal for lightweight web sharing or fast previews while preserving the original audio stream.',
    defaultSuffix: '_720p',
    configPatch: {
      outputContainer: 'mp4',
      video: {
        codec: 'libx264',
        crf: 22,
        preset: 'medium',
        resolution: '720p',
      },
      audio: {
        codec: 'copy',
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'extract-audio',
    title: 'Extract Audio (Stream Copy)',
    category: 'audio',
    summary:
      'Strip the video stream (-vn) and extract audio losslessly (-c:a copy) into a matching audio container.',
    badge: 'Audio',
    caveat:
      'Matches the output container extension to the source audio codec when metadata is available (defaulting to .m4a).',
    defaultSuffix: '_audio',
    configPatch: {
      video: {
        codec: 'none',
        resolution: 'original',
      },
      audio: {
        codec: 'copy',
      },
      subtitles: {
        mode: 'none',
      },
    },
  },
  {
    id: 'loudnorm-aac',
    title: 'Loudness Normalize to AAC',
    category: 'audio',
    summary:
      'Normalize audio to EBU R128 loudness targets (I=-16, TP=-1.5, LRA=11) and encode to AAC 192k.',
    badge: 'Audio',
    caveat:
      'Applies single-pass loudnorm and strips video streams (-vn). Use two-pass loudnorm when mastering to strict broadcast tolerances.',
    defaultSuffix: '_normalized',
    configPatch: {
      outputContainer: 'm4a',
      video: {
        codec: 'none',
        resolution: 'original',
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 192,
        loudnorm: true,
      },
      subtitles: {
        mode: 'none',
      },
    },
  },
  {
    id: 'soft-subtitles',
    title: 'Add Soft Subtitles',
    category: 'subtitles',
    summary:
      'Mux an external SRT subtitle file as a toggleable track (-c:s mov_text) without re-encoding video or audio.',
    badge: 'Subtitles',
    requiresSubtitleFile: true,
    caveat:
      'Requires selecting an external subtitle file (.srt / .vtt / .ass). Uses mov_text in MP4 or srt in MKV.',
    defaultSuffix: '_subbed',
    configPatch: {
      outputContainer: 'mp4',
      mapAllStreams: true,
      video: {
        codec: 'copy',
        resolution: 'original',
      },
      audio: {
        codec: 'copy',
      },
      subtitles: {
        mode: 'soft_mux',
        language: 'eng',
      },
    },
  },
  {
    id: 'burn-subtitles',
    title: 'Burn-In Subtitles',
    category: 'subtitles',
    summary:
      'Hardcode an external subtitle file directly into video frames (-vf subtitles=...) with libx264 CRF 20.',
    badge: 'Subtitles',
    requiresSubtitleFile: true,
    caveat:
      'Burning in subtitles requires re-encoding the video stream and cannot be reversed once encoded.',
    defaultSuffix: '_burned',
    configPatch: {
      outputContainer: 'mp4',
      video: {
        codec: 'libx264',
        crf: 20,
        resolution: 'original',
      },
      audio: {
        codec: 'copy',
      },
      subtitles: {
        mode: 'burn_in',
      },
    },
  },
];

export function findRecipeById(recipeId?: string): RecipeDefinition | undefined {
  if (!recipeId) return undefined;
  return STARTER_RECIPES.find((r) => r.id === recipeId);
}

export function applyRecipeToConfig(
  current: OperationConfig,
  recipe: RecipeDefinition
): OperationConfig {
  const base = createDefaultOperationConfig(current.inputPath, current.overwrite);
  const patch = recipe.configPatch;

  return {
    ...base,
    sourceMeta: current.sourceMeta,
    outputDir: current.outputDir,
    recipeId: recipe.id,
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
      subtitleFilePath: recipe.requiresSubtitleFile
        ? current.subtitles?.subtitleFilePath
        : undefined,
    },
    compression: patch.compression ? { ...patch.compression } : undefined,
  };
}
