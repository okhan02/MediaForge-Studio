import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';
import type {
  AppSettings,
  FileDialogFilter,
  HistoryExportFormat,
  MediaForgeApi,
  OperationConfig,
  ProgressUpdate,
  QualityAnalysisRequest,
  QueueJob,
  SavePresetInput,
  ShellSyntax,
  WatchFolderRule,
  WorkflowDefinition,
} from '../shared/types';

const api: MediaForgeApi = {
  getSettings: () => ipcRenderer.invoke('app:get-settings'),

  saveSettings: (settings: Partial<AppSettings>) =>
    ipcRenderer.invoke('app:save-settings', settings),

  openFiles: (options?: { multiple?: boolean; filters?: FileDialogFilter[] }) =>
    ipcRenderer.invoke('dialog:open-files', options),

  openDirectory: () => ipcRenderer.invoke('dialog:open-directory'),

  saveFile: (defaultPath?: string) => ipcRenderer.invoke('dialog:save-file', defaultPath),

  detectEnvironment: (overrideSettings?: Partial<AppSettings>) =>
    ipcRenderer.invoke('ffmpeg:detect', overrideSettings),

  benchmarkEncoders: (encoders?: string[]) =>
    ipcRenderer.invoke('ffmpeg:benchmark-encoders', encoders),

  analyzeMediaQuality: (request: QualityAnalysisRequest) =>
    ipcRenderer.invoke('ffmpeg:analyze-quality', request),

  probeFile: (filePath: string) => ipcRenderer.invoke('ffmpeg:probe', filePath),

  registerPreviewMedia: (filePath: string) =>
    ipcRenderer.invoke('preview:register-media', filePath),

  getPreviewWaveform: (filePath: string, bucketCount?: number) =>
    ipcRenderer.invoke('preview:waveform', filePath, bucketCount),

  getPreviewThumbnails: (filePath: string, durationSec: number, count?: number) =>
    ipcRenderer.invoke('preview:thumbnails', filePath, durationSec, count),

  previewInFfplay: (filePath: string) =>
    ipcRenderer.invoke('ffmpeg:preview-ffplay', filePath),

  buildCommand: (
    config: OperationConfig,
    options?: { shellSyntax?: ShellSyntax; existingFilesCheck?: boolean }
  ) => ipcRenderer.invoke('ffmpeg:build-command', config, options),

  enqueueJobs: (items: Array<{ label?: string; config: OperationConfig }>) =>
    ipcRenderer.invoke('queue:enqueue', items),

  startQueue: () => ipcRenderer.invoke('queue:start'),

  resumeQueue: () => ipcRenderer.invoke('queue:resume'),

  retryJob: (jobId: string) => ipcRenderer.invoke('queue:retry', jobId),

  reorderQueue: (orderedJobIds: string[]) => ipcRenderer.invoke('queue:reorder', orderedJobIds),

  cancelJob: (jobId: string) => ipcRenderer.invoke('queue:cancel-job', jobId),

  removeJob: (jobId: string) => ipcRenderer.invoke('queue:remove-job', jobId),

  clearFinishedJobs: () => ipcRenderer.invoke('queue:clear-finished'),

  getJobs: () => ipcRenderer.invoke('queue:get-jobs'),

  listHistory: () => ipcRenderer.invoke('history:list'),

  removeHistoryEntry: (entryId: string) => ipcRenderer.invoke('history:remove', entryId),

  clearHistory: () => ipcRenderer.invoke('history:clear'),

  exportHistory: (format?: HistoryExportFormat) =>
    ipcRenderer.invoke('history:export', format),

  openPathInFolder: (filePath: string) =>
    ipcRenderer.invoke('shell:open-path-in-folder', filePath),

  listPresets: () => ipcRenderer.invoke('presets:list'),

  savePreset: (input: SavePresetInput) => ipcRenderer.invoke('presets:save', input),

  deletePreset: (presetId: string) => ipcRenderer.invoke('presets:delete', presetId),

  exportPresets: (presetIds?: string[]) => ipcRenderer.invoke('presets:export', presetIds),

  importPresets: () => ipcRenderer.invoke('presets:import'),

  listWorkflows: () => ipcRenderer.invoke('workflows:list'),

  saveWorkflow: (workflow: WorkflowDefinition) =>
    ipcRenderer.invoke('workflows:save', workflow),

  deleteWorkflow: (workflowId: string) =>
    ipcRenderer.invoke('workflows:delete', workflowId),

  exportWorkflow: (workflow: WorkflowDefinition) =>
    ipcRenderer.invoke('workflows:export', workflow),

  importWorkflow: () => ipcRenderer.invoke('workflows:import'),

  listWatchFolders: () => ipcRenderer.invoke('watch:list'),

  saveWatchFolder: (rule: WatchFolderRule) =>
    ipcRenderer.invoke('watch:save', rule),

  deleteWatchFolder: (ruleId: string) =>
    ipcRenderer.invoke('watch:delete', ruleId),

  getWatchFolderStatus: () => ipcRenderer.invoke('watch:status'),

  scanWatchFolder: (ruleId: string) =>
    ipcRenderer.invoke('watch:scan-now', ruleId),

  listKnowledgeArticles: () => ipcRenderer.invoke('knowledge:list'),

  getKnowledgeArticle: (articleId: string) =>
    ipcRenderer.invoke('knowledge:get-article', articleId),

  searchKnowledge: (query: string) =>
    ipcRenderer.invoke('knowledge:search', query),

  getPathForFile: (file: File): string => {
    try {
      const resolved = webUtils.getPathForFile(file);
      if (resolved) return resolved;
    } catch {
      // Fallback for older/non-standard environments
    }
    return (file as File & { path?: string }).path ?? '';
  },

  onQueueUpdated: (cb: (jobs: QueueJob[]) => void) => {
    const wrapped = (_event: IpcRendererEvent, jobs: QueueJob[]) => cb(jobs);
    ipcRenderer.on('queue:updated', wrapped);
    return () => {
      ipcRenderer.removeListener('queue:updated', wrapped);
    };
  },

  onJobProgress: (cb: (progress: ProgressUpdate) => void) => {
    const wrapped = (_event: IpcRendererEvent, progress: ProgressUpdate) => cb(progress);
    ipcRenderer.on('queue:job-progress', wrapped);
    return () => {
      ipcRenderer.removeListener('queue:job-progress', wrapped);
    };
  },

  onJobLog: (cb: (payload: { jobId: string; line: string }) => void) => {
    const wrapped = (
      _event: IpcRendererEvent,
      payload: { jobId: string; line: string }
    ) => cb(payload);
    ipcRenderer.on('queue:job-log', wrapped);
    return () => {
      ipcRenderer.removeListener('queue:job-log', wrapped);
    };
  },
};

contextBridge.exposeInMainWorld('mediaforge', api);
