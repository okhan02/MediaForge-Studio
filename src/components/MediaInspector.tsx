import React, { useEffect, useRef, useState } from 'react';
import {
  FileVideo,
  Upload,
  Play,
  Sliders,
  BookOpen,
  Film,
  Volume2,
  Subtitles,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Terminal,
  Loader2,
  Copy,
  Check,
  Download,
  FileJson,
  FileText,
  Sparkles,
  Tag,
  Bookmark,
  X,
} from 'lucide-react';
import type {
  HdrInfo,
  MediaProbeResult,
  MetadataProvenance,
  ProbeStream,
  StreamDispositions,
} from '../../shared/types';
import {
  formatMediaProbeJsonReport,
  formatMediaProbeTextReport,
} from '../../shared/mediaReport';
import { getKnowledgeArticleIdForSection } from '../../shared/knowledge';
import { copyTextToClipboard } from '../utils/clipboard';
import { DisclosureSection, TermHelpButton } from './GlossaryHelp';

export interface MediaInspectorProps {
  probeResult: MediaProbeResult | null;
  isProbing: boolean;
  statusError: string | null;
  onBrowseFile: () => void;
  onPreviewInFfplay: (filePath: string) => Promise<{ launched: boolean; pid?: number; error?: string }>;
  onSendToBuilder: () => void;
  onBrowseRecipes: () => void;
  onOpenQueue?: () => void;
  onOpenKnowledgeArticle?: (articleId: string) => void;
  onOpenGlossaryTerm?: (termId?: string) => void;
}

export interface QuickStartStripProps {
  onStep1Click?: () => void;
  onStep2Click?: () => void;
  onStep3Click?: () => void;
  testId?: string;
}

/** 3-column horizontal Quick-Start empty state strip for MediaInspector and BatchQueue. */
export const QuickStartStrip: React.FC<QuickStartStripProps> = ({
  onStep1Click,
  onStep2Click,
  onStep3Click,
  testId = 'quickstart-strip',
}) => {
  const steps = [
    {
      id: 'drop-media',
      num: '01',
      step: '1. Drop Media',
      description: 'Drop a video or audio file, or browse from disk to inspect streams with FFprobe.',
      accent: 'var(--accent-diamond, #20e7e5)',
      icon: <Upload size={15} style={{ color: 'var(--accent-diamond, #20e7e5)', flexShrink: 0 }} />,
      onClick: onStep1Click,
    },
    {
      id: 'pick-preset',
      num: '02',
      step: '2. Pick Preset or Workflow',
      description: 'Choose a built-in recipe, custom preset, or visual node workflow.',
      accent: 'var(--gold, var(--warning, #f7c94b))',
      icon: <BookOpen size={15} style={{ color: 'var(--gold, var(--warning, #f7c94b))', flexShrink: 0 }} />,
      onClick: onStep2Click,
    },
    {
      id: 'queue-export',
      num: '03',
      step: '3. Queue & Export',
      description: 'Review the -n safe FFmpeg command and queue or export jobs sequentially.',
      accent: 'var(--success, #55dc83)',
      icon: <Play size={15} style={{ color: 'var(--success, #55dc83)', flexShrink: 0 }} />,
      onClick: onStep3Click,
    },
  ];

  return (
    <div
      className="quickstart-grid"
      data-testid={testId}
      role="region"
      aria-label="Quick-Start workflow"
    >
      {steps.map((item) => (
        <button
          key={item.id}
          type="button"
          className="quickstart-step"
          onClick={item.onClick}
          disabled={!item.onClick}
          data-testid={`${testId}-${item.id}`}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="mono tabular-nums"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 24,
                height: 24,
                fontSize: 11,
                fontWeight: 700,
                color: item.accent,
                backgroundColor: 'var(--bg-slot, #0e1013)',
                border: '2px solid',
                borderColor:
                  'var(--bevel-dark, #0b0c0e) var(--bevel-light, #4b525e) var(--bevel-light, #4b525e) var(--bevel-dark, #0b0c0e)',
                borderRadius: 0,
                flexShrink: 0,
              }}
            >
              {item.num}
            </span>
            {item.icon}
            <strong
              style={{
                fontSize: 13.5,
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-display, inherit)',
              }}
            >
              {item.step}
            </strong>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            {item.description}
          </span>
        </button>
      ))}
    </div>
  );
};

