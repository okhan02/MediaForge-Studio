import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, FolderOpen, Play, X } from 'lucide-react';
import type {
  QualityAnalysisResult,
  QualityMetric,
} from '../../shared/types';

export interface QualityModalProps {
  isOpen: boolean;
  ffmpegAvailable: boolean;
  defaultReferencePath?: string;
  onClose: () => void;
}

export const QualityModal: React.FC<QualityModalProps> = ({
  isOpen,
  ffmpegAvailable,
  defaultReferencePath = '',
  onClose,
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

  useEffect(() => {
    if (isOpen && defaultReferencePath && !referencePath) {
      setReferencePath(defaultReferencePath);
    }
  }, [isOpen, defaultReferencePath, referencePath]);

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

  const browseFile = async (target: 'reference' | 'distorted') => {
    const picked = await window.mediaforge.openFiles({
      multiple: false,
      filters: [
        { name: 'Media Files', extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (picked.length > 0) {
      if (target === 'reference') setReferencePath(picked[0]);
      else setDistortedPath(picked[0]);
    }
  };

  const selectedMetrics = (['ssim', 'psnr', 'vmaf'] as QualityMetric[]).filter(
    (m) => metrics[m]
  );

  const handleAnalyze = async () => {
    if (typeof window.mediaforge.analyzeMediaQuality !== 'function') return;
    setError(null);
    setResult(null);
    if (!referencePath.trim() || !distortedPath.trim()) {
      setError('Select both a reference (original) file and an encoded/distorted file.');
      return;
    }
    if (selectedMetrics.length === 0) {
      setError('Select at least one quality metric (SSIM, PSNR, or VMAF).');
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await window.mediaforge.analyzeMediaQuality({
        referencePath: referencePath.trim(),
        distortedPath: distortedPath.trim(),
        metrics: selectedMetrics,
      });
      setResult(res);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Quality analysis failed.';
      const clean = raw
        .replace(/^Error invoking remote method '[^']+':\s*(?:[A-Za-z]*Error:\s*)?/i, '')
        .trim();
      setError(clean || 'Quality analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quality-modal-title"
      data-testid="quality-modal"
    >
      <div className="modal-panel">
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
                onChange={(e) => setReferencePath(e.target.value)}
                data-testid="quality-reference-input"
              />
              <button
                type="button"
                className="btn"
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
                onChange={(e) => setDistortedPath(e.target.value)}
                data-testid="quality-distorted-input"
              />
              <button
                type="button"
                className="btn"
                onClick={() => void browseFile('distorted')}
                data-testid="quality-browse-distorted-btn"
              >
                <FolderOpen size={14} />
                Browse
              </button>
            </div>
          </div>

          <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
            {(['ssim', 'psnr', 'vmaf'] as QualityMetric[]).map((m) => (
              <label key={m} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={metrics[m]}
                  onChange={(e) =>
                    setMetrics((prev) => ({ ...prev, [m]: e.target.checked }))
                  }
                  data-testid={`quality-metric-${m}`}
                />
                <span className="mono">{m.toUpperCase()}</span>
              </label>
            ))}
          </div>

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
                    {result.ssimAll !== undefined ? result.ssimAll.toFixed(4) : '—'}
                  </div>
                </div>
                <div>
                  <div className="field-hint">PSNR (Avg dB)</div>
                  <div className="stat-value mono" data-testid="quality-psnr-value">
                    {result.psnrAvg !== undefined ? `${result.psnrAvg.toFixed(2)} dB` : '—'}
                  </div>
                </div>
                <div>
                  <div className="field-hint">VMAF (Mean)</div>
                  <div className="stat-value mono" data-testid="quality-vmaf-value">
                    {result.vmafMean !== undefined
                      ? result.vmafMean.toFixed(2)
                      : result.libvmafAvailable
                      ? '—'
                      : 'Unavailable'}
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
