import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createDefaultOperationConfig } from '../shared/recipes';
import {
  IpcValidationError,
  assertAuthorizedSender,
  isAuthorizedSenderFrame,
  sanitizeIpcError,
  validateBuildCommandOptions,
  validateEnqueueItems,
  validateJobId,
  validateMediaFilePath,
  validateOpenFilesOptions,
  validateOpenPathInFolder,
  validateOperationConfig,
  validateSaveFileDefaultPath,
  validateSettingsPatch,
} from '../electron/security/ipcValidator';

describe('IPC sender/frame validation', () => {
  const devUrl = 'http://localhost:5173';
  const appHtmlPath = path.resolve(process.cwd(), 'dist', 'index.html');
  const appFileUrl = pathToFileURL(appHtmlPath).href;

  it('allows matching dev server origin in dev mode', () => {
    expect(isAuthorizedSenderFrame('http://localhost:5173/', { devServerUrl: devUrl })).toBe(true);
    expect(
      isAuthorizedSenderFrame('http://localhost:5173/index.html?foo=1', { devServerUrl: devUrl })
    ).toBe(true);
  });

  it('rejects unauthorized origins in dev mode', () => {
    expect(isAuthorizedSenderFrame('http://localhost:5174/', { devServerUrl: devUrl })).toBe(false);
    expect(isAuthorizedSenderFrame('https://evil.example.com/', { devServerUrl: devUrl })).toBe(
      false
    );
    expect(isAuthorizedSenderFrame('file:///C:/evil.html', { devServerUrl: devUrl })).toBe(false);
    expect(isAuthorizedSenderFrame('about:blank', { devServerUrl: devUrl })).toBe(false);
  });

  it('allows exact packaged app file:// URL in production mode', () => {
    expect(isAuthorizedSenderFrame(appFileUrl, { appHtmlPath })).toBe(true);
    expect(isAuthorizedSenderFrame(`${appFileUrl}#queue`, { appHtmlPath })).toBe(true);
  });

  it('rejects unauthorized file:// paths and remote URLs in production mode', () => {
    const otherFileUrl = pathToFileURL(path.resolve(process.cwd(), 'other.html')).href;
    expect(isAuthorizedSenderFrame(otherFileUrl, { appHtmlPath })).toBe(false);
    expect(isAuthorizedSenderFrame('http://localhost:5173/', { appHtmlPath })).toBe(false);
    expect(isAuthorizedSenderFrame('https://attacker.test/', { appHtmlPath })).toBe(false);
    expect(isAuthorizedSenderFrame(null, { appHtmlPath })).toBe(false);
    expect(isAuthorizedSenderFrame(undefined, { appHtmlPath })).toBe(false);
    expect(isAuthorizedSenderFrame('', { appHtmlPath })).toBe(false);
  });

  it('throws IpcValidationError when assertAuthorizedSender receives null or unauthorized frame', () => {
    expect(() => assertAuthorizedSender(null, { devServerUrl: devUrl })).toThrowError(
      IpcValidationError
    );
    expect(() =>
      assertAuthorizedSender({ url: 'https://evil.example/' }, { devServerUrl: devUrl })
    ).toThrowError('Unauthorized IPC sender origin.');
  });
});

