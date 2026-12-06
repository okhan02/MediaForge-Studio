import { describe, expect, it } from 'vitest';
import {
  MediaTokenRegistry,
  getMediaMimeType,
  parseByteRange,
} from '../electron/security/mediaProtocol';

describe('MediaTokenRegistry', () => {
  it('registers opaque UUID tokens and resolves canonical paths', () => {
    const registry = new MediaTokenRegistry();
    const token = registry.register('C:\\Media\\demo.mp4');

    expect(token).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(registry.size).toBe(1);
    expect(registry.resolve(token)).toBe('C:\\Media\\demo.mp4');
    expect(registry.resolve('unknown-token')).toBeNull();
    expect(registry.resolve('')).toBeNull();
  });

  it('evicts the oldest token when maxEntries capacity is reached', () => {
    const registry = new MediaTokenRegistry(2);
    const t1 = registry.register('C:\\Media\\one.mp4');
    const t2 = registry.register('C:\\Media\\two.mp4');
    const t3 = registry.register('C:\\Media\\three.mp4');

    expect(registry.size).toBe(2);
    expect(registry.resolve(t1)).toBeNull();
    expect(registry.resolve(t2)).toBe('C:\\Media\\two.mp4');
    expect(registry.resolve(t3)).toBe('C:\\Media\\three.mp4');

    registry.clear();
    expect(registry.size).toBe(0);
    expect(registry.resolve(t2)).toBeNull();
  });

  it('rejects invalid maxEntries and empty paths', () => {
    expect(() => new MediaTokenRegistry(0)).toThrow(RangeError);
    const registry = new MediaTokenRegistry();
    expect(() => registry.register('   ')).toThrow();
  });
});

describe('parseByteRange', () => {
  it('returns full when Range header is absent or blank', () => {
    expect(parseByteRange(null, 1000)).toEqual({ kind: 'full' });
    expect(parseByteRange('', 1000)).toEqual({ kind: 'full' });
    expect(parseByteRange('   ', 1000)).toEqual({ kind: 'full' });
  });

  it('parses explicit, open-ended, suffix, and clamped ranges', () => {
    expect(parseByteRange('bytes=0-99', 1000)).toEqual({
      kind: 'partial',
      start: 0,
      end: 99,
    });
    expect(parseByteRange('bytes=500-', 1000)).toEqual({
      kind: 'partial',
      start: 500,
      end: 999,
    });
    expect(parseByteRange('bytes=-250', 1000)).toEqual({
      kind: 'partial',
      start: 750,
      end: 999,
    });
    expect(parseByteRange('bytes=-2000', 1000)).toEqual({
      kind: 'partial',
      start: 0,
      end: 999,
    });
    expect(parseByteRange('bytes=900-5000', 1000)).toEqual({
      kind: 'partial',
      start: 900,
      end: 999,
    });
  });

  it('returns unsatisfiable for invalid, reversed, out-of-bounds, or zero-file ranges', () => {
    expect(parseByteRange('bytes=1000-', 1000)).toEqual({ kind: 'unsatisfiable' });
    expect(parseByteRange('bytes=200-100', 1000)).toEqual({ kind: 'unsatisfiable' });
    expect(parseByteRange('bytes=0-10,20-30', 1000)).toEqual({ kind: 'unsatisfiable' });
    expect(parseByteRange('items=0-10', 1000)).toEqual({ kind: 'unsatisfiable' });
    expect(parseByteRange('bytes=-0', 1000)).toEqual({ kind: 'unsatisfiable' });
    expect(parseByteRange('bytes=-', 1000)).toEqual({ kind: 'unsatisfiable' });
    expect(parseByteRange('bytes=0-0', 0)).toEqual({ kind: 'unsatisfiable' });
  });
});

describe('getMediaMimeType', () => {
  it('maps supported video and audio extensions case-insensitively', () => {
    expect(getMediaMimeType('clip.mp4')).toBe('video/mp4');
    expect(getMediaMimeType('CLIP.M4V')).toBe('video/mp4');
    expect(getMediaMimeType('clip.mov')).toBe('video/quicktime');
    expect(getMediaMimeType('clip.webm')).toBe('video/webm');
    expect(getMediaMimeType('clip.mkv')).toBe('video/x-matroska');
    expect(getMediaMimeType('clip.avi')).toBe('video/x-msvideo');
    expect(getMediaMimeType('audio.mp3')).toBe('audio/mpeg');
    expect(getMediaMimeType('audio.aac')).toBe('audio/aac');
    expect(getMediaMimeType('audio.m4a')).toBe('audio/mp4');
    expect(getMediaMimeType('audio.wav')).toBe('audio/wav');
    expect(getMediaMimeType('audio.flac')).toBe('audio/flac');
    expect(getMediaMimeType('audio.ogg')).toBe('audio/ogg');
    expect(getMediaMimeType('audio.opus')).toBe('audio/opus');
    expect(getMediaMimeType('archive.bin')).toBe('application/octet-stream');
  });
});
