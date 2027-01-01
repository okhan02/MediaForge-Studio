import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clapperboard,
  FileSearch,
  BookOpen,
  Sliders,
  ListOrdered,
  Settings,
  Upload,
  Activity,
  GitBranch,
  Library,
  Sun,
  Moon,
} from 'lucide-react';
import type {
  AppSettings,
  BenchmarkEncodersResult,
  BuiltCommand,
  CustomPreset,
  FfmpegEnvironment,
  HistoryExportFormat,
  HistoryExportResult,
  MediaProbeResult,
  OperationConfig,
  PresetExportResult,
  PresetImportResult,
  ProcessingHistoryEntry,
  QueueJob,
  RecipeDefinition,
  SavePresetInput,
  ShellSyntax,
  SourceStreamMeta,
  WorkflowDefinition,
} from '../shared/types';
import {
  applyRecipeToConfig,
  createDefaultOperationConfig,
  findRecipeById,
} from '../shared/recipes';
import { applyPresetToConfig } from '../shared/presets';
import { MediaInspector } from './components/MediaInspector';
import { RecipeLibrary } from './components/RecipeLibrary';
import { OperationBuilder } from './components/OperationBuilder';
import { CommandPreview } from './components/CommandPreview';
import { BatchQueue } from './components/BatchQueue';
import { SettingsModal } from './components/SettingsModal';
import { QualityModal } from './components/QualityModal';
import { WorkflowEditor } from './components/WorkflowEditor';
import { KnowledgeCenter } from './components/KnowledgeCenter';

type AppTab = 'inspector' | 'recipes' | 'builder' | 'workflows' | 'queue' | 'knowledge';
type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'mediaforge-theme';

const APP_TABS: ReadonlyArray<{ id: AppTab; label: string; shortcut: string }> = [
  { id: 'inspector', label: 'Media Inspector', shortcut: 'Ctrl+1' },
  { id: 'recipes', label: 'Recipe Library', shortcut: 'Ctrl+2' },
  { id: 'builder', label: 'Operation Builder', shortcut: 'Ctrl+3' },
  { id: 'workflows', label: 'Workflows', shortcut: 'Ctrl+4' },
  { id: 'queue', label: 'Batch Queue', shortcut: 'Ctrl+5' },
  { id: 'knowledge', label: 'Knowledge', shortcut: 'Ctrl+6' },
];

const DEFAULT_SETTINGS: AppSettings = {
  ffmpegPath: '',
  ffprobePath: '',
  ffplayPath: '',
  defaultOutputDir: '',
  defaultOutputSuffix: '_forge',
  shellSyntax: 'powershell',
  overwriteByDefault: false,
};

const MEDIA_FILTERS = [
  {
    name: 'Media Files',
    extensions: [
      'mp4',
      'mkv',
      'mov',
      'webm',
      'avi',
      'm4v',
      'ts',
      'm4a',
      'mp3',
      'opus',
      'ogg',
      'flac',
      'wav',
      'aac',
    ],
  },
  { name: 'All Files', extensions: ['*'] },
];

function extractSourceMeta(probe: MediaProbeResult): SourceStreamMeta {
  const primaryVideo = probe.videoStreams[0];
  return {
    videoCodec: primaryVideo?.codecName,
    audioCodec: probe.audioStreams[0]?.codecName,
    subtitleCodecs: probe.subtitleStreams
      .map((s) => s.codecName)
      .filter((c): c is string => Boolean(c)),
    durationSec: probe.format.durationSec,
    sizeBytes: probe.format.sizeBytes || probe.fileSizeBytes,
    width: primaryVideo?.width,
    height: primaryVideo?.height,
  };
}

