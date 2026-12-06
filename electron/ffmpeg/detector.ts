import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  AppSettings,
  BenchmarkEncodersResult,
  BinaryStatus,
  EncoderBenchmarkResult,
  EncoderInfo,
  FfmpegEnvironment,
} from '../../shared/types';
import { BENCHMARKABLE_VIDEO_ENCODERS } from '../security/ipcValidator';

const execFileAsync = promisify(execFile);

export type BinaryName = 'ffmpeg' | 'ffprobe' | 'ffplay';

const RELEVANT_ENCODERS = new Set<string>([
  'libx264',
  'libx265',
  'libvpx-vp9',
  'libaom-av1',
  'h264_nvenc',
  'hevc_nvenc',
  'av1_nvenc',
  'h264_qsv',
  'hevc_qsv',
  'av1_qsv',
  'h264_amf',
  'hevc_amf',
  'av1_amf',
  'h264_vaapi',
  'hevc_vaapi',
  'h264_videotoolbox',
  'hevc_videotoolbox',
  'aac',
  'libmp3lame',
  'libopus',
  'flac',
  'mov_text',
]);

function isExecutableFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
    if (process.platform !== 'win32') {
      fs.accessSync(filePath, fs.constants.X_OK);
    }
    return true;
  } catch {
    return false;
  }
}