export function formatBytes(bytes?: number): string {
  if (bytes === undefined || bytes === null || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let val = bytes / 1024;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(val >= 100 ? 0 : val >= 10 ? 1 : 2)} ${units[idx]}`;
}

export function formatDuration(seconds?: number): string {
  if (seconds === undefined || seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return '—';
  }
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${secs.toFixed(1).padStart(4, '0')}`;
  }
  return `${mins}:${secs.toFixed(2).padStart(5, '0')}`;
}

export function formatBitrate(bps?: number): string {
  if (!bps || !Number.isFinite(bps)) return '—';
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`;
  return `${Math.round(bps / 1000)} kbps`;
}

function ProvenancePill({ source }: { source?: MetadataProvenance }) {
  if (!source) return null;
  const badgeClass =
    source === 'measured' || source === 'reported'
      ? 'badge-accent'
      : source === 'estimated' || source === 'inferred'
      ? 'badge-warning'
      : '';
  return (
    <span className={`badge provenance-pill ${badgeClass}`} title={`Metadata provenance: ${source}`}>
      {source}
    </span>
  );
}

function HdrBadge({ hdr }: { hdr?: HdrInfo }) {
  if (!hdr) return null;
  if (hdr.status === 'confirmed') {
    return (
      <span className="badge badge-success" data-testid="hdr-badge-confirmed" title={hdr.reasons.join('; ')}>
        <Sparkles size={11} />
        HDR Confirmed{hdr.format ? ` (${hdr.format})` : ''}
      </span>
    );
  }
  if (hdr.status === 'inferred') {
    return (
      <span className="badge badge-warning" data-testid="hdr-badge-inferred" title={hdr.reasons.join('; ')}>
        <Sparkles size={11} />
        HDR Inferred{hdr.format ? ` (${hdr.format})` : ''}
      </span>
    );
  }
  if (hdr.status === 'sdr') {
    return (
      <span className="badge" data-testid="hdr-badge-sdr" title={hdr.reasons.join('; ')}>
        SDR
      </span>
    );
  }
  return (
    <span className="badge" data-testid="hdr-badge-unknown" title={hdr.reasons.join('; ') || 'Color metadata unavailable'}>
      HDR Unknown
    </span>
  );
}

function getDispositionLabels(dispositions?: StreamDispositions): string[] {
  if (!dispositions) return [];
  const labels: string[] = [];
  if (dispositions.forced) labels.push('Forced');
  if (dispositions.hearingImpaired) labels.push('HI');
  if (dispositions.visualImpaired) labels.push('VI');
  if (dispositions.captions) labels.push('Captions');
  if (dispositions.dub) labels.push('Dub');
  if (dispositions.original) labels.push('Original');
  if (dispositions.comment) labels.push('Commentary');
  if (dispositions.attachedPic) labels.push('Attached Pic');
  return labels;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeBaseName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

export const MediaInspector: React.FC<MediaInspectorProps> = ({
  probeResult,
  isProbing,
  statusError,
  onBrowseFile,
  onPreviewInFfplay,
  onSendToBuilder,
  onBrowseRecipes,
  onOpenQueue,
  onOpenKnowledgeArticle,
  onOpenGlossaryTerm,
}) => {
  const [localDragActive, setLocalDragActive] = useState(false);
  const [selectedStreamIndex, setSelectedStreamIndex] = useState<number | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [copyError, setCopyError] = useState<string | null>(null);
  const [manualCopyText, setManualCopyText] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const fallbackTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [previewState, setPreviewState] = useState<{
    status: 'idle' | 'launching' | 'launched' | 'error';
    message?: string;
  }>({ status: 'idle' });

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (probeResult && probeResult.streams.length > 0) {
      setSelectedStreamIndex(probeResult.streams[0].index);
    } else {
      setSelectedStreamIndex(null);
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopyStatus('idle');
    setCopyError(null);
    setManualCopyText(null);
  }, [probeResult]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setLocalDragActive(false);
  };

  const handlePreviewClick = async () => {
    if (!probeResult) return;
    setPreviewState({ status: 'launching' });
    try {
      const res = await onPreviewInFfplay(probeResult.filePath);
      if (res.launched) {
        setPreviewState({
          status: 'launched',
          message: res.pid ? `FFplay launched (PID ${res.pid})` : 'FFplay launched',
        });
      } else {
        setPreviewState({
          status: 'error',
          message: res.error || 'Failed to launch FFplay.',
        });
      }
    } catch (err) {
      setPreviewState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to launch FFplay.',
      });
    }
  };

  const handleCopyMediaInfo = async () => {
    if (!probeResult) return;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    const text = formatMediaProbeTextReport(probeResult);
    const result = await copyTextToClipboard(text);
    if (result.ok) {
      setCopyStatus('copied');
      setCopyError(null);
      setManualCopyText(null);
      copyTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle');
        copyTimerRef.current = null;
      }, 1800);
    } else {
      setCopyStatus('failed');
      setCopyError(result.error || 'Clipboard copy was blocked.');
      setManualCopyText(text);
    }
  };

  const handleExportJson = () => {
    if (!probeResult) return;
    const json = formatMediaProbeJsonReport(probeResult);
    triggerDownload(`${safeBaseName(probeResult.fileName)}_probe.json`, json, 'application/json');
  };

  const handleExportText = () => {
    if (!probeResult) return;
    const text = formatMediaProbeTextReport(probeResult);
    triggerDownload(`${safeBaseName(probeResult.fileName)}_probe.txt`, text, 'text/plain;charset=utf-8');
  };

  const selectedStream: ProbeStream | undefined = probeResult?.streams.find(
    (s) => s.index === selectedStreamIndex
  );

  const overallBitrate =
    probeResult?.format.bitRate ?? probeResult?.format.estimatedBitRate;
  const overallBitrateSource: MetadataProvenance = probeResult?.format.bitRate
    ? probeResult.format.bitRateSource ?? 'reported'
    : probeResult?.format.estimatedBitRate
    ? 'estimated'
    : 'unavailable';

  const formatTagEntries = Object.entries(probeResult?.format.tags ?? {});
  const chapters = probeResult?.chapters ?? [];

  return (
    <div className="stack-lg">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Media Inspector</h1>
          <p className="workspace-subtitle">
            Drop or browse a media file to inspect streams, codecs, color/HDR metadata, chapters, and tags with FFprobe.
          </p>
        </div>
        <div className="workspace-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onBrowseFile}
            disabled={isProbing}
            data-testid="inspector-browse-btn"
          >
            <Upload size={15} />
            Browse Media File
          </button>
          {onOpenKnowledgeArticle && (
            <button
              type="button"
              className="btn"
              onClick={() => onOpenKnowledgeArticle(getKnowledgeArticleIdForSection('inspector'))}
              data-testid="inspector-knowledge-btn"
            >
              <BookOpen size={15} />
              Inspection Guide
            </button>
          )}
          {onOpenGlossaryTerm && (
            <button
              type="button"
              className="btn"
              onClick={() => onOpenGlossaryTerm()}
              data-testid="inspector-glossary-btn"
            >
              <BookOpen size={15} />
              Glossary
            </button>
          )}
          {probeResult && (
            <>
              <button
                type="button"
                className="btn"
                onClick={handlePreviewClick}
                disabled={previewState.status === 'launching'}
                data-testid="btn-preview-ffplay"
              >
                <Play size={15} />
                Preview in FFplay
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void handleCopyMediaInfo()}
                data-testid="btn-copy-media-info"
              >
                {copyStatus === 'copied' ? (
                  <Check size={15} style={{ color: 'var(--success)' }} />
                ) : copyStatus === 'failed' ? (
                  <AlertTriangle size={15} style={{ color: 'var(--warning)' }} />
                ) : (
                  <Copy size={15} />
                )}
                {copyStatus === 'copied'
                  ? 'Copied Info'
                  : copyStatus === 'failed'
                  ? 'Copy Failed'
                  : 'Copy Info'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleExportJson}
                data-testid="btn-export-json"
              >
                <FileJson size={15} />
                Export JSON
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleExportText}
                data-testid="btn-export-text"
              >
                <FileText size={15} />
                Export Report
              </button>
              <button
                type="button"
                className="btn"
                onClick={onBrowseRecipes}
                data-testid="btn-browse-recipes"
              >
                <BookOpen size={15} />
                Browse Recipes
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onSendToBuilder}
                data-testid="btn-send-to-builder"
              >
                <Sliders size={15} />
                Send to Builder
              </button>
            </>
          )}
        </div>
      </div>

      {statusError && (
        <div className="alert alert-danger" role="alert" data-testid="inspector-error">
          <div className="alert-content">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{statusError}</span>
          </div>
        </div>
      )}

      {previewState.status === 'error' && (
        <div className="alert alert-danger" role="alert" data-testid="ffplay-error">
          <div className="alert-content">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>FFplay Preview Error: {previewState.message}</span>
          </div>
        </div>
      )}

      {previewState.status === 'launched' && (
        <div className="alert alert-success" data-testid="ffplay-launched">
          <div className="alert-content">
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{previewState.message}</span>
          </div>
        </div>
      )}

      {copyStatus === 'failed' && manualCopyText && (
        <div
          className="alert alert-warning clipboard-fallback-box"
          role="alert"
          data-testid="inspector-copy-fallback"
        >
          <div className="clipboard-fallback-body">
            <div className="alert-content">
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Automatic copy failed:</strong> {copyError} Select the media report below
                and press <kbd>Ctrl+C</kbd>.
              </span>
            </div>
            <div className="clipboard-fallback-row">
              <textarea
                ref={fallbackTextareaRef}
                readOnly
                rows={4}
                className="input mono clipboard-fallback-textarea"
                aria-label="Manual copy media info report"
                value={manualCopyText}
                onFocus={(e) => e.currentTarget.select()}
                data-testid="inspector-copy-fallback-textarea"
              />
              <div className="clipboard-fallback-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    fallbackTextareaRef.current?.focus();
                    fallbackTextareaRef.current?.select();
                  }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label="Dismiss copy fallback"
                  onClick={() => {
                    setCopyStatus('idle');
                    setCopyError(null);
                    setManualCopyText(null);
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div
        className={`dropzone ${localDragActive ? 'active' : ''}`}
        data-testid="inspector-dropzone"
        role="button"
        tabIndex={0}
        onClick={onBrowseFile}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onBrowseFile();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setLocalDragActive(true);
        }}
        onDragLeave={() => setLocalDragActive(false)}
        onDrop={handleDrop}
      >
        {isProbing ? (
          <>
            <Loader2 size={32} className="spin" style={{ color: 'var(--accent)' }} />
            <div style={{ fontWeight: 600 }}>Inspecting media with FFprobe…</div>
          </>
        ) : (
          <>
            <FileVideo size={32} style={{ color: 'var(--accent)' }} />
            <div style={{ fontWeight: 600, fontSize: 15 }}>
              {probeResult ? `Loaded: ${probeResult.fileName}` : 'Drop any video or audio file here'}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {probeResult
                ? probeResult.filePath
                : 'Or click to choose a file from disk (MP4, MKV, MOV, WebM, MP3, WAV, FLAC…)'}
            </div>
          </>
        )}
      </div>

      {!probeResult && !isProbing && (
        <QuickStartStrip
          testId="inspector-quickstart"
          onStep1Click={onBrowseFile}
          onStep2Click={onBrowseRecipes}
          onStep3Click={onOpenQueue ?? onSendToBuilder}
        />
      )}

      {probeResult && (
        <div className="stack-md" data-testid="inspector-metadata">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Terminal size={15} />
                FFprobe Command
              </h2>
              <span className="badge">{probeResult.streams.length} streams</span>
            </div>
            <div className="field-hint" style={{ marginBottom: 8 }}>
              Read-only FFprobe inspection command (never modifies your file).
            </div>
            <div className="cmd-pill" data-testid="inspector-raw-command">
              {probeResult.rawCommand}
            </div>
          </div>

          <div className="card" data-testid="inspector-format-card">
            <div className="card-header">
              <h2 className="card-title">Format Overview</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {probeResult.summary && (
                  <HdrBadge
                    hdr={{
                      status: probeResult.summary.hdrStatus,
                      format: probeResult.summary.hdrFormat,
                      reasons: [],
                    }}
                  />
                )}
                <span className="badge badge-accent">{probeResult.format.formatName}</span>
              </div>
            </div>
            <div className="grid-4">
              <div className="stat-tile">
                <div className="stat-label field-label-main">
                  <span>Container (File Format)</span>
                  <TermHelpButton
                    termId="container-vs-codec"
                    onOpenGlossaryTerm={onOpenGlossaryTerm}
                    testId="inspector-container-help"
                  />
                </div>
                <div className="stat-value">
                  {probeResult.format.formatLongName || probeResult.format.formatName || 'Unknown'}
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label" style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                  <span>Duration</span>
                  <ProvenancePill source={probeResult.format.durationSource} />
                </div>
                <div className="stat-value mono">
                  {probeResult.format.durationSec > 0
                    ? formatDuration(probeResult.format.durationSec)
                    : 'Unavailable'}
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">File Size</div>
                <div className="stat-value mono">
                  {formatBytes(probeResult.format.sizeBytes || probeResult.fileSizeBytes)}
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label" style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div className="field-label-main">
                    <span>Overall Bitrate</span>
                    <TermHelpButton
                      termId="bitrate"
                      onOpenGlossaryTerm={onOpenGlossaryTerm}
                      testId="inspector-bitrate-help"
                    />
                  </div>
                  <ProvenancePill source={overallBitrateSource} />
                </div>
                <div className="stat-value mono">
                  {overallBitrate ? formatBitrate(overallBitrate) : 'Unavailable'}
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">Streams</div>
                <div className="stat-value">
                  {probeResult.videoStreams.length}V / {probeResult.audioStreams.length}A /{' '}
                  {probeResult.subtitleStreams.length}S
                </div>
              </div>
            </div>
          </div>

          <div className="stack-md" data-testid="inspector-streams">
            {probeResult.videoStreams.length > 0 && (
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">
                    <Film size={15} />
                    Video Streams ({probeResult.videoStreams.length})
                  </h2>
                  <span className="field-hint">Click a stream to inspect full details</span>
                </div>
                <DisclosureSection
                  id="inspector-video-terms-help"
                  summary="Explain video stream properties (Pixel Format, FPS, Color & HDR)"
                  testId="inspector-video-terms-help"
                >
                  <p className="term-help-text">
                    <strong>Pixel Format (pix_fmt)</strong> describes color layout and bit depth
                    (for example, <code className="knowledge-inline-code">yuv420p</code> is 8-bit
                    with broad playback support). <strong>FPS</strong> is frames per second.{' '}
                    <strong>SAR</strong> is the shape of each stored pixel (most modern video uses
                    square pixels, 1:1).
                  </p>
                  {onOpenGlossaryTerm && (
                    <div className="term-help-actions">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onOpenGlossaryTerm('pixel-format')}
                      >
                        Pixel Format
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onOpenGlossaryTerm('resolution-and-framerate')}
                      >
                        Resolution &amp; FPS
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onOpenGlossaryTerm('sar')}
                      >
                        Sample Aspect Ratio (SAR)
                      </button>
                    </div>
                  )}
                </DisclosureSection>
                <div className="stack-sm">
                  {probeResult.videoStreams.map((s) => {
                    const isSelected = selectedStreamIndex === s.index;
                    const dispLabels = getDispositionLabels(s.dispositions);
                    return (
                      <div
                        key={s.index}
                        className={`stream-card stream-selectable ${isSelected ? 'selected' : ''}`}
                        data-testid={`video-stream-${s.index}`}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedStreamIndex(s.index)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedStreamIndex(s.index);
                          }
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="badge badge-accent">Stream #{s.index}</span>
                          <strong className="mono">{s.codecName}</strong>
                          {s.profile && <span className="badge">{s.profile}</span>}
                          {s.isDefault && <span className="badge badge-success">Default</span>}
                          <HdrBadge hdr={s.hdr} />
                          {dispLabels.map((lbl) => (
                            <span key={lbl} className="badge">
                              {lbl}
                            </span>
                          ))}
                        </div>
                        <div className="stream-meta-grid">
                          <span className="stream-meta-item">
                            Resolution:{' '}
                            <strong>{s.width && s.height ? `${s.width}×${s.height}` : 'Unavailable'}</strong>
                          </span>
                          <span className="stream-meta-item">
                            Aspect Ratio:{' '}
                            <strong>{s.displayAspectRatio || s.sampleAspectRatio || 'Unavailable'}</strong>
                          </span>
                          <span className="stream-meta-item">
                            FPS: <strong>{s.fps ? `${s.fps}` : s.rFrameRate || 'Unavailable'}</strong>
                          </span>
                          <span className="stream-meta-item">
                            Pixel Format: <strong className="mono">{s.pixFmt || 'Unavailable'}</strong>
                          </span>
                          <span className="stream-meta-item">
                            Bit Depth:{' '}
                            <strong>{s.bitDepth ? `${s.bitDepth}-bit` : 'Unknown'}</strong>
                            {s.bitDepthSource && (
                              <span style={{ marginLeft: 4 }}>
                                <ProvenancePill source={s.bitDepthSource} />
                              </span>
                            )}
                          </span>
                          <span className="stream-meta-item">
                            Bitrate: <strong>{s.bitRate ? formatBitrate(s.bitRate) : 'Unavailable'}</strong>
                          </span>
                          <span className="stream-meta-item">
                            Color Primaries:{' '}
                            <strong className="mono">{s.colorPrimaries || 'Unknown'}</strong>
                          </span>
                          <span className="stream-meta-item">
                            Transfer:{' '}
                            <strong className="mono">{s.colorTransfer || 'Unknown'}</strong>
                          </span>
                          <span className="stream-meta-item">
                            Color Space:{' '}
                            <strong className="mono">{s.colorSpace || 'Unknown'}</strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {probeResult.audioStreams.length > 0 && (
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">
                    <Volume2 size={15} />
                    Audio Streams ({probeResult.audioStreams.length})
                  </h2>
                </div>
                <div className="stack-sm">
                  {probeResult.audioStreams.map((s) => {
                    const isSelected = selectedStreamIndex === s.index;
                    const dispLabels = getDispositionLabels(s.dispositions);
                    return (
                      <div
                        key={s.index}
                        className={`stream-card stream-selectable ${isSelected ? 'selected' : ''}`}
                        data-testid={`audio-stream-${s.index}`}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedStreamIndex(s.index)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedStreamIndex(s.index);
                          }
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="badge badge-accent">Stream #{s.index}</span>
                          <strong className="mono">{s.codecName}</strong>
                          {s.language && <span className="badge">{s.language}</span>}
                          {s.isDefault && <span className="badge badge-success">Default</span>}
                          {dispLabels.map((lbl) => (
                            <span key={lbl} className="badge">
                              {lbl}
                            </span>
                          ))}
                        </div>
                        <div className="stream-meta-grid">
                          <span className="stream-meta-item">
                            Sample Rate:{' '}
                            <strong>{s.sampleRate ? `${s.sampleRate} Hz` : 'Unavailable'}</strong>
                          </span>
                          <span className="stream-meta-item">
                            Channels:{' '}
                            <strong>
                              {s.channels
                                ? `${s.channels}${s.channelLayout ? ` (${s.channelLayout})` : ''}`
                                : 'Unavailable'}
                            </strong>
                          </span>
                          <span className="stream-meta-item">
                            Bitrate: <strong>{s.bitRate ? formatBitrate(s.bitRate) : 'Unavailable'}</strong>
                          </span>
                          {s.title && (
                            <span className="stream-meta-item">
                              Title: <strong>{s.title}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {probeResult.subtitleStreams.length > 0 && (
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">
                    <Subtitles size={15} />
                    Subtitle Streams ({probeResult.subtitleStreams.length})
                  </h2>
                </div>
                <div className="stack-sm">
                  {probeResult.subtitleStreams.map((s) => {
                    const isSelected = selectedStreamIndex === s.index;
                    const dispLabels = getDispositionLabels(s.dispositions);
                    return (
                      <div
                        key={s.index}
                        className={`stream-card stream-selectable ${isSelected ? 'selected' : ''}`}
                        data-testid={`subtitle-stream-${s.index}`}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedStreamIndex(s.index)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedStreamIndex(s.index);
                          }
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="badge badge-accent">Stream #{s.index}</span>
                          <strong className="mono">{s.codecName}</strong>
                          {s.language && <span className="badge">{s.language}</span>}
                          {s.isDefault && <span className="badge badge-success">Default</span>}
                          {dispLabels.map((lbl) => (
                            <span key={lbl} className="badge">
                              {lbl}
                            </span>
                          ))}
                          {s.title && <span style={{ color: 'var(--text-secondary)' }}>{s.title}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {selectedStream && (
            <div className="card stack-sm" data-testid="selected-stream-details">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h2 className="card-title">
                  Selected Stream Details — #{selectedStream.index} ({selectedStream.codecType})
                </h2>
                <span className="badge mono">{selectedStream.codecName}</span>
              </div>
              <div className="stream-meta-grid">
                <span className="stream-meta-item">
                  Codec Long Name: <strong>{selectedStream.codecLongName || 'Unavailable'}</strong>
                </span>
                <span className="stream-meta-item">
                  Duration:{' '}
                  <strong className="mono">
                    {selectedStream.durationSec ? formatDuration(selectedStream.durationSec) : 'Unavailable'}
                  </strong>
                </span>
                {selectedStream.colorRange && (
                  <span className="stream-meta-item">
                    Color Range: <strong className="mono">{selectedStream.colorRange}</strong>
                  </span>
                )}
                {selectedStream.sampleAspectRatio && (
                  <div className="stream-meta-item field-label-main">
                    <span>
                      Sample Aspect Ratio (SAR):{' '}
                      <strong className="mono">{selectedStream.sampleAspectRatio}</strong>
                    </span>
                    <TermHelpButton
                      termId="sar"
                      onOpenGlossaryTerm={onOpenGlossaryTerm}
                      testId="inspector-sar-help"
                    />
                  </div>
                )}
              </div>

              {selectedStream.hdr && selectedStream.hdr.reasons.length > 0 && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  <strong>HDR Assessment:</strong> {selectedStream.hdr.reasons.join(' • ')}
                </div>
              )}

              {selectedStream.sideDataTypes && selectedStream.sideDataTypes.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className="field-hint">Side Data:</span>
                  {selectedStream.sideDataTypes.map((sd) => (
                    <span key={sd} className="badge mono">
                      {sd}
                    </span>
                  ))}
                </div>
              )}

              {selectedStream.tags && Object.keys(selectedStream.tags).length > 0 && (
                <div className="metadata-kv-grid">
                  {Object.entries(selectedStream.tags).map(([k, v]) => (
                    <div key={k} className="metadata-kv-row">
                      <span className="metadata-kv-key mono">{k}</span>
                      <span className="metadata-kv-val mono">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Chapters */}
          <div className="card stack-sm" data-testid="inspector-chapters">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 className="card-title">
                <Bookmark size={15} />
                Chapters ({chapters.length})
              </h2>
            </div>
            {chapters.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                No chapters reported in this container.
              </div>
            ) : (
              <div className="stack-sm">
                {chapters.map((ch) => (
                  <div key={ch.id} className="stream-card" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="badge">#{ch.id + 1}</span>
                      <strong>{ch.title || 'Untitled Chapter'}</strong>
                    </div>
                    <span className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {formatDuration(ch.startSec)} → {formatDuration(ch.endSec)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Container Metadata Tags */}
          <div className="card stack-sm" data-testid="inspector-format-tags">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 className="card-title">
                <Tag size={15} />
                Container Metadata Tags ({formatTagEntries.length})
              </h2>
            </div>
            {formatTagEntries.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                No container metadata tags reported.
              </div>
            ) : (
              <div className="metadata-kv-grid">
                {formatTagEntries.map(([k, v]) => (
                  <div key={k} className="metadata-kv-row">
                    <span className="metadata-kv-key mono">{k}</span>
                    <span className="metadata-kv-val mono">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
