import type { ProcessingHistoryEntry } from './types';

function formatBytesHuman(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return 'Unavailable';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** idx;
  return `${value.toFixed(idx === 0 ? 0 : 2)} ${units[idx]} (${bytes.toLocaleString('en-US')} B)`;
}

function formatDurationHuman(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return 'Unavailable';
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = (seconds % 60).toFixed(2);
  const paddedS = Number(s) < 10 ? `0${s}` : s;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${paddedS} (${seconds.toFixed(2)}s)`;
}

function escapeCsvCell(value: unknown): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Formats processing history entries as a versioned JSON report.
 */
export function formatHistoryJsonReport(
  entries: ProcessingHistoryEntry[],
  exportedAt: string = new Date().toISOString()
): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt,
      count: entries.length,
      entries,
    },
    null,
    2
  );
}

/**
 * Formats processing history entries as a human-readable plain-text report.
 */
export function formatHistoryTextReport(
  entries: ProcessingHistoryEntry[],
  exportedAt: string = new Date().toISOString()
): string {
  const counts = {
    completed: 0,
    failed: 0,
    cancelled: 0,
    interrupted: 0,
  };
  for (const entry of entries) {
    counts[entry.status] += 1;
  }

  const lines: string[] = [
    'MediaForge Studio - Processing History Report',
    `Exported At: ${exportedAt}`,
    `Total Entries: ${entries.length} (completed=${counts.completed}, failed=${counts.failed}, cancelled=${counts.cancelled}, interrupted=${counts.interrupted})`,
    '',
  ];

  if (entries.length === 0) {
    lines.push('No processing history entries recorded.');
    return lines.join('\n');
  }

  entries.forEach((entry, index) => {
    lines.push(`--- Entry #${index + 1} [${entry.status.toUpperCase()}] ---`);
    lines.push(`Label: ${entry.label}`);
    lines.push(`Job ID: ${entry.jobId} | Entry ID: ${entry.id}`);
    lines.push(`Created: ${entry.createdAt}`);
    if (entry.startedAt) {
      lines.push(`Started: ${entry.startedAt}`);
    }
    lines.push(`Finished: ${entry.finishedAt}`);
    lines.push(`Input: ${entry.inputPath}`);
    lines.push(`Output: ${entry.outputPath}`);
    lines.push(
      `Profile: recipe=${entry.recipeId ?? 'custom'}, video=${entry.videoCodec}, audio=${entry.audioCodec}, container=${entry.outputContainer ?? 'auto'}`
    );
    if (entry.durationSec !== undefined) {
      lines.push(`Processing Duration: ${formatDurationHuman(entry.durationSec)}`);
    }
    if (entry.outputDurationSec !== undefined) {
      lines.push(`Output Media Duration: ${formatDurationHuman(entry.outputDurationSec)}`);
    }
    if (entry.inputSizeBytes !== undefined) {
      lines.push(`Input Size: ${formatBytesHuman(entry.inputSizeBytes)}`);
    }
    if (entry.outputSizeBytes !== undefined) {
      lines.push(`Output Size: ${formatBytesHuman(entry.outputSizeBytes)}`);
    }
    if (entry.targetSizeBytes !== undefined) {
      const targetLabel =
        entry.targetAchieved === true
          ? 'ACHIEVED'
          : entry.targetAchieved === false
            ? 'MISSED'
            : 'UNKNOWN';
      lines.push(
        `Target Size: ${formatBytesHuman(entry.targetSizeBytes)} (${targetLabel})`
      );
    }
    if (entry.errorMessage) {
      lines.push(`Error: ${entry.errorMessage}`);
    }
    lines.push('');
  });

  return lines.join('\n');
}

/**
 * Formats processing history entries as an RFC-4180 CSV report.
 */
export function formatHistoryCsvReport(entries: ProcessingHistoryEntry[]): string {
  const headers = [
    'id',
    'jobId',
    'status',
    'label',
    'createdAt',
    'startedAt',
    'finishedAt',
    'inputPath',
    'outputPath',
    'recipeId',
    'videoCodec',
    'audioCodec',
    'outputContainer',
    'durationSec',
    'outputDurationSec',
    'inputSizeBytes',
    'outputSizeBytes',
    'targetSizeBytes',
    'targetAchieved',
    'errorMessage',
  ];

  const rows = [headers.join(',')];
  for (const entry of entries) {
    rows.push(
      [
        entry.id,
        entry.jobId,
        entry.status,
        entry.label,
        entry.createdAt,
        entry.startedAt,
        entry.finishedAt,
        entry.inputPath,
        entry.outputPath,
        entry.recipeId,
        entry.videoCodec,
        entry.audioCodec,
        entry.outputContainer,
        entry.durationSec,
        entry.outputDurationSec,
        entry.inputSizeBytes,
        entry.outputSizeBytes,
        entry.targetSizeBytes,
        entry.targetAchieved,
        entry.errorMessage,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}
