import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  protocol,
  session,
  shell,
  type IpcMainInvokeEvent,
  type WebContents,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type {
  AppSettings,
  BenchmarkEncodersResult,
  BuiltCommand,
  CustomPreset,
  FfmpegEnvironment,
  FileDialogFilter,
  HistoryExportFormat,
  HistoryExportResult,
  KnowledgeArticle,
  KnowledgeArticleSummary,
  KnowledgeSearchResult,
  OperationConfig,
  PresetExportResult,
  PresetImportResult,
  PreviewMediaRegistration,
  PreviewThumbnailItem,
  PreviewWaveformResult,
  ProcessingHistoryEntry,
  QualityAnalysisRequest,
  QualityAnalysisResult,
  QueueJob,
  SavePresetInput,
  ShellSyntax,
  WatchFolderRule,
  WatchFolderStatus,
  WatchScanResult,
  WorkflowDefinition,
  WorkflowExportResult,
  WorkflowImportResult,
} from '../shared/types';
import { STARTER_RECIPES, applyRecipeToConfig, createDefaultOperationConfig } from '../shared/recipes';
import { createStarterWorkflows } from '../shared/workflows';
import { buildFfmpegCommand } from './ffmpeg/commandBuilder';
import { benchmarkEncoders, detectFfmpegEnvironment } from './ffmpeg/detector';
import { PreviewProcessManager } from './ffmpeg/previewManager';
import {
  MAX_THUMBNAIL_COUNT,
  MAX_WAVEFORM_BUCKETS,
  extractAudioWaveformPeaks,
  extractTimelineThumbnails,
} from './ffmpeg/previewAssets';
import { analyzeQuality } from './ffmpeg/qualityAnalyzer';
import { probeFile } from './ffmpeg/prober';
import { JobQueueManager } from './ffmpeg/runner';
import {
  clearHistory,
  exportHistoryToFile,
  jobToHistoryEntry,
  loadHistory,
  recordHistoryEntry,
  removeHistoryEntry,
} from './historyStore';
import {
  deletePreset,
  exportPresetsToFile,
  importPresetsFromFile,
  loadPresets,
  savePreset,
} from './presets';
import { loadPersistedQueue, savePersistedQueue } from './queueStore';
import {
  deleteWatchRule,
  loadWatchRules,
  saveWatchRule,
} from './store/watchStore';
import {
  deleteWorkflow,
  exportWorkflowToFile,
  importWorkflowFromFile,
  loadWorkflows,
  saveWorkflow,
} from './store/workflowStore';
import { WatchFolderManager } from './ffmpeg/watchManager';
import {
  getKnowledgeArticle,
  loadKnowledgeIndex,
  searchKnowledge,
} from './knowledge/toolkitIndex';
import { validateLocalInputFile } from './security/pathSafety';
import {
  MediaTokenRegistry,
  getMediaMimeType,
  parseByteRange,
} from './security/mediaProtocol';
import {
  assertAuthorizedSender,
  BENCHMARKABLE_VIDEO_ENCODERS,
  isAuthorizedSenderFrame,
  sanitizeIpcError,
  validateBenchmarkEncodersInput,
  validateBuildCommandOptions,
  validateEnqueueItems,
  validateHistoryEntryId,
  validateHistoryExportFormat,
  validateJobId,
  validateMediaFilePath,
  validateOpenFilesOptions,
  validateOpenPathInFolder,
  validateOperationConfig,
  validatePresetId,
  validatePresetIdList,
  validateQualityAnalysisInput,
  validateReorderJobIds,
  validateSaveFileDefaultPath,
  validateSavePresetPayload,
  validateSettingsPatch,
  validateWatchFolderId,
  validateWatchFolderRuleInput,
  validateKnowledgeArticleId,
  validateKnowledgeSearchQuery,
  validateWorkflowDefinition,
  validateWorkflowId,
  type SenderValidationOptions,
} from './security/ipcValidator';
import { loadSettings, saveSettings } from './settings';

let mainWindow: BrowserWindow | null = null;
let cachedEnv: FfmpegEnvironment | null = null;

function parseArgValue(prefix: string): string | null {
  for (const arg of process.argv) {
    if (arg.startsWith(prefix)) {
      return arg.slice(prefix.length);
    }
  }
  return null;
}

const e2eVerifyReportPath = parseArgValue('--e2e-verify=');
const e2eMediaPath = parseArgValue('--e2e-media=');
const e2eSrtPath = parseArgValue('--e2e-srt=');
const isE2eMode = Boolean(e2eVerifyReportPath);

async function getEnvironment(
  overrideSettings?: Partial<AppSettings>,
  forceRefresh = false
): Promise<FfmpegEnvironment> {
  if (overrideSettings) {
    const merged = { ...loadSettings(), ...overrideSettings };
    // Preview detection for draft/override settings must NOT mutate effective cachedEnv.
    return detectFfmpegEnvironment(merged);
  }
  if (!cachedEnv || forceRefresh) {
    cachedEnv = await detectFfmpegEnvironment(loadSettings());
  }
  return cachedEnv;
}

function broadcast(channel: string, payload: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

const previewManager = new PreviewProcessManager();
const mediaTokenRegistry = new MediaTokenRegistry();

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'mediaforge-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
    },
  },
]);

const queueManager = new JobQueueManager({
  getEnvironment: () => getEnvironment(),
  getSettings: () => loadSettings(),
  onQueueUpdated: (jobs) => broadcast('queue:updated', jobs),
  onJobProgress: (progress) => broadcast('queue:job-progress', progress),
  onJobLog: (payload) => broadcast('queue:job-log', payload),
  persistQueue: (jobs) => {
    if (!isE2eMode) {
      savePersistedQueue(jobs);
    }
  },
  onJobTerminal: (job) => {
    if (!isE2eMode) {
      const entry = jobToHistoryEntry(job);
      if (entry) {
        recordHistoryEntry(entry);
      }
    }
  },
});

const watchManager = new WatchFolderManager({
  queueManager: {
    enqueue: (items) => queueManager.enqueue(items),
    startQueue: () => queueManager.startQueue(),
  },
  getWorkflowById: (workflowId: string) => {
    const saved = loadWorkflows().find((w) => w.id === workflowId);
    if (saved) return saved;
    return createStarterWorkflows().find((w) => w.id === workflowId);
  },
});

function getSenderValidationOptions(): SenderValidationOptions {
  return {
    devServerUrl: process.env.VITE_DEV_SERVER_URL,
    appHtmlPath: path.join(__dirname, '../dist/index.html'),
  };
}

