import React, { useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, FolderOpen, Play, X } from 'lucide-react';
import type {
  QualityAnalysisResult,
  QualityMetric,
} from '../../shared/types';
import { DisclosureSection } from './GlossaryHelp';

export interface QualityModalProps {
  isOpen: boolean;
  ffmpegAvailable: boolean;
  defaultReferencePath?: string;
  onClose: () => void;
  onOpenGlossaryTerm?: (termId?: string) => void;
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

export const QualityModal: React.FC<QualityModalProps> = ({
  isOpen,
  ffmpegAvailable,
  defaultReferencePath = '',
  onClose,
  onOpenGlossaryTerm,
}) => {
  const [referencePath, setReferencePath] = useState(defaultReferencePath);
  const [distortedPath, setDistortedPath] = useState('');
  const [metrics, setMetrics] = useState<Record<QualityMetric, boolean>>({
    ssim: true,
    psnr: true,
    vmaf: false,
  });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QualityAnalysisResult | null>(null);
  const [lastRequestedMetrics, setLastRequestedMetrics] = useState<QualityMetric[]>([]);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const analyzingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearOutdatedResults = () => {
    setError(null);
    setResult(null);
    setLastRequestedMetrics([]);
  };

  useEffect(() => {
    if (isOpen && defaultReferencePath && !referencePath) {
      setReferencePath(defaultReferencePath);
      setResult(null);
      setLastRequestedMetrics([]);
    }
  }, [isOpen, defaultReferencePath, referencePath]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      const firstInput = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      firstInput?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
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

  const browseFile = async (target: 'reference' | 'distorted') => {
    if (analyzingRef.current) return;
    try {
      const picked = await window.mediaforge.openFiles({
        multiple: false,
        filters: [
          { name: 'Media Files', extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      });
      if (picked.length > 0 && mountedRef.current) {
        const nextPath = picked[0];
        if (target === 'reference') {
          if (nextPath !== referencePath) clearOutdatedResults();
          setReferencePath(nextPath);
        } else {
          if (nextPath !== distortedPath) clearOutdatedResults();
          setDistortedPath(nextPath);
        }
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(sanitizeRendererError(err, 'Failed to open file picker.'));
      }
    }
  };

  const selectedMetrics = (['ssim', 'psnr', 'vmaf'] as QualityMetric[]).filter(
    (m) => metrics[m]
  );

  const handleAnalyze = async () => {
    if (analyzingRef.current || isAnalyzing) return;
    if (!ffmpegAvailable) {
      setError('FFmpeg is not available. Configure a valid FFmpeg path in Settings first.');
      return;
    }
    if (typeof window.mediaforge.analyzeMediaQuality !== 'function') {
      setError('Quality analysis API is unavailable in this environment.');
      return;
    }

    const refTrimmed = referencePath.trim();
    const distTrimmed = distortedPath.trim();

    setError(null);
    setResult(null);

    if (!refTrimmed || !distTrimmed) {
      setError('Select both a reference (original) file and an encoded/distorted file.');
      return;
    }
    if (refTrimmed.toLowerCase() === distTrimmed.toLowerCase()) {
      setError('Reference and distorted media paths must point to different files.');
      return;
    }
    if (selectedMetrics.length === 0) {
      setError('Select at least one quality metric (SSIM, PSNR, or VMAF).');
      return;
    }

    analyzingRef.current = true;
    setIsAnalyzing(true);
    const requested = [...selectedMetrics];
    try {
      const res = await window.mediaforge.analyzeMediaQuality({
        referencePath: refTrimmed,
        distortedPath: distTrimmed,
        metrics: requested,
      });
      if (!mountedRef.current) return;
      setLastRequestedMetrics(requested);
      setResult(res);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(sanitizeRendererError(err, 'Quality analysis failed.'));
    } finally {
      analyzingRef.current = false;
      if (mountedRef.current) {
        setIsAnalyzing(false);
      }
    }
  };

  const renderPsnrDisplay = (res: QualityAnalysisResult): string => {
    if (res.psnrInfinite || res.psnrAvg === Number.POSITIVE_INFINITY) {
      return '∞ dB (Identical)';
    }
    if (res.psnrAvg !== undefined && Number.isFinite(res.psnrAvg)) {
      return `${res.psnrAvg.toFixed(2)} dB`;
    }
    return lastRequestedMetrics.includes('psnr') ? 'Unavailable' : 'Not selected';
  };

  const renderSsimDisplay = (res: QualityAnalysisResult): string => {
    if (res.ssimAll !== undefined && Number.isFinite(res.ssimAll)) {
      return res.ssimAll.toFixed(4);
    }
    return lastRequestedMetrics.includes('ssim') ? 'Unavailable' : 'Not selected';
  };

  const renderVmafDisplay = (res: QualityAnalysisResult): string => {
    if (res.vmafMean !== undefined && Number.isFinite(res.vmafMean)) {
      return res.vmafMean.toFixed(2);
    }
    if (!lastRequestedMetrics.includes('vmaf')) {
      return 'Not selected';
    }
    return res.libvmafAvailable ? 'Unavailable' : 'Unavailable (no libvmaf)';
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quality-modal-title"
      aria-busy={isAnalyzing}
      data-testid="quality-modal"
    >
      <div className="modal-panel" ref={panelRef}>
        <div className="modal-header">
          <h2 id="quality-modal-title" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
            <Activity size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Media Quality Analysis (SSIM / PSNR / VMAF)
          </h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            aria-label="Close quality analysis"
            data-testid="quality-close-btn"
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body stack-md">
          {!ffmpegAvailable && (
            <div
              className="alert alert-warning"
              role="status"
              data-testid="quality-ffmpeg-warning"
            >
              <div className="alert-content">
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  FFmpeg is not available. Configure a valid FFmpeg executable in Settings before
                  running quality analysis.
                </div>
              </div>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="quality-reference-path">
              Reference File (Original Source)
            </label>
            <div className="input-row">
              <input
                id="quality-reference-path"
                type="text"
                className="input mono"
                placeholder="Select original source video..."
                value={referencePath}
                disabled={isAnalyzing}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next !== referencePath) clearOutdatedResults();
                  setReferencePath(next);
                }}
                data-testid="quality-reference-input"
              />
              <button
                type="button"
                className="btn"
                disabled={isAnalyzing}
                onClick={() => void browseFile('reference')}
                data-testid="quality-browse-reference-btn"
              >
                <FolderOpen size={14} />
                Browse
              </button>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="quality-distorted-path">
              Encoded / Distorted File
            </label>
            <div className="input-row">
              <input
                id="quality-distorted-path"
                type="text"
                className="input mono"
                placeholder="Select encoded output video..."
                value={distortedPath}
                disabled={isAnalyzing}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next !== distortedPath) clearOutdatedResults();
                  setDistortedPath(next);
                }}
                data-testid="quality-distorted-input"
              />
              <button
                type="button"
                className="btn"
                disabled={isAnalyzing}
                onClick={() => void browseFile('distorted')}
                data-testid="quality-browse-distorted-btn"
              >
                <FolderOpen size={14} />
                Browse
              </button>
            </div>
          </div>

          <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'ssim', label: 'SSIM (structural similarity)' },
                { id: 'psnr', label: 'PSNR (Peak Signal-to-Noise Ratio)' },
                { id: 'vmaf', label: 'VMAF (perceptual score)' },
              ] as const
            ).map((m) => (
              <label key={m.id} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={metrics[m.id]}
                  disabled={isAnalyzing}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setMetrics((prev) => ({ ...prev, [m.id]: checked }));
                    clearOutdatedResults();
                  }}
                  data-testid={`quality-metric-${m.id}`}
                />
                <span>{m.label}</span>
              </label>
            ))}
          </div>

          <DisclosureSection
            id="quality-metrics-help"
            summary="How to read SSIM, PSNR, VMAF & SAR normalization"
            testId="quality-metrics-help"
          >
            <p className="term-help-text">
              <strong>SSIM</strong> is typically reported from 0 to 1 in FFmpeg (values closer to
              1.0 indicate greater structural similarity).{' '}
              <strong>PSNR (Peak Signal-to-Noise Ratio)</strong> is measured in dB — higher scores
              indicate less measured pixel error, and{' '}
              <code className="knowledge-inline-code">∞ dB</code> indicates zero measured error
              between the compared samples. <strong>VMAF</strong> estimates perceptual quality from
              0 to 100 and requires an FFmpeg build with{' '}
              <code className="knowledge-inline-code">libvmaf</code>. These objective scores are
              helpful guides, not a guarantee of subjective quality.
            </p>
            <p className="term-help-text">
              MediaForge normalizes comparisons with{' '}
              <code className="knowledge-inline-code">scale2ref</code> and{' '}
              <code className="knowledge-inline-code">setsar=1</code> so Sample Aspect Ratio (SAR)
              differences do not skew scores.
            </p>
            {onOpenGlossaryTerm && (
              <div className="term-help-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onOpenGlossaryTerm('quality-metrics')}
                >
                  Open Quality Metrics in Glossary
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onOpenGlossaryTerm('sar')}
                >
                  Open SAR in Glossary
                </button>
              </div>
            )}
          </DisclosureSection>

          {error && (
            <div className="alert alert-danger" role="alert" data-testid="quality-error">
              <div className="alert-content">{error}</div>
            </div>
          )}

          {result && (
            <div className="card-elevated stack-sm" data-testid="quality-results">
              <strong style={{ fontSize: 13 }}>Comparison Results ({result.elapsedMs} ms)</strong>
              <div className="grid-3">
                <div>
                  <div className="field-hint">SSIM (All)</div>
                  <div className="stat-value mono" data-testid="quality-ssim-value">
                    {renderSsimDisplay(result)}
                  </div>
                </div>
                <div>
                  <div className="field-hint">PSNR (Avg dB)</div>
                  <div className="stat-value mono" data-testid="quality-psnr-value">
                    {renderPsnrDisplay(result)}
                  </div>
                </div>
                <div>
                  <div className="field-hint">VMAF (Mean)</div>
                  <div className="stat-value mono" data-testid="quality-vmaf-value">
                    {renderVmafDisplay(result)}
                  </div>
                </div>
              </div>

              {result.warnings.length > 0 && (
                <div className="alert alert-warning" role="status">
                  <div className="alert-content">
                    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>{result.warnings.join(' ')}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isAnalyzing || !ffmpegAvailable}
            title={
              !ffmpegAvailable
                ? 'FFmpeg is not available — configure a valid path in Settings'
                : undefined
            }
            onClick={() => void handleAnalyze()}
            data-testid="quality-run-btn"
          >
            <Play size={14} />
            {isAnalyzing ? 'Analyzing…' : 'Analyze Quality'}
          </button>
        </div>
      </div>
    </div>
  );
};
