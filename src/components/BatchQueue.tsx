import React, { useState } from 'react';
import {
  Files,
  Play,
  Trash2,
  XCircle,
  FolderOpen,
  Terminal,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  Clock,
  Loader2,
} from 'lucide-react';
import type { JobStatus, QueueJob } from '../../shared/types';
import { formatBytes, formatDuration } from './MediaInspector';

export interface BatchQueueProps {
  jobs: QueueJob[];
  onAddBatchFiles: () => Promise<void>;
  onStartQueue: () => Promise<void>;
  onCancelJob: (jobId: string) => Promise<void>;
  onRemoveJob: (jobId: string) => Promise<void>;
  onClearFinished: () => Promise<void>;
  onOpenPathInFolder: (filePath: string) => Promise<void>;
}

function statusBadgeClass(status: JobStatus): string {
  switch (status) {
    case 'completed':
      return 'badge-success';
    case 'running':
      return 'badge-accent';
    case 'failed':
      return 'badge-danger';
    case 'cancelled':
      return 'badge-warning';
    default:
      return '';
  }
}

function formatEta(etaSec?: number): string {
  if (etaSec === undefined || !Number.isFinite(etaSec) || etaSec < 0) return '—';
  if (etaSec < 60) return `${Math.ceil(etaSec)}s`;
  const mins = Math.floor(etaSec / 60);
  const secs = Math.ceil(etaSec % 60);
  return `${mins}m ${secs}s`;
}

