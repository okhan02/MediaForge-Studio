import React, { useState } from 'react';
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
  CheckCircle2,
  Terminal,
  Loader2,
} from 'lucide-react';
import type { MediaProbeResult } from '../../shared/types';

export interface MediaInspectorProps {
  probeResult: MediaProbeResult | null;
  isProbing: boolean;
  statusError: string | null;
  onBrowseFile: () => void;
  onPreviewInFfplay: (filePath: string) => Promise<{ launched: boolean; pid?: number; error?: string }>;
  onSendToBuilder: () => void;
  onBrowseRecipes: () => void;
}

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

export const MediaInspector: React.FC<MediaInspectorProps> = ({
  probeResult,
  isProbing,
  statusError,
  onBrowseFile,
  onPreviewInFfplay,
  onSendToBuilder,
  onBrowseRecipes,
}) => {
  const [localDragActive, setLocalDragActive] = useState(false);
  const [previewState, setPreviewState] = useState<{
    status: 'idle' | 'launching' | 'launched' | 'error';
    message?: string;
  }>({ status: 'idle' });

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

  return (
    <div className="stack-lg">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Media Inspector</h1>
          <p className="workspace-subtitle">
            Drop or browse a media file to inspect streams, codecs, and metadata with FFprobe.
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
            <div className="cmd-pill" data-testid="inspector-raw-command">
              {probeResult.rawCommand}
            </div>
          </div>

          <div className="card" data-testid="inspector-format-card">
            <div className="card-header">
              <h2 className="card-title">Format Overview</h2>
              <span className="badge badge-accent">{probeResult.format.formatName}</span>
            </div>
            <div className="grid-4">
              <div className="stat-tile">
                <div className="stat-label">Container</div>
                <div className="stat-value">
                  {probeResult.format.formatLongName || probeResult.format.formatName}
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">Duration</div>
                <div className="stat-value mono">{formatDuration(probeResult.format.durationSec)}</div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">File Size</div>
                <div className="stat-value mono">
                  {formatBytes(probeResult.format.sizeBytes || probeResult.fileSizeBytes)}
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">Overall Bitrate</div>
                <div className="stat-value mono">{formatBitrate(probeResult.format.bitRate)}</div>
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
                </div>
                <div className="stack-sm">
                  {probeResult.videoStreams.map((s) => (
                    <div key={s.index} className="stream-card" data-testid={`video-stream-${s.index}`}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="badge badge-accent">Stream #{s.index}</span>
                        <strong className="mono">{s.codecName}</strong>
                        {s.profile && <span className="badge">{s.profile}</span>}
                        {s.isDefault && <span className="badge badge-success">Default</span>}
                      </div>
                      <div className="stream-meta-grid">
                        <span className="stream-meta-item">
                          Resolution: <strong>{s.width && s.height ? `${s.width}×${s.height}` : '—'}</strong>
                        </span>
                        <span className="stream-meta-item">
                          FPS: <strong>{s.fps ? `${s.fps}` : s.rFrameRate || '—'}</strong>
                        </span>
                        <span className="stream-meta-item">
                          Pixel Format: <strong className="mono">{s.pixFmt || '—'}</strong>
                        </span>
                        <span className="stream-meta-item">
                          Bitrate: <strong>{formatBitrate(s.bitRate)}</strong>
                        </span>
                      </div>
                    </div>
                  ))}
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
                  {probeResult.audioStreams.map((s) => (
                    <div key={s.index} className="stream-card" data-testid={`audio-stream-${s.index}`}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="badge badge-accent">Stream #{s.index}</span>
                        <strong className="mono">{s.codecName}</strong>
                        {s.language && <span className="badge">{s.language}</span>}
                        {s.isDefault && <span className="badge badge-success">Default</span>}
                      </div>
                      <div className="stream-meta-grid">
                        <span className="stream-meta-item">
                          Sample Rate: <strong>{s.sampleRate ? `${s.sampleRate} Hz` : '—'}</strong>
                        </span>
                        <span className="stream-meta-item">
                          Channels:{' '}
                          <strong>
                            {s.channels ? `${s.channels}${s.channelLayout ? ` (${s.channelLayout})` : ''}` : '—'}
                          </strong>
                        </span>
                        <span className="stream-meta-item">
                          Bitrate: <strong>{formatBitrate(s.bitRate)}</strong>
                        </span>
                        {s.title && (
                          <span className="stream-meta-item">
                            Title: <strong>{s.title}</strong>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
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
                  {probeResult.subtitleStreams.map((s) => (
                    <div key={s.index} className="stream-card" data-testid={`subtitle-stream-${s.index}`}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="badge badge-accent">Stream #{s.index}</span>
                        <strong className="mono">{s.codecName}</strong>
                        {s.language && <span className="badge">{s.language}</span>}
                        {s.isDefault && <span className="badge badge-success">Default</span>}
                        {s.title && <span style={{ color: 'var(--text-secondary)' }}>{s.title}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
