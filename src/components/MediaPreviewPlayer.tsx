import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Film,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MediaProbeResult, PreviewMediaRegistration } from '../../shared/types';
import {
  formatMediaTimestamp,
  getPreviewErrorMessage,
  hasAudioOnlyStreams,
} from '../utils/previewUtils';

export interface MediaPreviewPlayerProps {
  inputPath: string;
  probeResult?: MediaProbeResult | null;
  ffplayAvailable?: boolean;
  onPreviewInFfplay?: (filePath: string) => Promise<void> | void;
}

export const MediaPreviewPlayer: React.FC<MediaPreviewPlayerProps> = ({
  inputPath,
  probeResult,
  ffplayAvailable = true,
  onPreviewInFfplay,
}) => {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);

  const [registration, setRegistration] = useState<PreviewMediaRegistration | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [ffplayStatus, setFfplayStatus] = useState<string | null>(null);

  const isAudioOnly = hasAudioOnlyStreams(probeResult);

  useEffect(() => {
    const trimmed = inputPath.trim();
    setRegistration(null);
    setPreviewError(null);
    setFfplayStatus(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    if (!trimmed) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    window.mediaforge
      .registerPreviewMedia(trimmed)
      .then((reg) => {
        if (!cancelled) {
          setRegistration(reg);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPreviewError(
            err instanceof Error
              ? err.message
              : 'Failed to register local media for preview.'
          );
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [inputPath]);

  const handleTogglePlay = async () => {
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
      } catch (err) {
        setPreviewError(
          err instanceof Error ? err.message : getPreviewErrorMessage(null)
        );
      }
    } else {
      el.pause();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = mediaRef.current;
    const nextTime = Number(e.target.value);
    if (!el || !Number.isFinite(nextTime)) return;
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = mediaRef.current;
    const nextVol = Number(e.target.value);
    if (!Number.isFinite(nextVol)) return;
    setVolume(nextVol);
    if (el) {
      el.volume = nextVol;
      if (nextVol > 0 && el.muted) {
        el.muted = false;
        setIsMuted(false);
      }
    }
  };

  const handleToggleMute = () => {
    const el = mediaRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (el) {
      el.muted = nextMuted;
    }
  };

  const handleLaunchFfplay = async () => {
    setFfplayStatus(null);
    if (onPreviewInFfplay) {
      await onPreviewInFfplay(inputPath);
      return;
    }
    const res = await window.mediaforge.previewInFfplay(inputPath);
    if (!res.launched) {
      setFfplayStatus(res.error ?? 'Failed to launch FFplay preview.');
    }
  };

  return (
    <section className="card stack-md" data-testid="media-preview-player" aria-label="Media Preview">
      <div className="section-header">
        <div className="row" style={{ gap: 8 }}>
          {isAudioOnly ? <Music size={16} /> : <Film size={16} />}
          <h2 className="section-heading">Media Preview</h2>
          <span className="badge">Preview Only</span>
        </div>
        <button
          type="button"
          className={`btn btn-sm ${previewError ? 'btn-primary' : ''}`}
          disabled={!ffplayAvailable || !inputPath.trim()}
          onClick={() => void handleLaunchFfplay()}
          data-testid="preview-ffplay-btn"
          title="Open in external FFplay window (supports all FFmpeg codecs/containers)"
        >
          <ExternalLink size={13} />
          Preview in FFplay
        </button>
      </div>

      {previewError && (
        <div className="alert alert-warning" role="status" data-testid="preview-error-banner">
          <div className="alert-content">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Built-in preview unavailable:</strong> {previewError}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={!ffplayAvailable}
            onClick={() => void handleLaunchFfplay()}
          >
            Open in FFplay
          </button>
        </div>
      )}

      {ffplayStatus && (
        <div className="alert alert-danger" role="alert">
          <div className="alert-content">{ffplayStatus}</div>
        </div>
      )}

      {isLoading && (
        <div className="preview-placeholder" data-testid="preview-loading">
          Loading local preview stream…
        </div>
      )}

      {!isLoading && registration && !previewError && (
        <div className="preview-stage">
          {isAudioOnly ? (
            <>
              <div className="preview-audio-badge">
                <Music size={28} />
                <span>Audio-only source preview</span>
              </div>
              <audio
                ref={(el) => {
                  mediaRef.current = el;
                }}
                src={registration.url}
                preload="metadata"
                data-testid="preview-media-element"
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  setDuration(Number.isFinite(d) ? d : 0);
                }}
                onTimeUpdate={(e) => {
                  setCurrentTime(e.currentTarget.currentTime);
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onError={(e) => {
                  const code = e.currentTarget.error?.code ?? null;
                  setPreviewError(getPreviewErrorMessage(code));
                }}
              />
            </>
          ) : (
            <video
              ref={(el) => {
                mediaRef.current = el;
              }}
              className="preview-video"
              src={registration.url}
              preload="metadata"
              playsInline
              data-testid="preview-media-element"
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                setDuration(Number.isFinite(d) ? d : 0);
              }}
              onTimeUpdate={(e) => {
                setCurrentTime(e.currentTarget.currentTime);
              }}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onError={(e) => {
                const code = e.currentTarget.error?.code ?? null;
                setPreviewError(getPreviewErrorMessage(code));
              }}
            />
          )}

          <div className="preview-controls" data-testid="preview-controls">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void handleTogglePlay()}
              aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
              data-testid="preview-play-pause-btn"
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>

            <input
              type="range"
              className="preview-seek-slider"
              min={0}
              max={duration > 0 ? duration : 0}
              step={0.1}
              value={Math.min(currentTime, duration > 0 ? duration : 0)}
              onChange={handleSeek}
              aria-label="Seek preview"
              data-testid="preview-seek-slider"
            />

            <span className="preview-time mono" data-testid="preview-time-readout">
              {formatMediaTimestamp(currentTime)} / {formatMediaTimestamp(duration)}
            </span>

            <button
              type="button"
              className="btn btn-sm"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
              data-testid="preview-mute-btn"
            >
              {isMuted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>

            <input
              type="range"
              className="preview-volume-slider"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Preview volume"
              data-testid="preview-volume-slider"
            />
          </div>
        </div>
      )}
    </section>
  );
};
