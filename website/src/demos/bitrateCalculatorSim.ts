export type DemoContainer = 'mp4' | 'mkv' | 'mov' | 'webm';
export type DemoVideoCodec =
  | 'libx264'
  | 'libx265'
  | 'libvpx-vp9'
  | 'libaom-av1'
  | 'h264_nvenc'
  | 'hevc_nvenc'
  | 'h264_qsv'
  | 'hevc_qsv'
  | 'h264_amf'
  | 'hevc_amf';

export interface DemoBitrateInput {
  durationSec: number;
  targetSizeValue: number;
  targetSizeUnit: 'MB' | 'GB';
  container: DemoContainer;
  videoCodec: DemoVideoCodec;
  audioBitrateKbps: number;
  twoPass: boolean;
}

export interface DemoBitrateResult {
  valid: boolean;
  errorMessage?: string;
  targetSizeBytes: number;
  containerOverheadPercent: number;
  containerOverheadBytes: number;
  audioBitrateKbps: number;
  audioBytesBudget: number;
  videoBitrateKbps: number;
  videoBytesBudget: number;
  estimatedOutputBytes: number;
  minimumViableSizeBytes: number;
  twoPassSupported: boolean;
  twoPassEnabled: boolean;
  warnings: string[];
}

const BYTES_PER_MB = 1024 * 1024;
const BYTES_PER_GB = 1024 * 1024 * 1024;
const MIN_VIABLE_VIDEO_BITRATE_KBPS = 50;
const MAX_TARGET_SIZE_BYTES = 1024 * 1024 * 1024 * 1024;

const CONTAINER_OVERHEAD_RATES: Record<DemoContainer, number> = {
  mp4: 0.015,
  mov: 0.015,
  mkv: 0.01,
  webm: 0.012,
};

const TWO_PASS_CAPABLE_CODECS = new Set<DemoVideoCodec>([
  'libx264',
  'libx265',
  'libaom-av1',
  'libvpx-vp9',
]);

/**
 * Mirrors shared/compression.ts calculateTargetSizeCompression math for static browser demos.
 */
export function calculateDemoBitrate(input: DemoBitrateInput): DemoBitrateResult {
  const warnings: string[] = [];
  const overheadRate = CONTAINER_OVERHEAD_RATES[input.container] ?? 0.015;
  const containerOverheadPercent = Math.round(overheadRate * 1000) / 10;
  const twoPassSupported = TWO_PASS_CAPABLE_CODECS.has(input.videoCodec);

  const invalid = (
    errorMessage: string,
    partial?: Partial<DemoBitrateResult>
  ): DemoBitrateResult => ({
    valid: false,
    errorMessage,
    targetSizeBytes: partial?.targetSizeBytes ?? 0,
    containerOverheadPercent,
    containerOverheadBytes: partial?.containerOverheadBytes ?? 0,
    audioBitrateKbps: partial?.audioBitrateKbps ?? 0,
    audioBytesBudget: partial?.audioBytesBudget ?? 0,
    videoBitrateKbps: 0,
    videoBytesBudget: 0,
    estimatedOutputBytes: 0,
    minimumViableSizeBytes: partial?.minimumViableSizeBytes ?? 0,
    twoPassSupported,
    twoPassEnabled: false,
    warnings: [errorMessage],
  });

  if (!Number.isFinite(input.durationSec) || input.durationSec <= 0 || input.durationSec > 86_400_000) {
    return invalid('Duration must be a positive number of seconds.');
  }
  if (!Number.isFinite(input.targetSizeValue) || input.targetSizeValue <= 0) {
    return invalid('Target size must be greater than 0.');
  }
  if (!Number.isFinite(input.audioBitrateKbps) || input.audioBitrateKbps < 0 || input.audioBitrateKbps > 1536) {
    return invalid('Audio bitrate must be between 0 and 1536 kbps.');
  }

  const multiplier = input.targetSizeUnit === 'GB' ? BYTES_PER_GB : BYTES_PER_MB;
  const targetSizeBytes = Math.round(input.targetSizeValue * multiplier);
  if (!Number.isFinite(targetSizeBytes) || targetSizeBytes <= 0 || targetSizeBytes > MAX_TARGET_SIZE_BYTES) {
    return invalid('Target size is out of supported range.');
  }

  const containerOverheadBytes = Math.max(32_768, Math.round(targetSizeBytes * overheadRate));
  const audioBytesBudget = Math.round(((input.audioBitrateKbps * 1000) / 8) * input.durationSec);
  const minimumViableVideoBytes = Math.round(
    ((MIN_VIABLE_VIDEO_BITRATE_KBPS * 1000) / 8) * input.durationSec
  );
  const minimumViableSizeBytes = Math.ceil(
    (audioBytesBudget + minimumViableVideoBytes) / (1 - overheadRate)
  );

  const availableVideoBytes = targetSizeBytes - containerOverheadBytes - audioBytesBudget;
  if (availableVideoBytes <= 0) {
    return invalid(
      `Target size is too small for audio + ${input.container.toUpperCase()} overhead. Minimum viable size is ${(minimumViableSizeBytes / BYTES_PER_MB).toFixed(2)} MB.`,
      {
        targetSizeBytes,
        containerOverheadBytes,
        audioBitrateKbps: input.audioBitrateKbps,
        audioBytesBudget,
        minimumViableSizeBytes,
      }
    );
  }

  const videoBitrateKbps = Math.floor((availableVideoBytes * 8) / input.durationSec / 1000);
  if (!Number.isFinite(videoBitrateKbps) || videoBitrateKbps < MIN_VIABLE_VIDEO_BITRATE_KBPS) {
    return invalid(
      `Calculated video bitrate (${Math.max(0, videoBitrateKbps)} kbps) is below ${MIN_VIABLE_VIDEO_BITRATE_KBPS} kbps. Increase target size to at least ${(minimumViableSizeBytes / BYTES_PER_MB).toFixed(2)} MB.`,
      {
        targetSizeBytes,
        containerOverheadBytes,
        audioBitrateKbps: input.audioBitrateKbps,
        audioBytesBudget,
        minimumViableSizeBytes,
      }
    );
  }

  let twoPassEnabled = twoPassSupported && input.twoPass;
  if (input.twoPass && !twoPassSupported) {
    twoPassEnabled = false;
    warnings.push(
      `Two-pass encoding is not enabled for hardware encoder ${input.videoCodec}; using single-pass bitrate targeting.`
    );
  }

  if (videoBitrateKbps < 250) {
    warnings.push(
      `Target video bitrate (${videoBitrateKbps} kbps) is very low and may cause visible compression artifacts.`
    );
  }

  const videoBytesBudget = Math.round(((videoBitrateKbps * 1000) / 8) * input.durationSec);
  const estimatedOutputBytes = videoBytesBudget + audioBytesBudget + containerOverheadBytes;

  return {
    valid: true,
    targetSizeBytes,
    containerOverheadPercent,
    containerOverheadBytes,
    audioBitrateKbps: input.audioBitrateKbps,
    audioBytesBudget,
    videoBitrateKbps,
    videoBytesBudget,
    estimatedOutputBytes,
    minimumViableSizeBytes,
    twoPassSupported,
    twoPassEnabled,
    warnings,
  };
}
