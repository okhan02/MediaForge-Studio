import type {
  AudioCodecOption,
  OutputContainer,
  ResolutionPreset,
  VideoCodecOption,
} from './types';

export type TargetSizeUnit = 'MB' | 'GB';
export type RetainedAudioMode = 'encode' | 'copy' | 'none';

export interface RetainedAudioStreamInput {
  index?: number;
  codecName?: string;
  bitrateBps?: number;
  channels?: number;
}

export interface TargetSizeCalculationInput {
  durationSec: number;
  targetSizeValue: number;
  targetSizeUnit: TargetSizeUnit;
  videoCodec: VideoCodecOption;
  audioMode: RetainedAudioMode;
  audioCodec?: AudioCodecOption;
  audioBitrateKbps?: number;
  retainedAudioStreams?: RetainedAudioStreamInput[];
  retainedAudioBitrateKbps?: number;
  container?: OutputContainer;
  sourceSizeBytes?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  targetResolution?: ResolutionPreset;
  customWidth?: number;
  customHeight?: number;
  availableEncoders?: string[];
  twoPass?: boolean;
}

export interface CompressionWarning {
  level: 'info' | 'warning' | 'error';
  code: string;
  message: string;
}

export interface TargetSizeCalculationResult {
  valid: boolean;
  errorCode?: string;
  errorMessage?: string;
  unitBasis: string;
  targetSizeBytes: number;
  container: OutputContainer;
  containerOverheadPercent: number;
  containerOverheadBytes: number;
  overheadExplanation: string;
  durationSec: number;
  audioBitrateKbps: number;
  audioBitrateEstimated: boolean;
  audioBytesBudget: number;
  videoBitrateKbps: number;
  videoBytesBudget: number;
  estimatedOutputBytes: number;
  estimatedCompressionRatio?: number;
  estimatedReductionPercent?: number;
  minimumViableSizeBytes: number;
  twoPassSupported: boolean;
  twoPassEnabled: boolean;
  warnings: CompressionWarning[];
  estimateNote: string;
}

export const MIN_VIABLE_VIDEO_BITRATE_KBPS = 50;
export const MAX_TARGET_SIZE_BYTES = 1024 * 1024 * 1024 * 1024; // 1 TB safety bound

const BYTES_PER_MB = 1024 * 1024;
const BYTES_PER_GB = 1024 * 1024 * 1024;

const SUPPORTED_TARGET_VIDEO_CODECS = new Set<VideoCodecOption>([
  'libx264',
  'libx265',
  'h264_nvenc',
  'hevc_nvenc',
  'h264_qsv',
  'hevc_qsv',
  'h264_amf',
  'hevc_amf',
  'libaom-av1',
  'av1_nvenc',
  'av1_qsv',
  'av1_amf',
  'libvpx-vp9',
]);

const TWO_PASS_CAPABLE_CODECS = new Set<VideoCodecOption>([
  'libx264',
  'libx265',
  'libaom-av1',
  'libvpx-vp9',
]);

const CONTAINER_OVERHEAD_RATES: Record<string, number> = {
  mp4: 0.015,
  mov: 0.015,
  mkv: 0.01,
  webm: 0.012,
};

export interface TargetSizeCodecOption {
  family: 'h264' | 'h265' | 'av1';
  codec: VideoCodecOption;
  label: string;
  hardware: boolean;
  twoPassSupported: boolean;
}

const TARGET_SIZE_CODEC_CATALOG: TargetSizeCodecOption[] = [
  { family: 'h264', codec: 'libx264', label: 'H.264 (libx264 - Software)', hardware: false, twoPassSupported: true },
  { family: 'h264', codec: 'h264_nvenc', label: 'H.264 (NVIDIA NVENC)', hardware: true, twoPassSupported: false },
  { family: 'h264', codec: 'h264_qsv', label: 'H.264 (Intel QSV)', hardware: true, twoPassSupported: false },
  { family: 'h264', codec: 'h264_amf', label: 'H.264 (AMD AMF)', hardware: true, twoPassSupported: false },
  { family: 'h265', codec: 'libx265', label: 'H.265 / HEVC (libx265 - Software)', hardware: false, twoPassSupported: true },
  { family: 'h265', codec: 'hevc_nvenc', label: 'H.265 / HEVC (NVIDIA NVENC)', hardware: true, twoPassSupported: false },
  { family: 'h265', codec: 'hevc_qsv', label: 'H.265 / HEVC (Intel QSV)', hardware: true, twoPassSupported: false },
  { family: 'h265', codec: 'hevc_amf', label: 'H.265 / HEVC (AMD AMF)', hardware: true, twoPassSupported: false },
  { family: 'av1', codec: 'libaom-av1', label: 'AV1 (libaom-av1 - Software)', hardware: false, twoPassSupported: true },
  { family: 'av1', codec: 'av1_nvenc', label: 'AV1 (NVIDIA NVENC)', hardware: true, twoPassSupported: false },
  { family: 'av1', codec: 'av1_qsv', label: 'AV1 (Intel QSV)', hardware: true, twoPassSupported: false },
  { family: 'av1', codec: 'av1_amf', label: 'AV1 (AMD AMF)', hardware: true, twoPassSupported: false },
];

