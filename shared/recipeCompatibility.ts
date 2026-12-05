import type {
  FfmpegEnvironment,
  MediaProbeResult,
  RecipeCompatibilityResult,
  RecipeCompatibilityStatus,
  RecipeDefinition,
} from './types';

const MP4_INCOMPATIBLE_VIDEO_COPY_CODECS = new Set([
  'vp8',
  'vp9',
  'theora',
  'wmv1',
  'wmv2',
  'wmv3',
  'vc1',
  'rv40',
  'ffv1',
  'huffyuv',
]);

const MP4_RISKY_AUDIO_COPY_CODECS = new Set([
  'vorbis',
  'wmav1',
  'wmav2',
  'pcm_s16le',
  'pcm_s24le',
  'pcm_f32le',
  'dts',
  'truehd',
]);

const MP4_COMPATIBLE_SUB_CODECS = new Set(['mov_text', 'tx3g', 'eia_608', 'bin_data']);
const WEBM_VIDEO_CODECS = new Set(['vp8', 'vp9', 'av1', 'libvpx-vp9', 'libaom-av1']);
const WEBM_AUDIO_CODECS = new Set(['opus', 'vorbis', 'libopus']);
const AUDIO_ONLY_CONTAINERS = new Set(['m4a', 'mp3', 'opus', 'flac', 'wav']);

const HARDWARE_LABELS: Record<'nvenc' | 'qsv' | 'amf', string> = {
  nvenc: 'NVIDIA NVENC',
  qsv: 'Intel Quick Sync (QSV)',
  amf: 'AMD AMF',
};

/**
 * Evaluates whether a recipe can run cleanly given the detected FFmpeg environment
 * and (optionally) the probed source media file.
 */
