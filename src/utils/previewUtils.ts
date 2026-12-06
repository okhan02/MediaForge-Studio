import type { MediaProbeResult, OperationConfig } from '../../shared/types';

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
 * Parses `SS(.ms)`, `MM:SS(.ms)`, or `HH:MM:SS(.ms)` into seconds.
 */
export function parseTimestampToSeconds(value: string): number | null {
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
 * Formats seconds as `HH:MM:SS.mmm` for `config.trim.start` / `config.trim.end`.
 */
export function formatSecondsForTrimInput(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalMs = Math.round(safe * 1000);
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const secs = totalSec % 60;
  const mins = Math.floor(totalSec / 60) % 60;
  const hours = Math.floor(totalSec / 3600);

  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(
    secs
  ).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/**
 * Computes a clamped seek timestamp when stepping forward or backward.
 */
export function computeStepTime(
  currentTime: number,
  deltaSeconds: number,
  duration: number
): number {
  const base = Number.isFinite(currentTime) && currentTime > 0 ? currentTime : 0;
  const delta = Number.isFinite(deltaSeconds) ? deltaSeconds : 0;
  const maxDuration =
    Number.isFinite(duration) && duration > 0 ? duration : Number.POSITIVE_INFINITY;
  return Math.min(maxDuration, Math.max(0, base + delta));
}

/**
 * Computes the selected trim duration (`Out - In`) in seconds, or `null` if invalid/unset.
 */
export function computeSelectedDuration(
  startSec: number | null,
  endSec: number | null,
  totalDuration: number
): number | null {
  if (startSec === null && endSec === null) {
    return null;
  }
  const effectiveStart =
    startSec !== null && Number.isFinite(startSec) ? Math.max(0, startSec) : 0;
  const effectiveEnd =
    endSec !== null && Number.isFinite(endSec)
      ? endSec
      : Number.isFinite(totalDuration) && totalDuration > 0
      ? totalDuration
      : null;

  if (effectiveEnd === null || effectiveEnd <= effectiveStart) {
    return null;
  }

  return effectiveEnd - effectiveStart;
}

/**
 * Returns true when stream-copy trimming is active without frame-accurate re-encoding.
 */
export function shouldWarnKeyframeCopy(config: OperationConfig): boolean {
  return Boolean(
    config.trim?.enabled && !config.trim.accurate && config.video.codec === 'copy'
  );
}

/**
 * Returns the effective output duration in seconds, accounting for active trim bounds.
 */
export function getEffectiveDurationSeconds(
  metaDuration: number | null,
  trim: OperationConfig['trim']
): number | null {
  const validMeta =
    metaDuration !== null && Number.isFinite(metaDuration) && metaDuration > 0
      ? metaDuration
      : null;

  if (!trim?.enabled) {
    return validMeta;
  }

  const startStr = trim.start?.trim() ?? '';
  const endStr = trim.end?.trim() ?? '';
  const startSec = startStr ? parseTimestampToSeconds(startStr) : null;
  const endSec = endStr ? parseTimestampToSeconds(endStr) : null;

  if ((startStr && startSec === null) || (endStr && endSec === null)) {
    return validMeta;
  }

  const selected = computeSelectedDuration(startSec, endSec, validMeta ?? 0);
  return selected !== null && selected > 0 ? selected : validMeta;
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
