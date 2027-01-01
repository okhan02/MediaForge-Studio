import React, { useRef, useState } from 'react';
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
  AlertTriangle,
  Clock,
  Loader2,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  History,
  FileJson,
  FileText,
  HelpCircle,
  Film,
  Volume2,
} from 'lucide-react';
import type {
  HistoryExportFormat,
  HistoryExportResult,
  HistoryJobStatus,
  JobStatus,
  ProcessingHistoryEntry,
  QueueJob,
} from '../../shared/types';
import { explainFfmpegError } from '../../shared/errorExplainer';
import { getKnowledgeArticleIdForError } from '../../shared/knowledge';
import { formatBytes, formatDuration, QuickStartStrip } from './MediaInspector';

export interface BatchQueueProps {
  jobs: QueueJob[];
  historyEntries: ProcessingHistoryEntry[];
  hasRecoveredQueue: boolean;
  onAddBatchFiles: () => Promise<void>;
  onStartQueue: () => Promise<void>;
  onResumeQueue: () => Promise<void>;
  onRetryJob: (jobId: string) => Promise<void>;
  onReorderQueue: (orderedJobIds: string[]) => Promise<void>;
  onCancelJob: (jobId: string) => Promise<void>;
  onRemoveJob: (jobId: string) => Promise<void>;
  onClearFinished: () => Promise<void>;
  onOpenPathInFolder: (filePath: string) => Promise<void>;
  onRemoveHistoryEntry: (entryId: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onExportHistory: (format: HistoryExportFormat) => Promise<HistoryExportResult>;
  onOpenInspector?: () => void;
  onOpenRecipes?: () => void;
  onOpenKnowledgeArticle?: (articleId: string) => void;
}

function statusBadgeClass(status: JobStatus | HistoryJobStatus): string {
  switch (status) {
    case 'completed':
      return 'badge-success';
    case 'running':
      return 'badge-accent';
    case 'failed':
      return 'badge-danger';
    case 'cancelled':
    case 'interrupted':
      return 'badge-warning';
    default:
      return '';
  }
}

function statusPillLabel(status: JobStatus | HistoryJobStatus): string {
  switch (status) {
    case 'queued':
      return 'Queued';
    case 'running':
      return 'Encoding';
    case 'completed':
      return 'Completed';
    case 'failed':
      return 'Error';
    case 'cancelled':
      return 'Cancelled';
    case 'interrupted':
      return 'Interrupted';
  }
}

function StatusIcon({ status }: { status: JobStatus | HistoryJobStatus }) {
  switch (status) {
    case 'running':
      return <Loader2 size={11} className="spin" />;
    case 'completed':
      return <CheckCircle2 size={11} />;
    case 'failed':
      return <AlertCircle size={11} />;
    case 'cancelled':
    case 'interrupted':
      return <AlertTriangle size={11} />;
    case 'queued':
      return <Clock size={11} />;
  }
}

function isAudioOnlyJob(job: QueueJob): boolean {
  const container = job.config.outputContainer ?? '';
  return (
    job.config.video.codec === 'none' ||
    ['mp3', 'flac', 'wav', 'm4a', 'ogg', 'opus', 'aac'].includes(container)
  );
}

function formatCodecPresetSummary(job: QueueJob): string {
  const container = job.config.outputContainer ? job.config.outputContainer.toUpperCase() : 'AUTO';
  const codecPart = `${job.config.video.codec} / ${job.config.audio.codec} · ${container}`;
  const presetPart = job.config.recipeId
    ? `Recipe: ${job.config.recipeId}`
    : job.config.video.preset
    ? `Preset: ${job.config.video.preset}`
    : 'Custom';
  return `${codecPart} · ${presetPart}`;
}

function formatStatusDurationSummary(job: QueueJob, percent: number): string {
  const statusLabel = statusPillLabel(job.status);
  const totalDur = job.verification?.outputDurationSec ?? job.config.sourceMeta?.durationSec;
  if (job.status === 'running') {
    const elapsed = job.progress ? formatDuration(job.progress.outTimeSec) : '0:00.00';
    const totalStr = totalDur !== undefined ? ` / ${formatDuration(totalDur)}` : '';
    const etaStr = job.progress?.etaSec !== undefined ? ` · ETA ${formatEta(job.progress.etaSec)}` : '';
    return `${statusLabel} · ${percent.toFixed(1)}% · ${elapsed}${totalStr}${etaStr}`;
  }
  if (totalDur !== undefined) {
    return `${statusLabel} · Duration ${formatDuration(totalDur)}`;
  }
  return `${statusLabel} · ${fileNameBase(job.outputPath)}`;
}

function formatEta(etaSec?: number): string {
  if (etaSec === undefined || !Number.isFinite(etaSec) || etaSec < 0) return '—';
  if (etaSec < 60) return `${Math.ceil(etaSec)}s`;
  const mins = Math.floor(etaSec / 60);
  const secs = Math.ceil(etaSec % 60);
  return `${mins}m ${secs}s`;
}

function formatTimestamp(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

function fileNameBase(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

function ErrorExplanationCard({
  errorMessage,
  stderrTail,
  testIdPrefix,
  onOpenKnowledgeArticle,
}: {
  errorMessage?: string;
  stderrTail?: string[];
  testIdPrefix: string;
  onOpenKnowledgeArticle?: (articleId: string) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const info = explainFfmpegError(errorMessage, stderrTail);

  return (
    <div
      className={`error-explainer-card severity-${info.severity}`}
      data-testid={`${testIdPrefix}-error-explanation`}
      data-error-code={info.code}
    >
      <button
        type="button"
        className="error-explainer-header"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <HelpCircle
            size={14}
            style={{
              color:
                info.severity === 'error'
                  ? 'var(--danger, #fca5a5)'
                  : info.severity === 'warning'
                  ? 'var(--warning, #f7c94b)'
                  : 'var(--secondary, #a5caff)',
              flexShrink: 0,
            }}
          />
          <span>Why this failed &amp; suggested fixes: {info.title}</span>
        </span>
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {expanded && (
        <div className="stack-sm">
          <div style={{ color: 'var(--text-primary)' }}>{info.explanation}</div>
          {info.suggestions.length > 0 && (
            <ul className="error-explainer-suggestions">
              {info.suggestions.map((suggestion, idx) => (
                <li key={idx}>{suggestion}</li>
              ))}
            </ul>
          )}
          {onOpenKnowledgeArticle && (
            <div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenKnowledgeArticle(getKnowledgeArticleIdForError(info.code))}
                data-testid={`${testIdPrefix}-error-guide-btn`}
              >
                <HelpCircle size={12} />
                Open Troubleshooting Guide
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const BatchQueue: React.FC<BatchQueueProps> = ({
  jobs,
  historyEntries,
  hasRecoveredQueue,
  onAddBatchFiles,
  onStartQueue,
  onResumeQueue,
  onRetryJob,
  onReorderQueue,
  onCancelJob,
  onRemoveJob,
  onClearFinished,
  onOpenPathInFolder,
  onRemoveHistoryEntry,
  onClearHistory,
  onExportHistory,
  onOpenInspector,
  onOpenRecipes,
  onOpenKnowledgeArticle,
}) => {
  const [activeView, setActiveView] = useState<'queue' | 'history'>('queue');
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [historyNotice, setHistoryNotice] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const queueTabRef = useRef<HTMLButtonElement | null>(null);
  const historyTabRef = useRef<HTMLButtonElement | null>(null);

  const handleSubTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    current: 'queue' | 'history'
  ) => {
    if (
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'Home' ||
      e.key === 'End'
    ) {
      e.preventDefault();
      const next =
        e.key === 'Home'
          ? 'queue'
          : e.key === 'End'
          ? 'history'
          : current === 'queue'
          ? 'history'
          : 'queue';
      setActiveView(next);
      if (next === 'queue') {
        queueTabRef.current?.focus();
      } else {
        historyTabRef.current?.focus();
      }
    }
  };

  const queuedCount = jobs.filter((j) => j.status === 'queued').length;
  const runningCount = jobs.filter((j) => j.status === 'running').length;
  const interruptedCount = jobs.filter((j) => j.status === 'interrupted').length;
  const finishedCount = jobs.filter(
    (j) => j.status === 'completed' || j.status === 'failed' || j.status === 'cancelled'
  ).length;
  const showResumeButton =
    (hasRecoveredQueue || interruptedCount > 0) && queuedCount > 0 && runningCount === 0;

  const queuedIndices = jobs.reduce<number[]>(
    (acc, j, idx) => (j.status === 'queued' ? [...acc, idx] : acc),
    []
  );

  const toggleLogs = (jobId: string) => {
    setExpandedLogs((prev) => ({ ...prev, [jobId]: !prev[jobId] }));
  };

  const runBusy = async (
    fn: () => Promise<void>,
    fallbackError = 'Queue action failed.',
    target: 'queue' | 'history' = activeView
  ) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    if (target === 'queue') {
      setQueueError(null);
    }
    try {
      await fn();
    } catch (err) {
      const message = err instanceof Error ? err.message : fallbackError;
      if (target === 'history') {
        setHistoryNotice({ kind: 'error', message });
      } else {
        setQueueError(message);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const moveQueuedJob = async (jobIndex: number, direction: -1 | 1) => {
    const pos = queuedIndices.indexOf(jobIndex);
    const targetPos = pos + direction;
    if (pos === -1 || targetPos < 0 || targetPos >= queuedIndices.length) return;

    const nextJobs = [...jobs];
    const fromIdx = queuedIndices[pos];
    const toIdx = queuedIndices[targetPos];
    [nextJobs[fromIdx], nextJobs[toIdx]] = [nextJobs[toIdx], nextJobs[fromIdx]];

    await runBusy(() => onReorderQueue(nextJobs.map((j) => j.id)));
  };

  const handleExport = async (format: HistoryExportFormat) => {
    setHistoryNotice(null);
    await runBusy(async () => {
      try {
        const res = await onExportHistory(format);
        if (res.canceled) return;
        setHistoryNotice({
          kind: 'success',
          message: `Exported ${res.exportedCount} history ${
            res.exportedCount === 1 ? 'entry' : 'entries'
          } (${(res.format ?? format).toUpperCase()})${
            res.filePath ? ` to ${res.filePath}` : ''
          }.`,
        });
      } catch (err) {
        setHistoryNotice({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Failed to export processing history.',
        });
      }
    });
  };

  return (
    <div className="stack-lg">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Batch Queue</h1>
          <p className="workspace-subtitle">
            Execute FFmpeg jobs sequentially with live progress telemetry, persistent recovery,
            post-run FFprobe verification, and processing history.
          </p>
        </div>

        <div className="workspace-actions">
          {activeView === 'queue' ? (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => void runBusy(onAddBatchFiles)}
                disabled={busy}
                data-testid="batch-add-files-btn"
              >
                <Files size={15} />
                Add Multiple Files (Batch)
              </button>

              {showResumeButton && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void runBusy(onResumeQueue)}
                  disabled={busy}
                  data-testid="queue-resume-btn"
                >
                  <Play size={15} />
                  Resume Queue ({queuedCount})
                </button>
              )}

              <button
                type="button"
                className={`btn ${showResumeButton ? '' : 'btn-primary'}`}
                onClick={() => void runBusy(onStartQueue)}
                disabled={busy || queuedCount === 0 || runningCount > 0}
                data-testid="queue-start-btn"
              >
                <Play size={15} />
                Start Queue ({queuedCount})
              </button>

              <button
                type="button"
                className="btn"
                onClick={() => void runBusy(onClearFinished, 'Failed to clear finished jobs.', 'queue')}
                disabled={busy || finishedCount === 0}
                data-testid="queue-clear-finished-btn"
              >
                <Trash2 size={15} />
                Clear Finished
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => void handleExport('json')}
                disabled={busy || historyEntries.length === 0}
                data-testid="history-export-json-btn"
              >
                <FileJson size={15} />
                Export JSON
              </button>

              <button
                type="button"
                className="btn"
                onClick={() => void handleExport('txt')}
                disabled={busy || historyEntries.length === 0}
                data-testid="history-export-txt-btn"
              >
                <FileText size={15} />
                Export Text
              </button>

              {confirmClearHistory ? (
                <>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() =>
                      void runBusy(
                        async () => {
                          setHistoryNotice(null);
                          await onClearHistory();
                          setConfirmClearHistory(false);
                        },
                        'Failed to clear processing history.',
                        'history'
                      )
                    }
                    disabled={busy || historyEntries.length === 0}
                    data-testid="history-clear-confirm-btn"
                  >
                    <Trash2 size={15} />
                    Confirm Clear History
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setConfirmClearHistory(false)}
                    disabled={busy}
                    data-testid="history-clear-cancel-btn"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setConfirmClearHistory(true)}
                  disabled={busy || historyEntries.length === 0}
                  data-testid="history-clear-btn"
                >
                  <Trash2 size={15} />
                  Clear History
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Queue / History Sub-View Switcher */}
      <div className="filter-tabs" role="tablist" aria-label="Batch Queue views">
        <button
          ref={queueTabRef}
          id="queue-subtab-queue"
          type="button"
          role="tab"
          aria-selected={activeView === 'queue'}
          aria-controls="queue-panel-queue"
          tabIndex={activeView === 'queue' ? 0 : -1}
          className={`filter-tab ${activeView === 'queue' ? 'active' : ''}`}
          onClick={() => {
            setConfirmClearHistory(false);
            setActiveView('queue');
          }}
          onKeyDown={(e) => handleSubTabKeyDown(e, 'queue')}
          data-testid="queue-subtab-queue"
        >
          Queue <span className="filter-tab-count">{jobs.length}</span>
        </button>
        <button
          ref={historyTabRef}
          id="queue-subtab-history"
          type="button"
          role="tab"
          aria-selected={activeView === 'history'}
          aria-controls="queue-panel-history"
          tabIndex={activeView === 'history' ? 0 : -1}
          className={`filter-tab ${activeView === 'history' ? 'active' : ''}`}
          onClick={() => {
            setConfirmClearHistory(false);
            setActiveView('history');
          }}
          onKeyDown={(e) => handleSubTabKeyDown(e, 'history')}
          data-testid="queue-subtab-history"
        >
          <History size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
          Processing History <span className="filter-tab-count">{historyEntries.length}</span>
        </button>

        {runningCount > 0 && (
          <span
            className="badge badge-accent"
            style={{ marginLeft: 'auto' }}
            data-testid="queue-active-workers"
          >
            {runningCount} active {runningCount === 1 ? 'worker' : 'workers'}
          </span>
        )}
      </div>

      {activeView === 'queue' ? (
        <div
          className="stack-lg"
          role="tabpanel"
          id="queue-panel-queue"
          aria-labelledby="queue-subtab-queue"
        >
          {queueError && (
            <div className="alert alert-danger" role="alert" data-testid="queue-action-error">
              <div className="alert-content">
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{queueError}</span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setQueueError(null)}
                aria-label="Dismiss queue error"
              >
                Dismiss
              </button>
            </div>
          )}

          {(interruptedCount > 0 || (hasRecoveredQueue && queuedCount > 0)) && (
            <div className="alert alert-warning" role="status" data-testid="queue-recovery-banner">
              <div className="alert-content">
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Recovered persisted queue from your previous session. Jobs never auto-start on
                  launch — click <strong>Resume Queue</strong> to continue queued work or{' '}
                  <strong>Retry</strong> on any interrupted job.
                </span>
              </div>
            </div>
          )}

          {jobs.length === 0 ? (
            <div className="card stack-md" data-testid="queue-empty-state">
              <div
                style={{
                  textAlign: 'center',
                  padding: '8px 12px 2px',
                  color: 'var(--text-secondary)',
                  fontSize: 13,
                }}
              >
                No jobs in queue yet. Follow the quick-start workflow below or click{' '}
                <strong>Add Multiple Files (Batch)</strong> above.
              </div>
              <QuickStartStrip
                testId="queue-quickstart"
                onStep1Click={onOpenInspector}
                onStep2Click={onOpenRecipes}
                onStep3Click={() => void runBusy(onAddBatchFiles)}
              />
            </div>
          ) : (
            <div className="stack-md" data-testid="queue-job-list">
              {jobs.map((job, idx) => {
                const percent =
                  job.status === 'completed'
                    ? 100
                    : job.progress?.percent !== undefined
                    ? job.progress.percent
                    : 0;
                const showLogs = Boolean(expandedLogs[job.id]);
                const v = job.verification;
                const queuedPos = job.status === 'queued' ? queuedIndices.indexOf(idx) : -1;
                const canRetry =
                  job.status === 'failed' ||
                  job.status === 'cancelled' ||
                  job.status === 'interrupted';

                return (
                  <article
                    key={job.id}
                    className="queue-card stack-sm"
                    data-testid="queue-job-item"
                    data-job-id={job.id}
                    data-job-status={job.status}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          minWidth: 0,
                          flex: 1,
                        }}
                      >
                        <div
                          className="queue-card-thumb"
                          aria-hidden="true"
                          data-testid={`job-thumb-${job.id}`}
                        >
                          {isAudioOnlyJob(job) ? (
                            <Volume2
                              size={20}
                              style={{ color: 'var(--gold, var(--waveform, #f7c94b))' }}
                            />
                          ) : (
                            <Film
                              size={20}
                              style={{ color: 'var(--accent-diamond, #20e7e5)' }}
                            />
                          )}
                        </div>

                        <div
                          style={{ minWidth: 0, flex: 1 }}
                          title={`In: ${job.inputPath}\nOut: ${job.outputPath}`}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              flexWrap: 'wrap',
                            }}
                          >
                            <strong
                              style={{
                                fontSize: 13.5,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                maxWidth: '100%',
                              }}
                              title={job.label}
                            >
                              {job.label}
                            </strong>
                            <span
                              className={`badge ${statusBadgeClass(job.status)}`}
                              data-testid="job-status-pill"
                            >
                              <StatusIcon status={job.status} />
                              {statusPillLabel(job.status)}
                            </span>
                            {job.progress?.totalPasses === 2 && job.progress?.pass && (
                              <span className="badge badge-accent tabular-nums" data-testid="job-pass-badge">
                                Pass {job.progress.pass} / {job.progress.totalPasses}
                              </span>
                            )}
                          </div>

                          <div
                            style={{
                              fontSize: 11.5,
                              color: 'var(--text-secondary)',
                              marginTop: 4,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {formatCodecPresetSummary(job)}
                          </div>
                          <div
                            className="mono tabular-nums"
                            style={{
                              fontSize: 11.5,
                              color: 'var(--text-muted)',
                              marginTop: 2,
                              fontVariantNumeric: 'tabular-nums',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {formatStatusDurationSummary(job, percent)}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        {job.status === 'queued' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => void moveQueuedJob(idx, -1)}
                              disabled={busy || queuedPos <= 0}
                              data-testid={`job-move-up-${job.id}`}
                              title="Move up in queue"
                              aria-label={`Move ${job.label} up`}
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => void moveQueuedJob(idx, 1)}
                              disabled={busy || queuedPos === -1 || queuedPos >= queuedIndices.length - 1}
                              data-testid={`job-move-down-${job.id}`}
                              title="Move down in queue"
                              aria-label={`Move ${job.label} down`}
                            >
                              <ArrowDown size={13} />
                            </button>
                          </>
                        )}

                        {canRetry && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => void runBusy(() => onRetryJob(job.id))}
                            disabled={busy}
                            data-testid={`job-retry-${job.id}`}
                          >
                            <RotateCcw size={13} />
                            Retry
                          </button>
                        )}

                        {(job.status === 'running' || job.status === 'queued') && (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              void runBusy(
                                () => onCancelJob(job.id),
                                'Failed to cancel job.',
                                'queue'
                              )
                            }
                            disabled={busy}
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
                            onClick={() =>
                              void runBusy(
                                () => onOpenPathInFolder(job.outputPath),
                                'Failed to open output folder.',
                                'queue'
                              )
                            }
                            disabled={busy}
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
                            onClick={() =>
                              void runBusy(
                                () => onRemoveJob(job.id),
                                'Failed to remove job.',
                                'queue'
                              )
                            }
                            disabled={busy}
                            data-testid={`job-remove-${job.id}`}
                            title="Remove job"
                            aria-label={`Remove ${job.label}`}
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
                              : job.status === 'interrupted'
                              ? 'interrupted'
                              : ''
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                        />
                      </div>

                      <div
                        className="mono tabular-nums"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 10,
                          fontSize: 11.5,
                          color: 'var(--text-secondary)',
                          fontVariantNumeric: 'tabular-nums',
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
                      <div
                        className={`alert ${
                          job.status === 'interrupted' ? 'alert-warning' : 'alert-danger'
                        }`}
                        role="alert"
                      >
                        <div className="alert-content">
                          {job.status === 'interrupted' ? (
                            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : (
                            <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                          )}
                          <span>{job.error}</span>
                        </div>
                      </div>
                    )}

                    {(job.status === 'failed' || job.status === 'interrupted') &&
                      (job.error || job.logs.length > 0) && (
                        <ErrorExplanationCard
                          errorMessage={job.error}
                          stderrTail={job.logs.slice(-50)}
                          testIdPrefix={`job-${job.id}`}
                          onOpenKnowledgeArticle={onOpenKnowledgeArticle}
                        />
                      )}

                    {/* Post-Run Verification Summary */}
                    {v && (
                      <div className="verification-box" data-testid="verification-summary">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 8,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span
                              className={`badge ${v.verified ? 'badge-success' : 'badge-warning'}`}
                              data-testid="verification-badge"
                            >
                              {v.verified ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                              {v.verified ? 'FFprobe Verified Output' : 'Verification Warning'}
                            </span>

                            {v.targetSizeBytes !== undefined && (
                              <span
                                className={`badge ${
                                  v.targetAchieved ? 'badge-success' : 'badge-warning'
                                }`}
                                data-testid="verification-target-badge"
                              >
                                {v.targetAchieved ? (
                                  <CheckCircle2 size={11} />
                                ) : (
                                  <AlertCircle size={11} />
                                )}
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
                            <span
                              className="mono"
                              style={{ fontSize: 12, color: 'var(--text-primary)' }}
                            >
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
                            Input Size:{' '}
                            <strong className="mono">{formatBytes(v.inputSizeBytes)}</strong>
                          </span>
                          <span className="stream-meta-item">
                            Output Size:{' '}
                            <strong className="mono">{formatBytes(v.outputSizeBytes)}</strong>
                          </span>
                          {v.targetSizeBytes !== undefined && (
                            <span className="stream-meta-item">
                              Target Size:{' '}
                              <strong className="mono">{formatBytes(v.targetSizeBytes)}</strong>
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
                          <div style={{ fontSize: 12, color: 'var(--warning, #f7c94b)' }}>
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
      ) : (
        <div
          className="stack-lg"
          role="tabpanel"
          id="queue-panel-history"
          aria-labelledby="queue-subtab-history"
        >
          {historyNotice && (
            <div
              className={`alert ${
                historyNotice.kind === 'success' ? 'alert-success' : 'alert-danger'
              }`}
              role="status"
              data-testid="history-notice"
            >
              <div className="alert-content">
                {historyNotice.kind === 'success' ? (
                  <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                ) : (
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                )}
                <span>{historyNotice.message}</span>
              </div>
            </div>
          )}

          {historyEntries.length === 0 ? (
            <div
              className="card"
              style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}
              data-testid="history-empty-state"
            >
              No processing history recorded yet. Completed, failed, cancelled, and interrupted jobs
              will appear here automatically.
            </div>
          ) : (
            <div className="stack-md" data-testid="history-list">
              {historyEntries.map((entry) => (
                <article
                  key={entry.id}
                  className="card stack-sm"
                  data-testid="history-entry-item"
                  data-history-id={entry.id}
                  data-history-status={entry.status}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          className={`badge ${statusBadgeClass(entry.status)}`}
                          data-testid="history-status-pill"
                        >
                          <StatusIcon status={entry.status} />
                          {entry.status.toUpperCase()}
                        </span>

                        {entry.targetSizeBytes !== undefined && (
                          <span
                            className={`badge ${
                              entry.targetAchieved ? 'badge-success' : 'badge-warning'
                            }`}
                            data-testid="history-target-badge"
                          >
                            {entry.targetAchieved ? (
                              <CheckCircle2 size={11} />
                            ) : (
                              <AlertCircle size={11} />
                            )}
                            {entry.targetAchieved ? 'Target Achieved' : 'Over Target'}
                          </span>
                        )}

                        <strong style={{ fontSize: 14 }}>{entry.label}</strong>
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
                        <div title={entry.inputPath}>In: {fileNameBase(entry.inputPath)}</div>
                        <div title={entry.outputPath}>Out: {fileNameBase(entry.outputPath)}</div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {entry.status === 'completed' && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            void runBusy(
                              () => onOpenPathInFolder(entry.outputPath),
                              'Failed to open output folder.',
                              'history'
                            )
                          }
                          disabled={busy}
                          data-testid={`history-open-folder-${entry.id}`}
                        >
                          <FolderOpen size={13} />
                          Open Folder
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          void runBusy(
                            () => onRemoveHistoryEntry(entry.id),
                            'Failed to remove history entry.',
                            'history'
                          )
                        }
                        disabled={busy}
                        data-testid={`history-remove-${entry.id}`}
                        title="Remove history entry"
                        aria-label={`Remove ${entry.label} from history`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="stream-meta-grid">
                    <span className="stream-meta-item">
                      Finished:{' '}
                      <strong className="mono">{formatTimestamp(entry.finishedAt)}</strong>
                    </span>
                    <span className="stream-meta-item">
                      Recipe: <strong className="mono">{entry.recipeId || 'Custom'}</strong>
                    </span>
                    <span className="stream-meta-item">
                      Codec:{' '}
                      <strong className="mono">
                        {entry.videoCodec} / {entry.audioCodec}
                        {entry.outputContainer ? ` (${entry.outputContainer})` : ''}
                      </strong>
                    </span>
                    <span className="stream-meta-item">
                      Duration:{' '}
                      <strong className="mono">
                        {formatDuration(entry.outputDurationSec ?? entry.durationSec)}
                      </strong>
                    </span>
                    <span className="stream-meta-item">
                      Output Size:{' '}
                      <strong className="mono">{formatBytes(entry.outputSizeBytes)}</strong>
                    </span>
                  </div>

                  {entry.errorMessage && (
                    <div
                      className={`alert ${
                        entry.status === 'interrupted' ? 'alert-warning' : 'alert-danger'
                      }`}
                      role="alert"
                    >
                      <div className="alert-content">
                        {entry.status === 'interrupted' ? (
                          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                        ) : (
                          <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                        )}
                        <span>{entry.errorMessage}</span>
                      </div>
                    </div>
                  )}

                  {(entry.status === 'failed' || entry.status === 'interrupted') &&
                    entry.errorMessage && (
                      <ErrorExplanationCard
                        errorMessage={entry.errorMessage}
                        testIdPrefix={`history-${entry.id}`}
                        onOpenKnowledgeArticle={onOpenKnowledgeArticle}
                      />
                    )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
