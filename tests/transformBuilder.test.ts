import { describe, expect, it } from 'vitest';
import { buildFfmpegCommand } from '../electron/ffmpeg/commandBuilder';
import { IpcValidationError, validateOperationConfig } from '../electron/security/ipcValidator';
import { createDefaultOperationConfig } from '../shared/recipes';

describe('R13-C transform & crop commandBuilder + ipcValidator', () => {
  it('emits rotate/flip -> crop -> scale -> setpts filtergraph in deterministic order', () => {
    const base = createDefaultOperationConfig('C:\\Media\\sample.mp4', false);
    const built = buildFfmpegCommand({
      ...base,
      sourceMeta: { width: 1920, height: 1080 },
      video: {
        ...base.video,
        codec: 'libx264',
        resolution: '720p',
        speedFactor: 2,
      },
      transform: {
        rotate: 90,
        flipHorizontal: true,
        flipVertical: false,
        crop: {
          enabled: true,
          x: 10,
          y: 20,
          width: 600,
          height: 800,
          aspectPreset: 'free',
        },
      },
    });

    expect(built.valid).toBe(true);
    const vfIdx = built.args.indexOf('-vf');
    expect(vfIdx).toBeGreaterThan(-1);
    expect(built.args[vfIdx + 1]).toBe(
      'transpose=1,hflip,crop=600:800:10:20,scale=-2:720,setpts=PTS/2'
    );
  });

  it('rejects out-of-bounds crop accounting for 90-degree rotation', () => {
    const base = createDefaultOperationConfig('C:\\Media\\sample.mp4', false);
    // 1920x1080 rotated 90deg becomes 1080x1920
    const outOfBounds = buildFfmpegCommand({
      ...base,
      sourceMeta: { width: 1920, height: 1080 },
      video: { ...base.video, codec: 'libx264' },
      transform: {
        rotate: 90,
        flipHorizontal: false,
        flipVertical: false,
        crop: { enabled: true, x: 0, y: 0, width: 1200, height: 800 },
      },
    });

    expect(outOfBounds.valid).toBe(false);
    expect(outOfBounds.warnings.some((w) => w.code === 'CROP_OUT_OF_BOUNDS')).toBe(true);
  });

  it('rejects transform filters with -c:v copy', () => {
    const base = createDefaultOperationConfig('C:\\Media\\sample.mp4', false);
    const built = buildFfmpegCommand({
      ...base,
      video: { ...base.video, codec: 'copy' },
      transform: {
        rotate: 180,
        flipHorizontal: false,
        flipVertical: false,
        crop: { enabled: false, x: 0, y: 0, width: 640, height: 360 },
      },
    });

    expect(built.valid).toBe(false);
    expect(built.warnings.some((w) => w.code === 'VIDEO_FILTER_WITH_COPY')).toBe(true);
  });

  it('validates transform schema in ipcValidator and rejects invalid fields', () => {
    const base = createDefaultOperationConfig('C:\\Media\\sample.mp4', false);

    const valid = validateOperationConfig({
      ...base,
      transform: {
        rotate: 270,
        flipHorizontal: false,
        flipVertical: true,
        crop: { enabled: true, x: 0, y: 0, width: 640, height: 360, aspectPreset: '16:9' },
      },
    });
    expect(valid.transform?.rotate).toBe(270);

    expect(() =>
      validateOperationConfig({
        ...base,
        transform: {
          rotate: 45,
          flipHorizontal: false,
          flipVertical: false,
          crop: { enabled: false, x: 0, y: 0, width: 640, height: 360 },
        },
      })
    ).toThrow(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        transform: {
          rotate: 0,
          flipHorizontal: false,
          flipVertical: false,
          crop: { enabled: true, x: -1, y: 0, width: 640, height: 360 },
        },
      })
    ).toThrow(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        transform: {
          rotate: 0,
          flipHorizontal: false,
          flipVertical: false,
          crop: { enabled: true, x: 0, y: 0, width: 1, height: 360 },
        },
      })
    ).toThrow(IpcValidationError);
  });
});
