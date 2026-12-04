import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  AppSettings,
  BinaryStatus,
  EncoderInfo,
  FfmpegEnvironment,
} from '../../shared/types';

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
    },
    checkedAt: new Date().toISOString(),
  };
}