export function getAvailableTargetSizeCodecs(
  availableEncoders?: string[]
): TargetSizeCodecOption[] {
  if (!availableEncoders || availableEncoders.length === 0) {
    return TARGET_SIZE_CODEC_CATALOG.filter((c) => !c.hardware);
  }
  const availableSet = new Set(availableEncoders);
  return TARGET_SIZE_CODEC_CATALOG.filter((c) => availableSet.has(c.codec));
}

export function isTwoPassSupportedForCodec(codec: VideoCodecOption): boolean {
  return TWO_PASS_CAPABLE_CODECS.has(codec);
}

function resolveEffectiveHeight(input: TargetSizeCalculationInput): number | undefined {
  switch (input.targetResolution) {
    case '2160p':
      return 2160;
    case '1080p':
      return 1080;
    case '720p':
      return 720;
    case '480p':
      return 480;
    case 'custom':
      return input.customHeight && input.customHeight > 0 ? input.customHeight : input.sourceHeight;
    default:
      return input.sourceHeight;
  }
}

export function calculateTargetSizeCompression(
  input: TargetSizeCalculationInput
): TargetSizeCalculationResult {
  const warnings: CompressionWarning[] = [];
  const container: OutputContainer = input.container ?? 'mp4';
  const overheadRate = CONTAINER_OVERHEAD_RATES[container] ?? 0.015;
  const containerOverheadPercent = Math.round(overheadRate * 1000) / 10;
  const unitBasis = '1 MB = 1,048,576 bytes (MiB), 1 GB = 1,073,741,824 bytes (GiB)';
  const estimateNote =
    'Calculated bitrate targets the requested size with container overhead allowance. Actual output size is an estimate and may vary slightly depending on encoder rate control and scene complexity.';

  const makeInvalid = (
    errorCode: string,
    errorMessage: string,
    partial?: Partial<TargetSizeCalculationResult>
  ): TargetSizeCalculationResult => {
    warnings.push({ level: 'error', code: errorCode, message: errorMessage });
    return {
      valid: false,
      errorCode,
      errorMessage,
      unitBasis,
      targetSizeBytes: partial?.targetSizeBytes ?? 0,
      container,
      containerOverheadPercent,
      containerOverheadBytes: partial?.containerOverheadBytes ?? 0,
      overheadExplanation: `Reserves ${containerOverheadPercent}% (minimum 32 KB) for ${container.toUpperCase()} container muxing overhead.`,
      durationSec: Number.isFinite(input.durationSec) ? input.durationSec : 0,
      audioBitrateKbps: partial?.audioBitrateKbps ?? 0,
      audioBitrateEstimated: partial?.audioBitrateEstimated ?? false,
      audioBytesBudget: partial?.audioBytesBudget ?? 0,
      videoBitrateKbps: 0,
      videoBytesBudget: 0,
      estimatedOutputBytes: 0,
      minimumViableSizeBytes: partial?.minimumViableSizeBytes ?? 0,
      twoPassSupported: TWO_PASS_CAPABLE_CODECS.has(input.videoCodec),
      twoPassEnabled: false,
      warnings,
      estimateNote,
    };
  };

  if (
    typeof input.durationSec !== 'number' ||
    !Number.isFinite(input.durationSec) ||
    input.durationSec <= 0 ||
    input.durationSec > 86_400_000
  ) {
    return makeInvalid(
      'INVALID_DURATION',
      'A valid positive media duration (in seconds) is required to calculate target-size bitrates.'
    );
  }

  if (
    typeof input.targetSizeValue !== 'number' ||
    !Number.isFinite(input.targetSizeValue) ||
    input.targetSizeValue <= 0
  ) {
    return makeInvalid(
      'INVALID_TARGET_SIZE',
      'Target size must be a finite number greater than 0.'
    );
  }

  if (input.targetSizeUnit !== 'MB' && input.targetSizeUnit !== 'GB') {
    return makeInvalid('INVALID_TARGET_UNIT', 'Target size unit must be MB or GB.');
  }

  const multiplier = input.targetSizeUnit === 'GB' ? BYTES_PER_GB : BYTES_PER_MB;
  const targetSizeBytes = Math.round(input.targetSizeValue * multiplier);
  if (!Number.isFinite(targetSizeBytes) || targetSizeBytes <= 0 || targetSizeBytes > MAX_TARGET_SIZE_BYTES) {
    return makeInvalid(
      'TARGET_SIZE_OUT_OF_RANGE',
      'Target size is out of supported range.'
    );
  }

  if (!SUPPORTED_TARGET_VIDEO_CODECS.has(input.videoCodec)) {
    return makeInvalid(
      'UNSUPPORTED_VIDEO_CODEC',
      `Codec "${String(input.videoCodec)}" does not support target-size bitrate compression.`
    );
  }

  if (
    input.availableEncoders &&
    input.availableEncoders.length > 0 &&
    !input.availableEncoders.includes(input.videoCodec)
  ) {
    return makeInvalid(
      'ENCODER_UNAVAILABLE',
      `Selected encoder "${input.videoCodec}" is not available in the detected FFmpeg build.`
    );
  }

  let audioBitrateKbps = 0;
  let audioBitrateEstimated = false;

  if (input.audioMode === 'encode') {
    if (input.audioCodec === 'none') {
      audioBitrateKbps = 0;
    } else if (input.audioCodec === 'flac') {
      return makeInvalid(
        'UNSUPPORTED_AUDIO_CODEC_FOR_TARGET',
        'Lossless FLAC audio has variable bitrate and cannot be budgeted reliably for target-size compression. Choose AAC, Opus, MP3, Copy, or None.'
      );
    } else {
      const kbps = input.audioBitrateKbps ?? 128;
      if (typeof kbps !== 'number' || !Number.isFinite(kbps) || kbps < 8 || kbps > 1536) {
        return makeInvalid(
          'INVALID_AUDIO_BITRATE',
          'Audio bitrate must be a finite number between 8 and 1536 kbps.'
        );
      }
      audioBitrateKbps = kbps;
    }
  } else if (input.audioMode === 'copy') {
    if (
      input.retainedAudioStreams &&
      input.retainedAudioStreams.length > 0
    ) {
      let totalKbps = 0;
      for (const stream of input.retainedAudioStreams) {
        if (
          typeof stream.bitrateBps === 'number' &&
          Number.isFinite(stream.bitrateBps) &&
          stream.bitrateBps > 0
        ) {
          totalKbps += stream.bitrateBps / 1000;
        } else {
          totalKbps += 192;
          audioBitrateEstimated = true;
        }
      }
      audioBitrateKbps = Math.round(totalKbps);
    } else if (
      typeof input.retainedAudioBitrateKbps === 'number' &&
      Number.isFinite(input.retainedAudioBitrateKbps) &&
      input.retainedAudioBitrateKbps >= 0
    ) {
      audioBitrateKbps = Math.round(input.retainedAudioBitrateKbps);
    } else {
      audioBitrateKbps = 192;
      audioBitrateEstimated = true;
    }

    if (audioBitrateEstimated) {
      warnings.push({
        level: 'warning',
        code: 'AUDIO_BITRATE_ESTIMATED',
        message:
          'Source audio bitrate was not reported for one or more copied streams; budgeted 192 kbps per unknown stream.',
      });
    }
  }

  const containerOverheadBytes = Math.max(32_768, Math.round(targetSizeBytes * overheadRate));
  const audioBytesBudget = Math.round(((audioBitrateKbps * 1000) / 8) * input.durationSec);
  const minimumViableVideoBytes = Math.round(
    ((MIN_VIABLE_VIDEO_BITRATE_KBPS * 1000) / 8) * input.durationSec
  );
  const minimumViableSizeBytes = Math.ceil(
    (audioBytesBudget + minimumViableVideoBytes) / (1 - overheadRate)
  );

  const availableVideoBytes = targetSizeBytes - containerOverheadBytes - audioBytesBudget;
  if (availableVideoBytes <= 0) {
    return makeInvalid(
      'IMPOSSIBLE_TARGET',
      `Target size (${(targetSizeBytes / BYTES_PER_MB).toFixed(2)} MB) is too small to fit retained audio (${(audioBytesBudget / BYTES_PER_MB).toFixed(2)} MB) and ${container.toUpperCase()} container overhead (${(containerOverheadBytes / 1024).toFixed(0)} KB). Minimum viable size is ${(minimumViableSizeBytes / BYTES_PER_MB).toFixed(2)} MB.`,
      {
        targetSizeBytes,
        containerOverheadBytes,
        audioBitrateKbps,
        audioBitrateEstimated,
        audioBytesBudget,
        minimumViableSizeBytes,
      }
    );
  }

  const rawVideoBitrateKbps = (availableVideoBytes * 8) / input.durationSec / 1000;
  const videoBitrateKbps = Math.floor(rawVideoBitrateKbps);

  if (!Number.isFinite(videoBitrateKbps) || videoBitrateKbps < MIN_VIABLE_VIDEO_BITRATE_KBPS) {
    return makeInvalid(
      'TARGET_TOO_SMALL',
      `Calculated video bitrate (${Math.max(0, videoBitrateKbps)} kbps) is below the minimum viable threshold (${MIN_VIABLE_VIDEO_BITRATE_KBPS} kbps). Increase target size to at least ${(minimumViableSizeBytes / BYTES_PER_MB).toFixed(2)} MB or reduce audio bitrate.`,
      {
        targetSizeBytes,
        containerOverheadBytes,
        audioBitrateKbps,
        audioBitrateEstimated,
        audioBytesBudget,
        minimumViableSizeBytes,
      }
    );
  }

  const twoPassSupported = TWO_PASS_CAPABLE_CODECS.has(input.videoCodec);
  let twoPassEnabled = twoPassSupported && input.twoPass !== false;
  if (input.twoPass === true && !twoPassSupported) {
    twoPassEnabled = false;
    warnings.push({
      level: 'warning',
      code: 'TWO_PASS_UNSUPPORTED_FOR_ENCODER',
      message: `Two-pass encoding is not enabled for hardware encoder ${input.videoCodec}; using single-pass bitrate targeting instead.`,
    });
  }

  const effectiveHeight = resolveEffectiveHeight(input);
  if (videoBitrateKbps < 250 || (effectiveHeight !== undefined && effectiveHeight >= 1080 && videoBitrateKbps < 450)) {
    warnings.push({
      level: 'warning',
      code: 'EXCESSIVE_COMPRESSION',
      message: `Target video bitrate (${videoBitrateKbps} kbps) is very low${
        effectiveHeight ? ` for ${effectiveHeight}p` : ''
      } and may cause visible compression artifacts. Consider reducing resolution or increasing target size.`,
    });
  }

  const videoBytesBudget = Math.round(((videoBitrateKbps * 1000) / 8) * input.durationSec);
  const estimatedOutputBytes = videoBytesBudget + audioBytesBudget + containerOverheadBytes;

  let estimatedCompressionRatio: number | undefined;
  let estimatedReductionPercent: number | undefined;
  if (
    typeof input.sourceSizeBytes === 'number' &&
    Number.isFinite(input.sourceSizeBytes) &&
    input.sourceSizeBytes > 0 &&
    estimatedOutputBytes > 0
  ) {
    estimatedCompressionRatio =
      Math.round((input.sourceSizeBytes / estimatedOutputBytes) * 100) / 100;
    estimatedReductionPercent =
      Math.round(((input.sourceSizeBytes - estimatedOutputBytes) / input.sourceSizeBytes) * 1000) /
      10;

    if (estimatedOutputBytes < input.sourceSizeBytes * 0.12) {
      warnings.push({
        level: 'warning',
        code: 'SEVERE_SIZE_REDUCTION',
        message: `Target size is under 12% of the original file size (${estimatedReductionPercent}% reduction). Expect noticeable quality loss.`,
      });
    }
  }

  return {
    valid: true,
    unitBasis,
    targetSizeBytes,
    container,
    containerOverheadPercent,
    containerOverheadBytes,
    overheadExplanation: `Reserves ${containerOverheadPercent}% (${(containerOverheadBytes / 1024).toFixed(0)} KB) for ${container.toUpperCase()} container muxing overhead.`,
    durationSec: input.durationSec,
    audioBitrateKbps,
    audioBitrateEstimated,
    audioBytesBudget,
    videoBitrateKbps,
    videoBytesBudget,
    estimatedOutputBytes,
    estimatedCompressionRatio,
    estimatedReductionPercent,
    minimumViableSizeBytes,
    twoPassSupported,
    twoPassEnabled,
    warnings,
    estimateNote,
  };
}
