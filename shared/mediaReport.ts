import type {
  HdrInfo,
  MediaProbeResult,
  MetadataProvenance,
  ProbeStream,
  StreamDispositions,
} from './types';

function formatBytesHuman(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return 'Unavailable';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** idx;
  return `${value.toFixed(idx === 0 ? 0 : 2)} ${units[idx]} (${bytes.toLocaleString('en-US')} B)`;
}

function formatDurationHuman(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return 'Unavailable';
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = (seconds % 60).toFixed(3);
  const paddedS = Number(s) < 10 ? `0${s}` : s;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${paddedS} (${seconds.toFixed(3)}s)`;
}

function formatBitrateHuman(bps: number | undefined, source?: MetadataProvenance): string {
  if (bps === undefined || !Number.isFinite(bps) || bps <= 0) {
    return 'Unavailable';
  }
  const kbps = bps / 1000;
  const formatted =
    kbps >= 1000 ? `${(kbps / 1000).toFixed(2)} Mbps` : `${Math.round(kbps)} kbps`;
  return source && source !== 'unavailable' ? `${formatted} (${source})` : formatted;
}

function formatDispositions(disp?: StreamDispositions): string {
  if (!disp) return 'None';
  const active: string[] = [];
  if (disp.default) active.push('default');
  if (disp.forced) active.push('forced');
  if (disp.hearingImpaired) active.push('hearing_impaired');
  if (disp.visualImpaired) active.push('visual_impaired');
  if (disp.captions) active.push('captions');
  if (disp.dub) active.push('dub');
  if (disp.original) active.push('original');
  if (disp.comment) active.push('comment');
  if (disp.attachedPic) active.push('attached_pic');
  return active.length > 0 ? active.join(', ') : 'None';
}

function formatHdrLine(hdr?: HdrInfo): string {
  if (!hdr) return 'Unknown';
  const label = hdr.format ? `${hdr.status.toUpperCase()} (${hdr.format})` : hdr.status.toUpperCase();
  return hdr.reasons.length > 0 ? `${label} — ${hdr.reasons.join('; ')}` : label;
}

function formatVideoStream(stream: ProbeStream, idx: number): string[] {
  const lines: string[] = [];
  lines.push(`  Video #${idx + 1} (Stream #${stream.index})`);
  lines.push(`    Codec: ${stream.codecName}${stream.codecLongName ? ` (${stream.codecLongName})` : ''}`);
  lines.push(`    Profile: ${stream.profile ?? 'Unavailable'}`);
  lines.push(
    `    Resolution: ${
      stream.width && stream.height ? `${stream.width}x${stream.height}` : 'Unavailable'
    }`
  );
  lines.push(
    `    Aspect Ratio: DAR=${stream.displayAspectRatio ?? 'Unavailable'}, SAR=${stream.sampleAspectRatio ?? 'Unavailable'}`
  );
  lines.push(
    `    Frame Rate: ${
      stream.fps !== undefined ? `${stream.fps} fps` : 'Unavailable'
    }${stream.avgFrameRate ? ` (avg=${stream.avgFrameRate}, r=${stream.rFrameRate ?? 'n/a'})` : ''}`
  );
  lines.push(`    Pixel Format: ${stream.pixFmt ?? 'Unavailable'}`);
  lines.push(
    `    Bit Depth: ${
      stream.bitDepth !== undefined
        ? `${stream.bitDepth}-bit${stream.bitDepthSource ? ` (${stream.bitDepthSource})` : ''}`
        : 'Unavailable'
    }`
  );
  lines.push(
    `    Color: primaries=${stream.colorPrimaries ?? 'Unavailable'}, transfer=${stream.colorTransfer ?? 'Unavailable'}, space=${stream.colorSpace ?? 'Unavailable'}, range=${stream.colorRange ?? 'Unavailable'}`
  );
  lines.push(`    HDR: ${formatHdrLine(stream.hdr)}`);
  lines.push(`    Bitrate: ${formatBitrateHuman(stream.bitRate)}`);
  lines.push(`    Dispositions: ${formatDispositions(stream.dispositions)}`);
  return lines;
}

function formatAudioStream(stream: ProbeStream, idx: number): string[] {
  return [
    `  Audio #${idx + 1} (Stream #${stream.index})`,
    `    Codec: ${stream.codecName}${stream.codecLongName ? ` (${stream.codecLongName})` : ''}`,
    `    Profile: ${stream.profile ?? 'Unavailable'}`,
    `    Bitrate: ${formatBitrateHuman(stream.bitRate)}`,
    `    Sample Rate: ${stream.sampleRate ? `${stream.sampleRate} Hz` : 'Unavailable'}`,
    `    Channels: ${stream.channels ?? 'Unavailable'}${stream.channelLayout ? ` (${stream.channelLayout})` : ''}`,
    `    Language: ${stream.language ?? 'Unavailable'}`,
    `    Title: ${stream.title ?? 'Unavailable'}`,
    `    Dispositions: ${formatDispositions(stream.dispositions)}`,
  ];
}