export function resolveExecutableCandidate(
  candidate: string,
  binaryName: BinaryName
): string | null {
  const trimmed = candidate.trim();
  // eslint-disable-next-line no-control-regex
  if (!trimmed || /[\x00-\x1f\x7f]/.test(trimmed)) return null;

  try {
    if (!fs.existsSync(trimmed)) return null;
    if (isExecutableFile(trimmed)) {
      return trimmed;
    }
    const stat = fs.statSync(trimmed);
    if (stat.isDirectory()) {
      const names =
        process.platform === 'win32'
          ? [`${binaryName}.exe`, binaryName]
          : [binaryName];
      for (const name of names) {
        const nested = path.join(trimmed, name);
        if (fs.existsSync(nested) && isExecutableFile(nested)) {
          return nested;
        }
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function parseVersionOutput(output: string): string | null {
  const firstLine = output.split(/\r?\n/, 1)[0] ?? '';
  const match = firstLine.match(/version\s+([^\s]+)/i) ?? output.match(/version\s+([^\s]+)/i);
  return match ? match[1] : null;
}

export function parseEncodersOutput(output: string): EncoderInfo[] {
  const encoders: EncoderInfo[] = [];
  const seen = new Set<string>();
  const lines = output.split(/\r?\n/);

  for (const line of lines) {
    const match = line.match(/^\s*([VAS])[\w.]{5}\s+(\S+)\s+(.*)$/);
    if (!match) continue;

    const [, typeChar, name, descriptionRaw] = match;
    if (!RELEVANT_ENCODERS.has(name) || seen.has(name)) continue;
    seen.add(name);

    const type: EncoderInfo['type'] =
      typeChar === 'V' ? 'video' : typeChar === 'A' ? 'audio' : 'subtitle';

    let vendor: EncoderInfo['vendor'] = 'software';
    let hardware = false;
    if (name.endsWith('_nvenc')) {
      vendor = 'nvidia';
      hardware = true;
    } else if (name.endsWith('_qsv')) {
      vendor = 'intel';
      hardware = true;
    } else if (name.endsWith('_amf')) {
      vendor = 'amd';
      hardware = true;
    } else if (name.endsWith('_vaapi')) {
      vendor = 'vaapi';
      hardware = true;
    } else if (name.endsWith('_videotoolbox')) {
      vendor = 'apple';
      hardware = true;
    }

    const description = descriptionRaw.trim();
    const codecMatch = description.match(/\(codec\s+([^)]+)\)/i);
    const codec = codecMatch ? codecMatch[1].trim() : name;

    encoders.push({
      name,
      codec,
      type,
      hardware,
      vendor,
      description,
    });
  }

  return encoders;
}

async function findInSystemPath(binaryName: BinaryName): Promise<string | null> {
  const locator = process.platform === 'win32' ? 'where.exe' : 'which';
  try {
    const { stdout } = await execFileAsync(locator, [binaryName], {
      timeout: 5000,
      windowsHide: true,
    });
    const candidates = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return candidate;
        }
      } catch {
        // Ignore unreadable entry and continue
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function readBinaryVersion(binPath: string): Promise<{ version: string | null; error?: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(binPath, ['-version'], {
      timeout: 5000,
      windowsHide: true,
    });
    const combined = `${stdout ?? ''}\n${stderr ?? ''}`;
    const version = parseVersionOutput(combined);
    return { version };
  } catch (err) {
    return {
      version: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function detectBinary(
  binaryName: BinaryName,
  configuredPath: string
): Promise<BinaryStatus> {
  let resolvedPath: string | null = null;
  let source: BinaryStatus['source'] = 'missing';
  const trimmedConfigured = configuredPath.trim();
  let invalidConfiguredPath = false;

  if (trimmedConfigured.length > 0) {
    const candidate = resolveExecutableCandidate(trimmedConfigured, binaryName);
    if (candidate) {
      resolvedPath = candidate;
      source = 'configured';
    } else {
      invalidConfiguredPath = true;
    }
  }

  if (!resolvedPath) {
    const fromPath = await findInSystemPath(binaryName);
    if (fromPath) {
      resolvedPath = fromPath;
      source = 'path';
    }
  }

  if (!resolvedPath && process.platform === 'win32') {
    const fallbackCandidate = `C:\\ffmpeg\\bin\\${binaryName}.exe`;
    const resolvedFallback = resolveExecutableCandidate(fallbackCandidate, binaryName);
    if (resolvedFallback) {
      resolvedPath = resolvedFallback;
      source = 'fallback';
    }
  }

  if (!resolvedPath) {
    const configuredNote =
      trimmedConfigured.length > 0
        ? `Configured path "${trimmedConfigured}" is not a valid executable, and ${binaryName} was not found on PATH.`
        : `${binaryName} was not found on PATH${process.platform === 'win32' ? ' or in C:\\ffmpeg\\bin' : ''}.`;
    return {
      available: false,
      path: null,
      version: null,
      source: 'missing',
      error: configuredNote,
    };
  }

  const { version, error } = await readBinaryVersion(resolvedPath);
  if (error && !version) {
    return {
      available: false,
      path: resolvedPath,
      version: null,
      source,
      error: `Failed to execute ${binaryName} -version: ${error}`,
    };
  }

  const fallbackWarning = invalidConfiguredPath
    ? `Configured ${binaryName} path "${trimmedConfigured}" is invalid or not executable; using ${
        source === 'path' ? 'system PATH' : 'fallback'
      } (${resolvedPath}) instead.`
    : undefined;

  return {
    available: true,
    path: resolvedPath,
    version,
    source,
    ...(fallbackWarning ? { error: fallbackWarning } : {}),
  };
}

export async function detectEncoders(ffmpegPath: string): Promise<EncoderInfo[]> {
  try {
    const { stdout } = await execFileAsync(ffmpegPath, ['-hide_banner', '-encoders'], {
      timeout: 5000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
    return parseEncodersOutput(stdout ?? '');
  } catch {
    return [];
  }
}

export async function detectFfmpegEnvironment(
  settings: Pick<AppSettings, 'ffmpegPath' | 'ffprobePath' | 'ffplayPath'>
): Promise<FfmpegEnvironment> {
  const [ffmpeg, ffprobe, ffplay] = await Promise.all([
    detectBinary('ffmpeg', settings.ffmpegPath),
    detectBinary('ffprobe', settings.ffprobePath),
    detectBinary('ffplay', settings.ffplayPath),
  ]);

  const encoders = ffmpeg.available && ffmpeg.path ? await detectEncoders(ffmpeg.path) : [];

  return {
    ffmpeg,
    ffprobe,
    ffplay,
    encoders,
    hardwareEncoders: {
      nvenc: encoders.some((e) => e.name.endsWith('_nvenc')),
      qsv: encoders.some((e) => e.name.endsWith('_qsv')),
      amf: encoders.some((e) => e.name.endsWith('_amf')),
      vaapi: encoders.some((e) => e.name.endsWith('_vaapi')),
      videotoolbox: encoders.some((e) => e.name.endsWith('_videotoolbox')),
    },
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Parses FFmpeg `-progress pipe:1` output from a synthetic benchmark run.
 */
export function parseBenchmarkProgress(
  stdout: string,
  elapsedMs: number
): { fps?: number; speedFactor?: number } {
  let lastFrame: number | undefined;
  let lastFps: number | undefined;
  let lastSpeed: number | undefined;

  for (const rawLine of stdout.split(/\r?\n/)) {
    const idx = rawLine.indexOf('=');
    if (idx <= 0) continue;
    const key = rawLine.slice(0, idx).trim();
    const val = rawLine.slice(idx + 1).trim();
    if (!val || val === 'N/A') continue;

    if (key === 'frame') {
      const n = Number.parseInt(val, 10);
      if (Number.isFinite(n) && n > 0) lastFrame = n;
    } else if (key === 'fps') {
      const n = Number.parseFloat(val);
      if (Number.isFinite(n) && n > 0) lastFps = Math.round(n * 10) / 10;
    } else if (key === 'speed') {
      const m = val.match(/([0-9]+(?:\.[0-9]+)?)/);
      if (m) {
        const n = Number.parseFloat(m[1]);
        if (Number.isFinite(n) && n > 0) lastSpeed = Math.round(n * 100) / 100;
      }
    }
  }

  if (lastFps === undefined && lastFrame !== undefined && elapsedMs > 0) {
    lastFps = Math.round((lastFrame / (elapsedMs / 1000)) * 10) / 10;
  }

  return { fps: lastFps, speedFactor: lastSpeed };
}

/**
 * Extracts a concise single-line failure reason from FFmpeg benchmark stderr/error text.
 */
export function extractBenchmarkErrorReason(stderr: string): string {
  const lines = stderr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) {
    return 'Encoder initialization failed.';
  }
  const preferred =
    lines.find((l) =>
      /(?:cannot|failed|error|unsupported|unavailable|no .* device|not found)/i.test(l)
    ) ?? lines[0];
  return preferred.length > 220 ? `${preferred.slice(0, 217)}...` : preferred;
}

/**
 * Benchmarks candidate video encoders using an in-memory synthetic `lavfi` stream
 * (`-f null -`) with zero user-file reads or disk writes.
 */
export async function benchmarkEncoders(
  ffmpegPath: string,
  encoders: readonly string[],
  availableEncoders?: readonly EncoderInfo[]
): Promise<BenchmarkEncodersResult> {
  const availableSet = availableEncoders
    ? new Set(availableEncoders.map((e) => e.name))
    : null;
  const results: EncoderBenchmarkResult[] = [];

  for (const encoder of encoders) {
    if (!BENCHMARKABLE_VIDEO_ENCODERS.has(encoder)) {
      results.push({
        encoder,
        usable: false,
        elapsedMs: 0,
        errorReason: `Unsupported benchmark encoder "${encoder}".`,
      });
      continue;
    }

    if (availableSet && !availableSet.has(encoder)) {
      results.push({
        encoder,
        usable: false,
        elapsedMs: 0,
        errorReason: 'Encoder is not compiled into this FFmpeg binary.',
      });
      continue;
    }

    const startMs = Date.now();
    try {
      const { stdout } = await execFileAsync(
        ffmpegPath,
        [
          '-v',
          'error',
          '-progress',
          'pipe:1',
          '-f',
          'lavfi',
          '-i',
          'testsrc2=duration=1.5:size=1280x720:rate=30',
          '-c:v',
          encoder,
          '-f',
          'null',
          '-',
        ],
        {
          timeout: 10000,
          maxBuffer: 2 * 1024 * 1024,
          windowsHide: true,
        }
      );
      const elapsedMs = Math.max(1, Date.now() - startMs);
      const parsed = parseBenchmarkProgress(stdout ?? '', elapsedMs);
      results.push({
        encoder,
        usable: true,
        fps: parsed.fps ?? Math.round((45 / (elapsedMs / 1000)) * 10) / 10,
        speedFactor: parsed.speedFactor,
        elapsedMs,
      });
    } catch (err) {
      const elapsedMs = Math.max(1, Date.now() - startMs);
      const stderr =
        err && typeof err === 'object' && 'stderr' in err && typeof err.stderr === 'string'
          ? err.stderr
          : err instanceof Error
          ? err.message
          : String(err);
      results.push({
        encoder,
        usable: false,
        elapsedMs,
        errorReason: extractBenchmarkErrorReason(stderr),
      });
    }
  }

  return {
    testedAt: new Date().toISOString(),
    results,
  };
}