export function checkRecipeCompatibility(
  recipe: RecipeDefinition,
  environment?: FfmpegEnvironment | null,
  probeResult?: MediaProbeResult | null
): RecipeCompatibilityResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const missingEncoders: string[] = [];

  const patch = recipe.configPatch;
  const videoCodec = patch.video?.codec ?? 'libx264';
  const audioCodec = patch.audio?.codec ?? 'aac';
  const subMode = patch.subtitles?.mode ?? 'keep';
  const outputContainer = patch.outputContainer;

  // 1. Environment & encoder checks
  if (environment) {
    if (!environment.ffmpeg.available) {
      errors.push('FFmpeg executable is not available. Configure it in Settings.');
    } else {
      const availableEncoders = new Set(environment.encoders.map((e) => e.name));

      if (recipe.requiresHardware && !environment.hardwareEncoders[recipe.requiresHardware]) {
        errors.push(
          `Requires ${HARDWARE_LABELS[recipe.requiresHardware]} hardware acceleration, which was not detected.`
        );
      }

      if (availableEncoders.size > 0) {
        if (videoCodec !== 'copy' && videoCodec !== 'none' && !availableEncoders.has(videoCodec)) {
          missingEncoders.push(videoCodec);
          errors.push(`Required video encoder "${videoCodec}" is not available in this FFmpeg build.`);
        }
        if (audioCodec !== 'copy' && audioCodec !== 'none' && !availableEncoders.has(audioCodec)) {
          missingEncoders.push(audioCodec);
          errors.push(`Required audio encoder "${audioCodec}" is not available in this FFmpeg build.`);
        }
        if (
          subMode === 'soft_mux' &&
          (outputContainer === 'mp4' || outputContainer === 'mov' || !outputContainer) &&
          !availableEncoders.has('mov_text')
        ) {
          missingEncoders.push('mov_text');
          errors.push('Required subtitle encoder "mov_text" is not available for MP4/MOV soft subtitles.');
        }
      }
    }
  }

  // 2. Container vs codec static compatibility checks
  if (outputContainer) {
    if (AUDIO_ONLY_CONTAINERS.has(outputContainer) && videoCodec !== 'none') {
      errors.push(
        `Container "${outputContainer.toUpperCase()}" is audio-only and cannot hold a video stream.`
      );
    }

    if (outputContainer === 'webm') {
      if (videoCodec !== 'copy' && videoCodec !== 'none' && !WEBM_VIDEO_CODECS.has(videoCodec)) {
        errors.push(`WebM container does not support video encoder "${videoCodec}".`);
      }
      if (audioCodec !== 'copy' && audioCodec !== 'none' && !WEBM_AUDIO_CODECS.has(audioCodec)) {
        errors.push(`WebM container does not support audio encoder "${audioCodec}".`);
      }
    }
  }

  // 3. Probe result stream & remux checks
  if (probeResult) {
    const hasVideo = probeResult.videoStreams.length > 0;
    const hasAudio = probeResult.audioStreams.length > 0;

    if (videoCodec !== 'none' && !hasVideo) {
      errors.push('Source file has no video stream.');
    }

    if (videoCodec === 'none' && audioCodec !== 'none' && !hasAudio) {
      errors.push('Source file has no audio stream to extract or normalize.');
    } else if (
      videoCodec !== 'none' &&
      audioCodec !== 'none' &&
      audioCodec !== 'copy' &&
      !hasAudio
    ) {
      warnings.push('Source file has no audio stream; audio encoding options will have no effect.');
    }

    const srcVideoCodec = probeResult.videoStreams[0]?.codecName?.toLowerCase() ?? '';
    const srcAudioCodec = probeResult.audioStreams[0]?.codecName?.toLowerCase() ?? '';

    if (outputContainer === 'mp4' || outputContainer === 'mov') {
      if (videoCodec === 'copy' && srcVideoCodec && MP4_INCOMPATIBLE_VIDEO_COPY_CODECS.has(srcVideoCodec)) {
        errors.push(
          `Source video codec "${srcVideoCodec}" cannot be stream-copied into ${outputContainer.toUpperCase()}; re-encode instead.`
        );
      }
      if (audioCodec === 'copy' && srcAudioCodec && MP4_RISKY_AUDIO_COPY_CODECS.has(srcAudioCodec)) {
        warnings.push(
          `Source audio codec "${srcAudioCodec}" may not be compatible with ${outputContainer.toUpperCase()} stream copy.`
        );
      }
      if (patch.mapAllStreams && subMode === 'keep' && probeResult.subtitleStreams.length > 0) {
        const incompatibleSubs = probeResult.subtitleStreams
          .map((s) => s.codecName.toLowerCase())
          .filter((c) => !MP4_COMPATIBLE_SUB_CODECS.has(c));
        if (incompatibleSubs.length > 0) {
          warnings.push(
            `Source subtitle codec(s) (${Array.from(new Set(incompatibleSubs)).join(', ')}) may not be supported in ${outputContainer.toUpperCase()} with -map 0.`
          );
        }
      }
    }

    if (outputContainer === 'webm') {
      if (videoCodec === 'copy' && srcVideoCodec && !WEBM_VIDEO_CODECS.has(srcVideoCodec)) {
        errors.push(
          `Source video codec "${srcVideoCodec}" cannot be stream-copied into WebM (requires VP8, VP9, or AV1).`
        );
      }
      if (audioCodec === 'copy' && srcAudioCodec && !WEBM_AUDIO_CODECS.has(srcAudioCodec)) {
        errors.push(
          `Source audio codec "${srcAudioCodec}" cannot be stream-copied into WebM (requires Opus or Vorbis).`
        );
      }
    }
  }

  // 4. General encoder performance / behavior caveats
  if (videoCodec === 'libaom-av1') {
    warnings.push('Software AV1 encoding (libaom-av1) is significantly slower than H.264/HEVC.');
  }

  let status: RecipeCompatibilityStatus = 'compatible';
  if (errors.length > 0) {
    status = 'incompatible';
  } else if (warnings.length > 0) {
    status = 'warning';
  }

  return {
    status,
    reasons: [...errors, ...warnings],
    warnings,
    errors,
    missingEncoders: Array.from(new Set(missingEncoders)),
  };
}
