import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatHistoryCsvReport,
  formatHistoryJsonReport,
  formatHistoryTextReport,
} from '../shared/historyReport';
import { createDefaultOperationConfig } from '../shared/recipes';
import type { ProcessingHistoryEntry, QueueJob } from '../shared/types';
import {
  IpcValidationError,
  validateHistoryEntryId,
  validateHistoryExportFormat,
  validateReorderJobIds,
} from '../electron/security/ipcValidator';

let tempUserDataDir = '';

vi.mock('electron', () => ({
  app: {
    getPath: () => tempUserDataDir,
  },
}));

import {
  clearHistory,
  exportHistoryToFile,
  jobToHistoryEntry,
  loadHistory,
  MAX_HISTORY_ENTRIES,
  recordHistoryEntry,
  removeHistoryEntry,
} from '../electron/historyStore';
import {
  MAX_CONCURRENT_FFPLAY_PREVIEWS,
  PreviewProcessManager,
} from '../electron/ffmpeg/previewManager';

function makeFakePreviewChild(pid: number): EventEmitter & {
  pid: number;
  exitCode: number | null;
  signalCode: NodeJS.Signals | null;
  kill: ReturnType<typeof vi.fn>;
} {
  const emitter = new EventEmitter() as EventEmitter & {
    pid: number;
    exitCode: number | null;
    signalCode: NodeJS.Signals | null;
    kill: ReturnType<typeof vi.fn>;
  };
  emitter.pid = pid;
  emitter.exitCode = null;
  emitter.signalCode = null;
  emitter.kill = vi.fn(() => true);
  return emitter;
}

function makeHistoryEntry(id: string, status: ProcessingHistoryEntry['status'] = 'completed'): ProcessingHistoryEntry {
  return {
    id,
    jobId: `job-${id}`,
    label: `Job ${id}`,
    status,
    createdAt: '2026-12-06T00:00:00.000Z',
    startedAt: '2026-12-06T00:00:01.000Z',
    finishedAt: '2026-12-06T00:00:05.000Z',
    inputPath: 'C:\\Media\\input.mp4',
    outputPath: 'C:\\Media\\output.mp4',
    recipeId: 'h264-compat',
    videoCodec: 'libx264',
    audioCodec: 'aac',
    outputContainer: 'mp4',
    durationSec: 4,
    outputDurationSec: 10,
    inputSizeBytes: 2048,
    outputSizeBytes: 1024,
    targetSizeBytes: 1500,
    targetAchieved: true,
  };
}

describe('historyStore & shared/historyReport', () => {
  let exportDir = '';

  beforeEach(() => {
    tempUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-history-userdata-'));
    exportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-history-export-'));
  });

  afterEach(() => {
    fs.rmSync(tempUserDataDir, { recursive: true, force: true });
    fs.rmSync(exportDir, { recursive: true, force: true });
  });

  it('records, bounds, removes, clears, and exports JSON/TXT/CSV history reports', () => {
    const config = createDefaultOperationConfig('C:\\Media\\clip.mkv', false);
    const job: QueueJob = {
      id: 'job-100',
      createdAt: '2026-12-06T00:00:00.000Z',
      startedAt: '2026-12-06T00:00:01.000Z',
      finishedAt: '2026-12-06T00:00:06.000Z',
      label: 'clip.mkv -> clip_forge.mp4',
      inputPath: 'C:\\Media\\clip.mkv',
      outputPath: 'C:\\Media\\clip_forge.mp4',
      config,
      args: ['-n'],
      commandLine: 'ffmpeg -n',
      status: 'completed',
      progress: null,
      logs: [],
      verification: {
        verified: true,
        outputExists: true,
        inputSizeBytes: 5000,
        outputSizeBytes: 2500,
        outputDurationSec: 12.5,
        targetSizeBytes: 3000,
        targetAchieved: true,
      },
    };

    const entry = jobToHistoryEntry(job);
    expect(entry).not.toBeNull();
    expect(entry?.durationSec).toBe(5);
    expect(entry?.targetAchieved).toBe(true);

    recordHistoryEntry(entry!);
    recordHistoryEntry(makeHistoryEntry('extra-1', 'failed'));

    const loaded = loadHistory();
    expect(loaded).toHaveLength(2);
    expect(loaded[0].id).toBe('extra-1');

    const jsonPath = path.join(exportDir, 'report.json');
    const txtPath = path.join(exportDir, 'report.txt');
    const csvPath = path.join(exportDir, 'report.csv');

    expect(exportHistoryToFile(jsonPath, 'json')).toBe(2);
    expect(exportHistoryToFile(txtPath, 'txt')).toBe(2);
    expect(exportHistoryToFile(csvPath, 'csv')).toBe(2);

    const parsedJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as {
      schemaVersion: number;
      count: number;
      entries: ProcessingHistoryEntry[];
    };
    expect(parsedJson.schemaVersion).toBe(1);
    expect(parsedJson.count).toBe(2);

    const txtContent = fs.readFileSync(txtPath, 'utf8');
    expect(txtContent).toContain('MediaForge Studio - Processing History Report');
    expect(txtContent).toContain('Total Entries: 2');

    const csvContent = fs.readFileSync(csvPath, 'utf8');
    expect(csvContent.split('\n')).toHaveLength(3);
    expect(csvContent).toContain('clip_forge.mp4');

    expect(removeHistoryEntry('extra-1')).toBe(true);
    expect(loadHistory()).toHaveLength(1);

    clearHistory();
    expect(loadHistory()).toEqual([]);
  });

  it('enforces MAX_HISTORY_ENTRIES bound and handles report formatters cleanly', () => {
    const seeded = Array.from({ length: MAX_HISTORY_ENTRIES + 5 }, (_, i) =>
      makeHistoryEntry(`e-${i}`)
    );
    fs.writeFileSync(
      path.join(tempUserDataDir, 'history.json'),
      JSON.stringify({ schemaVersion: 1, entries: seeded }),
      'utf8'
    );
    expect(loadHistory()).toHaveLength(MAX_HISTORY_ENTRIES);

    const afterRecord = recordHistoryEntry(makeHistoryEntry('newest-entry'));
    expect(afterRecord).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(afterRecord[0].id).toBe('newest-entry');

    const emptyText = formatHistoryTextReport([], '2026-12-06T00:00:00.000Z');
    expect(emptyText).toContain('No processing history entries recorded.');
    expect(formatHistoryCsvReport([])).toContain('id,jobId,status');
    expect(JSON.parse(formatHistoryJsonReport([], '2026-12-06T00:00:00.000Z')).count).toBe(0);
  });
});

