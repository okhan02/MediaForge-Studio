import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  HdrInfo,
  MediaProbeResult,
  MediaProbeSummary,
  MetadataProvenance,
  ProbeChapter,
  ProbeFormat,
  ProbeStream,
  StreamDispositions,
} from '../../shared/types';
import { assertValidLocalInputFile } from '../security/pathSafety';
import { selectPathImpl } from './commandBuilder';

const execFileAsync = promisify(execFile);

const MAX_STREAMS = 256;
const MAX_CHAPTERS = 500;
const MAX_TAGS = 128;
const MAX_TAG_VALUE_LEN = 512;
const MAX_NAME_LEN = 256;
const FORBIDDEN_TAG_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g;

interface RawSideData {
  side_data_type?: string;
}

interface RawFfprobeStream {
  index?: number;
  codec_type?: string;
  codec_name?: string;
  codec_long_name?: string;
  profile?: string;
  width?: number | string;
  height?: number | string;
  display_aspect_ratio?: string;
  sample_aspect_ratio?: string;
  pix_fmt?: string;
  bits_per_raw_sample?: number | string;
  color_primaries?: string;
  color_transfer?: string;
  color_space?: string;
  color_range?: string;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  sample_rate?: number | string;
  channels?: number | string;
  channel_layout?: string;
  bit_rate?: number | string;
  duration?: number | string;
  disposition?: Record<string, number>;
  side_data_list?: RawSideData[];
  tags?: Record<string, unknown>;
}

interface RawFfprobeChapter {
  id?: number | string;
  start_time?: number | string;
  end_time?: number | string;
  tags?: Record<string, unknown>;
}

interface RawFfprobeFormat {
  filename?: string;
  format_name?: string;
  format_long_name?: string;
  duration?: number | string;
  size?: number | string;
  bit_rate?: number | string;
  nb_streams?: number | string;
  tags?: Record<string, unknown>;
}

interface RawFfprobeOutput {
  streams?: RawFfprobeStream[];
  format?: RawFfprobeFormat;
  chapters?: RawFfprobeChapter[];
}

