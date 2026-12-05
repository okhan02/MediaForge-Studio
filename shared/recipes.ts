import type { OperationConfig, RecipeCategory, RecipeDefinition } from './types';

export { checkRecipeCompatibility } from './recipeCompatibility';

export const RECIPE_CATEGORIES: ReadonlyArray<{ id: RecipeCategory; label: string }> = [
  { id: 'remux-trim', label: 'Remux & Trim' },
  { id: 'convert', label: 'Convert' },
  { id: 'compression', label: 'Compression' },
  { id: 'editing', label: 'Editing' },
  { id: 'audio', label: 'Audio' },
  { id: 'subtitles', label: 'Subtitles' },
  { id: 'social-web', label: 'Social & Web' },
  { id: 'utilities', label: 'Utilities' },
];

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
  // ── Remux & Trim ────────────────────────────────────────────────────────────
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
    id: 'remux-mp4-mkv',
    title: 'Remux to MKV',
    category: 'remux-trim',
    summary:
      'Losslessly repackage video, audio, and subtitle streams into a Matroska (.mkv) container without re-encoding.',
    badge: 'Lossless',
    caveat:
      'MKV supports almost all video, audio, and subtitle formats (including ASS/SRT/PGS) without re-encoding.',
    defaultSuffix: '_mkv',
    configPatch: {
      outputContainer: 'mkv',
      mapAllStreams: true,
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
    id: 'accurate-trim-h264',
    title: 'Frame-Accurate Trim (H.264)',
    category: 'remux-trim',
    summary:
      'Cut a clip with frame-accurate seeking (-ss/-to after -i) and re-encode to clean H.264 + AAC.',
    badge: 'Accurate',
    caveat:
      'Places -ss/-to after -i and re-encodes so cuts land on the exact frame rather than the nearest keyframe.',
    defaultSuffix: '_cut',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      trim: {
        enabled: true,
        start: '00:00:00',
        end: '00:00:10',
        accurate: true,
      },
      video: {
        codec: 'libx264',
        crf: 18,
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

  // ── Convert ─────────────────────────────────────────────────────────────────
  {
    id: 'convert-mov-mp4',
    title: 'Convert MOV / Camera Clip to MP4',
    category: 'convert',
    summary:
      'Transcode QuickTime MOV or high-bitrate camera footage to universal MP4 (libx264 CRF 19, yuv420p, AAC 192k).',
    badge: 'MP4',
    caveat:
      'Converts 10-bit or ProRes camera clips to 8-bit yuv420p H.264 for broad playback across Windows, web, and mobile.',
    defaultSuffix: '_mp4',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        crf: 19,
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
    id: 'convert-vp9-webm',
    title: 'WebM VP9 + Opus',
    category: 'convert',
    summary:
      'Encode royalty-free WebM video using libvpx-vp9 (CRF 30) and Opus 128k audio for modern web playback.',
    badge: 'VP9',
    caveat:
      'VP9 encoding is slower than H.264 but produces compact, high-quality HTML5 web video.',
    defaultSuffix: '_vp9',
    configPatch: {
      outputContainer: 'webm',
      video: {
        codec: 'libvpx-vp9',
        crf: 30,
        pixelFormat: 'yuv420p',
        resolution: 'original',
      },
      audio: {
        codec: 'libopus',
        bitrateKbps: 128,
      },
      subtitles: {
        mode: 'none',
      },
    },
  },
  {
    id: 'convert-av1-mkv',
    title: 'Next-Gen AV1 (CPU) + Opus',
    category: 'convert',
    summary:
      'Encode ultra-efficient AV1 video with libaom-av1 (CRF 32) and Opus 128k audio into MKV.',
    badge: 'AV1',
    caveat:
      'Software AV1 encoding (libaom-av1) is very slow; consider hardware AV1 (NVENC/QSV/AMF) if available.',
    defaultSuffix: '_av1',
    configPatch: {
      outputContainer: 'mkv',
      video: {
        codec: 'libaom-av1',
        crf: 32,
        pixelFormat: 'yuv420p',
        resolution: 'original',
      },
      audio: {
        codec: 'libopus',
        bitrateKbps: 128,
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'convert-hevc-10bit-mkv',
    title: '10-Bit HEVC Archive (MKV)',
    category: 'convert',
    summary:
      'Archive video in 10-bit HEVC (libx265 CRF 20, slow, yuv420p10le) while preserving original audio.',
    badge: '10-Bit',
    caveat:
      '10-bit pixel format reduces banding in gradients and preserves HDR/high-bit-depth detail, but may not play on legacy hardware.',
    defaultSuffix: '_hevc10',
    configPatch: {
      outputContainer: 'mkv',
      video: {
        codec: 'libx265',
        crf: 20,
        preset: 'slow',
        pixelFormat: 'yuv420p10le',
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

  // ── Compression ─────────────────────────────────────────────────────────────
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
    id: 'nvenc-hevc',
    title: 'NVIDIA NVENC HEVC',
    category: 'compression',
    summary:
      'Fast hardware-accelerated H.265/HEVC encode using hevc_nvenc (preset p5, CQ 24, hvc1 tag) with copied audio.',
    badge: 'NVENC',
    requiresHardware: 'nvenc',
    caveat:
      'Requires an NVIDIA GPU with NVENC HEVC support. Produces smaller files than H.264 NVENC at similar quality.',
    defaultSuffix: '_hevc_nvenc',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'hevc_nvenc',
        preset: 'p5',
        cq: 24,
        tag: 'hvc1',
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
    id: 'nvenc-av1',
    title: 'NVIDIA NVENC AV1 (RTX 40+)',
    category: 'compression',
    summary:
      'Hardware-accelerated AV1 encode using av1_nvenc (preset p5, CQ 28) into MKV with copied audio.',
    badge: 'NVENC',
    requiresHardware: 'nvenc',
    caveat:
      'Requires an NVIDIA RTX 40-series (Ada) or newer GPU and an FFmpeg build with av1_nvenc.',
    defaultSuffix: '_av1_nvenc',
    configPatch: {
      outputContainer: 'mkv',
      video: {
        codec: 'av1_nvenc',
        preset: 'p5',
        cq: 28,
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
    id: 'qsv-h264',
    title: 'Intel Quick Sync H.264',
    category: 'compression',
    summary:
      'Hardware-accelerated H.264 encode using Intel QSV (h264_qsv, medium preset, global_quality 23).',
    badge: 'QSV',
    requiresHardware: 'qsv',
    caveat:
      'Requires an Intel CPU/GPU with Quick Sync Video enabled and FFmpeg built with QSV support.',
    defaultSuffix: '_qsv',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'h264_qsv',
        preset: 'medium',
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
    id: 'amf-h264',
    title: 'AMD AMF H.264',
    category: 'compression',
    summary:
      'Hardware-accelerated H.264 encode using AMD AMF (h264_amf, balanced quality, CQP 23).',
    badge: 'AMF',
    requiresHardware: 'amf',
    caveat:
      'Requires an AMD Radeon GPU/APU on Windows with AMF drivers and FFmpeg built with h264_amf.',
    defaultSuffix: '_amf',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'h264_amf',
        preset: 'balanced',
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

  // ── Editing ─────────────────────────────────────────────────────────────────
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
    id: 'scale-480p',
    title: 'Scale to 480p SD',
    category: 'editing',
    summary:
      'Downscale video to 480p height (scale=-2:480) with libx264 CRF 23 and AAC 128k audio for small previews.',
    badge: 'Editing',
    caveat:
      'Significantly reduces resolution and bitrate for mobile previews or low-bandwidth sharing.',
    defaultSuffix: '_480p',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        crf: 23,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        resolution: '480p',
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
    id: 'speed-2x',
    title: 'Speed Up 2x (Video + Audio)',
    category: 'editing',
    summary:
      'Double playback speed (setpts=PTS/2, atempo=2) with libx264 CRF 20 and AAC 192k audio.',
    badge: 'Speed',
    caveat:
      'Re-encodes both video and audio to keep A/V synchronized at 2x playback speed.',
    defaultSuffix: '_2x',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        crf: 20,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        resolution: 'original',
        speedFactor: 2,
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 192,
        speedFactor: 2,
      },
      subtitles: {
        mode: 'none',
      },
    },
  },
  {
    id: 'speed-05x',
    title: 'Slow Motion 0.5x (Video + Audio)',
    category: 'editing',
    summary:
      'Slow playback to half speed (setpts=PTS/0.5, atempo=0.5) with libx264 CRF 20 and AAC 192k audio.',
    badge: 'Speed',
    caveat:
      'Halving speed doubles output duration; high-fps sources (60fps+) produce smoother slow motion.',
    defaultSuffix: '_05x',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        crf: 20,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        resolution: 'original',
        speedFactor: 0.5,
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 192,
        speedFactor: 0.5,
      },
      subtitles: {
        mode: 'none',
      },
    },
  },

  // ── Audio ───────────────────────────────────────────────────────────────────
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
    id: 'extract-mp3-320',
    title: 'Extract Audio to MP3 (320k)',
    category: 'audio',
    summary:
      'Strip video (-vn) and transcode the audio track to high-bitrate 320 kbps MP3 (libmp3lame).',
    badge: 'MP3',
    caveat:
      'Re-encodes audio to MP3 for maximum compatibility with older car stereos and media players.',
    defaultSuffix: '_mp3',
    configPatch: {
      outputContainer: 'mp3',
      video: {
        codec: 'none',
        resolution: 'original',
      },
      audio: {
        codec: 'libmp3lame',
        bitrateKbps: 320,
      },
      subtitles: {
        mode: 'none',
      },
    },
  },
  {
    id: 'extract-flac-lossless',
    title: 'Extract Lossless FLAC Audio',
    category: 'audio',
    summary:
      'Strip video (-vn) and encode the audio stream to lossless compressed FLAC.',
    badge: 'FLAC',
    caveat:
      'Preserves full audio fidelity in an open lossless format; output files are larger than AAC or MP3.',
    defaultSuffix: '_flac',
    configPatch: {
      outputContainer: 'flac',
      video: {
        codec: 'none',
        resolution: 'original',
      },
      audio: {
        codec: 'flac',
      },
      subtitles: {
        mode: 'none',
      },
    },
  },
  {
    id: 'extract-opus-podcast',
    title: 'Voice / Podcast Opus (96k + Loudnorm)',
    category: 'audio',
    summary:
      'Extract audio (-vn), apply EBU R128 loudness normalization, and encode to compact 96 kbps Opus.',
    badge: 'Opus',
    caveat:
      'Ideal for speech, lectures, and podcasts where consistent volume and small file size matter.',
    defaultSuffix: '_podcast',
    configPatch: {
      outputContainer: 'opus',
      video: {
        codec: 'none',
        resolution: 'original',
      },
      audio: {
        codec: 'libopus',
        bitrateKbps: 96,
        loudnorm: true,
      },
      subtitles: {
        mode: 'none',
      },
    },
  },

  // ── Subtitles ───────────────────────────────────────────────────────────────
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

  // ── Social & Web ────────────────────────────────────────────────────────────
  {
    id: 'web-mp4-faststart',
    title: 'Web Streaming MP4 (1080p Faststart)',
    category: 'social-web',
    summary:
      'Prepare progressive-download web video: 1080p H.264 (CRF 21, fast, yuv420p), AAC 128k, and moov faststart.',
    badge: 'Web',
    caveat:
      'Places the MP4 moov atom at the start of the file so browsers can begin playback before downloading completes.',
    defaultSuffix: '_web',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        crf: 21,
        preset: 'fast',
        pixelFormat: 'yuv420p',
        resolution: '1080p',
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 128,
      },
      subtitles: {
        mode: 'none',
      },
    },
  },
  {
    id: 'discord-25mb',
    title: 'Discord / Chat 25 MB Clip',
    category: 'social-web',
    summary:
      'Two-pass 720p H.264 encode configured for a 25 MB target size with 96k AAC audio and faststart.',
    badge: '25 MB',
    caveat:
      'Uses Target-Size Compression Assistant defaults (25 MB). Adjust duration or target bitrate for very long clips.',
    defaultSuffix: '_25mb',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        targetBitrateKbps: 1200,
        twoPass: true,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        resolution: '720p',
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 96,
      },
      subtitles: {
        mode: 'none',
      },
      compression: {
        targetSizeValue: 25,
        targetSizeUnit: 'MB',
        targetSizeBytes: 25 * 1024 * 1024,
        containerOverheadPercent: 3,
      },
    },
  },
  {
    id: 'social-vertical-1080x1920',
    title: 'Social Vertical 1080x1920',
    category: 'social-web',
    summary:
      'Scale video to 1080x1920 (9:16) with libx264 CRF 20, yuv420p, AAC 192k audio, and MP4 faststart.',
    badge: '9:16',
    caveat:
      'Directly scales width and height to 1080x1920; best suited for vertical recordings or already-cropped 9:16 clips.',
    defaultSuffix: '_vertical',
    configPatch: {
      outputContainer: 'mp4',
      fastStart: true,
      video: {
        codec: 'libx264',
        crf: 20,
        preset: 'medium',
        pixelFormat: 'yuv420p',
        resolution: 'custom',
        customWidth: 1080,
        customHeight: 1920,
      },
      audio: {
        codec: 'aac',
        bitrateKbps: 192,
      },
      subtitles: {
        mode: 'none',
      },
    },
  },

  // ── Utilities ───────────────────────────────────────────────────────────────
  {
    id: 'strip-audio-mute',
    title: 'Mute Video (Strip Audio)',
    category: 'utilities',
    summary:
      'Remove all audio tracks (-an) while stream-copying the video (-c:v copy) into MP4.',
    badge: 'Utility',
    caveat:
      'Instantaneous lossless operation; useful for removing unwanted microphone noise from screen recordings.',
    defaultSuffix: '_muted',
    configPatch: {
      outputContainer: 'mp4',
      video: {
        codec: 'copy',
        resolution: 'original',
      },
      audio: {
        codec: 'none',
      },
      subtitles: {
        mode: 'keep',
      },
    },
  },
  {
    id: 'strip-subtitles-clean',
    title: 'Strip Subtitles (Clean Copy)',
    category: 'utilities',
    summary:
      'Remove embedded subtitle tracks (-sn) while stream-copying video and audio losslessly into MP4.',
    badge: 'Utility',
    caveat:
      'Useful when remuxing MKV/MP4 files whose embedded subtitle tracks fail MP4 muxing.',
    defaultSuffix: '_nosubs',
    configPatch: {
      outputContainer: 'mp4',
      video: {
        codec: 'copy',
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
