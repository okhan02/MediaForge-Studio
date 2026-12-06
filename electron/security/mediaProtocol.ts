import crypto from 'node:crypto';
import path from 'node:path';

export const DEFAULT_MAX_MEDIA_TOKENS = 64;

export type ParsedByteRange =
  | { kind: 'full' }
  | { kind: 'partial'; start: number; end: number }
  | { kind: 'unsatisfiable' };

const MIME_TYPES_BY_EXT: Readonly<Record<string, string>> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.mp3': 'audio/mpeg',
  '.aac': 'audio/aac',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
};

/**
 * Maps opaque UUID tokens to canonical local media file paths for the
 * `mediaforge-media:` custom protocol without exposing raw filesystem paths in URLs.
 */
export class MediaTokenRegistry {
  private readonly tokens = new Map<string, string>();
  private readonly maxEntries: number;

  constructor(maxEntries = DEFAULT_MAX_MEDIA_TOKENS) {
    if (!Number.isInteger(maxEntries) || maxEntries < 1) {
      throw new RangeError('maxEntries must be a positive integer.');
    }
    this.maxEntries = maxEntries;
  }

  get size(): number {
    return this.tokens.size;
  }

  register(canonicalPath: string): string {
    if (typeof canonicalPath !== 'string' || canonicalPath.trim().length === 0) {
      throw new Error('canonicalPath must be a non-empty string.');
    }

    if (this.tokens.size >= this.maxEntries) {
      const oldest = this.tokens.keys().next().value;
      if (oldest !== undefined) {
        this.tokens.delete(oldest);
      }
    }

    const token = crypto.randomUUID();
    this.tokens.set(token, canonicalPath);
    return token;
  }

  resolve(token: string): string | null {
    if (typeof token !== 'string' || token.length === 0) {
      return null;
    }
    return this.tokens.get(token) ?? null;
  }

  clear(): void {
    this.tokens.clear();
  }
}

/**
 * Parses an HTTP `Range` header for single-range byte streaming (`206 Partial Content`).
 */
export function parseByteRange(
  rangeHeader: string | null | undefined,
  fileSize: number
): ParsedByteRange {
  if (!rangeHeader || rangeHeader.trim().length === 0) {
    return { kind: 'full' };
  }

  if (!Number.isInteger(fileSize) || fileSize <= 0) {
    return { kind: 'unsatisfiable' };
  }

  const trimmed = rangeHeader.trim();
  const match = trimmed.match(/^bytes=(\d*)-(\d*)$/i);
  if (!match) {
    return { kind: 'unsatisfiable' };
  }

  const [, startStr, endStr] = match;
  if (!startStr && !endStr) {
    return { kind: 'unsatisfiable' };
  }

  if (!startStr) {
    const suffixLength = Number(endStr);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return { kind: 'unsatisfiable' };
    }
    const start = Math.max(0, fileSize - suffixLength);
    return { kind: 'partial', start, end: fileSize - 1 };
  }

  const start = Number(startStr);
  if (!Number.isSafeInteger(start) || start < 0 || start >= fileSize) {
    return { kind: 'unsatisfiable' };
  }

  if (!endStr) {
    return { kind: 'partial', start, end: fileSize - 1 };
  }

  const end = Number(endStr);
  if (!Number.isSafeInteger(end) || start > end) {
    return { kind: 'unsatisfiable' };
  }

  return {
    kind: 'partial',
    start,
    end: Math.min(end, fileSize - 1),
  };
}

/**
 * Returns the MIME type for common local video/audio extensions.
 */
export function getMediaMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES_BY_EXT[ext] ?? 'application/octet-stream';
}