function buildContentSecurityPolicy(devServerUrl?: string): string {
  if (devServerUrl) {
    let devOrigin = 'http://localhost:5173';
    let wsOrigin = 'ws://localhost:5173';
    try {
      const parsed = new URL(devServerUrl);
      devOrigin = parsed.origin;
      const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      wsOrigin = `${wsProtocol}//${parsed.host}`;
    } catch {
      // Fallback to default Vite dev origin
    }
    return [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${devOrigin}`,
      `style-src 'self' 'unsafe-inline' ${devOrigin}`,
      `img-src 'self' data: blob: ${devOrigin}`,
      `font-src 'self' data: ${devOrigin}`,
      `media-src 'self' mediaforge-media: ${devOrigin}`,
      `connect-src 'self' ${devOrigin} ${wsOrigin}`,
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "form-action 'none'",
    ].join('; ');
  }

  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' mediaforge-media:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'none'",
  ].join('; ');
}

function configureSessionSecurity(): void {
  const defaultSession = session.defaultSession;

  defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });

  defaultSession.setPermissionCheckHandler(() => false);

  const csp = buildContentSecurityPolicy(process.env.VITE_DEV_SERVER_URL);
  defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders: Record<string, string | string[]> = {};
    for (const [key, value] of Object.entries(details.responseHeaders ?? {})) {
      if (key.toLowerCase() !== 'content-security-policy') {
        responseHeaders[key] = value;
      }
    }
    responseHeaders['Content-Security-Policy'] = [csp];
    callback({ responseHeaders });
  });
}

function hardenWebContents(contents: WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));

  contents.on('will-navigate', (event, navigationUrl) => {
    if (!isAuthorizedSenderFrame(navigationUrl, getSenderValidationOptions())) {
      event.preventDefault();
    }
  });

  contents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
}

function createMainWindow(): BrowserWindow {
  const preloadPath = path.join(__dirname, 'preload.cjs');
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    show: !isE2eMode,
    backgroundColor: '#0d1117',
    title: 'MediaForge Studio',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  hardenWebContents(win.webContents);

  if (process.env.VITE_DEV_SERVER_URL) {
    void win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void win.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  return win;
}

function registerSecureHandler<TArgs extends unknown[], TResult>(
  channel: string,
  handler: (event: IpcMainInvokeEvent, ...args: TArgs) => Promise<TResult> | TResult
): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      assertAuthorizedSender(event.senderFrame, getSenderValidationOptions());
      return await handler(event, ...(args as TArgs));
    } catch (err) {
      throw sanitizeIpcError(err);
    }
  });
}

function registerIpcHandlers(): void {
  registerSecureHandler('app:get-settings', () => {
    return loadSettings();
  });

  registerSecureHandler('app:save-settings', async (_event, patch: Partial<AppSettings>) => {
    const validatedPatch = validateSettingsPatch(patch);
    const updated = saveSettings(validatedPatch);
    queueManager.setConcurrency({
      maxConcurrency: updated.maxConcurrency,
      maxHardwareConcurrency: updated.maxHardwareConcurrency,
    });
    cachedEnv = await detectFfmpegEnvironment(updated);
    return updated;
  });

  registerSecureHandler(
    'dialog:open-files',
    async (
      _event,
      options?: { multiple?: boolean; filters?: FileDialogFilter[] }
    ): Promise<string[]> => {
      const validatedOptions = validateOpenFilesOptions(options);
      const properties: Array<'openFile' | 'multiSelections'> = ['openFile'];
      if (validatedOptions?.multiple) {
        properties.push('multiSelections');
      }
      const result = await dialog.showOpenDialog(mainWindow ?? undefined!, {
        properties,
        filters: validatedOptions?.filters,
      });
      return result.canceled ? [] : result.filePaths;
    }
  );

  registerSecureHandler('dialog:open-directory', async (): Promise<string | null> => {
    const result = await dialog.showOpenDialog(mainWindow ?? undefined!, {
      properties: ['openDirectory', 'createDirectory'],
    });
    return result.canceled || result.filePaths.length === 0
      ? null
      : result.filePaths[0];
  });

  registerSecureHandler(
    'dialog:save-file',
    async (_event, defaultPath?: string): Promise<string | null> => {
      const validatedDefaultPath = validateSaveFileDefaultPath(defaultPath);
      const result = await dialog.showSaveDialog(mainWindow ?? undefined!, {
        defaultPath: validatedDefaultPath,
      });
      return result.canceled ? null : result.filePath ?? null;
    }
  );

  registerSecureHandler(
    'ffmpeg:detect',
    async (_event, overrideSettings?: Partial<AppSettings>): Promise<FfmpegEnvironment> => {
      const validatedOverride =
        overrideSettings !== undefined ? validateSettingsPatch(overrideSettings) : undefined;
      return getEnvironment(validatedOverride, true);
    }
  );

  registerSecureHandler(
    'ffmpeg:benchmark-encoders',
    async (_event, encoders?: string[]): Promise<BenchmarkEncodersResult> => {
      const validatedEncoders = validateBenchmarkEncodersInput(encoders);
      const env = await getEnvironment();
      if (!env.ffmpeg.available || !env.ffmpeg.path) {
        throw new Error(
          env.ffmpeg.error ?? 'ffmpeg executable is not available. Check Settings.'
        );
      }
      const detectedVideoEncoders = env.encoders
        .filter((e) => e.type === 'video' && BENCHMARKABLE_VIDEO_ENCODERS.has(e.name))
        .map((e) => e.name);
      const targets =
        validatedEncoders && validatedEncoders.length > 0
          ? validatedEncoders
          : detectedVideoEncoders.length > 0
          ? detectedVideoEncoders
          : ['libx264', 'h264_nvenc', 'h264_qsv', 'h264_amf'];
      return benchmarkEncoders(env.ffmpeg.path, targets, env.encoders);
    }
  );

  registerSecureHandler(
    'ffmpeg:analyze-quality',
    async (_event, request: QualityAnalysisRequest): Promise<QualityAnalysisResult> => {
      const validated = validateQualityAnalysisInput(request);
      const env = await getEnvironment();
      if (!env.ffmpeg.available || !env.ffmpeg.path) {
        throw new Error(
          env.ffmpeg.error ?? 'ffmpeg executable is not available. Check Settings.'
        );
      }
      return analyzeQuality(env.ffmpeg.path, validated);
    }
  );

  registerSecureHandler('ffmpeg:probe', async (_event, filePath: string) => {
    const validatedPath = validateMediaFilePath(filePath);
    const env = await getEnvironment();
    if (!env.ffprobe.available || !env.ffprobe.path) {
      throw new Error(
        env.ffprobe.error ?? 'ffprobe executable is not available. Check Settings.'
      );
    }
    return probeFile(env.ffprobe.path, validatedPath);
  });

  registerSecureHandler(
    'preview:register-media',
    (_event, filePath: string): PreviewMediaRegistration => {
      const validatedPath = validateMediaFilePath(filePath);
      const inputCheck = validateLocalInputFile(validatedPath);
      if (!inputCheck.valid) {
        throw new Error(inputCheck.error);
      }
      const token = mediaTokenRegistry.register(inputCheck.canonicalPath);
      return {
        url: `mediaforge-media://local/${token}`,
        mimeType: getMediaMimeType(inputCheck.canonicalPath),
        sizeBytes: inputCheck.fileSizeBytes ?? 0,
      };
    }
  );

  registerSecureHandler(
    'preview:waveform',
    async (_event, filePath: string, bucketCount?: number): Promise<PreviewWaveformResult> => {
      const validatedPath = validateMediaFilePath(filePath);
      const env = await getEnvironment();
      if (!env.ffmpeg.available || !env.ffmpeg.path) {
        return { peaks: [] };
      }
      const safeBuckets =
        typeof bucketCount === 'number' && Number.isFinite(bucketCount)
          ? Math.max(8, Math.min(MAX_WAVEFORM_BUCKETS, Math.floor(bucketCount)))
          : 120;
      const peaks = await extractAudioWaveformPeaks(env.ffmpeg.path, validatedPath, safeBuckets);
      return { peaks };
    }
  );

  registerSecureHandler(
    'preview:thumbnails',
    async (
      _event,
      filePath: string,
      durationSec: number,
      count?: number
    ): Promise<PreviewThumbnailItem[]> => {
      const validatedPath = validateMediaFilePath(filePath);
      if (typeof durationSec !== 'number' || !Number.isFinite(durationSec) || durationSec <= 0) {
        return [];
      }
      const env = await getEnvironment();
      if (!env.ffmpeg.available || !env.ffmpeg.path) {
        return [];
      }
      const safeCount =
        typeof count === 'number' && Number.isFinite(count)
          ? Math.max(1, Math.min(MAX_THUMBNAIL_COUNT, Math.floor(count)))
          : 8;
      return extractTimelineThumbnails(env.ffmpeg.path, validatedPath, durationSec, safeCount);
    }
  );

  registerSecureHandler(
    'ffmpeg:preview-ffplay',
    async (
      _event,
      filePath: string
    ): Promise<{
      launched: boolean;
      pid?: number;
      error?: string;
      activeCount?: number;
      limit?: number;
    }> => {
      const validatedPath = validateMediaFilePath(filePath);
      const inputCheck = validateLocalInputFile(validatedPath);
      if (!inputCheck.valid) {
        return { launched: false, error: inputCheck.error };
      }
      const safeInputPath = inputCheck.resolvedPath;

      const env = await getEnvironment();
      if (!env.ffplay.available || !env.ffplay.path) {
        return {
          launched: false,
          error: env.ffplay.error ?? 'ffplay executable is not available.',
        };
      }

      return previewManager.launch(env.ffplay.path, safeInputPath);
    }
  );

  registerSecureHandler(
    'ffmpeg:build-command',
    async (
      _event,
      config: OperationConfig,
      options?: { shellSyntax?: ShellSyntax; existingFilesCheck?: boolean }
    ): Promise<BuiltCommand> => {
      const validatedConfig = validateOperationConfig(config, { allowEmptyInput: true });
      const validatedOptions = validateBuildCommandOptions(options);
      const settings = loadSettings();
      const env = await getEnvironment();
      const checkExists = validatedOptions?.existingFilesCheck !== false;

      return buildFfmpegCommand(validatedConfig, {
        ffmpegExecutable: env.ffmpeg.path ?? 'ffmpeg',
        shellSyntax: validatedOptions?.shellSyntax ?? settings.shellSyntax,
        defaultOutputDir: settings.defaultOutputDir,
        defaultOutputSuffix: settings.defaultOutputSuffix,
        fileExists: checkExists ? (candidate) => fs.existsSync(candidate) : undefined,
      });
    }
  );

  registerSecureHandler(
    'queue:enqueue',
    async (
      _event,
      items: Array<{ label?: string; config: OperationConfig }>
    ): Promise<QueueJob[]> => {
      const validatedItems = validateEnqueueItems(items);
      return queueManager.enqueue(validatedItems);
    }
  );

  registerSecureHandler('queue:start', async (): Promise<void> => {
    void queueManager.startQueue();
  });

  registerSecureHandler('queue:resume', async (): Promise<void> => {
    void queueManager.resumeQueue();
  });

  registerSecureHandler(
    'queue:retry',
    async (_event, jobId: string): Promise<QueueJob | null> => {
      const validatedJobId = validateJobId(jobId);
      return queueManager.retryJob(validatedJobId);
    }
  );

  registerSecureHandler(
    'queue:reorder',
    (_event, orderedJobIds: string[]): QueueJob[] => {
      const validatedIds = validateReorderJobIds(orderedJobIds);
      return queueManager.reorderQueue(validatedIds);
    }
  );

  registerSecureHandler('queue:cancel-job', (_event, jobId: string): boolean => {
    const validatedJobId = validateJobId(jobId);
    return queueManager.cancelJob(validatedJobId);
  });

  registerSecureHandler('queue:remove-job', (_event, jobId: string): boolean => {
    const validatedJobId = validateJobId(jobId);
    return queueManager.removeJob(validatedJobId);
  });

  registerSecureHandler('queue:clear-finished', (): void => {
    queueManager.clearFinishedJobs();
  });

  registerSecureHandler('queue:get-jobs', (): QueueJob[] => {
    return queueManager.getJobs();
  });

  registerSecureHandler('history:list', (): ProcessingHistoryEntry[] => {
    return loadHistory();
  });

  registerSecureHandler('history:remove', (_event, entryId: string): boolean => {
    const validatedId = validateHistoryEntryId(entryId);
    return removeHistoryEntry(validatedId);
  });

  registerSecureHandler('history:clear', (): void => {
    clearHistory();
  });

  registerSecureHandler(
    'history:export',
    async (_event, format?: HistoryExportFormat): Promise<HistoryExportResult> => {
      const validatedFormat = validateHistoryExportFormat(format);
      const extMap: Record<HistoryExportFormat, { name: string; ext: string }> = {
        json: { name: 'JSON Report', ext: 'json' },
        txt: { name: 'Text Report', ext: 'txt' },
        csv: { name: 'CSV Report', ext: 'csv' },
      };
      const meta = extMap[validatedFormat];
      const result = await dialog.showSaveDialog(mainWindow ?? undefined!, {
        title: 'Export Processing History',
        defaultPath: `mediaforge-history.${meta.ext}`,
        filters: [{ name: meta.name, extensions: [meta.ext] }],
      });
      if (result.canceled || !result.filePath) {
        return { canceled: true, exportedCount: 0 };
      }
      const exportedCount = exportHistoryToFile(result.filePath, validatedFormat);
      return {
        canceled: false,
        filePath: result.filePath,
        format: validatedFormat,
        exportedCount,
      };
    }
  );

  registerSecureHandler('shell:open-path-in-folder', (_event, filePath: string): void => {
    const validatedPath = validateOpenPathInFolder(filePath);
    shell.showItemInFolder(validatedPath);
  });

  registerSecureHandler('presets:list', (): CustomPreset[] => {
    return loadPresets();
  });

  registerSecureHandler('presets:save', (_event, input: SavePresetInput): CustomPreset => {
    const validated = validateSavePresetPayload(input);
    return savePreset(validated);
  });

  registerSecureHandler('presets:delete', (_event, presetId: string): boolean => {
    const validatedId = validatePresetId(presetId);
    return deletePreset(validatedId);
  });

  registerSecureHandler(
    'presets:export',
    async (_event, presetIds?: string[]): Promise<PresetExportResult> => {
      const validatedIds = validatePresetIdList(presetIds);
      const result = await dialog.showSaveDialog(mainWindow ?? undefined!, {
        title: 'Export Custom Presets',
        defaultPath: 'mediaforge-presets.json',
        filters: [{ name: 'MediaForge Preset Bundle', extensions: ['json'] }],
      });
      if (result.canceled || !result.filePath) {
        return { canceled: true, exportedCount: 0 };
      }
      const exportedCount = exportPresetsToFile(
        result.filePath,
        validatedIds,
        undefined,
        app.getVersion()
      );
      return {
        canceled: false,
        filePath: result.filePath,
        exportedCount,
      };
    }
  );

  registerSecureHandler('presets:import', async (): Promise<PresetImportResult> => {
    const result = await dialog.showOpenDialog(mainWindow ?? undefined!, {
      title: 'Import Custom Presets',
      properties: ['openFile'],
      filters: [{ name: 'MediaForge Preset Bundle', extensions: ['json'] }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return {
        canceled: true,
        imported: [],
        skipped: [],
        totalPresets: loadPresets().length,
      };
    }
    const sourcePath = result.filePaths[0];
    const { imported, skipped, totalPresets } = importPresetsFromFile(sourcePath);
    return {
      canceled: false,
      filePath: sourcePath,
      imported,
      skipped,
      totalPresets,
    };
  });

  registerSecureHandler('workflows:list', (): WorkflowDefinition[] => {
    return loadWorkflows();
  });

  registerSecureHandler(
    'workflows:save',
    (_event, rawWorkflow: WorkflowDefinition): WorkflowDefinition => {
      const validated = validateWorkflowDefinition(rawWorkflow);
      return saveWorkflow(validated);
    }
  );

  registerSecureHandler('workflows:delete', (_event, workflowId: string): boolean => {
    const validatedId = validateWorkflowId(workflowId);
    return deleteWorkflow(validatedId);
  });

  registerSecureHandler(
    'workflows:export',
    async (_event, rawWorkflow: WorkflowDefinition): Promise<WorkflowExportResult> => {
      const validated = validateWorkflowDefinition(rawWorkflow);
      const safeSlug =
        validated.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 40) || 'workflow';
      const result = await dialog.showSaveDialog(mainWindow ?? undefined!, {
        title: 'Export Workflow',
        defaultPath: `${safeSlug}.workflow.json`,
        filters: [{ name: 'MediaForge Workflow', extensions: ['json'] }],
      });
      if (result.canceled || !result.filePath) {
        return { canceled: true };
      }
      exportWorkflowToFile(result.filePath, validated, app.getVersion());
      return {
        canceled: false,
        filePath: result.filePath,
        workflowId: validated.id,
      };
    }
  );

  registerSecureHandler('workflows:import', async (): Promise<WorkflowImportResult> => {
    const result = await dialog.showOpenDialog(mainWindow ?? undefined!, {
      title: 'Import Workflow',
      properties: ['openFile'],
      filters: [{ name: 'MediaForge Workflow', extensions: ['json'] }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }
    const sourcePath = result.filePaths[0];
    const workflow = importWorkflowFromFile(sourcePath);
    return {
      canceled: false,
      filePath: sourcePath,
      workflow,
    };
  });

  registerSecureHandler('watch:list', (): WatchFolderRule[] => {
    return loadWatchRules();
  });

  registerSecureHandler(
    'watch:save',
    (_event, rawRule: WatchFolderRule): WatchFolderRule => {
      const validated = validateWatchFolderRuleInput(rawRule);
      const saved = saveWatchRule(validated);
      watchManager.syncWatchers();
      return saved;
    }
  );

  registerSecureHandler('watch:delete', (_event, ruleId: string): boolean => {
    const validatedId = validateWatchFolderId(ruleId);
    const removed = deleteWatchRule(validatedId);
    watchManager.syncWatchers();
    return removed;
  });

  registerSecureHandler('watch:status', (): WatchFolderStatus[] => {
    return watchManager.getStatus();
  });

  registerSecureHandler('watch:scan-now', (_event, ruleId: string): WatchScanResult => {
    const validatedId = validateWatchFolderId(ruleId);
    return watchManager.scanRuleNow(validatedId);
  });

  registerSecureHandler('knowledge:list', (): KnowledgeArticleSummary[] => {
    return loadKnowledgeIndex();
  });

  registerSecureHandler(
    'knowledge:get-article',
    (_event, articleId: string): KnowledgeArticle => {
      const validatedId = validateKnowledgeArticleId(articleId);
      return getKnowledgeArticle(validatedId);
    }
  );

  registerSecureHandler(
    'knowledge:search',
    (_event, query: string): KnowledgeSearchResult[] => {
      const validatedQuery = validateKnowledgeSearchQuery(query);
      return searchKnowledge(validatedQuery);
    }
  );
}

async function runE2eVerification(reportPath: string): Promise<void> {
  const mainErrors: string[] = [];
  const rendererConsoleErrors: string[] = [];
  let passed = false;

  const onUncaught = (err: unknown): void => {
    mainErrors.push(err instanceof Error ? err.stack ?? err.message : String(err));
  };
  process.on('uncaughtException', onUncaught);
  process.on('unhandledRejection', onUncaught);

  const reportPayload: Record<string, unknown> = {
    startedAt: new Date().toISOString(),
    passed: false,
    mainErrors,
    rendererConsoleErrors,
  };

  try {
    const win = mainWindow;
    if (!win) {
      throw new Error('Main BrowserWindow was not created.');
    }

    win.webContents.on('render-process-gone', (_event, details) => {
      mainErrors.push(`Renderer process gone: ${details.reason} (${details.exitCode})`);
    });

    win.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
      mainErrors.push(`did-fail-load (${errorCode}): ${errorDescription}`);
    });

    win.webContents.on('console-message', (_event, level, message) => {
      if (level >= 3) {
        rendererConsoleErrors.push(message);
      }
    });

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timed out waiting for did-finish-load'));
      }, 15000);
      win.webContents.once('did-finish-load', () => {
        clearTimeout(timeout);
        resolve();
      });
    });

    const h264Recipe = STARTER_RECIPES.find((r) => r.id === 'h264-compat') ?? STARTER_RECIPES[0];
    const burnRecipe = STARTER_RECIPES.find((r) => r.id === 'burn-subtitles');
    const baseConfig = createDefaultOperationConfig(e2eMediaPath ?? '', false);
    const e2eConfig = applyRecipeToConfig(baseConfig, h264Recipe);

    let e2eWatchInDir: string | null = null;
    let e2eWatchOutDir: string | null = null;
    if (e2eMediaPath && fs.existsSync(e2eMediaPath)) {
      const baseTemp = path.dirname(e2eMediaPath);
      e2eWatchInDir = path.join(baseTemp, 'watch-in');
      e2eWatchOutDir = path.join(baseTemp, 'watch-out');
      fs.mkdirSync(e2eWatchInDir, { recursive: true });
      fs.mkdirSync(e2eWatchOutDir, { recursive: true });
      fs.copyFileSync(e2eMediaPath, path.join(e2eWatchInDir, 'watch_sample.mp4'));
    }

    const scriptResult = await win.webContents.executeJavaScript(
      `(async () => {
        const rendererErrors = [];
        window.addEventListener('error', (e) => {
          rendererErrors.push(e.message || String(e.error || 'window error'));
        });
        window.addEventListener('unhandledrejection', (e) => {
          rendererErrors.push(e.reason ? String(e.reason) : 'unhandledrejection');
        });

        const waitFor = async (predicate, label, timeoutMs = 15000) => {
          const start = Date.now();
          while (Date.now() - start < timeoutMs) {
            const val = await predicate();
            if (val) return val;
            await new Promise((r) => setTimeout(r, 100));
          }
          throw new Error('Timed out waiting for: ' + label);
        };

        const uiMounted = await waitFor(() => {
          const root = document.getElementById('root');
          return root && root.children && root.children.length > 0;
        }, 'React #root mount', 10000).catch(() => false);

        const api = window.mediaforge;
        if (!api) {
          return {
            uiMounted,
            apiAvailable: false,
            rendererErrors,
            error: 'window.mediaforge is undefined',
          };
        }

        const env = await api.detectEnvironment();

        // 1. Verify sidebar DOM renders detected binaries
        const envDomOk = await waitFor(() => {
          const ffm = document.querySelector('[data-testid="env-status-ffmpeg"]')?.textContent || '';
          const ffp = document.querySelector('[data-testid="env-status-ffprobe"]')?.textContent || '';
          const ffy = document.querySelector('[data-testid="env-status-ffplay"]')?.textContent || '';
          const ready = (t) => t.length > 0 && !t.includes('…') && !t.includes('Missing');
          return ready(ffm) && ready(ffp) && ready(ffy);
        }, 'Sidebar binary status DOM', 10000).catch(() => false);

        const mediaPath = ${JSON.stringify(e2eMediaPath)};
        const srtPath = ${JSON.stringify(e2eSrtPath)};
        const baseConfig = ${JSON.stringify(e2eConfig)};
        const burnConfigBase = ${JSON.stringify(
          burnRecipe ? applyRecipeToConfig(baseConfig, burnRecipe) : null
        )};

        let probeResult = null;
        let builtCommand = null;
        let subtitleBuiltCommand = null;
        let completedJob = null;
        let transformJob = null;
        let audioJob = null;
        let previewWaveform = null;
        let previewThumbnails = null;
        let benchmarkResult = null;
        let qualityResult = null;
        let parallelJobs = null;
        let workflowRoundTripOk = false;
        let watchFolderRoundTripOk = false;
        let progressEventsCount = 0;
        let queueUpdatesCount = 0;

        const domChecks = {
          envDomOk: Boolean(envDomOk),
          inspectorDomOk: !mediaPath,
          recipeAppliedDomOk: !mediaPath,
          commandPreviewDomOk: !mediaPath,
          previewMediaDomOk: !mediaPath,
          queueCompletedDomOk: !mediaPath,
          verificationDomOk: !mediaPath,
          workflowEditorDomOk: !mediaPath,
        };

        if (mediaPath) {
          // 2. Trigger file inspection via real UI event and verify Inspector DOM
          window.dispatchEvent(new CustomEvent('mediaforge:inspect-file', { detail: mediaPath }));

          await waitFor(
            () => document.querySelector('[data-testid="inspector-metadata"]'),
            'inspector-metadata DOM'
          );

          const inspectorStreamsText = await waitFor(() => {
            const el = document.querySelector('[data-testid="inspector-streams"]');
            const txt = el?.textContent || '';
            return txt.includes('h264') && txt.includes('aac') && (txt.includes('640×360') || txt.includes('640x360'))
              ? txt
              : null;
          }, 'inspector-streams metadata (640x360, h264, aac)').catch(() => '');

          domChecks.inspectorDomOk = Boolean(inspectorStreamsText);

          // Also capture structured probeResult for JSON report
          probeResult = await api.probeFile(mediaPath);

          // 3. Navigate to Recipe Library tab in DOM and apply h264-compat recipe
          const recipesTabBtn = document.querySelector('[data-testid="tab-recipes"]');
          if (!(recipesTabBtn instanceof HTMLElement)) {
            throw new Error('Missing [data-testid="tab-recipes"] button');
          }
          recipesTabBtn.click();

          const applyBtn = await waitFor(
            () => document.querySelector('[data-testid="apply-recipe-h264-compat"]'),
            'apply-recipe-h264-compat button'
          );
          if (!(applyBtn instanceof HTMLElement)) {
            throw new Error('apply-recipe-h264-compat is not an HTMLElement');
          }
          applyBtn.click();
          domChecks.recipeAppliedDomOk = true;

          // 4. Verify Operation Builder becomes active and CommandPreview DOM shows -n and _h264.mp4
          const commandPreviewState = await waitFor(() => {
            const builderTab = document.querySelector('[data-testid="tab-builder"]');
            const safetyBadge = document.querySelector('[data-testid="command-safety-badge"]')?.textContent || '';
            const codeBox = document.querySelector('[data-testid="command-preview-code"]')?.textContent || '';
            const runBtn = document.querySelector('[data-testid="run-now-btn"]');
            const isBuilderActive = builderTab?.classList.contains('active');
            const isReady =
              isBuilderActive &&
              safetyBadge.includes('-n No Overwrite') &&
              codeBox.includes('-n') &&
              codeBox.includes('_h264.mp4') &&
              runBtn instanceof HTMLButtonElement &&
              !runBtn.disabled;
            return isReady ? { safetyBadge, codeBox } : null;
          }, 'CommandPreview -n & _h264.mp4 DOM');

          domChecks.commandPreviewDomOk = Boolean(commandPreviewState);

          // 4b. Verify registerPreviewMedia + integrated <video> loads synthetic MP4
          const previewReg = await api.registerPreviewMedia(mediaPath);
          const previewLoaded = await waitFor(() => {
            const videoEl = document.querySelector('[data-testid="preview-media-element"]');
            if (!(videoEl instanceof HTMLVideoElement)) return null;
            if (
              videoEl.src.startsWith('mediaforge-media://local/') &&
              Number.isFinite(videoEl.duration) &&
              videoEl.duration > 0
            ) {
              return { src: videoEl.src, duration: videoEl.duration };
            }
            return null;
          }, 'MediaPreviewPlayer <video> metadata load', 10000).catch(() => null);

          domChecks.previewMediaDomOk = Boolean(
            previewReg &&
              previewReg.url.startsWith('mediaforge-media://local/') &&
              previewLoaded
          );

          const configWithMeta = {
            ...baseConfig,
            inputPath: mediaPath,
            overwrite: false,
            sourceMeta: {
              videoCodec: probeResult.videoStreams[0]?.codecName,
              audioCodec: probeResult.audioStreams[0]?.codecName,
              subtitleCodecs: probeResult.subtitleStreams.map((s) => s.codecName),
              durationSec: probeResult.format.durationSec,
              sizeBytes: probeResult.fileSizeBytes,
            },
          };

          builtCommand = await api.buildCommand(configWithMeta, { existingFilesCheck: false });

          if (srtPath && burnConfigBase) {
            subtitleBuiltCommand = await api.buildCommand({
              ...burnConfigBase,
              inputPath: mediaPath,
              overwrite: false,
              subtitles: {
                ...burnConfigBase.subtitles,
                mode: 'burn_in',
                subtitleFilePath: srtPath,
              },
            });
          }

          const unsubProgress = api.onJobProgress(() => {
            progressEventsCount += 1;
          });
          const unsubQueue = api.onQueueUpdated(() => {
            queueUpdatesCount += 1;
          });

          try {
            // 5. Click Run Now in DOM and verify Batch Queue + Verification Summary DOM
            const runNowBtn = document.querySelector('[data-testid="run-now-btn"]');
            if (!(runNowBtn instanceof HTMLElement)) {
              throw new Error('Missing [data-testid="run-now-btn"]');
            }
            runNowBtn.click();

            const verificationText = await waitFor(() => {
              const queueTab = document.querySelector('[data-testid="tab-queue"]');
              const jobItem = document.querySelector('[data-testid="queue-job-item"]');
              const statusPill = jobItem?.querySelector('[data-testid="job-status-pill"]')?.textContent || '';
              const summaryEl = jobItem?.querySelector('[data-testid="verification-summary"]');
              const summaryTxt = summaryEl?.textContent || '';
              if (
                queueTab?.classList.contains('active') &&
                /completed/i.test(statusPill) &&
                /verified/i.test(summaryTxt) &&
                summaryTxt.includes('h264') &&
                summaryTxt.includes('aac')
              ) {
                return summaryTxt;
              }
              return null;
            }, 'BatchQueue COMPLETED & Verified DOM', 60000);

            domChecks.queueCompletedDomOk = true;
            domChecks.verificationDomOk = Boolean(verificationText);

            const jobs = await api.getJobs();
            completedJob = jobs.find((j) => j.status === 'completed') ?? jobs[jobs.length - 1] ?? null;

            // 6. R13-C Crop + Rotate encode & ffprobe dimension verification
            const enqueuedTransform = await api.enqueueJobs([
              {
                label: 'E2E Crop + Rotate',
                config: {
                  ...configWithMeta,
                  outputFileName: 'sample_crop_rot',
                  sourceMeta: {
                    ...configWithMeta.sourceMeta,
                    width: probeResult.videoStreams[0]?.width,
                    height: probeResult.videoStreams[0]?.height,
                  },
                  transform: {
                    rotate: 90,
                    flipHorizontal: false,
                    flipVertical: false,
                    crop: {
                      enabled: true,
                      x: 10,
                      y: 20,
                      width: 200,
                      height: 320,
                      aspectPreset: 'free',
                    },
                  },
                },
              },
            ]);
            const transformJobId = enqueuedTransform[0]?.id;
            await api.startQueue();
            transformJob = await waitFor(async () => {
              const all = await api.getJobs();
              const found = all.find((j) => j.id === transformJobId);
              return found && found.status === 'completed' ? found : null;
            }, 'Transform job completion', 60000);

            // 7. R13-D Waveform, thumbnails, and audio volume/fade encode
            previewWaveform = await api.getPreviewWaveform(mediaPath, 32);
            previewThumbnails = await api.getPreviewThumbnails(
              mediaPath,
              probeResult.format.durationSec,
              4
            );

            const enqueuedAudio = await api.enqueueJobs([
              {
                label: 'E2E Audio Volume + Fade',
                config: {
                  ...configWithMeta,
                  outputFileName: 'sample_audio_fade',
                  video: { ...configWithMeta.video, codec: 'copy' },
                  audio: {
                    codec: 'aac',
                    bitrateKbps: 128,
                    streamIndex: 0,
                    volume: 1.5,
                    fadeInSec: 0.5,
                    fadeOutSec: 0.5,
                  },
                },
              },
            ]);
            const audioJobId = enqueuedAudio[0]?.id;
            await api.startQueue();
            audioJob = await waitFor(async () => {
              const all = await api.getJobs();
              const found = all.find((j) => j.id === audioJobId);
              return found && found.status === 'completed' ? found : null;
            }, 'Audio fade job completion', 60000);

            // 8. R14-A Synthetic encoder benchmark for libx264
            if (typeof api.benchmarkEncoders === 'function') {
              benchmarkResult = await api.benchmarkEncoders(['libx264']);
            }

            // 9. R14-B SSIM + PSNR quality analysis on source vs encoded output
            if (
              typeof api.analyzeMediaQuality === 'function' &&
              completedJob?.outputPath
            ) {
              qualityResult = await api.analyzeMediaQuality({
                referencePath: mediaPath,
                distortedPath: completedJob.outputPath,
                metrics: ['ssim', 'psnr'],
              });
            }

            // 10. R14-C Parallel queue execution (maxConcurrency: 2)
            const prevSettings = await api.getSettings();
            await api.saveSettings({ maxConcurrency: 2 });
            try {
              const enqueuedParallel = await api.enqueueJobs([
                {
                  label: 'E2E Parallel 1',
                  config: {
                    ...configWithMeta,
                    outputFileName: 'sample_parallel_1',
                    video: { ...configWithMeta.video, preset: 'ultrafast' },
                  },
                },
                {
                  label: 'E2E Parallel 2',
                  config: {
                    ...configWithMeta,
                    outputFileName: 'sample_parallel_2',
                    video: { ...configWithMeta.video, preset: 'ultrafast' },
                  },
                },
              ]);
              const pIds = enqueuedParallel.map((j) => j.id);
              await api.startQueue();
              parallelJobs = await waitFor(async () => {
                const all = await api.getJobs();
                const matched = all.filter((j) => pIds.includes(j.id));
                return matched.length === 2 && matched.every((j) => j.status === 'completed')
                  ? matched
                  : null;
              }, 'Parallel queue completion', 60000);
            } finally {
              await api.saveSettings({ maxConcurrency: prevSettings.maxConcurrency ?? 1 });
            }

            // 6. Verify Workflows tab UI, SVG canvas, -n compiled preview, and save/list/delete IPC
            const workflowsTabBtn = document.querySelector('[data-testid="tab-workflows"]');
            if (!(workflowsTabBtn instanceof HTMLElement)) {
              throw new Error('Missing [data-testid="tab-workflows"] button');
            }
            workflowsTabBtn.click();

            const workflowDomState = await waitFor(() => {
              const editor = document.querySelector('[data-testid="workflow-editor"]');
              const svg = document.querySelector('[data-testid="workflow-svg-edges"]');
              const validBadge = document.querySelector('[data-testid="workflow-dag-valid"]');
              const cmdPreview =
                document.querySelector('[data-testid="workflow-command-preview"]')?.textContent || '';
              const safetyBadge =
                document.querySelector('[data-testid="workflow-safety-badge"]')?.textContent || '';
              if (
                editor &&
                svg &&
                validBadge &&
                safetyBadge.includes('-n No Overwrite') &&
                cmdPreview.includes('ffmpeg') &&
                cmdPreview.includes('-n')
              ) {
                return { cmdPreview };
              }
              return null;
            }, 'WorkflowEditor SVG & -n command preview DOM');

            domChecks.workflowEditorDomOk = Boolean(workflowDomState);

            const wfPayload = {
              id: 'e2e-workflow-test',
              name: 'E2E Saved Workflow',
              description: 'Synthetic E2E workflow',
              schemaVersion: 1,
              nodes: [
                { id: 'input-1', type: 'input', label: 'Source Input', position: { x: 40, y: 100 }, params: {} },
                {
                  id: 'output-1',
                  type: 'output',
                  label: 'Output',
                  position: { x: 360, y: 100 },
                  params: { outputContainer: 'mp4', videoCodec: 'libx264', crf: 23 },
                },
              ],
              edges: [{ id: 'edge-1', sourceNodeId: 'input-1', targetNodeId: 'output-1' }],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            const savedWf = await api.saveWorkflow(wfPayload);
            const listedWfs = await api.listWorkflows();
            const deletedWf = await api.deleteWorkflow('e2e-workflow-test');
            workflowRoundTripOk =
              savedWf?.id === 'e2e-workflow-test' &&
              Array.isArray(listedWfs) &&
              listedWfs.some((w) => w.id === 'e2e-workflow-test') &&
              deletedWf === true;

            // 7. Verify Watch Folders panel, saveWatchFolder, scanWatchFolder (enqueue without auto-start), and deleteWatchFolder
            const watchPanel = document.querySelector('[data-testid="watch-folders-panel"]');
            const watchInDir = ${JSON.stringify(e2eWatchInDir)};
            const watchOutDir = ${JSON.stringify(e2eWatchOutDir)};
            if (watchPanel && watchInDir && watchOutDir) {
              const jobsBefore = (await api.getJobs()).length;
              const savedWatch = await api.saveWatchFolder({
                id: 'e2e-watch-1',
                name: 'E2E Watch Rule',
                folderPath: watchInDir,
                outputDir: watchOutDir,
                workflowId: 'starter-web-1080p',
                extensions: ['mp4'],
                stabilityMs: 500,
                enabled: false,
                autoStart: false,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
              const scanRes = await api.scanWatchFolder('e2e-watch-1');
              const jobsAfter = await api.getJobs();
              const watchJob = jobsAfter.find(
                (j) => typeof j.label === 'string' && j.label.includes('[Watch: E2E Watch Rule]')
              );
              const deletedWatch = await api.deleteWatchFolder('e2e-watch-1');
              watchFolderRoundTripOk =
                savedWatch?.id === 'e2e-watch-1' &&
                scanRes?.enqueuedCount === 1 &&
                jobsAfter.length === jobsBefore + 1 &&
                watchJob?.status === 'queued' &&
                watchJob?.config?.overwrite === false &&
                deletedWatch === true;
            }
          } finally {
            unsubProgress();
            unsubQueue();
          }
        }

        const rootTextLength = (document.getElementById('root')?.innerText || '').trim().length;

        return {
          uiMounted,
          rootTextLength,
          apiAvailable: true,
          env,
          domChecks,
          probeResult,
          builtCommand,
          subtitleBuiltCommand,
          completedJob,
          transformJob,
          audioJob,
          previewWaveform,
          previewThumbnails,
          benchmarkResult,
          qualityResult,
          parallelJobs,
          workflowRoundTripOk,
          watchFolderRoundTripOk,
          progressEventsCount,
          queueUpdatesCount,
          rendererErrors,
        };
      })()`,
      true
    );

    const rendererErrors: string[] = Array.isArray(scriptResult?.rendererErrors)
      ? scriptResult.rendererErrors
      : [];

    const assertions = {
      appLaunchedCleanly:
        mainErrors.length === 0 &&
        rendererConsoleErrors.length === 0 &&
        rendererErrors.length === 0 &&
        Boolean(scriptResult?.uiMounted) &&
        Boolean(scriptResult?.apiAvailable) &&
        Number(scriptResult?.rootTextLength ?? 0) > 0,
      binariesDetected:
        Boolean(scriptResult?.env?.ffmpeg?.available) &&
        Boolean(scriptResult?.env?.ffprobe?.available) &&
        Boolean(scriptResult?.env?.ffplay?.available) &&
        Array.isArray(scriptResult?.env?.encoders) &&
        scriptResult.env.encoders.length > 0 &&
        Boolean(scriptResult?.domChecks?.envDomOk),
      probeSucceeded: e2eMediaPath
        ? Boolean(scriptResult?.probeResult?.videoStreams?.length > 0) &&
          Number(scriptResult?.probeResult?.format?.durationSec ?? 0) > 0 &&
          Boolean(scriptResult?.domChecks?.inspectorDomOk)
        : true,
      safeNoOverwriteCommand: e2eMediaPath
        ? Boolean(scriptResult?.builtCommand?.valid) &&
          scriptResult?.builtCommand?.overwrite === false &&
          Array.isArray(scriptResult?.builtCommand?.args) &&
          scriptResult.builtCommand.args.includes('-n') &&
          !scriptResult.builtCommand.args.includes('-y') &&
          scriptResult.builtCommand.outputPath !== scriptResult.builtCommand.inputPath &&
          Boolean(scriptResult?.domChecks?.recipeAppliedDomOk) &&
          Boolean(scriptResult?.domChecks?.commandPreviewDomOk)
        : true,
      subtitleCommandValid:
        e2eMediaPath && e2eSrtPath
          ? Boolean(scriptResult?.subtitleBuiltCommand?.valid) &&
            Array.isArray(scriptResult?.subtitleBuiltCommand?.args) &&
            scriptResult.subtitleBuiltCommand.args.includes('-n')
          : true,
      batchEncodeVerified: e2eMediaPath
        ? scriptResult?.completedJob?.status === 'completed' &&
          Boolean(scriptResult?.completedJob?.verification?.verified) &&
          Boolean(scriptResult?.completedJob?.verification?.outputExists) &&
          Number(scriptResult?.completedJob?.verification?.outputSizeBytes ?? 0) > 0 &&
          Number(scriptResult?.completedJob?.verification?.outputDurationSec ?? 0) > 0 &&
          Boolean(scriptResult?.domChecks?.queueCompletedDomOk) &&
          Boolean(scriptResult?.domChecks?.verificationDomOk)
        : true,
      transformEncodeVerified: e2eMediaPath
        ? scriptResult?.transformJob?.status === 'completed' &&
          Boolean(scriptResult?.transformJob?.verification?.verified) &&
          scriptResult?.transformJob?.verification?.resolution === '200x320'
        : true,
      audioEnhancementsVerified: e2eMediaPath
        ? Array.isArray(scriptResult?.previewWaveform?.peaks) &&
          scriptResult.previewWaveform.peaks.length > 0 &&
          Array.isArray(scriptResult?.previewThumbnails) &&
          scriptResult.previewThumbnails.length > 0 &&
          scriptResult?.audioJob?.status === 'completed' &&
          Boolean(scriptResult?.audioJob?.verification?.verified)
        : true,
      benchmarkVerified:
        Array.isArray(scriptResult?.benchmarkResult?.results) &&
        scriptResult.benchmarkResult.results.length === 1 &&
        scriptResult.benchmarkResult.results[0]?.encoder === 'libx264' &&
        scriptResult.benchmarkResult.results[0]?.usable === true &&
        Number(scriptResult.benchmarkResult.results[0]?.fps ?? 0) > 0,
      qualityVerified: e2eMediaPath
        ? Number(scriptResult?.qualityResult?.ssimAll ?? 0) > 0.5 &&
          Number(scriptResult?.qualityResult?.psnrAvg ?? 0) > 15
        : true,
      parallelQueueVerified: e2eMediaPath
        ? Array.isArray(scriptResult?.parallelJobs) &&
          scriptResult.parallelJobs.length === 2 &&
          scriptResult.parallelJobs.every(
            (j: { status?: string; verification?: { verified?: boolean } }) =>
              j.status === 'completed' && Boolean(j.verification?.verified)
          )
        : true,
      workflowEditorVerified: e2eMediaPath
        ? Boolean(scriptResult?.domChecks?.workflowEditorDomOk) &&
          Boolean(scriptResult?.workflowRoundTripOk)
        : true,
      watchFolderVerified: e2eMediaPath
        ? Boolean(scriptResult?.watchFolderRoundTripOk)
        : true,
    };

    passed = Object.values(assertions).every(Boolean);

    reportPayload.passed = passed;
    reportPayload.assertions = assertions;
    reportPayload.result = scriptResult;
    reportPayload.finishedAt = new Date().toISOString();
  } catch (err) {
    mainErrors.push(err instanceof Error ? err.stack ?? err.message : String(err));
    reportPayload.passed = false;
    reportPayload.finishedAt = new Date().toISOString();
  } finally {
    try {
      fs.mkdirSync(path.dirname(reportPath), { recursive: true });
      fs.writeFileSync(reportPath, JSON.stringify(reportPayload, null, 2), 'utf8');
    } catch {
      // Ignore write error on exit
    }
    await Promise.all([
      queueManager.shutdownAll(),
      previewManager.shutdownAll(),
    ]);
    app.exit(passed ? 0 : 1);
  }
}