describe('IPC payload validation - settings, dialogs, media paths, and jobs', () => {
  it('validates settings patches and rejects unknown keys or invalid values', () => {
    expect(
      validateSettingsPatch({
        ffmpegPath: 'C:\\ffmpeg\\bin\\ffmpeg.exe',
        shellSyntax: 'powershell',
        overwriteByDefault: false,
        defaultOutputSuffix: '_custom',
      })
    ).toEqual({
      ffmpegPath: 'C:\\ffmpeg\\bin\\ffmpeg.exe',
      shellSyntax: 'powershell',
      overwriteByDefault: false,
      defaultOutputSuffix: '_custom',
    });

    expect(() => validateSettingsPatch(['invalid'])).toThrowError(IpcValidationError);
    expect(() => validateSettingsPatch({ unknownKey: 'x' })).toThrowError(IpcValidationError);
    expect(() => validateSettingsPatch({ shellSyntax: 'cmd' })).toThrowError(IpcValidationError);
    expect(() => validateSettingsPatch({ overwriteByDefault: 'false' })).toThrowError(
      IpcValidationError
    );
    expect(() => validateSettingsPatch({ defaultOutputSuffix: '../evil' })).toThrowError(
      IpcValidationError
    );
    expect(() => validateSettingsPatch({ ffmpegPath: 'bad\0path' })).toThrowError(
      IpcValidationError
    );
  });

  it('validates dialog:open-files and dialog:save-file options', () => {
    expect(
      validateOpenFilesOptions({
        multiple: true,
        filters: [{ name: 'Videos', extensions: ['mp4', 'mkv'] }],
      })
    ).toEqual({
      multiple: true,
      filters: [{ name: 'Videos', extensions: ['mp4', 'mkv'] }],
    });

    expect(() => validateOpenFilesOptions({ multiple: 'yes' })).toThrowError(IpcValidationError);
    expect(() =>
      validateOpenFilesOptions({ filters: [{ name: 'Bad', extensions: ['mp4;rm'] }] })
    ).toThrowError(IpcValidationError);
    expect(() => validateSaveFileDefaultPath('bad\0file.mp4')).toThrowError(IpcValidationError);
    expect(validateSaveFileDefaultPath('C:\\media\\out.mp4')).toBe('C:\\media\\out.mp4');
  });

  it('validates media paths and job IDs', () => {
    expect(validateMediaFilePath('C:\\media\\clip.mp4')).toBe('C:\\media\\clip.mp4');
    expect(() => validateMediaFilePath('')).toThrowError(IpcValidationError);
    expect(() => validateMediaFilePath(123)).toThrowError(IpcValidationError);
    expect(() => validateMediaFilePath('clip\0.mp4')).toThrowError(IpcValidationError);
    expect(() => validateMediaFilePath('a'.repeat(5000))).toThrowError(IpcValidationError);

    expect(validateJobId('job-123')).toBe('job-123');
    expect(() => validateJobId('')).toThrowError(IpcValidationError);
    expect(() => validateJobId('x'.repeat(200))).toThrowError(IpcValidationError);
  });

  it('validates build-command options and queue:enqueue batches', () => {
    expect(
      validateBuildCommandOptions({ shellSyntax: 'bash', existingFilesCheck: false })
    ).toEqual({ shellSyntax: 'bash', existingFilesCheck: false });
    expect(() => validateBuildCommandOptions({ shellSyntax: 'zsh' })).toThrowError(
      IpcValidationError
    );

    const validConfig = createDefaultOperationConfig('C:\\media\\input.mp4', false);
    expect(validateEnqueueItems([{ label: 'Test', config: validConfig }])).toHaveLength(1);
    expect(() => validateEnqueueItems([])).toThrowError(IpcValidationError);
    expect(() => validateEnqueueItems('not-an-array')).toThrowError(IpcValidationError);
    expect(() =>
      validateEnqueueItems([
        { config: createDefaultOperationConfig('', false) },
      ])
    ).toThrowError(IpcValidationError);
  });
});

