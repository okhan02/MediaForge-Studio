import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  MediaProbeResult,
  ProbeFormat,
  ProbeStream,
} from '../../shared/types';
import { assertValidLocalInputFile } from '../security/pathSafety';
import { selectPathImpl } from './commandBuilder';

const execFileAsync = promisify(execFile);

interface RawFfprobeStream {
  index?: number;
  codec_type?: string;
  codec_name?: string;
  codec_long_name?: string;
  profile?: string;
  width?: number | string;
  height?: number | string;
  pix_fmt?: string;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  sample_rate?: number | string;
  channels?: number | string;
  channel_layout?: string;
  bit_rate?: number | string;
  duration?: number | string;
  disposition?: Record<string, number>;
  tags?: Record<string, string>;
}

interface RawFfprobeFormat {
  filename?: string;
  format_name?: string;
  format_long_name?: string;
  duration?: number | string;
  size?: number | string;
  bit_rate?: number | string;
  nb_streams?: number | string;
  tags?: Record<string, string>;
}

interface RawFfprobeOutput {
  streams?: RawFfprobeStream[];
  format?: RawFfprobeFormat;
}

function toFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === 'N/A') return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

export function parseFrameRate(rateStr?: string): number | undefined {
  if (!rateStr || typeof rateStr !== 'string') return undefined;
  const trimmed = rateStr.trim();
  if (!trimmed || trimmed === '0/0' || trimmed === 'N/A') return undefined;

  if (trimmed.includes('/')) {
    const [numStr, denStr] = trimmed.split('/', 2);
    const num = Number(numStr);
    const den = Number(denStr);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0 || num <= 0) {
      return undefined;
    }
    return Math.round((num / den) * 1000) / 1000;
  }

  const direct = Number(trimmed);
  if (!Number.isFinite(direct) || direct <= 0) return undefined;
  return Math.round(direct * 1000) / 1000;
}

export function parseFfprobeJson(
  rawJson: string,
  filePath: string,
  fileSizeBytes: number,
  rawCommand: string
): MediaProbeResult {
  const parsed = JSON.parse(rawJson) as RawFfprobeOutput;
  const rawStreams = Array.isArray(parsed.streams) ? parsed.streams : [];
  const rawFormat = parsed.format ?? {};

  const streams: ProbeStream[] = rawStreams.map((s, idx) => {
    const fps =
      parseFrameRate(s.avg_frame_rate) ?? parseFrameRate(s.r_frame_rate);

    return {
      index: typeof s.index === 'number' ? s.index : idx,
      codecType: s.codec_type ?? 'unknown',
      codecName: s.codec_name ?? 'unknown',
      codecLongName: s.codec_long_name,
      profile: s.profile,
      width: toFiniteNumber(s.width),
      height: toFiniteNumber(s.height),
      pixFmt: s.pix_fmt,
      rFrameRate: s.r_frame_rate,
      avgFrameRate: s.avg_frame_rate,
      fps,
      sampleRate: toFiniteNumber(s.sample_rate),
      channels: toFiniteNumber(s.channels),
      channelLayout: s.channel_layout,
      bitRate: toFiniteNumber(s.bit_rate),
      durationSec: toFiniteNumber(s.duration),
      language: s.tags?.language ?? s.tags?.LANGUAGE,
      title: s.tags?.title ?? s.tags?.TITLE,
      isDefault: s.disposition?.default === 1,
      tags: s.tags,
    };
  });

  const videoStreams = streams.filter((s) => s.codecType === 'video');
  const audioStreams = streams.filter((s) => s.codecType === 'audio');
  const subtitleStreams = streams.filter((s) => s.codecType === 'subtitle');

  const formatDuration =
    toFiniteNumber(rawFormat.duration) ??
    streams.reduce<number | undefined>((max, s) => {
      if (s.durationSec === undefined) return max;
      return max === undefined ? s.durationSec : Math.max(max, s.durationSec);
    }, undefined) ??
    0;

  const format: ProbeFormat = {
    filename: rawFormat.filename ?? filePath,
    formatName: rawFormat.format_name ?? 'unknown',
    formatLongName: rawFormat.format_long_name,
    durationSec: formatDuration,
    sizeBytes: toFiniteNumber(rawFormat.size) ?? fileSizeBytes,
    bitRate: toFiniteNumber(rawFormat.bit_rate),
    nbStreams: toFiniteNumber(rawFormat.nb_streams) ?? streams.length,
    tags: rawFormat.tags,
  };

  return {
    filePath,
    fileName: selectPathImpl(filePath).basename(filePath),
    fileSizeBytes: fileSizeBytes > 0 ? fileSizeBytes : format.sizeBytes,
    format,
    streams,
    videoStreams,
    audioStreams,
    subtitleStreams,
    rawCommand,
    probedAt: new Date().toISOString(),
  };
}

export async function probeFile(
  ffprobePath: string,
  filePath: string
): Promise<MediaProbeResult> {
  const validated = assertValidLocalInputFile(filePath);
  const safePath = validated.resolvedPath;

  const args = [
    '-v',
    'error',
    '-show_format',
    '-show_streams',
    '-of',
    'json',
    safePath,
  ];
  const rawCommand = `"${ffprobePath}" ${args
    .map((a) => (/[\s"]/.test(a) ? `"${a}"` : a))
    .join(' ')}`;

  const { stdout } = await execFileAsync(ffprobePath, args, {
    timeout: 15000,
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true,
  });

  return parseFfprobeJson(stdout, safePath, validated.fileSizeBytes, rawCommand);
}
