import { describe, expect, it } from 'vitest';
import {
  explainFfmpegError,
  type FfmpegErrorExplanation,
} from '../shared/errorExplainer';

describe('explainFfmpegError', () => {
  it('explains existing output -n refusal from MediaForge or FFmpeg stderr', () => {
    const byCode = explainFfmpegError('OUTPUT_EXISTS_NO_OVERWRITE');
    expect(byCode.code).toBe('OUTPUT_EXISTS_NO_OVERWRITE');
    expect(byCode.severity).toBe('warning');
    expect(byCode.suggestions.length).toBeGreaterThan(0);

    const byFfmpegLog = explainFfmpegError('FFmpeg exited with code 0', [
      "File 'C:\\Media\\out.mp4' already exists. Exiting.",
      'Not overwriting - exiting',
    ]);
    expect(byFfmpegLog.code).toBe('OUTPUT_EXISTS_NO_OVERWRITE');
    expect(byFfmpegLog.severity).toBe('warning');
  });

  it('explains missing FFmpeg / FFprobe / FFplay binary errors', () => {
    const res = explainFfmpegError('spawn ffmpeg ENOENT');
    expect(res.code).toBe('BINARY_NOT_FOUND');
    expect(res.severity).toBe('error');
    expect(res.suggestions.some((s) => /Settings/i.test(s))).toBe(true);

    const runnerMsg = explainFfmpegError(
      'FFmpeg executable not found at "C:\\ffmpeg\\bin\\ffmpeg.exe". Check Settings -> FFmpeg Path.'
    );
    expect(runnerMsg.code).toBe('BINARY_NOT_FOUND');
  });

  it('explains unsupported or unavailable hardware/software encoders', () => {
    const unknown = explainFfmpegError(undefined, ["Unknown encoder 'libfdk_aac'"]);
    expect(unknown.code).toBe('ENCODER_UNAVAILABLE');
    expect(unknown.severity).toBe('error');

    const nvenc = explainFfmpegError('FFmpeg failed', [
      '[h264_nvenc @ 000001] Cannot load nvcuda.dll',
      'Error initializing output stream 0:0 -- Error while opening encoder for output stream #0:0',
    ]);
    expect(nvenc.code).toBe('ENCODER_UNAVAILABLE');

    const qsv = explainFfmpegError(undefined, ['[h264_qsv @ 0x1] MFX_ERR_UNSUPPORTED']);
    expect(qsv.code).toBe('ENCODER_UNAVAILABLE');
  });

  it('explains corrupt, truncated, or invalid input files', () => {
    const invalidData = explainFfmpegError(undefined, [
      'C:\\Media\\broken.mp4: Invalid data found when processing input',
    ]);
    expect(invalidData.code).toBe('INVALID_INPUT_MEDIA');
    expect(invalidData.severity).toBe('error');

    const moov = explainFfmpegError(undefined, [
      '[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1] moov atom not found',
    ]);
    expect(moov.code).toBe('INVALID_INPUT_MEDIA');

    const eof = explainFfmpegError('End of file while reading packet');
    expect(eof.code).toBe('INVALID_INPUT_MEDIA');
  });

  it('explains container, codec, pixel format, and stream mapping mismatches', () => {
    const tagError = explainFfmpegError(undefined, [
      '[mp4 @ 0x1] Could not find tag for codec flac in stream #1, codec not currently supported in container',
    ]);
    expect(tagError.code).toBe('CONTAINER_CODEC_MISMATCH');
    expect(tagError.severity).toBe('error');

    const pixFmt = explainFfmpegError(undefined, [
      'Incompatible pixel format yuv420p10le for codec libx264',
    ]);
    expect(pixFmt.code).toBe('CONTAINER_CODEC_MISMATCH');

    const streamMap = explainFfmpegError(undefined, [
      "Stream map '0:s:0' matches no streams.",
    ]);
    expect(streamMap.code).toBe('CONTAINER_CODEC_MISMATCH');
  });

  it('explains permission denied and read-only path errors', () => {
    const eacces = explainFfmpegError('EACCES: permission denied, open C:\\Protected\\out.mp4');
    expect(eacces.code).toBe('PERMISSION_DENIED');
    expect(eacces.severity).toBe('error');

    const eperm = explainFfmpegError('EPERM: operation not permitted');
    expect(eperm.code).toBe('PERMISSION_DENIED');
  });

  it('explains invalid trim range, zero duration, and target-size bitrate errors', () => {
    const trimErr = explainFfmpegError('Invalid trim range: end must be after start');
    expect(trimErr.code).toBe('INVALID_PROCESSING_RANGE');
    expect(trimErr.severity).toBe('error');

    const targetSizeErr = explainFfmpegError(
      'Target size (0.50 MB) is too small to fit retained audio and MP4 container overhead.'
    );
    expect(targetSizeErr.code).toBe('INVALID_PROCESSING_RANGE');

    const zeroDur = explainFfmpegError('Output has zero duration; nothing was encoded');
    expect(zeroDur.code).toBe('INVALID_PROCESSING_RANGE');
  });

  it('explains cancelled and interrupted jobs with appropriate severity', () => {
    const interrupted = explainFfmpegError('Interrupted when app closed; ready to retry');
    expect(interrupted.code).toBe('JOB_INTERRUPTED');
    expect(interrupted.severity).toBe('warning');

    const cancelled = explainFfmpegError('[MediaForge] Job cancelled by user.');
    expect(cancelled.code).toBe('JOB_CANCELLED');
    expect(cancelled.severity).toBe('info');
  });

  it('handles missing/empty inputs and strips stack traces in generic fallback', () => {
    const empty: FfmpegErrorExplanation = explainFfmpegError();
    expect(empty.code).toBe('FFMPEG_GENERIC_ERROR');
    expect(empty.severity).toBe('error');
    expect(empty.suggestions.length).toBeGreaterThan(0);

    const blank = explainFfmpegError('   ', ['', '   ']);
    expect(blank.code).toBe('FFMPEG_GENERIC_ERROR');

    const withStack = explainFfmpegError(
      'Error: Something unexpected failed\n    at Object.<anonymous> (C:\\secret\\runner.ts:123:45)\n    at Module._compile (node:internal/modules/cjs/loader:1234:14)'
    );
    expect(withStack.code).toBe('FFMPEG_GENERIC_ERROR');
    expect(withStack.explanation).toContain('Something unexpected failed');
    expect(withStack.explanation).not.toContain('Object.<anonymous>');
    expect(withStack.explanation).not.toContain('node:internal');
  });
});