app.on('web-contents-created', (_event, contents) => {
  hardenWebContents(contents);
});

function registerMediaProtocol(): void {
  protocol.handle('mediaforge-media', async (request) => {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(request.url);
    } catch {
      return new Response('Bad request', { status: 400 });
    }

    if (parsedUrl.hostname !== 'local') {
      return new Response('Not found', { status: 404 });
    }

    const token = parsedUrl.pathname.replace(/^\/+/, '');
    const canonicalPath = mediaTokenRegistry.resolve(token);
    if (!canonicalPath) {
      return new Response('Not found', { status: 404 });
    }

    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(canonicalPath);
    } catch {
      return new Response('Not found', { status: 404 });
    }

    if (!stat.isFile()) {
      return new Response('Not found', { status: 404 });
    }

    const mimeType = getMediaMimeType(canonicalPath);
    const parsedRange = parseByteRange(request.headers.get('range'), stat.size);

    if (parsedRange.kind === 'unsatisfiable') {
      return new Response(null, {
        status: 416,
        headers: {
          'Content-Range': `bytes */${stat.size}`,
        },
      });
    }

    if (parsedRange.kind === 'partial') {
      const contentLength = parsedRange.end - parsedRange.start + 1;
      const stream = fs.createReadStream(canonicalPath, {
        start: parsedRange.start,
        end: parsedRange.end,
      });
      const webStream = Readable.toWeb(stream) as unknown as ReadableStream;
      return new Response(webStream, {
        status: 206,
        headers: {
          'Content-Type': mimeType,
          'Content-Length': String(contentLength),
          'Content-Range': `bytes ${parsedRange.start}-${parsedRange.end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
        },
      });
    }

    const stream = fs.createReadStream(canonicalPath);
    const webStream = Readable.toWeb(stream) as unknown as ReadableStream;
    return new Response(webStream, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(stat.size),
        'Accept-Ranges': 'bytes',
      },
    });
  });
}

app.whenReady().then(() => {
  configureSessionSecurity();
  registerMediaProtocol();
  registerIpcHandlers();

  const initialSettings = loadSettings();
  queueManager.setConcurrency({
    maxConcurrency: initialSettings.maxConcurrency,
    maxHardwareConcurrency: initialSettings.maxHardwareConcurrency,
  });

  if (!isE2eMode) {
    const { jobs, recoveredInterruptedJobs } = loadPersistedQueue();
    if (jobs.length > 0) {
      queueManager.loadPersistedJobs(jobs, recoveredInterruptedJobs);
    }
  }

  mainWindow = createMainWindow();
  if (!isE2eMode) {
    watchManager.syncWatchers();
  }

  if (e2eVerifyReportPath) {
    void runE2eVerification(e2eVerifyReportPath);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !isE2eMode) {
    app.quit();
  }
});

let isQuitting = false;
app.on('before-quit', (event) => {
  if (isQuitting) return;
  isQuitting = true;
  event.preventDefault();
  mediaTokenRegistry.clear();
  watchManager.closeAll();
  void Promise.all([
    queueManager.shutdownAll(),
    previewManager.shutdownAll(),
  ]).finally(() => {
    app.quit();
  });
});

app.on('will-quit', () => {
  void previewManager.shutdownAll();
});