export const BatchQueue: React.FC<BatchQueueProps> = ({
  jobs,
  onAddBatchFiles,
  onStartQueue,
  onCancelJob,
  onRemoveJob,
  onClearFinished,
  onOpenPathInFolder,
}) => {
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const queuedCount = jobs.filter((j) => j.status === 'queued').length;
  const runningCount = jobs.filter((j) => j.status === 'running').length;
  const finishedCount = jobs.filter(
    (j) => j.status === 'completed' || j.status === 'failed' || j.status === 'cancelled'
  ).length;

  const toggleLogs = (jobId: string) => {
    setExpandedLogs((prev) => ({ ...prev, [jobId]: !prev[jobId] }));
  };

  const handleBatchAdd = async () => {
    setBusy(true);
    try {
      await onAddBatchFiles();
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    setBusy(true);
    try {
      await onStartQueue();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Batch Queue</h1>
          <p className="workspace-subtitle">
            Execute FFmpeg jobs sequentially with live progress telemetry, rolling stderr logs, and
            post-run FFprobe verification.
          </p>
        </div>

        <div className="workspace-actions">
          <button
            type="button"
            className="btn"
            onClick={handleBatchAdd}
            disabled={busy}
            data-testid="batch-add-files-btn"
          >
            <Files size={15} />
            Add Multiple Files (Batch)
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleStart}
            disabled={busy || queuedCount === 0 || runningCount > 0}
            data-testid="queue-start-btn"
          >
            <Play size={15} />
            Start Queue ({queuedCount})
          </button>

          <button
            type="button"
            className="btn"
            onClick={onClearFinished}
            disabled={finishedCount === 0}
            data-testid="queue-clear-finished-btn"
          >
            <Trash2 size={15} />
            Clear Finished
          </button>
        </div>
      </div>

      {jobs.length === 0 ? (
        <div
          className="card"
          style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}
          data-testid="queue-empty-state"
        >
          No jobs in queue yet. Use <strong>Add to Queue</strong> or <strong>Run Now</strong> in
          the Command Preview bar, or click <strong>Add Multiple Files (Batch)</strong> above.
        </div>
      ) : (
        <div className="stack-md" data-testid="queue-job-list">
          {jobs.map((job) => {
            const percent =
              job.status === 'completed'
                ? 100
                : job.progress?.percent !== undefined
                ? job.progress.percent
                : 0;
            const showLogs = Boolean(expandedLogs[job.id]);
            const v = job.verification;

            return (
              <article
                key={job.id}
                className="card stack-md"
                data-testid="queue-job-item"
                data-job-id={job.id}
                data-job-status={job.status}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className={`badge ${statusBadgeClass(job.status)}`} data-testid="job-status-pill">
                        {job.status === 'running' && <Loader2 size={11} />}
                        {job.status === 'completed' && <CheckCircle2 size={11} />}
                        {job.status === 'failed' && <AlertCircle size={11} />}
                        {job.status === 'queued' && <Clock size={11} />}
                        {job.status.toUpperCase()}
                      </span>
                      {job.progress?.totalPasses === 2 && job.progress?.pass && (
                        <span className="badge badge-accent" data-testid="job-pass-badge">
                          Pass {job.progress.pass} / {job.progress.totalPasses}
                        </span>
                      )}
                      <strong style={{ fontSize: 14 }}>{job.label}</strong>
                    </div>

                    <div
                      className="mono"
                      style={{
                        fontSize: 11.5,
                        color: 'var(--text-secondary)',
                        marginTop: 6,
                        wordBreak: 'break-all',
                      }}
                    >
                      <div>In: {job.inputPath}</div>
                      <div>Out: {job.outputPath}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {(job.status === 'running' || job.status === 'queued') && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => onCancelJob(job.id)}
                        data-testid={`job-cancel-${job.id}`}
                      >
                        <XCircle size={13} />
                        Cancel
                      </button>
                    )}

                    {job.status === 'completed' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onOpenPathInFolder(job.outputPath)}
                        data-testid={`job-open-folder-${job.id}`}
                      >
                        <FolderOpen size={13} />
                        Open Output Folder
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => toggleLogs(job.id)}
                      data-testid={`job-toggle-logs-${job.id}`}
                    >
                      <Terminal size={13} />
                      Logs ({job.logs.length})
                      {showLogs ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>

                    {job.status !== 'running' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onRemoveJob(job.id)}
                        data-testid={`job-remove-${job.id}`}
                        title="Remove job"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar & Telemetry */}
                <div className="stack-sm">
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${
                        job.status === 'failed'
                          ? 'failed'
                          : job.status === 'cancelled'
                          ? 'cancelled'
                          : ''
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                    />
                  </div>

                  <div
                    className="mono"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      fontSize: 11.5,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>Progress: {percent.toFixed(1)}%</span>
                    <span>
                      FPS: {job.progress?.fps !== undefined ? job.progress.fps.toFixed(1) : '—'}
                    </span>
                    <span>Speed: {job.progress?.speedText ?? '—'}</span>
                    <span>ETA: {formatEta(job.progress?.etaSec)}</span>
                    <span>
                      Time: {job.progress ? formatDuration(job.progress.outTimeSec) : '—'}
                    </span>
                  </div>
                </div>

                {job.error && (
                  <div className="alert alert-danger" role="alert">
                    <div className="alert-content">
                      <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{job.error}</span>
                    </div>
                  </div>
                )}

                {/* Post-Run Verification Summary */}
                {v && (
                  <div className="verification-box" data-testid="verification-summary">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span
                          className={`badge ${v.verified ? 'badge-success' : 'badge-warning'}`}
                          data-testid="verification-badge"
                        >
                          {v.verified ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                          {v.verified ? 'FFprobe Verified Output' : 'Verification Warning'}
                        </span>

                        {v.targetSizeBytes !== undefined && (
                          <span
                            className={`badge ${v.targetAchieved ? 'badge-success' : 'badge-warning'}`}
                            data-testid="verification-target-badge"
                          >
                            {v.targetAchieved ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                            {v.targetAchieved ? 'Target Achieved' : 'Over Target'}
                            {v.targetDeltaBytes !== undefined && (
                              <span className="mono">
                                ({v.targetDeltaBytes <= 0 ? '-' : '+'}
                                {formatBytes(Math.abs(v.targetDeltaBytes))})
                              </span>
                            )}
                          </span>
                        )}
                      </div>

                      {v.sizeReductionPercent !== undefined && (
                        <span className="mono" style={{ fontSize: 12, color: 'var(--text-primary)' }}>
                          Size Change:{' '}
                          <strong>
                            {v.sizeReductionPercent >= 0
                              ? `-${v.sizeReductionPercent.toFixed(1)}%`
                              : `+${Math.abs(v.sizeReductionPercent).toFixed(1)}%`}
                          </strong>
                        </span>
                      )}
                    </div>

                    <div className="stream-meta-grid">
                      <span className="stream-meta-item">
                        Input Size: <strong className="mono">{formatBytes(v.inputSizeBytes)}</strong>
                      </span>
                      <span className="stream-meta-item">
                        Output Size: <strong className="mono">{formatBytes(v.outputSizeBytes)}</strong>
                      </span>
                      {v.targetSizeBytes !== undefined && (
                        <span className="stream-meta-item">
                          Target Size: <strong className="mono">{formatBytes(v.targetSizeBytes)}</strong>
                        </span>
                      )}
                      <span className="stream-meta-item">
                        Output Duration:{' '}
                        <strong className="mono">{formatDuration(v.outputDurationSec)}</strong>
                      </span>
                      <span className="stream-meta-item">
                        Video: <strong className="mono">{v.videoCodec || '—'}</strong>
                      </span>
                      <span className="stream-meta-item">
                        Audio: <strong className="mono">{v.audioCodec || '—'}</strong>
                      </span>
                      <span className="stream-meta-item">
                        Resolution: <strong className="mono">{v.resolution || '—'}</strong>
                      </span>
                    </div>

                    {v.probeError && (
                      <div style={{ fontSize: 12, color: '#fcd34d' }}>
                        Probe Error: {v.probeError}
                      </div>
                    )}
                  </div>
                )}

                {/* Expandable Live Log Viewer */}
                {showLogs && (
                  <div className="log-viewer" data-testid={`job-logs-${job.id}`}>
                    {job.logs.length === 0
                      ? 'No FFmpeg output logged yet.'
                      : job.logs.join('\n')}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
