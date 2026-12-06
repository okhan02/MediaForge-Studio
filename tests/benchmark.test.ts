import { describe, expect, it } from 'vitest';
import {
  benchmarkEncoders,
  extractBenchmarkErrorReason,
  parseBenchmarkProgress,
} from '../electron/ffmpeg/detector';
import {
  IpcValidationError,
  validateBenchmarkEncodersInput,
} from '../electron/security/ipcValidator';

describe('R14-A benchmark helpers & IPC validator', () => {
  it('parses fps and speedFactor from FFmpeg -progress output', () => {
    const stdout = [
      'frame=24',
      'fps=142.50',
      'out_time_us=800000',
      'speed=4.75x',
      'progress=continue',
      'frame=45',
      'fps=155.20',
      'out_time_us=1500000',
      'speed=5.17x',
      'progress=end',
    ].join('\n');

    expect(parseBenchmarkProgress(stdout, 300)).toEqual({
      fps: 155.2,
      speedFactor: 5.17,
    });
  });

  it('falls back to frame / elapsedMs when fps is 0 or omitted', () => {
    const stdout = ['frame=45', 'fps=0.0', 'speed=N/A', 'progress=end'].join('\n');
    expect(parseBenchmarkProgress(stdout, 500)).toEqual({
      fps: 90,
      speedFactor: undefined,
    });
  });

  it('extracts concise error reason from FFmpeg stderr', () => {
    const stderr = [
      '[h264_nvenc @ 000001] Cannot load nvcuda.dll',
      '[vost#0:0/h264_nvenc] Error initializing output stream',
    ].join('\n');

    expect(extractBenchmarkErrorReason(stderr)).toBe(
      '[h264_nvenc @ 000001] Cannot load nvcuda.dll'
    );
    expect(extractBenchmarkErrorReason('')).toBe('Encoder initialization failed.');
  });

  it('validates benchmark encoder allowlist and rejects injection or unknown encoders', () => {
    expect(validateBenchmarkEncodersInput(undefined)).toBeUndefined();
    expect(validateBenchmarkEncodersInput(['libx264', 'h264_nvenc', 'libx264'])).toEqual([
      'libx264',
      'h264_nvenc',
    ]);

    expect(() => validateBenchmarkEncodersInput('libx264')).toThrow(IpcValidationError);
    expect(() => validateBenchmarkEncodersInput(['libx264; rm -rf /'])).toThrow(
      IpcValidationError
    );
    expect(() => validateBenchmarkEncodersInput(['unknown_encoder'])).toThrow(
      IpcValidationError
    );
  });

  it('benchmarkEncoders rejects unknown encoders and uncompiled encoders without spawning', async () => {
    const res = await benchmarkEncoders(
      'nonexistent-ffmpeg',
      ['bad_enc', 'h264_vaapi'],
      [
        {
          name: 'libx264',
          codec: 'h264',
          type: 'video',
          hardware: false,
          vendor: 'software',
          description: 'H.264',
        },
      ]
    );

    expect(res.results).toHaveLength(2);
    expect(res.results[0]).toMatchObject({
      encoder: 'bad_enc',
      usable: false,
    });
    expect(res.results[1]).toMatchObject({
      encoder: 'h264_vaapi',
      usable: false,
      errorReason: 'Encoder is not compiled into this FFmpeg binary.',
    });
  });
});