function formatSubtitleStream(stream: ProbeStream, idx: number): string[] {
  return [
    `  Subtitle #${idx + 1} (Stream #${stream.index})`,
    `    Codec: ${stream.codecName}${stream.codecLongName ? ` (${stream.codecLongName})` : ''}`,
    `    Language: ${stream.language ?? 'Unavailable'}`,
    `    Title: ${stream.title ?? 'Unavailable'}`,
    `    Dispositions: ${formatDispositions(stream.dispositions)}`,
  ];
}

export function formatMediaProbeJsonReport(probe: MediaProbeResult): string {
  const payload = {
    reportVersion: 1,
    exportedAt: new Date().toISOString(),
    fileName: probe.fileName,
    filePath: probe.filePath,
    fileSizeBytes: probe.fileSizeBytes,
    probedAt: probe.probedAt,
    summary: probe.summary ?? null,
    format: probe.format,
    videoStreams: probe.videoStreams,
    audioStreams: probe.audioStreams,
    subtitleStreams: probe.subtitleStreams,
    chapters: probe.chapters ?? [],
  };
  return JSON.stringify(payload, null, 2);
}

export function formatMediaProbeTextReport(probe: MediaProbeResult): string {
  const lines: string[] = [
    'MEDIAFORGE STUDIO - MEDIA INSPECTION REPORT',
    '===========================================',
    `File Name: ${probe.fileName}`,
    `File Path: ${probe.filePath}`,
    `Probed At: ${probe.probedAt}`,
    '',
    'CONTAINER & FILE',
    '----------------',
    `  Format: ${probe.format.formatName}${probe.format.formatLongName ? ` (${probe.format.formatLongName})` : ''}`,
    `  Duration: ${formatDurationHuman(probe.format.durationSec)}${
      probe.format.durationSource ? ` [${probe.format.durationSource}]` : ''
    }`,
    `  File Size: ${formatBytesHuman(probe.fileSizeBytes)}`,
    `  Overall Bitrate: ${
      probe.format.bitRate !== undefined
        ? formatBitrateHuman(probe.format.bitRate, probe.format.bitRateSource ?? 'reported')
        : probe.format.estimatedBitRate !== undefined
          ? formatBitrateHuman(probe.format.estimatedBitRate, 'estimated')
          : 'Unavailable'
    }`,
    `  Stream Count: ${probe.format.nbStreams}`,
  ];

  if (probe.summary) {
    lines.push(
      `  HDR Summary: ${probe.summary.hasHdr ? `${probe.summary.hdrStatus.toUpperCase()}${probe.summary.hdrFormat ? ` (${probe.summary.hdrFormat})` : ''}` : probe.summary.hdrStatus.toUpperCase()}`
    );
  }

  lines.push('', `VIDEO STREAMS (${probe.videoStreams.length})`, '-----------------');
  if (probe.videoStreams.length === 0) {
    lines.push('  None');
  } else {
    probe.videoStreams.forEach((s, idx) => lines.push(...formatVideoStream(s, idx)));
  }

  lines.push('', `AUDIO STREAMS (${probe.audioStreams.length})`, '-----------------');
  if (probe.audioStreams.length === 0) {
    lines.push('  None');
  } else {
    probe.audioStreams.forEach((s, idx) => lines.push(...formatAudioStream(s, idx)));
  }

  lines.push('', `SUBTITLE STREAMS (${probe.subtitleStreams.length})`, '--------------------');
  if (probe.subtitleStreams.length === 0) {
    lines.push('  None');
  } else {
    probe.subtitleStreams.forEach((s, idx) => lines.push(...formatSubtitleStream(s, idx)));
  }

  const chapters = probe.chapters ?? [];
  lines.push('', `CHAPTERS (${chapters.length})`, '------------');
  if (chapters.length === 0) {
    lines.push('  None');
  } else {
    chapters.forEach((ch, idx) => {
      lines.push(
        `  Chapter #${idx + 1}: ${ch.startSec.toFixed(3)}s -> ${ch.endSec.toFixed(3)}s${
          ch.title ? ` | ${ch.title}` : ''
        }`
      );
    });
  }

  const formatTags = probe.format.tags ? Object.entries(probe.format.tags) : [];
  lines.push('', `CONTAINER METADATA TAGS (${formatTags.length})`, '---------------------------');
  if (formatTags.length === 0) {
    lines.push('  None');
  } else {
    for (const [k, v] of formatTags) {
      lines.push(`  ${k}: ${v}`);
    }
  }

  return lines.join('\n');
}