describe('OperationConfig validation - enums, NaN/Infinity, and ranges', () => {
  it('accepts valid OperationConfig and allows empty inputPath when allowEmptyInput is true', () => {
    const emptyInput = createDefaultOperationConfig('', false);
    expect(validateOperationConfig(emptyInput, { allowEmptyInput: true }).inputPath).toBe('');
    expect(() => validateOperationConfig(emptyInput, { allowEmptyInput: false })).toThrowError(
      IpcValidationError
    );
  });

  it('rejects unknown recipeId, codecs, presets, containers, and subtitle modes', () => {
    const base = createDefaultOperationConfig('C:\\media\\input.mp4', false);

    expect(() =>
      validateOperationConfig({ ...base, recipeId: 'non-existent-recipe' })
    ).toThrowError(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        video: { ...base.video, codec: 'malicious_codec' },
      })
    ).toThrowError(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        audio: { ...base.audio, codec: 'evil_audio' },
      })
    ).toThrowError(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        subtitles: { ...base.subtitles, mode: 'exec' },
      })
    ).toThrowError(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        outputContainer: 'exe',
      })
    ).toThrowError(IpcValidationError);

    expect(() =>
      validateOperationConfig({
        ...base,
        outputFileName: '..\\outside.mp4',
      })
    ).toThrowError(IpcValidationError);
  });

  it('rejects NaN, Infinity, -Infinity, and out-of-range numbers', () => {
    const base = createDefaultOperationConfig('C:\\media\\input.mp4', false);

    for (const badNum of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1, 64]) {
      expect(() =>
        validateOperationConfig({
          ...base,
          video: { ...base.video, crf: badNum },
        })
      ).toThrowError(IpcValidationError);

      expect(() =>
        validateOperationConfig({
          ...base,
          video: { ...base.video, cq: badNum },
        })
      ).toThrowError(IpcValidationError);
    }

    for (const badDim of [Number.NaN, Number.POSITIVE_INFINITY, 15.5, 8, 20000]) {
      expect(() =>
        validateOperationConfig({
          ...base,
          video: { ...base.video, customWidth: badDim },
        })
      ).toThrowError(IpcValidationError);
    }

    // -2 and -1 are valid FFmpeg auto-dimension sentinels
    expect(
      validateOperationConfig({
        ...base,
        video: { ...base.video, customWidth: -2, customHeight: 1080 },
      }).video.customWidth
    ).toBe(-2);

    for (const badSpeed of [Number.NaN, Number.POSITIVE_INFINITY, 0, -2, 101]) {
      expect(() =>
        validateOperationConfig({
          ...base,
          video: { ...base.video, speedFactor: badSpeed },
        })
      ).toThrowError(IpcValidationError);

      expect(() =>
        validateOperationConfig({
          ...base,
          audio: { ...base.audio, speedFactor: badSpeed },
        })
      ).toThrowError(IpcValidationError);
    }

    for (const badBitrate of [Number.NaN, Number.POSITIVE_INFINITY, 4, 4096]) {
      expect(() =>
        validateOperationConfig({
          ...base,
          audio: { ...base.audio, bitrateKbps: badBitrate },
        })
      ).toThrowError(IpcValidationError);
    }
  });
});

describe('shell:open-path-in-folder path validation', () => {
  it('accepts valid absolute filesystem paths', () => {
    const sample = path.resolve(process.cwd(), 'sample.mp4');
    expect(validateOpenPathInFolder(sample)).toBe(path.normalize(sample));
  });

  it('rejects relative paths, traversal segments, URL schemes, and null bytes', () => {
    expect(() => validateOpenPathInFolder('relative/video.mp4')).toThrowError(IpcValidationError);
    expect(() => validateOpenPathInFolder('.\\video.mp4')).toThrowError(IpcValidationError);
    expect(() => validateOpenPathInFolder('C:\\media\\..\\secret.txt')).toThrowError(
      IpcValidationError
    );
    expect(() => validateOpenPathInFolder('/media/../etc/passwd')).toThrowError(IpcValidationError);
    expect(() => validateOpenPathInFolder('https://evil.example/payload')).toThrowError(
      IpcValidationError
    );
    expect(() => validateOpenPathInFolder('file:///C:/media/video.mp4')).toThrowError(
      IpcValidationError
    );
    expect(() => validateOpenPathInFolder('javascript:alert(1)')).toThrowError(
      IpcValidationError
    );
    expect(() => validateOpenPathInFolder('C:\\media\\bad\0.mp4')).toThrowError(
      IpcValidationError
    );
  });
});

describe('sanitizeIpcError', () => {
  it('strips stack traces and multi-line internal details', () => {
    const raw = new Error('Something failed\n    at secretInternal (C:\\app\\main.ts:42:9)');
    const sanitized = sanitizeIpcError(raw);
    expect(sanitized.message).toBe('Something failed');
    expect(sanitized.message).not.toContain('secretInternal');
  });
});
