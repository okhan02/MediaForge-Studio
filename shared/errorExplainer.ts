import type { FfmpegErrorExplanation } from './types';

export type { FfmpegErrorExplanation, FfmpegErrorSeverity } from './types';

interface ErrorDiagnosticRule {
  code: string;
  severity: FfmpegErrorExplanation['severity'];
  title: string;
  explanation: string;
  suggestions: string[];
  patterns: RegExp[];
}

const DIAGNOSTIC_RULES: readonly ErrorDiagnosticRule[] = [
  {
    code: 'JOB_INTERRUPTED',
    severity: 'warning',
    title: 'Job interrupted before completion',
    explanation:
      'MediaForge Studio closed or stopped while this job was still running, so the output was not finalized.',
    suggestions: [
      'Use Retry on the queue item to run the job again cleanly.',
      'Check the destination folder and remove any partial output file if overwrite protection blocks the retry.',
    ],
    patterns: [/\binterrupted when app closed\b/i, /\bjob interrupted\b/i],
  },
  {
    code: 'JOB_CANCELLED',
    severity: 'info',
    title: 'Job cancelled',
    explanation:
      'Processing was stopped before completion, and any incomplete output file was cleaned up.',
    suggestions: [
      'Click Retry if you want to re-run this job with the same settings.',
    ],
    patterns: [/\bjob cancelled\b/i, /\bcancelled by user\b/i, /^\s*cancell?ed\s*$/i],
  },
  {
    code: 'OUTPUT_EXISTS_NO_OVERWRITE',
    severity: 'warning',
    title: 'Output file already exists (overwrite protection)',
    explanation:
      'MediaForge Studio enforces FFmpeg no-overwrite mode (-n) by default, so it refused to replace an existing file at the target path.',
    suggestions: [
      'Choose a different output filename or suffix in the Output panel.',
      'Move or delete the existing destination file if you no longer need it.',
      'Enable overwrite only if you intentionally want to replace existing files.',
    ],
    patterns: [
      /OUTPUT_EXISTS_NO_OVERWRITE/i,
      /refused to overwrite/i,
      /already exists\.\s*Exiting/i,
      /\balready exists\b/i,
      /\bnot overwriting\b/i,
    ],
  },
  {
    code: 'BINARY_NOT_FOUND',
    severity: 'error',
    title: 'FFmpeg or FFprobe executable not found',
    explanation:
      'MediaForge Studio could not locate or launch the required FFmpeg/FFprobe/FFplay executable.',
    suggestions: [
      'Open Settings and verify the FFmpeg, FFprobe, and FFplay paths or click Auto-detect.',
      'Ensure FFmpeg is installed on your system PATH or in C:\\ffmpeg\\bin on Windows.',
    ],
    patterns: [
      /\bENOENT\b/i,
      /executable not found/i,
      /binary not found/i,
      /\b(?:ffmpeg|ffprobe|ffplay)\b.*\bnot found\b/i,
      /is not recognized as an internal or external command/i,
      /No such file or directory.*(?:ffmpeg|ffprobe|ffplay)/i,
    ],
  },
  {
    code: 'PERMISSION_DENIED',
    severity: 'error',
    title: 'Permission denied or read-only destination',
    explanation:
      'The operating system blocked reading the input, executing FFmpeg, or writing to the output folder.',
    suggestions: [
      'Choose an output folder you have write access to (such as Videos or Documents).',
      'Make sure the target file is not open or locked in another media player or editor.',
      'If FFmpeg itself is blocked, check file permissions or antivirus exclusions.',
    ],
    patterns: [
      /\bEACCES\b/i,
      /\bEPERM\b/i,
      /\bEROFS\b/i,
      /permission denied/i,
      /not executable/i,
      /access is denied/i,
      /read-only file system/i,
    ],
  },
  {
    code: 'ENCODER_UNAVAILABLE',
    severity: 'error',
    title: 'Selected video or audio encoder is unavailable',
    explanation:
      'Your FFmpeg build or graphics driver does not support the selected encoder (such as NVENC, QSV, AMF, or a missing software codec).',
    suggestions: [
      'Switch to a software encoder like libx264 (H.264) or libx265 (HEVC).',
      'Run Environment Detection in Settings to see which hardware and software encoders are available.',
      'For hardware encoding, update your NVIDIA/Intel/AMD GPU drivers.',
    ],
    patterns: [
      /unknown encoder/i,
      /encoder\s+['"]?[\w-]+['"]?\s+not found/i,
      /cannot load\s+.*(?:nvenc|nvcuda|amf|qsv|mfx)/i,
      /no nvenc capable devices found/i,
      /driver does not support the required nvenc/i,
      /nvenc.*(?:failed|unavailable|error|not supported)/i,
      /qsv.*(?:failed|unavailable|error|not supported)/i,
      /amf.*(?:failed|unavailable|error|not supported)/i,
      /\bMFX_ERR_/i,
    ],
  },
  {
    code: 'INVALID_PROCESSING_RANGE',
    severity: 'error',
    title: 'Invalid trim range, duration, or target bitrate',
    explanation:
      'The configured trim timestamps, clip duration, or target-size bitrate calculation cannot produce a valid media output.',
    suggestions: [
      'Check that Trim Start is earlier than Trim End and within the source media duration.',
      'For Target Size compression, increase the target size or reduce audio bitrate so video has enough budget.',
    ],
    patterns: [
      /invalid trim/i,
      /trim.*(?:range|end.*start|start.*end)/i,
      /zero duration/i,
      /target size.*too small/i,
      /invalid target[- ]?size/i,
      /bitrate.*too low/i,
      /option bitrate.*out of range/i,
      /nothing was encoded/i,
    ],
  },
  {
    code: 'INVALID_INPUT_MEDIA',
    severity: 'error',
    title: 'Corrupt, truncated, or unreadable input file',
    explanation:
      'FFmpeg could not parse the source media stream. The file may be incomplete, corrupted, or in an unsupported raw format.',
    suggestions: [
      'Test playing the source file in another player or re-download/re-copy it.',
      'If the file is an incomplete MP4/MOV recording (missing moov atom), it may need repair before transcoding.',
    ],
    patterns: [
      /invalid data found when processing input/i,
      /moov atom not found/i,
      /\bend of file\b/i,
      /\btruncated\b/i,
      /invalid nal unit/i,
      /header missing/i,
      /format .* detected only with low score/i,
    ],
  },
  {
    code: 'CONTAINER_CODEC_MISMATCH',
    severity: 'error',
    title: 'Container, codec, pixel format, or stream mismatch',
    explanation:
      'The chosen output container does not support one of the selected codecs, pixel formats, or stream mappings.',
    suggestions: [
      'Use MKV for maximum codec compatibility (FLAC, Opus, PCM, subtitles), or switch audio to AAC for MP4.',
      'Set pixel format to yuv420p when encoding H.264/HEVC for broad player compatibility.',
      'Check that your input file actually contains the audio or subtitle streams you are trying to map.',
    ],
    patterns: [
      /could not find tag for codec/i,
      /codec not currently supported in container/i,
      /incompatible pixel format/i,
      /unsupported pixel format/i,
      /stream map .* matches no streams/i,
      /does not contain any stream/i,
      /only vp8 or vp9 or av1/i,
      /(?:flac|opus|pcm).*not supported.*mp4/i,
    ],
  },
];

/**
 * Strips raw stack-trace frames and noisy prefixes so user-facing fallback
 * explanations never leak internal file paths or JS call stacks.
 */
function sanitizeErrorSummary(raw?: string): string {
  if (!raw) return '';
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^at\s+\S+\s*\(/.test(line) && !/^at\s+file:\/\//.test(line));
  const first = lines[0] ?? '';
  return first.replace(/^Error:\s*/i, '').slice(0, 200);
}

/**
 * Pure offline diagnostic helper that translates MediaForge Studio and FFmpeg
 * error messages + stderr tail lines into structured, user-friendly guidance.
 */
export function explainFfmpegError(
  errorMessage?: string,
  stderrTail?: string[]
): FfmpegErrorExplanation {
  const safeMessage = typeof errorMessage === 'string' ? errorMessage.trim() : '';
  const safeTail = Array.isArray(stderrTail)
    ? stderrTail.filter((line): line is string => typeof line === 'string' && line.trim().length > 0)
    : [];

  const combined = [safeMessage, ...safeTail].filter(Boolean).join('\n');

  if (combined.length > 0) {
    for (const rule of DIAGNOSTIC_RULES) {
      if (rule.patterns.some((pattern) => pattern.test(combined))) {
        return {
          code: rule.code,
          title: rule.title,
          explanation: rule.explanation,
          suggestions: [...rule.suggestions],
          severity: rule.severity,
        };
      }
    }
  }

  const summary = sanitizeErrorSummary(safeMessage) || sanitizeErrorSummary(safeTail[safeTail.length - 1]);
  return {
    code: 'FFMPEG_GENERIC_ERROR',
    title: 'FFmpeg could not complete this job',
    explanation: summary
      ? `FFmpeg reported an error: ${summary}`
      : 'FFmpeg stopped with an unexpected error and no detailed output was captured.',
    suggestions: [
      'Inspect the job log below for the last FFmpeg error line.',
      'Verify the input file plays cleanly and try a standard software recipe (e.g. MP4 H.264 + AAC).',
      'Check Settings -> Environment Detection to confirm FFmpeg and FFprobe are working.',
    ],
    severity: 'error',
  };
}