describe('PreviewProcessManager (F-009 FFplay tracking & concurrency)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('tracks active processes, enforces concurrency limit, cleans up on exit, and shuts down cleanly', async () => {
    const children: Array<ReturnType<typeof makeFakePreviewChild>> = [];
    let nextPid = 1000;
    const manager = new PreviewProcessManager({
      maxConcurrent: MAX_CONCURRENT_FFPLAY_PREVIEWS,
      spawnFn: () => {
        const child = makeFakePreviewChild(nextPid++);
        children.push(child);
        return child as unknown as ChildProcess;
      },
    });

    const r1 = await manager.launch('ffplay', 'C:\\Media\\1.mp4');
    const r2 = await manager.launch('ffplay', 'C:\\Media\\2.mp4');
    expect(r1.launched).toBe(true);
    expect(r2.launched).toBe(true);
    expect(manager.getActiveCount()).toBe(2);

    // 3rd concurrent preview is rejected cleanly
    const r3 = await manager.launch('ffplay', 'C:\\Media\\3.mp4');
    expect(r3.launched).toBe(false);
    expect(r3.error).toContain('Preview limit reached');
    expect(r3.activeCount).toBe(2);
    expect(r3.limit).toBe(2);

    // Exiting one frees a slot
    children[0].exitCode = 0;
    children[0].emit('exit', 0, null);
    expect(manager.getActiveCount()).toBe(1);

    const r4 = await manager.launch('ffplay', 'C:\\Media\\4.mp4');
    expect(r4.launched).toBe(true);
    expect(manager.getActiveCount()).toBe(2);

    // shutdownAll sends SIGTERM and falls back to SIGKILL if process does not exit
    vi.useFakeTimers();
    const shutdownPromise = manager.shutdownAll(500);
    expect(children[1].kill).toHaveBeenCalledWith('SIGTERM');
    expect(children[2].kill).toHaveBeenCalledWith('SIGTERM');

    vi.advanceTimersByTime(500);
    await shutdownPromise;

    expect(children[1].kill).toHaveBeenCalledWith('SIGKILL');
    expect(children[2].kill).toHaveBeenCalledWith('SIGKILL');
    expect(manager.getActiveCount()).toBe(0);
  });
});

describe('IPC validators for R10-C channels', () => {
  it('validates queue:reorder, history:remove, and history:export payloads', () => {
    expect(validateReorderJobIds(['job-1', 'job-2'])).toEqual(['job-1', 'job-2']);
    expect(() => validateReorderJobIds('not-an-array')).toThrowError(IpcValidationError);
    expect(() => validateReorderJobIds([''])).toThrowError(IpcValidationError);

    expect(validateHistoryEntryId('entry-123')).toBe('entry-123');
    expect(() => validateHistoryEntryId('')).toThrowError(IpcValidationError);

    expect(validateHistoryExportFormat(undefined)).toBe('json');
    expect(validateHistoryExportFormat('txt')).toBe('txt');
    expect(validateHistoryExportFormat('csv')).toBe('csv');
    expect(() => validateHistoryExportFormat('xml')).toThrowError(IpcValidationError);
  });
});
