import React, { useEffect, useState } from 'react';
import { X, FolderOpen, RefreshCw, Save, CheckCircle2, XCircle, Gauge } from 'lucide-react';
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
  onClose: () => void;
  onSave: (next: AppSettings) => Promise<void>;
  onRedetect: (overrideSettings: Partial<AppSettings>) => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  environment,
  onClose,
  onSave,
  onRedetect,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [benchmarkResult, setBenchmarkResult] = useState<BenchmarkEncodersResult | null>(null);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const browseExecutable = async (field: 'ffmpegPath' | 'ffprobePath' | 'ffplayPath') => {
    const picked = await window.mediaforge.openFiles({
      multiple: false,
      filters: [{ name: 'Executables', extensions: ['exe', '*'] }],
    });
    if (picked.length > 0) {
      setDraft((prev) => ({ ...prev, [field]: picked[0] }));
    }
  };

  const browseOutputDir = async () => {
    const dir = await window.mediaforge.openDirectory();
    if (dir) {
      setDraft((prev) => ({ ...prev, defaultOutputDir: dir }));
    }
  };

  const handleRedetect = async () => {
    setIsDetecting(true);
    try {
      await onRedetect(draft);
    } finally {
      setIsDetecting(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunBenchmark = async () => {
    if (typeof window.mediaforge.benchmarkEncoders !== 'function') return;
    setIsBenchmarking(true);
    setBenchmarkError(null);
    try {
      const res = await window.mediaforge.benchmarkEncoders();
      setBenchmarkResult(res);
    } catch (err) {
      setBenchmarkError(err instanceof Error ? err.message : 'Encoder benchmark failed.');
    } finally {
      setIsBenchmarking(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      data-testid="settings-modal"
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="settings-modal-title" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
            Settings &amp; Binary Paths
          </h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            aria-label="Close settings"
            data-testid="settings-close-btn"
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className="card-elevated stack-sm">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <strong style={{ fontSize: 13 }}>Detected Tooling Status</strong>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleRedetect}
                disabled={isDetecting}
                data-testid="settings-redetect-btn"
              >
                <RefreshCw size={13} />
                {isDetecting ? 'Detecting…' : 'Re-detect Binaries'}
              </button>
            </div>

            {(['ffmpeg', 'ffprobe', 'ffplay'] as const).map((bin) => {
              const info = environment?.[bin];
              return (
                <div key={bin} className="env-row" style={{ fontSize: 12 }}>
                  <span className="env-name">
                    {info?.available ? (
                      <CheckCircle2 size={13} style={{ color: 'var(--success)' }} />
                    ) : (
                      <XCircle size={13} style={{ color: 'var(--danger)' }} />
                    )}
                    {bin}
                  </span>
                  <span className="mono" style={{ color: 'var(--text-secondary)', fontSize: 11.5 }}>
                    {info?.available
                      ? `${info.version || 'available'} (${info.path})`
                      : info?.error || 'Missing'}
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
                  onChange={(e) => setDraft((prev) => ({ ...prev, ffmpegPath: e.target.value }))}
                  data-testid="settings-ffmpeg-path"
                />
                <button type="button" className="btn" onClick={() => browseExecutable('ffmpegPath')}>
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
                  onChange={(e) => setDraft((prev) => ({ ...prev, ffprobePath: e.target.value }))}
                  data-testid="settings-ffprobe-path"
                />
                <button type="button" className="btn" onClick={() => browseExecutable('ffprobePath')}>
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
                  onChange={(e) => setDraft((prev) => ({ ...prev, ffplayPath: e.target.value }))}
                  data-testid="settings-ffplay-path"
                />
                <button type="button" className="btn" onClick={() => browseExecutable('ffplayPath')}>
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
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, defaultOutputDir: e.target.value }))
                  }
                  data-testid="settings-output-dir"
                />
                <button type="button" className="btn" onClick={browseOutputDir}>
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
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, defaultOutputSuffix: e.target.value }))
                  }
                  data-testid="settings-output-suffix"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="settings-shell-syntax">
                  Default Shell Quoting
                </label>
                <select
                  id="settings-shell-syntax"
                  className="select"
                  value={draft.shellSyntax}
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
                    Tests whether compiled encoders initialize on your GPU/CPU without touching user files.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void handleRunBenchmark()}
                  disabled={isBenchmarking || !environment?.ffmpeg.available}
                  data-testid="settings-benchmark-btn"
                >
                  <Gauge size={13} />
                  {isBenchmarking ? 'Benchmarking…' : 'Run Benchmark'}
                </button>
              </div>

              {benchmarkError && (
                <div className="alert alert-danger" role="alert">
                  <div className="alert-content">{benchmarkError}</div>
                </div>
              )}

              {benchmarkResult && (
                <div className="stack-xs" data-testid="settings-benchmark-results">
                  {benchmarkResult.results.map((item) => (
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
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={isSaving}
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
