import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getPath: () => '/tmp/mediaforge-test-userdata',
  },
}));

import { getDefaultSettings, normalizeSettings } from '../electron/settings';
import {
  parseEncodersOutput,
  parseVersionOutput,
} from '../electron/ffmpeg/detector';
import {
  IpcValidationError,
  validateSettingsPatch,
} from '../electron/security/ipcValidator';

describe('R17-A Settings normalization, concurrency bounds & toolchain parsing', () => {
  it('returns safe default settings with overwriteByDefault=false and concurrency=1', () => {
    const defaults = getDefaultSettings();
    expect(defaults.overwriteByDefault).toBe(false);
    expect(defaults.defaultOutputSuffix).toBe('_forge');
    expect(defaults.maxConcurrency).toBe(1);
    expect(defaults.maxHardwareConcurrency).toBe(1);
    expect(['powershell', 'bash']).toContain(defaults.shellSyntax);
  });

  it('normalizes concurrency bounds (CPU 1..4, HW 1..2), shell syntax, and output suffix', () => {
    const normalized = normalizeSettings({
      ffmpegPath: '  C:\\tools\\ffmpeg.exe\0  ',
      defaultOutputDir: '  D:\\Exports  ',
      defaultOutputSuffix: '_clean/\\bad',
      shellSyntax: 'bash',
      maxConcurrency: 4,
      maxHardwareConcurrency: 2,
      overwriteByDefault: false,
    });

    expect(normalized.ffmpegPath).toBe('C:\\tools\\ffmpeg.exe');
    expect(normalized.defaultOutputDir).toBe('D:\\Exports');
    expect(normalized.defaultOutputSuffix).toBe('_cleanbad');
    expect(normalized.shellSyntax).toBe('bash');
    expect(normalized.maxConcurrency).toBe(4);
    expect(normalized.maxHardwareConcurrency).toBe(2);

    const outOfBounds = normalizeSettings({
      defaultOutputSuffix: '///',
      maxConcurrency: 99,
      maxHardwareConcurrency: 0,
    });
    expect(outOfBounds.defaultOutputSuffix).toBe('_forge');
    expect(outOfBounds.maxConcurrency).toBe(1);
    expect(outOfBounds.maxHardwareConcurrency).toBe(1);
  });

  it('rejects out-of-range concurrency values at the IPC settings boundary', () => {
    expect(
      validateSettingsPatch({ maxConcurrency: 4, maxHardwareConcurrency: 2 })
    ).toEqual({ maxConcurrency: 4, maxHardwareConcurrency: 2 });

    expect(() => validateSettingsPatch({ maxConcurrency: 0 })).toThrow(IpcValidationError);
    expect(() => validateSettingsPatch({ maxConcurrency: 5 })).toThrow(IpcValidationError);
    expect(() => validateSettingsPatch({ maxConcurrency: 2.5 })).toThrow(IpcValidationError);
    expect(() => validateSettingsPatch({ maxHardwareConcurrency: 0 })).toThrow(IpcValidationError);
    expect(() => validateSettingsPatch({ maxHardwareConcurrency: 3 })).toThrow(IpcValidationError);
  });

  it('parses long FFmpeg version strings and classifies hardware encoder vendors accurately', () => {
    expect(
      parseVersionOutput('ffmpeg version 7.1.1-essentials_build-www.gyan.dev Copyright (c) 2000-2025')
    ).toBe('7.1.1-essentials_build-www.gyan.dev');
    expect(
      parseVersionOutput('ffmpeg version N-118234-g1234567890-20261231 Copyright (c) 2000-2026')
    ).toBe('N-118234-g1234567890-20261231');
    expect(parseVersionOutput('unrecognized output line')).toBeNull();

    const encoders = parseEncodersOutput(
      [
        ' V..... libx264              libx264 H.264 / AVC / MPEG-4 AVC / MPEG-4 part 10 (codec h264)',
        ' V..... h264_nvenc           NVIDIA NVENC H.264 encoder (codec h264)',
        ' V..... hevc_qsv             HEVC (Intel Quick Sync Video acceleration) (codec hevc)',
        ' V..... av1_amf              AMD AMF AV1 encoder (codec av1)',
        ' A..... aac                  AAC (Advanced Audio Coding)',
      ].join('\n')
    );

    expect(encoders.map((e) => ({ name: e.name, hw: e.hardware, vendor: e.vendor }))).toEqual([
      { name: 'libx264', hw: false, vendor: 'software' },
      { name: 'h264_nvenc', hw: true, vendor: 'nvidia' },
      { name: 'hevc_qsv', hw: true, vendor: 'intel' },
      { name: 'av1_amf', hw: true, vendor: 'amd' },
      { name: 'aac', hw: false, vendor: 'software' },
    ]);
  });
});