function fileNameBase(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

type HwVendorKey = 'nvenc' | 'qsv' | 'amf';
type HwIndicatorState =
  | 'unknown'
  | 'not-detected'
  | 'detected-untested'
  | 'verified'
  | 'unavailable';

interface HwIndicatorView {
  vendor: HwVendorKey;
  label: string;
  state: HwIndicatorState;
  badgeText: string;
  tooltip: string;
  className: string;
  style?: React.CSSProperties;
}

const HW_VENDORS: ReadonlyArray<{ key: HwVendorKey; label: string }> = [
  { key: 'nvenc', label: 'NVENC' },
  { key: 'qsv', label: 'QSV' },
  { key: 'amf', label: 'AMF' },
];

function computeHwIndicator(
  vendor: HwVendorKey,
  label: string,
  environment: FfmpegEnvironment | null,
  benchmark: BenchmarkEncodersResult | null
): HwIndicatorView {
  if (!environment) {
    return {
      vendor,
      label,
      state: 'unknown',
      badgeText: `${label} ?`,
      tooltip: `${label}: Checking FFmpeg toolchain…`,
      className: 'hw-pill',
    };
  }

  const detectedInBuild = Boolean(environment.hardwareEncoders[vendor]);
  if (!detectedInBuild) {
    return {
      vendor,
      label,
      state: 'not-detected',
      badgeText: `${label} · None`,
      tooltip: `${label}: Not compiled into this FFmpeg build.`,
      className: 'hw-pill',
    };
  }

  const suffix = `_${vendor}`;
  const vendorBenchmarks = benchmark
    ? benchmark.results.filter((r) => r.encoder.endsWith(suffix))
    : [];

  if (vendorBenchmarks.length > 0) {
    const usableRows = vendorBenchmarks.filter((r) => r.usable);
    if (usableRows.length > 0) {
      const summary = usableRows
        .map((r) => `${r.encoder}${r.fps !== undefined ? ` ${r.fps} fps` : ''}`)
        .join(', ');
      return {
        vendor,
        label,
        state: 'verified',
        badgeText: `${label} ✓`,
        tooltip: `${label}: Benchmarked & confirmed usable (${summary}).`,
        className: 'hw-pill available',
      };
    }
    const reason = vendorBenchmarks[0]?.errorReason ?? 'Encoder initialization failed.';
    return {
      vendor,
      label,
      state: 'unavailable',
      badgeText: `${label} ✕`,
      tooltip: `${label}: Listed in FFmpeg but unavailable on this hardware (${reason}).`,
      className: 'hw-pill',
      style: {
        color: 'var(--badge-danger-text)',
        borderColor: 'var(--badge-danger-dark)',
        backgroundColor: 'var(--badge-danger-bg)',
      },
    };
  }

  return {
    vendor,
    label,
    state: 'detected-untested',
    badgeText: `${label} · Listed`,
    tooltip: `${label}: Listed in FFmpeg build (untested — run Encoder Benchmark in Settings to verify hardware usability).`,
    className: 'hw-pill',
    style: {
      color: 'var(--text-secondary)',
      borderColor: 'var(--border-control)',
      backgroundColor: 'var(--bg-elevated)',
    },
  };
}

function getToolchainSummaryStatus(environment: FfmpegEnvironment | null): string {
  if (!environment) return 'Checking…';
  const bins = [environment.ffmpeg, environment.ffprobe, environment.ffplay];
  const availableCount = bins.filter((b) => b.available).length;
  if (availableCount === 0) return 'Missing';
  if (availableCount < bins.length) return 'Partial';
  const hasFallback = bins.some((b) => Boolean(b.error));
  return hasFallback ? 'Fallback' : 'Ready';
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [activeTab, setActiveTab] = useState<AppTab>('inspector');
  const [environment, setEnvironment] = useState<FfmpegEnvironment | null>(null);
  const [benchmarkState, setBenchmarkState] = useState<{
    ffmpegPath: string;
    result: BenchmarkEncodersResult;
  } | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [probeResult, setProbeResult] = useState<MediaProbeResult | null>(null);
  const [operationConfig, setOperationConfig] = useState<OperationConfig>(() =>
    createDefaultOperationConfig('', false)
  );
  const [builtCommand, setBuiltCommand] = useState<BuiltCommand | null>(null);
  const [jobs, setJobs] = useState<QueueJob[]>([]);
  const [historyEntries, setHistoryEntries] = useState<ProcessingHistoryEntry[]>([]);
  const [hasRecoveredQueue, setHasRecoveredQueue] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isQualityOpen, setIsQualityOpen] = useState(false);
  const [isProbing, setIsProbing] = useState(false);
  const [isSubmittingJob, setIsSubmittingJob] = useState(false);
  const [executionError, setExecutionError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [customPresets, setCustomPresets] = useState<CustomPreset[]>([]);
  const [activePresetId, setActivePresetId] = useState<string | undefined>(undefined);
  const [savedWorkflows, setSavedWorkflows] = useState<WorkflowDefinition[]>([]);
  const [knowledgeArticleId, setKnowledgeArticleId] = useState<string | null>(null);
  const [knowledgeView, setKnowledgeView] = useState<'guides' | 'glossary'>('guides');
  const [knowledgeGlossaryTermId, setKnowledgeGlossaryTermId] = useState<string | null>(null);
  const [knowledgeNavToken, setKnowledgeNavToken] = useState(0);

  const dragCounterRef = useRef(0);
  const buildSeqRef = useRef(0);
  const submittingJobRef = useRef(false);
  const tabRefs = useRef<Record<AppTab, HTMLButtonElement | null>>({
    inspector: null,
    recipes: null,
    builder: null,
    workflows: null,
    queue: null,
    knowledge: null,
  });

  const openKnowledgeArticle = useCallback((articleId: string) => {
    setKnowledgeView('guides');
    setKnowledgeArticleId(articleId);
    setKnowledgeNavToken((n) => n + 1);
    setActiveTab('knowledge');
  }, []);

  const openGlossaryTerm = useCallback((termId?: string) => {
    setKnowledgeView('glossary');
    setKnowledgeGlossaryTermId(termId ?? null);
    setKnowledgeNavToken((n) => n + 1);
    setActiveTab('knowledge');
  }, []);

  // Sync Day/Night theme attribute & localStorage without inline scripts (CSP-safe)
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [theme]);

  // Initial load + IPC push subscriptions
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const [loadedSettings, detectedEnv, initialJobs, loadedPresets, loadedHistory, loadedWorkflows] =
          await Promise.all([
            window.mediaforge.getSettings(),
            window.mediaforge.detectEnvironment(),
            window.mediaforge.getJobs(),
            window.mediaforge.listPresets(),
            window.mediaforge.listHistory(),
            window.mediaforge.listWorkflows(),
          ]);
        if (!mounted) return;
        setSettings(loadedSettings);
        setEnvironment(detectedEnv);
        setJobs(initialJobs);
        setHistoryEntries(loadedHistory);
        setHasRecoveredQueue(
          initialJobs.some((j) => j.status === 'queued' || j.status === 'interrupted')
        );
        setCustomPresets(loadedPresets);
        setSavedWorkflows(loadedWorkflows);
        if (loadedSettings.overwriteByDefault) {
          setOperationConfig((prev) => ({
            ...prev,
            overwrite: loadedSettings.overwriteByDefault,
          }));
        }
      } catch (err) {
        if (!mounted) return;
        setStatusError(
          err instanceof Error ? err.message : 'Failed to initialize MediaForge environment.'
        );
      }
    };

    void init();

    const unsubQueue = window.mediaforge.onQueueUpdated((updatedJobs) => {
      setJobs(updatedJobs);
      if (updatedJobs.every((j) => j.status !== 'queued' && j.status !== 'interrupted')) {
        setHasRecoveredQueue(false);
      }
      void window.mediaforge
        .listHistory()
        .then((entries) => {
          if (mounted) setHistoryEntries(entries);
        })
        .catch(() => {
          // Ignore transient history refresh errors during queue updates
        });
    });

    const unsubProgress = window.mediaforge.onJobProgress((progress) => {
      setJobs((prev) =>
        prev.map((job) => (job.id === progress.jobId ? { ...job, progress } : job))
      );
    });

    const unsubLog = window.mediaforge.onJobLog(({ jobId, line }) => {
      setJobs((prev) =>
        prev.map((job) => {
          if (job.id !== jobId) return job;
          const nextLogs = [...job.logs, line];
          if (nextLogs.length > 500) {
            nextLogs.splice(0, nextLogs.length - 500);
          }
          return { ...job, logs: nextLogs };
        })
      );
    });

    return () => {
      mounted = false;
      unsubQueue();
      unsubProgress();
      unsubLog();
    };
  }, []);

  // Live command rebuild whenever operationConfig, shellSyntax, or default output settings change
  useEffect(() => {
    const seq = ++buildSeqRef.current;
    window.mediaforge
      .buildCommand(operationConfig, { shellSyntax: settings.shellSyntax })
      .then((cmd) => {
        if (seq === buildSeqRef.current) {
          setBuiltCommand(cmd);
        }
      })
      .catch((err) => {
        if (seq === buildSeqRef.current) {
          setStatusError(err instanceof Error ? err.message : 'Failed to build FFmpeg command.');
        }
      });
  }, [operationConfig, settings.shellSyntax, settings.defaultOutputDir, settings.defaultOutputSuffix, environment]);

  const inspectFile = useCallback(
    async (filePath: string, switchToInspector = true) => {
      if (!filePath) return;
      setIsProbing(true);
      setStatusError(null);
      if (switchToInspector) {
        setActiveTab('inspector');
      }

      setOperationConfig((prev) => ({
        ...prev,
        inputPath: filePath,
      }));

      try {
        const result = await window.mediaforge.probeFile(filePath);
        setProbeResult(result);
        setOperationConfig((prev) => ({
          ...prev,
          inputPath: result.filePath,
          sourceMeta: extractSourceMeta(result),
        }));
      } catch (err) {
        setProbeResult(null);
        setStatusError(err instanceof Error ? err.message : `Failed to probe file: ${filePath}`);
      } finally {
        setIsProbing(false);
      }
    },
    []
  );

  // Safety reset for global drag overlay & E2E inspect-file custom event hook
  useEffect(() => {
    const resetDrag = () => {
      dragCounterRef.current = 0;
      setIsDragging(false);
    };

    const handleInspectEvent = (e: Event) => {
      const filePath = (e as CustomEvent<string>).detail;
      if (typeof filePath === 'string' && filePath.length > 0) {
        void inspectFile(filePath, true);
      }
    };

    window.addEventListener('dragend', resetDrag);
    window.addEventListener('drop', resetDrag);
    window.addEventListener('blur', resetDrag);
    window.addEventListener('mediaforge:inspect-file', handleInspectEvent);

    return () => {
      window.removeEventListener('dragend', resetDrag);
      window.removeEventListener('drop', resetDrag);
      window.removeEventListener('blur', resetDrag);
      window.removeEventListener('mediaforge:inspect-file', handleInspectEvent);
    };
  }, [inspectFile]);

  // Global keyboard shortcuts: Ctrl+1..4 to switch workspaces
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (isSettingsOpen || document.querySelector('[role="dialog"]')) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        const tabMap: Record<string, AppTab> = {
          '1': 'inspector',
          '2': 'recipes',
          '3': 'builder',
          '4': 'workflows',
          '5': 'queue',
          '6': 'knowledge',
        };
        const target = tabMap[e.key];
        if (target) {
          e.preventDefault();
          setActiveTab(target);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isSettingsOpen]);

  const handleMainTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (currentIdx + 1) % APP_TABS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (currentIdx - 1 + APP_TABS.length) % APP_TABS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = APP_TABS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const nextTab = APP_TABS[nextIdx].id;
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  const handleBrowseMediaFile = useCallback(
    async (switchToInspector = true) => {
      const picked = await window.mediaforge.openFiles({
        multiple: false,
        filters: MEDIA_FILTERS,
      });
      if (picked.length > 0) {
        await inspectFile(picked[0], switchToInspector);
      }
    },
    [inspectFile]
  );

  // Global drag-and-drop
  const handleGlobalDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDragging(true);
    }
  };

  const handleGlobalDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleGlobalDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleGlobalDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const filePath = window.mediaforge.getPathForFile(file);
    if (filePath) {
      void inspectFile(filePath, true);
    }
  };

  const handleApplyRecipe = (recipe: RecipeDefinition) => {
    setOperationConfig((prev) => {
      const next = applyRecipeToConfig(prev, recipe);
      if (recipe.id === 'compress-target-size' && !next.compression) {
        const sourceBytes = next.sourceMeta?.sizeBytes;
        const defaultMb =
          sourceBytes && sourceBytes > 0
            ? Math.max(1, Math.round(sourceBytes / (2 * 1024 * 1024)))
            : 25;
        next.compression = {
          targetSizeValue: defaultMb,
          targetSizeUnit: 'MB',
          targetSizeBytes: defaultMb * 1024 * 1024,
        };
      }
      return next;
    });
    setActivePresetId(undefined);
    setActiveTab('builder');
  };

  const handleApplyPreset = (preset: CustomPreset) => {
    setOperationConfig((prev) => applyPresetToConfig(prev, preset));
    setActivePresetId(preset.id);
    setActiveTab('builder');
  };

  const handleSavePreset = async (input: SavePresetInput): Promise<CustomPreset> => {
    const saved = await window.mediaforge.savePreset(input);
    const refreshed = await window.mediaforge.listPresets();
    setCustomPresets(refreshed);
    setActivePresetId(saved.id);
    return saved;
  };

  const handleDeletePreset = async (presetId: string): Promise<void> => {
    await window.mediaforge.deletePreset(presetId);
    setCustomPresets((prev) => prev.filter((p) => p.id !== presetId));
    setActivePresetId((prev) => (prev === presetId ? undefined : prev));
  };

  const handleExportPresets = async (presetIds?: string[]): Promise<PresetExportResult> => {
    return window.mediaforge.exportPresets(presetIds);
  };

  const handleImportPresets = async (): Promise<PresetImportResult> => {
    const result = await window.mediaforge.importPresets();
    if (!result.canceled && result.imported.length > 0) {
      const refreshed = await window.mediaforge.listPresets();
      setCustomPresets(refreshed);
    }
    return result;
  };

  const handleShellSyntaxChange = async (syntax: ShellSyntax) => {
    setSettings((prev) => ({ ...prev, shellSyntax: syntax }));
    try {
      const saved = await window.mediaforge.saveSettings({ shellSyntax: syntax });
      setSettings(saved);
    } catch {
      // Keep local selection even if persisting fails
    }
  };

  const buildJobLabel = (cfg: OperationConfig): string => {
    const recipe = findRecipeById(cfg.recipeId);
    const base = cfg.inputPath ? fileNameBase(cfg.inputPath) : 'Job';
    return recipe ? `${recipe.title} — ${base}` : base;
  };

  const sanitizeExecutionError = (err: unknown, fallback: string): string => {
    const raw = err instanceof Error ? err.message : String(err ?? '');
    const clean = raw
      .replace(/^Error invoking remote method '[^']+':\s*(?:[A-Za-z]*Error:\s*)?/i, '')
      .split(/\r?\n/)[0]
      ?.trim();
    return clean || fallback;
  };

  const handleAddToQueue = async () => {
    if (!builtCommand?.valid || submittingJobRef.current) return;
    submittingJobRef.current = true;
    setIsSubmittingJob(true);
    setExecutionError(null);
    try {
      await window.mediaforge.enqueueJobs([
        {
          label: buildJobLabel(operationConfig),
          config: operationConfig,
        },
      ]);
    } catch (err) {
      setExecutionError(sanitizeExecutionError(err, 'Failed to add job to queue.'));
    } finally {
      submittingJobRef.current = false;
      setIsSubmittingJob(false);
    }
  };

  const handleRunNow = async () => {
    if (!builtCommand?.valid || submittingJobRef.current) return;
    submittingJobRef.current = true;
    setIsSubmittingJob(true);
    setExecutionError(null);
    try {
      await window.mediaforge.enqueueJobs([
        {
          label: buildJobLabel(operationConfig),
          config: operationConfig,
        },
      ]);
      setActiveTab('queue');
      await window.mediaforge.startQueue();
    } catch (err) {
      setExecutionError(sanitizeExecutionError(err, 'Failed to start job execution.'));
    } finally {
      submittingJobRef.current = false;
      setIsSubmittingJob(false);
    }
  };

  const handleAddBatchFiles = async () => {
    const files = await window.mediaforge.openFiles({
      multiple: true,
      filters: MEDIA_FILTERS,
    });
    if (files.length === 0) return;

    const recipe = findRecipeById(operationConfig.recipeId);
    const items = files.map((filePath) => ({
      label: recipe
        ? `${recipe.title} — ${fileNameBase(filePath)}`
        : fileNameBase(filePath),
      config: {
        ...operationConfig,
        inputPath: filePath,
        outputFileName: undefined,
        sourceMeta: undefined,
      },
    }));

    await window.mediaforge.enqueueJobs(items);
  };

  const handleSaveSettings = async (next: AppSettings) => {
    const saved = await window.mediaforge.saveSettings(next);
    setSettings(saved);
    const detected = await window.mediaforge.detectEnvironment();
    setEnvironment(detected);
    setBenchmarkState((prev) =>
      prev && prev.ffmpegPath === (detected.ffmpeg.path ?? '') ? prev : null
    );
  };

  const handleRedetect = async (
    overrideSettings?: Partial<AppSettings>
  ): Promise<FfmpegEnvironment> => {
    const hasPathOverride = Boolean(
      overrideSettings &&
        ((overrideSettings.ffmpegPath ?? settings.ffmpegPath).trim() !==
          settings.ffmpegPath.trim() ||
          (overrideSettings.ffprobePath ?? settings.ffprobePath).trim() !==
            settings.ffprobePath.trim() ||
          (overrideSettings.ffplayPath ?? settings.ffplayPath).trim() !==
            settings.ffplayPath.trim())
    );

    if (hasPathOverride) {
      // Preview unsaved draft binary paths without mutating effective app environment.
      return window.mediaforge.detectEnvironment(overrideSettings);
    }

    const detected = await window.mediaforge.detectEnvironment();
    setEnvironment(detected);
    setBenchmarkState((prev) =>
      prev && prev.ffmpegPath === (detected.ffmpeg.path ?? '') ? prev : null
    );
    return detected;
  };

  const activeBenchmark =
    benchmarkState && benchmarkState.ffmpegPath === (environment?.ffmpeg.path ?? '')
      ? benchmarkState.result
      : null;

  const hwIndicators = HW_VENDORS.map(({ key, label }) =>
    computeHwIndicator(key, label, environment, activeBenchmark)
  );
  const hasUntestedHw = hwIndicators.some((item) => item.state === 'detected-untested');
  const hasAnyDetectedHw = hwIndicators.some(
    (item) =>
      item.state === 'detected-untested' ||
      item.state === 'verified' ||
      item.state === 'unavailable'
  );

  const activeQueueCount = jobs.filter(
    (j) => j.status === 'queued' || j.status === 'running'
  ).length;

  return (
    <div
      className="app-shell"
      onDragEnter={handleGlobalDragEnter}
      onDragOver={handleGlobalDragOver}
      onDragLeave={handleGlobalDragLeave}
      onDrop={handleGlobalDrop}
    >
      {isDragging && (
        <div className="global-drop-overlay" data-testid="global-drop-overlay">
          <div className="global-drop-box">
            <Upload size={40} style={{ color: 'var(--accent)' }} />
            <div style={{ fontSize: 18, fontWeight: 700 }}>Drop Media File to Inspect</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Release to probe streams and load into MediaForge Studio
            </div>
          </div>
        </div>
      )}

      {/* Left Sidebar (240px) */}
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Clapperboard size={18} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="brand-title">MediaForge Studio</div>
            <div className="brand-subtitle">FFmpeg Desktop Workbench</div>
          </div>
          <button
            type="button"
            className="btn btn-sm theme-toggle-btn"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            aria-pressed={theme === 'light'}
            aria-label={theme === 'light' ? 'Switch to Night theme' : 'Switch to Day theme'}
            title={theme === 'light' ? 'Switch to Night theme' : 'Switch to Day theme'}
            data-testid="theme-toggle-btn"
          >
            {theme === 'light' ? <Sun size={13} /> : <Moon size={13} />}
            <span>{theme === 'light' ? 'Day' : 'Night'}</span>
          </button>
        </div>

        <nav className="sidebar-nav" role="tablist" aria-label="Main workspaces">
          <button
            ref={(el) => {
              tabRefs.current.inspector = el;
            }}
            id="main-tab-inspector"
            type="button"
            role="tab"
            aria-selected={activeTab === 'inspector'}
            aria-controls="main-panel-inspector"
            tabIndex={activeTab === 'inspector' ? 0 : -1}
            className={`nav-tab ${activeTab === 'inspector' ? 'active' : ''}`}
            onClick={() => setActiveTab('inspector')}
            onKeyDown={(e) => handleMainTabKeyDown(e, 0)}
            title="Media Inspector (Ctrl+1)"
            data-testid="tab-inspector"
          >
            <FileSearch size={16} />
            <span>Media Inspector</span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.recipes = el;
            }}
            id="main-tab-recipes"
            type="button"
            role="tab"
            aria-selected={activeTab === 'recipes'}
            aria-controls="main-panel-recipes"
            tabIndex={activeTab === 'recipes' ? 0 : -1}
            className={`nav-tab ${activeTab === 'recipes' ? 'active' : ''}`}
            onClick={() => setActiveTab('recipes')}
            onKeyDown={(e) => handleMainTabKeyDown(e, 1)}
            title="Recipe Library (Ctrl+2)"
            data-testid="tab-recipes"
          >
            <BookOpen size={16} />
            <span>Recipe Library</span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.builder = el;
            }}
            id="main-tab-builder"
            type="button"
            role="tab"
            aria-selected={activeTab === 'builder'}
            aria-controls="main-panel-builder"
            tabIndex={activeTab === 'builder' ? 0 : -1}
            className={`nav-tab ${activeTab === 'builder' ? 'active' : ''}`}
            onClick={() => setActiveTab('builder')}
            onKeyDown={(e) => handleMainTabKeyDown(e, 2)}
            title="Operation Builder (Ctrl+3)"
            data-testid="tab-builder"
          >
            <Sliders size={16} />
            <span>Operation Builder</span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.workflows = el;
            }}
            id="main-tab-workflows"
            type="button"
            role="tab"
            aria-selected={activeTab === 'workflows'}
            aria-controls="main-panel-workflows"
            tabIndex={activeTab === 'workflows' ? 0 : -1}
            className={`nav-tab ${activeTab === 'workflows' ? 'active' : ''}`}
            onClick={() => setActiveTab('workflows')}
            onKeyDown={(e) => handleMainTabKeyDown(e, 3)}
            title="Workflows (Ctrl+4)"
            data-testid="tab-workflows"
          >
            <GitBranch size={16} />
            <span>Workflows</span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.queue = el;
            }}
            id="main-tab-queue"
            type="button"
            role="tab"
            aria-selected={activeTab === 'queue'}
            aria-controls="main-panel-queue"
            tabIndex={activeTab === 'queue' ? 0 : -1}
            className={`nav-tab ${activeTab === 'queue' ? 'active' : ''}`}
            onClick={() => setActiveTab('queue')}
            onKeyDown={(e) => handleMainTabKeyDown(e, 4)}
            title="Batch Queue (Ctrl+5)"
            data-testid="tab-queue"
          >
            <ListOrdered size={16} />
            <span>Batch Queue</span>
            {activeQueueCount > 0 && (
              <span className="nav-badge" data-testid="queue-active-badge">
                {activeQueueCount}
              </span>
            )}
          </button>

          <button
            ref={(el) => {
              tabRefs.current.knowledge = el;
            }}
            id="main-tab-knowledge"
            type="button"
            role="tab"
            aria-selected={activeTab === 'knowledge'}
            aria-controls="main-panel-knowledge"
            tabIndex={activeTab === 'knowledge' ? 0 : -1}
            className={`nav-tab ${activeTab === 'knowledge' ? 'active' : ''}`}
            onClick={() => setActiveTab('knowledge')}
            onKeyDown={(e) => handleMainTabKeyDown(e, 5)}
            title="Knowledge & Offline Glossary (Ctrl+6)"
            data-testid="tab-knowledge"
          >
            <Library size={16} />
            <span>Knowledge</span>
          </button>
        </nav>

        <div className="sidebar-spacer" />

        {/* Environment Status Card */}
        <div className="env-card" data-testid="sidebar-env-card">
          <div className="env-card-header">
            <span>FFmpeg Toolchain</span>
            <span data-testid="env-summary-status">{getToolchainSummaryStatus(environment)}</span>
          </div>

          {(['ffmpeg', 'ffprobe', 'ffplay'] as const).map((bin) => {
            const status = environment?.[bin];
            const dotClass = !status
              ? 'warn'
              : status.available
              ? status.error
                ? 'warn'
                : 'ok'
              : 'err';
            const labelText = !status
              ? '…'
              : status.available
              ? status.version || 'OK'
              : status.path
              ? 'Invalid'
              : 'Missing';
            const tooltipText = !status
              ? `${bin}: Checking…`
              : status.available
              ? `${bin} ${status.version || 'available'} (${status.source})${
                  status.error ? ` — ${status.error}` : ''
                }`
              : `${bin}: ${status.error || 'Missing'}`;

            return (
              <div key={bin} className="env-row" data-testid={`env-status-${bin}`}>
                <span className="env-name">
                  <span className={`status-dot ${dotClass}`} />
                  {bin}
                </span>
                <span
                  className="env-version"
                  title={tooltipText}
                  aria-label={tooltipText}
                >
                  {labelText}
                </span>
              </div>
            );
          })}

          <div className="hw-pills" data-testid="env-hardware-pills">
            {hwIndicators.map((hw) => (
              <span
                key={hw.vendor}
                className={hw.className}
                style={hw.style}
                title={hw.tooltip}
                aria-label={hw.tooltip}
                data-hw-state={hw.state}
                data-testid={`hw-pill-${hw.vendor}`}
              >
                {hw.badgeText}
              </span>
            ))}
          </div>

          <div
            style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.3 }}
            data-testid="env-hardware-hint"
          >
            {!environment
              ? 'Checking encoders…'
              : hasUntestedHw
              ? 'Listed ≠ verified · Benchmark in Settings'
              : activeBenchmark && hasAnyDetectedHw
              ? 'Hardware status verified by benchmark'
              : 'No hardware encoders detected'}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-full"
          onClick={() => setIsQualityOpen(true)}
          data-testid="sidebar-quality-btn"
        >
          <Activity size={15} />
          Quality Check
        </button>

        <button
          type="button"
          className="btn btn-full"
          onClick={() => setIsSettingsOpen(true)}
          data-testid="sidebar-settings-btn"
        >
          <Settings size={15} />
          Settings
        </button>
      </aside>

      {/* Main Content + Docked CommandPreview */}
      <main className="main-column">
        <div
          className="workspace-scroll"
          role="tabpanel"
          id={`main-panel-${activeTab}`}
          aria-labelledby={`main-tab-${activeTab}`}
        >
          {activeTab === 'inspector' && (
            <MediaInspector
              probeResult={probeResult}
              isProbing={isProbing}
              statusError={statusError}
              onBrowseFile={() => void handleBrowseMediaFile(true)}
              onPreviewInFfplay={(filePath) => window.mediaforge.previewInFfplay(filePath)}
              onSendToBuilder={() => setActiveTab('builder')}
              onBrowseRecipes={() => setActiveTab('recipes')}
              onOpenQueue={() => setActiveTab('queue')}
              onOpenKnowledgeArticle={openKnowledgeArticle}
              onOpenGlossaryTerm={openGlossaryTerm}
            />
          )}

          {activeTab === 'recipes' && (
            <RecipeLibrary
              environment={environment}
              probeResult={probeResult}
              activeRecipeId={operationConfig.recipeId}
              customPresets={customPresets}
              activePresetId={activePresetId}
              onApplyRecipe={handleApplyRecipe}
              onApplyPreset={handleApplyPreset}
              onSavePreset={handleSavePreset}
              onDeletePreset={handleDeletePreset}
              onExportPresets={handleExportPresets}
              onImportPresets={handleImportPresets}
            />
          )}

          {activeTab === 'builder' && (
            <OperationBuilder
              config={operationConfig}
              environment={environment}
              builtCommand={builtCommand}
              probeResult={probeResult}
              onChange={setOperationConfig}
              onBrowseInput={() => void handleBrowseMediaFile(false)}
              onBrowseOutputDir={async () => {
                const dir = await window.mediaforge.openDirectory();
                if (dir) {
                  setOperationConfig((prev) => ({ ...prev, outputDir: dir }));
                }
              }}
              onBrowseSubtitleFile={async () => {
                const picked = await window.mediaforge.openFiles({
                  multiple: false,
                  filters: [
                    { name: 'Subtitle Files', extensions: ['srt', 'vtt', 'ass', 'ssa'] },
                    { name: 'All Files', extensions: ['*'] },
                  ],
                });
                if (picked.length > 0) {
                  setOperationConfig((prev) => ({
                    ...prev,
                    subtitles: { ...prev.subtitles, subtitleFilePath: picked[0] },
                  }));
                }
              }}
              onResetDefaults={() => {
                setActivePresetId(undefined);
                setOperationConfig((prev) => ({
                  ...createDefaultOperationConfig(
                    prev.inputPath,
                    settings.overwriteByDefault
                  ),
                  sourceMeta: prev.sourceMeta,
                }));
              }}
              onSavePreset={handleSavePreset}
              isSubmitting={isSubmittingJob}
              executionError={executionError}
              onDismissExecutionError={() => setExecutionError(null)}
              onAddToQueue={handleAddToQueue}
              onRunNow={handleRunNow}
              onOpenKnowledgeArticle={openKnowledgeArticle}
              onOpenGlossaryTerm={openGlossaryTerm}
            />
          )}

          {activeTab === 'workflows' && (
            <WorkflowEditor
              savedWorkflows={savedWorkflows}
              probeResult={probeResult}
              settings={settings}
              inputPath={operationConfig.inputPath}
              outputDir={operationConfig.outputDir ?? ''}
              onBrowseInput={() => void handleBrowseMediaFile(false)}
              onSaveWorkflow={async (wf) => {
                const saved = await window.mediaforge.saveWorkflow(wf);
                setSavedWorkflows((prev) => {
                  const idx = prev.findIndex((item) => item.id === saved.id);
                  if (idx >= 0) {
                    const next = [...prev];
                    next[idx] = saved;
                    return next;
                  }
                  return [...prev, saved];
                });
                return saved;
              }}
              onDeleteWorkflow={async (workflowId) => {
                const removed = await window.mediaforge.deleteWorkflow(workflowId);
                if (removed) {
                  setSavedWorkflows((prev) => prev.filter((item) => item.id !== workflowId));
                }
                return removed;
              }}
              onExportWorkflow={async (wf) => {
                return window.mediaforge.exportWorkflow(wf);
              }}
              onImportWorkflow={async () => {
                const result = await window.mediaforge.importWorkflow();
                if (!result.canceled && result.workflow) {
                  const imported = result.workflow;
                  setSavedWorkflows((prev) => [...prev, imported]);
                  return imported;
                }
                return null;
              }}
              onEnqueueWorkflow={async (config, label) => {
                await window.mediaforge.enqueueJobs([{ label, config }]);
                setActiveTab('queue');
              }}
            />
          )}

          {activeTab === 'queue' && (
            <BatchQueue
              jobs={jobs}
              historyEntries={historyEntries}
              hasRecoveredQueue={hasRecoveredQueue}
              onAddBatchFiles={handleAddBatchFiles}
              onStartQueue={async () => {
                setHasRecoveredQueue(false);
                await window.mediaforge.startQueue();
              }}
              onResumeQueue={async () => {
                setHasRecoveredQueue(false);
                await window.mediaforge.resumeQueue();
              }}
              onRetryJob={async (jobId) => {
                await window.mediaforge.retryJob(jobId);
              }}
              onReorderQueue={async (orderedJobIds) => {
                await window.mediaforge.reorderQueue(orderedJobIds);
              }}
              onCancelJob={async (jobId) => {
                await window.mediaforge.cancelJob(jobId);
              }}
              onRemoveJob={async (jobId) => {
                await window.mediaforge.removeJob(jobId);
              }}
              onClearFinished={() => window.mediaforge.clearFinishedJobs()}
              onOpenPathInFolder={(filePath) => window.mediaforge.openPathInFolder(filePath)}
              onRemoveHistoryEntry={async (entryId) => {
                const removed = await window.mediaforge.removeHistoryEntry(entryId);
                if (removed) {
                  setHistoryEntries((prev) => prev.filter((e) => e.id !== entryId));
                }
              }}
              onClearHistory={async () => {
                await window.mediaforge.clearHistory();
                setHistoryEntries([]);
              }}
              onExportHistory={(format: HistoryExportFormat): Promise<HistoryExportResult> =>
                window.mediaforge.exportHistory(format)
              }
              onOpenInspector={() => setActiveTab('inspector')}
              onOpenRecipes={() => setActiveTab('recipes')}
              onOpenKnowledgeArticle={openKnowledgeArticle}
            />
          )}

          {activeTab === 'knowledge' && (
            <KnowledgeCenter
              initialArticleId={knowledgeArticleId}
              initialView={knowledgeView}
              initialGlossaryTermId={knowledgeGlossaryTermId}
              navigationToken={knowledgeNavToken}
              onOpenRecipes={() => setActiveTab('recipes')}
              onOpenBuilder={() => setActiveTab('builder')}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          )}
        </div>

        <CommandPreview
          builtCommand={builtCommand}
          shellSyntax={settings.shellSyntax}
          isSubmitting={isSubmittingJob}
          executionError={executionError}
          onDismissExecutionError={() => setExecutionError(null)}
          onShellSyntaxChange={(syntax) => void handleShellSyntaxChange(syntax)}
          onAddToQueue={handleAddToQueue}
          onRunNow={handleRunNow}
        />
      </main>

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        environment={environment}
        benchmarkResult={activeBenchmark}
        onBenchmarkComplete={(res) => {
          setBenchmarkState({
            ffmpegPath: environment?.ffmpeg.path ?? '',
            result: res,
          });
        }}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
        onRedetect={handleRedetect}
      />

      <QualityModal
        isOpen={isQualityOpen}
        ffmpegAvailable={Boolean(environment?.ffmpeg.available)}
        defaultReferencePath={operationConfig.inputPath}
        onClose={() => setIsQualityOpen(false)}
        onOpenGlossaryTerm={(termId) => {
          setIsQualityOpen(false);
          openGlossaryTerm(termId);
        }}
      />
    </div>
  );
}

export default App;
