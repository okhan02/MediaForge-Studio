import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  FolderOpen,
  RefreshCw,
  Save,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Gauge,
} from 'lucide-react';
import type {
  AppSettings,
  BenchmarkEncodersResult,
  FfmpegEnvironment,
  ShellSyntax,
} from '../../shared/types';

export interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  environment: FfmpegEnvironment | null;
  benchmarkResult?: BenchmarkEncodersResult | null;
  onBenchmarkComplete?: (result: BenchmarkEncodersResult) => void;
  onClose: () => void;
  onSave: (next: AppSettings) => Promise<void>;
  onRedetect: (overrideSettings?: Partial<AppSettings>) => Promise<FfmpegEnvironment>;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function sanitizeRendererError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const clean = raw
    .replace(/^Error invoking remote method '[^']+':\s*(?:[A-Za-z]*Error:\s*)?/i, '')
    .split(/\r?\n/)[0]
    ?.trim();
  return clean || fallback;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  environment,
  benchmarkResult: externalBenchmarkResult = null,
  onBenchmarkComplete,
  onClose,
  onSave,
  onRedetect,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [previewEnvironment, setPreviewEnvironment] = useState<FfmpegEnvironment | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [localBenchmarkResult, setLocalBenchmarkResult] =
    useState<BenchmarkEncodersResult | null>(externalBenchmarkResult);
  const [redetectError, setRedetectError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const detectingRef = useRef(false);
  const savingRef = useRef(false);
  const benchmarkingRef = useRef(false);
  const mountedRef = useRef(true);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Initialize draft only when the modal transitions from closed to open,
  // so background benchmark/settings updates never overwrite unsaved edits.
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setDraft(settings);
      setPreviewEnvironment(null);
      setRedetectError(null);
      setSaveError(null);
      setBenchmarkError(null);
      setLocalBenchmarkResult(externalBenchmarkResult);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, settings, externalBenchmarkResult]);

  // Synchronize benchmark results separately without touching draft state.
  useEffect(() => {
    if (isOpen) {
      setLocalBenchmarkResult(externalBenchmarkResult);
    }
  }, [isOpen, externalBenchmarkResult]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      const firstFocusable = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      firstFocusable?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!savingRef.current) {
          onClose();
        }
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusable = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasUnsavedBinaryPathChanges =
    draft.ffmpegPath.trim() !== settings.ffmpegPath.trim() ||
    draft.ffprobePath.trim() !== settings.ffprobePath.trim() ||
    draft.ffplayPath.trim() !== settings.ffplayPath.trim();

  const displayedEnvironment = previewEnvironment ?? environment;
  const activeBenchmarkResult = localBenchmarkResult ?? externalBenchmarkResult;
  const isBusy = isDetecting || isSaving || isBenchmarking;

  const browseExecutable = async (field: 'ffmpegPath' | 'ffprobePath' | 'ffplayPath') => {
    if (isBusy) return;
    try {
      const picked = await window.mediaforge.openFiles({
        multiple: false,
        filters: [{ name: 'Executables', extensions: ['exe', '*'] }],
      });
      if (picked.length > 0 && mountedRef.current) {
        setDraft((prev) => ({ ...prev, [field]: picked[0] }));
        setPreviewEnvironment(null);
        setRedetectError(null);
        setSaveError(null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setSaveError(sanitizeRendererError(err, 'Failed to open executable picker.'));
      }
    }
  };

  const browseOutputDir = async () => {
    if (isBusy) return;
    try {
      const dir = await window.mediaforge.openDirectory();
      if (dir && mountedRef.current) {
        setDraft((prev) => ({ ...prev, defaultOutputDir: dir }));
        setSaveError(null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setSaveError(sanitizeRendererError(err, 'Failed to open directory picker.'));
      }
    }
  };

  const handleRedetect = async () => {
    if (detectingRef.current || isDetecting) return;
    detectingRef.current = true;
    setIsDetecting(true);
    setRedetectError(null);
    try {
      const detected = await onRedetect(hasUnsavedBinaryPathChanges ? draft : undefined);
      if (mountedRef.current) {
        setPreviewEnvironment(hasUnsavedBinaryPathChanges ? detected : null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setRedetectError(sanitizeRendererError(err, 'Failed to detect FFmpeg binaries.'));
      }
    } finally {
      detectingRef.current = false;
      if (mountedRef.current) {
        setIsDetecting(false);
      }
    }
  };

  const handleSave = async () => {
    if (savingRef.current || isSaving) return;
    savingRef.current = true;
    setIsSaving(true);
    setSaveError(null);
    try {
      await onSave(draft);
      if (mountedRef.current) {
        onClose();
      }
    } catch (err) {
      if (mountedRef.current) {
        setSaveError(sanitizeRendererError(err, 'Failed to save settings.'));
      }
    } finally {
      savingRef.current = false;
      if (mountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  const handleRunBenchmark = async () => {
    if (benchmarkingRef.current || isBenchmarking) return;
    if (hasUnsavedBinaryPathChanges || !environment?.ffmpeg.available) return;
    if (typeof window.mediaforge.benchmarkEncoders !== 'function') {
      setBenchmarkError('Encoder benchmark API is unavailable in this environment.');
      return;
    }

    benchmarkingRef.current = true;
    setIsBenchmarking(true);
    setBenchmarkError(null);
    try {
      const res = await window.mediaforge.benchmarkEncoders();
      if (!mountedRef.current) return;
      setLocalBenchmarkResult(res);
      onBenchmarkComplete?.(res);
    } catch (err) {
      if (mountedRef.current) {
        setBenchmarkError(sanitizeRendererError(err, 'Encoder benchmark failed.'));
      }
    } finally {
      benchmarkingRef.current = false;
      if (mountedRef.current) {
        setIsBenchmarking(false);
      }
    }
  };

  const benchmarkDisabledReason = hasUnsavedBinaryPathChanges
    ? 'Save & Close (or revert) unsaved binary path changes before running a benchmark so results match the active FFmpeg toolchain.'
    : !environment?.ffmpeg.available
    ? 'FFmpeg is currently unavailable. Configure a valid FFmpeg executable and save settings to run benchmarks.'
    : null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      aria-busy={isBusy}
      data-testid="settings-modal"
    >
      <div className="modal-panel" ref={panelRef}>
        <div className="modal-header">
          <h2 id="settings-modal-title" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
            Settings &amp; Binary Paths
          </h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close settings"
            data-testid="settings-close-btn"
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className="card-elevated stack-sm">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <strong style={{ fontSize: 13 }}>
                {previewEnvironment && hasUnsavedBinaryPathChanges
                  ? 'Draft Tooling Preview (Unsaved)'
                  : 'Detected Tooling Status'}
              </strong>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleRedetect()}
                disabled={isDetecting || isSaving}
                data-testid="settings-redetect-btn"
              >
                <RefreshCw size={13} />
                {isDetecting ? 'Detecting…' : 'Re-detect Binaries'}
              </button>
            </div>

            {previewEnvironment && hasUnsavedBinaryPathChanges && (
              <div
                className="alert alert-warning"
                role="status"
                data-testid="settings-draft-preview-notice"
              >
                <div className="alert-content">
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    Previewing unsaved binary paths. Click <strong>Save &amp; Close</strong> to
                    apply them, or <strong>Cancel</strong> to keep the current active toolchain.
                  </div>
                </div>
              </div>
            )}

            {redetectError && (
              <div className="alert alert-danger" role="alert" data-testid="settings-redetect-error">
                <div className="alert-content">{redetectError}</div>
              </div>
            )}

            {(['ffmpeg', 'ffprobe', 'ffplay'] as const).map((bin) => {
              const info = displayedEnvironment?.[bin];
              const hasFallbackWarning = Boolean(info?.available && info.error);
              const detailText = info?.available
                ? `${info.version || 'available'}${info.path ? ` (${info.path})` : ''}`
                : info?.error || 'Missing';
              return (
                <div key={bin} className="env-row" style={{ fontSize: 12 }} data-testid={`settings-env-${bin}`}>
                  <span className="env-name">
                    {info?.available ? (
                      hasFallbackWarning ? (
                        <AlertTriangle size={13} style={{ color: 'var(--warning)' }} />
                      ) : (
                        <CheckCircle2 size={13} style={{ color: 'var(--success)' }} />
                      )
                    ) : (
                      <XCircle size={13} style={{ color: 'var(--danger)' }} />
                    )}
                    {bin}
                  </span>
                  <span
                    className="mono"
                    title={info?.error ? `${detailText} — ${info.error}` : detailText}
                    style={{
                      color: 'var(--text-secondary)',
                      fontSize: 11.5,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: '72%',
                    }}
                  >
                    {detailText}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="stack-md">
            <div className="field">
              <label className="field-label" htmlFor="settings-ffmpeg-path">
                FFmpeg Executable Path
                <span className="field-hint">blank = auto-detect (PATH / C:\ffmpeg\bin)</span>
              </label>
              <div className="input-row">
                <input
                  id="settings-ffmpeg-path"
                  type="text"
                  className="input mono"
                  placeholder="Auto-detect"
                  value={draft.ffmpegPath}
                  disabled={isSaving}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, ffmpegPath: e.target.value }));
                    setPreviewEnvironment(null);
                  }}
                  data-testid="settings-ffmpeg-path"
                />
                <button
                  type="button"
                  className="btn"
                  disabled={isBusy}
                  onClick={() => void browseExecutable('ffmpegPath')}
                >
                  <FolderOpen size={14} />
                  Browse
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="settings-ffprobe-path">
                FFprobe Executable Path
              </label>
              <div className="input-row">
                <input
                  id="settings-ffprobe-path"
                  type="text"
                  className="input mono"
                  placeholder="Auto-detect"
                  value={draft.ffprobePath}
                  disabled={isSaving}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, ffprobePath: e.target.value }));
                    setPreviewEnvironment(null);
                  }}
                  data-testid="settings-ffprobe-path"
                />
                <button
                  type="button"
                  className="btn"
                  disabled={isBusy}
                  onClick={() => void browseExecutable('ffprobePath')}
                >
                  <FolderOpen size={14} />
                  Browse
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="settings-ffplay-path">
                FFplay Executable Path
              </label>
              <div className="input-row">
                <input
                  id="settings-ffplay-path"
                  type="text"
                  className="input mono"
                  placeholder="Auto-detect"
                  value={draft.ffplayPath}
                  disabled={isSaving}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, ffplayPath: e.target.value }));
                    setPreviewEnvironment(null);
                  }}
                  data-testid="settings-ffplay-path"
                />
                <button
                  type="button"
                  className="btn"
                  disabled={isBusy}
                  onClick={() => void browseExecutable('ffplayPath')}
                >
                  <FolderOpen size={14} />
                  Browse
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="settings-output-dir">
                Default Output Directory
                <span className="field-hint">blank = same folder as input</span>
              </label>
              <div className="input-row">
                <input
                  id="settings-output-dir"
                  type="text"
                  className="input mono"
                  placeholder="Same directory as input file"
                  value={draft.defaultOutputDir}
                  disabled={isSaving}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, defaultOutputDir: e.target.value }))
                  }
                  data-testid="settings-output-dir"
                />
                <button
                  type="button"
                  className="btn"
                  disabled={isBusy}
                  onClick={() => void browseOutputDir()}
                >
                  <FolderOpen size={14} />
                  Browse
                </button>
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="settings-output-suffix">
                  Default Output Suffix
                </label>
                <input
                  id="settings-output-suffix"
                  type="text"
                  className="input mono"
                  placeholder="_forge"
                  value={draft.defaultOutputSuffix}
                  disabled={isSaving}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, defaultOutputSuffix: e.target.value }))
                  }
                  data-testid="settings-output-suffix"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="settings-shell-syntax">
                  Default Shell Quoting
                  <span className="field-hint">quoting style for copied commands</span>
                </label>
                <select
                  id="settings-shell-syntax"
                  className="select"
                  value={draft.shellSyntax}
                  disabled={isSaving}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      shellSyntax: e.target.value as ShellSyntax,
                    }))
                  }
                  data-testid="settings-shell-syntax"
                >
                  <option value="powershell">PowerShell</option>
                  <option value="bash">Bash</option>
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="settings-max-concurrency">
                  Max Parallel Jobs (CPU / Total)
                  <span className="field-hint">1 = sequential (default), max 4</span>
                </label>
                <select
                  id="settings-max-concurrency"
                  className="select"
                  value={draft.maxConcurrency ?? 1}
                  disabled={isSaving}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      maxConcurrency: Number.parseInt(e.target.value, 10),
                    }))
                  }
                  data-testid="settings-max-concurrency"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'worker (sequential)' : 'workers'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="settings-max-hw-concurrency">
                  Max Hardware GPU Jobs
                  <span className="field-hint">Caps NVENC/QSV/AMF sessions (1–2)</span>
                </label>
                <select
                  id="settings-max-hw-concurrency"
                  className="select"
                  value={draft.maxHardwareConcurrency ?? 1}
                  disabled={isSaving}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      maxHardwareConcurrency: Number.parseInt(e.target.value, 10),
                    }))
                  }
                  data-testid="settings-max-hw-concurrency"
                >
                  <option value={1}>1 GPU session</option>
                  <option value={2}>2 GPU sessions</option>
                </select>
              </div>
            </div>

            <div className="card-elevated stack-sm" data-testid="settings-benchmark-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 13 }}>Encoder Benchmark (Synthetic 720p)</strong>
                  <div className="field-hint">
                    Tests whether listed GPU (NVENC/QSV/AMF) and CPU encoders actually initialize on your machine without touching user files.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void handleRunBenchmark()}
                  disabled={isBenchmarking || isSaving || Boolean(benchmarkDisabledReason)}
                  title={benchmarkDisabledReason ?? undefined}
                  data-testid="settings-benchmark-btn"
                >
                  <Gauge size={13} />
                  {isBenchmarking ? 'Benchmarking…' : 'Run Benchmark'}
                </button>
              </div>

              {benchmarkDisabledReason && (
                <div
                  className="field-hint"
                  role="status"
                  data-testid="settings-benchmark-disabled-reason"
                >
                  {benchmarkDisabledReason}
                </div>
              )}

              {benchmarkError && (
                <div className="alert alert-danger" role="alert" data-testid="settings-benchmark-error">
                  <div className="alert-content">{benchmarkError}</div>
                </div>
              )}

              {activeBenchmarkResult && (
                <div className="stack-xs" data-testid="settings-benchmark-results">
                  {activeBenchmarkResult.results.map((item) => (
                    <div
                      key={item.encoder}
                      className="env-row"
                      style={{ fontSize: 12, gap: 8 }}
                      data-testid={`benchmark-row-${item.encoder}`}
                    >
                      <span className="env-name mono">
                        {item.usable ? (
                          <CheckCircle2 size={13} style={{ color: 'var(--success)' }} />
                        ) : (
                          <XCircle size={13} style={{ color: 'var(--danger)' }} />
                        )}
                        {item.encoder}
                      </span>
                      <span className="mono" style={{ color: 'var(--text-secondary)', fontSize: 11.5 }}>
                        {item.usable
                          ? `Usable · ${item.fps ?? '—'} fps${
                              item.speedFactor !== undefined ? ` (${item.speedFactor}x)` : ''
                            }`
                          : `Unavailable · ${item.errorReason ?? 'Init failed'}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {saveError && (
              <div className="alert alert-danger" role="alert" data-testid="settings-save-error">
                <div className="alert-content">{saveError}</div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn"
            onClick={onClose}
            disabled={isSaving}
            data-testid="settings-cancel-btn"
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleSave()}
            disabled={isSaving || isDetecting}
            data-testid="settings-save-btn"
          >
            <Save size={14} />
            {isSaving ? 'Saving…' : 'Save & Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
