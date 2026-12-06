import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { PreviewThumbnailItem } from '../../shared/types';
import { assertValidLocalInputFile } from '../security/pathSafety';

const execFileAsync = promisify(execFile);

export const MAX_WAVEFORM_BUCKETS = 300;
export const MAX_THUMBNAIL_COUNT = 16;

/**
 * Downsamples raw 16-bit signed little-endian mono PCM bytes into normalized [0..1] peaks.
 */
export function downsamplePcmPeaks(buffer: Buffer, bucketCount = 120): number[] {
  const safeBuckets = Math.max(
    1,
    Math.min(MAX_WAVEFORM_BUCKETS, Math.floor(bucketCount))
  );
  const totalSamples = Math.floor(buffer.length / 2);
  if (totalSamples <= 0) {
    return [];
  }

  const count = Math.min(safeBuckets, totalSamples);
  const samplesPerBucket = totalSamples / count;
  const peaks: number[] = [];

  for (let b = 0; b < count; b += 1) {
    const startIdx = Math.floor(b * samplesPerBucket);
    const endIdx = Math.min(totalSamples, Math.floor((b + 1) * samplesPerBucket));
    let maxAbs = 0;
    for (let i = startIdx; i < endIdx; i += 1) {
      const sample = buffer.readInt16LE(i * 2);
      const abs = Math.abs(sample);
      if (abs > maxAbs) {
        maxAbs = abs;
      }
    }
    const normalized = Math.min(1, Math.round((maxAbs / 32768) * 1000) / 1000);
    peaks.push(normalized);
  }

  return peaks;
}

/**
 * Extracts downsampled audio waveform peaks using FFmpeg (bounded buffer, no shell).
 */
export async function extractAudioWaveformPeaks(
  ffmpegPath: string,
  inputPath: string,
  bucketCount = 120
): Promise<number[]> {
  const validInput = assertValidLocalInputFile(inputPath);
  const safeCount = Math.max(
    8,
    Math.min(MAX_WAVEFORM_BUCKETS, Math.floor(bucketCount))
  );

  try {
    const { stdout } = await execFileAsync(
      ffmpegPath,
      [
        '-v',
        'error',
        '-i',
        validInput.resolvedPath,
        '-vn',
        '-ac',
        '1',
        '-ar',
        '8000',
        '-f',
        's16le',
        'pipe:1',
      ],
      {
        encoding: 'buffer',
        maxBuffer: 16 * 1024 * 1024,
        timeout: 15000,
        windowsHide: true,
      }
    );

    return downsamplePcmPeaks(Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout), safeCount);
  } catch {
    return [];
  }
}

/**
 * Extracts evenly spaced small JPEG timeline thumbnails as data URLs using FFmpeg.
 */
export async function extractTimelineThumbnails(
  ffmpegPath: string,
  inputPath: string,
  durationSec: number,
  count = 8
): Promise<PreviewThumbnailItem[]> {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return [];
  }

  const validInput = assertValidLocalInputFile(inputPath);
  const safeCount = Math.max(1, Math.min(MAX_THUMBNAIL_COUNT, Math.floor(count)));
  const items: PreviewThumbnailItem[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const timeSec = Math.round(((i + 0.5) * (durationSec / safeCount)) * 1000) / 1000;
    try {
      const { stdout } = await execFileAsync(
        ffmpegPath,
        [
          '-v',
          'error',
          '-ss',
          String(timeSec),
          '-i',
          validInput.resolvedPath,
          '-frames:v',
          '1',
          '-vf',
          'scale=160:-1',
          '-f',
          'image2pipe',
          '-vcodec',
          'mjpeg',
          'pipe:1',
        ],
        {
          encoding: 'buffer',
          maxBuffer: 2 * 1024 * 1024,
          timeout: 5000,
          windowsHide: true,
        }
      );

      const buf = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
      if (buf.length > 0) {
        items.push({
          timeSec,
          dataUrl: `data:image/jpeg;base64,${buf.toString('base64')}`,
        });
      }
    } catch {
      // Best-effort per-frame thumbnail extraction
    }
  }

  return items;
}
