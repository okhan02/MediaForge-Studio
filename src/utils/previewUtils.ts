import type { MediaProbeResult } from '../../shared/types';

/**
 * Formats a media timestamp in seconds as `MM:SS.d` or `HH:MM:SS.d`.
 */
export function formatMediaTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '00:00.0';
  }

  const tenthsTotal = Math.floor(seconds * 10 + 1e-6);
  const tenths = tenthsTotal % 10;
  const totalSeconds = Math.floor(tenthsTotal / 10);

  const secs = totalSeconds % 60;
  const mins = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);

  const ss = String(secs).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');

  if (hours > 0) {
    const hh = String(hours).padStart(2, '0');
    return `${hh}:${mm}:${ss}.${tenths}`;
  }

  return `${mm}:${ss}.${tenths}`;
}

/**
 * Returns true when the probed media file contains audio streams and no video streams.
 */
export function hasAudioOnlyStreams(
  probeResult: MediaProbeResult | null | undefined
): boolean {
  if (!probeResult) return false;
  return probeResult.videoStreams.length === 0 && probeResult.audioStreams.length > 0;
}

/**
 * Returns a clear, user-facing explanation when Chromium's built-in media element
 * cannot decode a container or codec (e.g. MKV, ProRes, HEVC, AC-3).
 */
export function getPreviewErrorMessage(errorCode: number | null | undefined): string {
  switch (errorCode) {
    case 1:
      return 'Preview loading was aborted. Try reloading the file or use Preview in FFplay.';
    case 2:
      return 'A local stream read error occurred while loading the preview. Try Preview in FFplay.';
    case 3:
      return 'Chromium could not decode this media stream (for example HEVC, ProRes, 10-bit video, or AC-3 audio). Use Preview in FFplay for full FFmpeg playback.';
    case 4:
      return 'This container or codec (for example MKV, AVI, ProRes, or AC-3) is not supported by the built-in Chromium preview player. Use Preview in FFplay for full FFmpeg playback.';
    default:
      return 'Built-in preview is unavailable for this media file. Use Preview in FFplay for full FFmpeg playback.';
  }
}