function sanitizeString(value: unknown, maxLen = MAX_NAME_LEN): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(CONTROL_CHAR_RE, '').replace(/[\r\n]+/g, ' ').trim();
  if (!cleaned || cleaned === 'N/A' || cleaned === 'unknown') return undefined;
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 3)}...` : cleaned;
}

function sanitizeTags(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const result: Record<string, string> = {};
  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_TAGS) break;
    const key = sanitizeString(rawKey, 128);
    if (!key || FORBIDDEN_TAG_KEYS.has(key)) continue;
    const val = sanitizeString(
      typeof rawVal === 'string' ? rawVal : rawVal !== undefined && rawVal !== null ? String(rawVal) : undefined,
      MAX_TAG_VALUE_LEN
    );
    if (val === undefined) continue;
    result[key] = val;
    count += 1;
  }
  return count > 0 ? result : undefined;
}

function toFiniteNumber(value: unknown, opts: { allowZero?: boolean } = {}): number | undefined {
  let num: number | undefined;
  if (typeof value === 'number') {
    num = Number.isFinite(value) ? value : undefined;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === 'N/A') return undefined;
    const parsed = Number(trimmed);
    num = Number.isFinite(parsed) ? parsed : undefined;
  }
  if (num === undefined) return undefined;
  if (opts.allowZero === false && num <= 0) return undefined;
  if (num < 0) return undefined;
  return num;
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

function inferBitDepthFromPixFmt(pixFmt?: string): number | undefined {
  if (!pixFmt) return undefined;
  const lower = pixFmt.toLowerCase();
  if (/(?:16le|16be|p016)/.test(lower)) return 16;
  if (/(?:12le|12be|p012)/.test(lower)) return 12;
  if (/(?:10le|10be|p010|yuv420p10|yuv422p10|yuv444p10)/.test(lower)) return 10;
  if (/^(?:yuv420p|yuvj420p|yuv422p|yuv444p|nv12|nv21|rgb24|bgr24|rgba|bgra|gray)$/.test(lower)) {
    return 8;
  }
  return undefined;
}

function parseDispositions(raw?: Record<string, number>): StreamDispositions {
  const d = raw ?? {};
  return {
    default: d.default === 1,
    forced: d.forced === 1,
    hearingImpaired: d.hearing_impaired === 1,
    visualImpaired: d.visual_impaired === 1,
    captions: d.captions === 1,
    dub: d.dub === 1,
    original: d.original === 1,
    comment: d.comment === 1,
    attachedPic: d.attached_pic === 1,
  };
}

export function analyzeHdrMetadata(params: {
  colorPrimaries?: string;
  colorTransfer?: string;
  colorSpace?: string;
  bitDepth?: number;
  sideDataTypes?: string[];
}): HdrInfo {
  const primaries = params.colorPrimaries?.toLowerCase();
  const transfer = params.colorTransfer?.toLowerCase();
  const space = params.colorSpace?.toLowerCase();
  const sideData = (params.sideDataTypes ?? []).map((s) => s.toLowerCase());
  const reasons: string[] = [];

  const hasDovi = sideData.some((s) => s.includes('dovi') || s.includes('dolby vision'));
  const hasHdr10Plus = sideData.some((s) => s.includes('hdr10+') || s.includes('dynamic hdr10'));
  const hasMastering = sideData.some((s) => s.includes('mastering display metadata'));
  const hasCll = sideData.some((s) => s.includes('content light level'));

  if (hasDovi) {
    reasons.push('Confirmed Dolby Vision (DOVI) side data present');
    return { status: 'confirmed', format: 'Dolby Vision', reasons };
  }

  if (hasHdr10Plus) {
    reasons.push('Confirmed HDR10+ dynamic metadata present');
    return { status: 'confirmed', format: 'HDR10+', reasons };
  }

  const isPq = transfer === 'smpte2084';
  const isHlg = transfer === 'arib-std-b67';
  const isBt2020Primaries = primaries === 'bt2020';
  const isBt2020Space = space === 'bt2020nc' || space === 'bt2020c';

  if (isPq && (hasMastering || hasCll)) {
    reasons.push('PQ transfer (smpte2084) with mastering/CLL metadata');
    return { status: 'confirmed', format: 'HDR10', reasons };
  }

  if (isPq && (isBt2020Primaries || isBt2020Space)) {
    reasons.push('Confirmed PQ transfer (smpte2084) with BT.2020 color gamut');
    return { status: 'confirmed', format: 'HDR10 (PQ)', reasons };
  }

  if (isHlg && (isBt2020Primaries || isBt2020Space)) {
    reasons.push('Confirmed HLG transfer (arib-std-b67) with BT.2020 color gamut');
    return { status: 'confirmed', format: 'HLG', reasons };
  }

  if (isPq || isHlg) {
    reasons.push(
      `Inferred from ${isPq ? 'PQ (smpte2084)' : 'HLG (arib-std-b67)'} transfer without full BT.2020/mastering metadata`
    );
    return { status: 'inferred', format: isPq ? 'PQ' : 'HLG', reasons };
  }

  if ((isBt2020Primaries || isBt2020Space) && params.bitDepth !== undefined && params.bitDepth >= 10) {
    reasons.push('Inferred from BT.2020 color metadata and 10-bit+ pixel depth (transfer curve unspecified)');
    return { status: 'inferred', reasons };
  }

  const sdrTransfers = new Set(['bt709', 'smpte170m', 'bt470bg', 'iec61966-2-1', 'smpte240m']);
  const sdrPrimaries = new Set(['bt709', 'smpte170m', 'bt470bg', 'bt470m']);
  if ((transfer && sdrTransfers.has(transfer)) || (primaries && sdrPrimaries.has(primaries))) {
    reasons.push('Standard Dynamic Range (SDR) color metadata reported');
    return { status: 'sdr', reasons };
  }

  reasons.push('Color transfer and primaries metadata not reported');
  return { status: 'unknown', reasons };
}

export function parseFfprobeJson(
  rawJson: string,
  filePath: string,
  fileSizeBytes: number,
  rawCommand: string
): MediaProbeResult {
  const parsed = JSON.parse(rawJson) as RawFfprobeOutput;
  const rawStreams = Array.isArray(parsed.streams) ? parsed.streams.slice(0, MAX_STREAMS) : [];
  const rawFormat = parsed.format ?? {};
  const rawChapters = Array.isArray(parsed.chapters) ? parsed.chapters.slice(0, MAX_CHAPTERS) : [];

  const streams: ProbeStream[] = rawStreams.map((s, idx) => {
    const fps =
      parseFrameRate(s.avg_frame_rate) ?? parseFrameRate(s.r_frame_rate);
    const tags = sanitizeTags(s.tags);
    const pixFmt = sanitizeString(s.pix_fmt, 64);
    const reportedBitDepth = toFiniteNumber(s.bits_per_raw_sample, { allowZero: false });
    const inferredBitDepth = reportedBitDepth === undefined ? inferBitDepthFromPixFmt(pixFmt) : undefined;
    const bitDepth = reportedBitDepth ?? inferredBitDepth;
    const bitDepthSource: MetadataProvenance =
      reportedBitDepth !== undefined
        ? 'reported'
        : inferredBitDepth !== undefined
          ? 'inferred'
          : 'unavailable';

    const colorPrimaries = sanitizeString(s.color_primaries, 64);
    const colorTransfer = sanitizeString(s.color_transfer, 64);
    const colorSpace = sanitizeString(s.color_space, 64);
    const colorRange = sanitizeString(s.color_range, 64);
    const sideDataTypes = Array.isArray(s.side_data_list)
      ? s.side_data_list
          .map((sd) => sanitizeString(sd?.side_data_type, 128))
          .filter((v): v is string => Boolean(v))
      : undefined;

    const codecType = sanitizeString(s.codec_type, 32) ?? 'unknown';
    const hdr =
      codecType === 'video'
        ? analyzeHdrMetadata({
            colorPrimaries,
            colorTransfer,
            colorSpace,
            bitDepth,
            sideDataTypes,
          })
        : undefined;

    const dispositions = parseDispositions(s.disposition);

    return {
      index: typeof s.index === 'number' && Number.isInteger(s.index) && s.index >= 0 ? s.index : idx,
      codecType,
      codecName: sanitizeString(s.codec_name, 64) ?? 'unknown',
      codecLongName: sanitizeString(s.codec_long_name, 160),
      profile: sanitizeString(s.profile, 64),
      width: toFiniteNumber(s.width, { allowZero: false }),
      height: toFiniteNumber(s.height, { allowZero: false }),
      displayAspectRatio: sanitizeString(s.display_aspect_ratio, 32),
      sampleAspectRatio: sanitizeString(s.sample_aspect_ratio, 32),
      pixFmt,
      bitDepth,
      bitDepthSource,
      colorPrimaries,
      colorTransfer,
      colorSpace,
      colorRange,
      hdr,
      rFrameRate: sanitizeString(s.r_frame_rate, 32),
      avgFrameRate: sanitizeString(s.avg_frame_rate, 32),
      fps,
      sampleRate: toFiniteNumber(s.sample_rate, { allowZero: false }),
      channels: toFiniteNumber(s.channels, { allowZero: false }),
      channelLayout: sanitizeString(s.channel_layout, 64),
      bitRate: toFiniteNumber(s.bit_rate, { allowZero: false }),
      durationSec: toFiniteNumber(s.duration, { allowZero: false }),
      language: tags?.language ?? tags?.LANGUAGE,
      title: tags?.title ?? tags?.TITLE,
      isDefault: dispositions.default,
      dispositions,
      sideDataTypes: sideDataTypes && sideDataTypes.length > 0 ? sideDataTypes : undefined,
      tags,
    };
  });

  const videoStreams = streams.filter((s) => s.codecType === 'video');
  const audioStreams = streams.filter((s) => s.codecType === 'audio');
  const subtitleStreams = streams.filter((s) => s.codecType === 'subtitle');

  const chapters: ProbeChapter[] = [];
  for (let i = 0; i < rawChapters.length; i += 1) {
    const ch = rawChapters[i];
    const startSec = toFiniteNumber(ch.start_time, { allowZero: true });
    const endSec = toFiniteNumber(ch.end_time, { allowZero: true });
    if (startSec === undefined || endSec === undefined || endSec < startSec) continue;
    const chTags = sanitizeTags(ch.tags);
    chapters.push({
      id: typeof ch.id === 'number' && Number.isInteger(ch.id) ? ch.id : i,
      startSec,
      endSec,
      title: chTags?.title ?? chTags?.TITLE,
      tags: chTags,
    });
  }

  const reportedDuration = toFiniteNumber(rawFormat.duration, { allowZero: false });
  const streamMaxDuration = streams.reduce<number | undefined>((max, s) => {
    if (s.durationSec === undefined) return max;
    return max === undefined ? s.durationSec : Math.max(max, s.durationSec);
  }, undefined);

  const formatDuration = reportedDuration ?? streamMaxDuration ?? 0;
  const durationSource: MetadataProvenance =
    reportedDuration !== undefined
      ? 'reported'
      : streamMaxDuration !== undefined
        ? 'estimated'
        : 'unavailable';

  const reportedSize = toFiniteNumber(rawFormat.size, { allowZero: true });
  const resolvedFileSize = fileSizeBytes > 0 ? fileSizeBytes : (reportedSize ?? 0);
  const reportedBitRate = toFiniteNumber(rawFormat.bit_rate, { allowZero: false });
  const estimatedBitRate =
    resolvedFileSize > 0 && formatDuration > 0
      ? Math.round((resolvedFileSize * 8) / formatDuration)
      : undefined;

  const bitRateSource: MetadataProvenance =
    reportedBitRate !== undefined
      ? 'reported'
      : estimatedBitRate !== undefined
        ? 'estimated'
        : 'unavailable';

  const format: ProbeFormat = {
    filename: sanitizeString(rawFormat.filename, 512) ?? filePath,
    formatName: sanitizeString(rawFormat.format_name, 128) ?? 'unknown',
    formatLongName: sanitizeString(rawFormat.format_long_name, 256),
    durationSec: formatDuration,
    durationSource,
    sizeBytes: reportedSize ?? fileSizeBytes,
    bitRate: reportedBitRate,
    bitRateSource,
    estimatedBitRate,
    nbStreams: toFiniteNumber(rawFormat.nb_streams, { allowZero: true }) ?? streams.length,
    tags: sanitizeTags(rawFormat.tags),
  };

  const primaryVideoHdr =
    videoStreams.find((v) => v.hdr?.status === 'confirmed')?.hdr ??
    videoStreams.find((v) => v.hdr?.status === 'inferred')?.hdr ??
    videoStreams[0]?.hdr;

  const summary: MediaProbeSummary = {
    hasHdr: primaryVideoHdr?.status === 'confirmed' || primaryVideoHdr?.status === 'inferred',
    hdrStatus: primaryVideoHdr?.status ?? 'unknown',
    hdrFormat: primaryVideoHdr?.format,
    totalVideoStreams: videoStreams.length,
    totalAudioStreams: audioStreams.length,
    totalSubtitleStreams: subtitleStreams.length,
    totalChapters: chapters.length,
  };

  return {
    filePath,
    fileName: selectPathImpl(filePath).basename(filePath),
    fileSizeBytes: resolvedFileSize,
    format,
    streams,
    videoStreams,
    audioStreams,
    subtitleStreams,
    chapters,
    summary,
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
    '-show_chapters',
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
