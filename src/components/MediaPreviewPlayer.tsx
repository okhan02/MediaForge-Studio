import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crop,
  ExternalLink,
  Film,
  FlipHorizontal2,
  Info,
  Music,
  Pause,
  Play,
  RotateCw,
  Scissors,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  MediaProbeResult,
  OperationConfig,
  PreviewMediaRegistration,
  PreviewThumbnailItem,
  VideoRotation,
  VideoTransformConfig,
} from '../../shared/types';
import {
  clientRectToSourceCrop,
  computeRenderedVideoBox,
  roundDownEven,
  sourceCropToOverlayRect,
  type BoxRect,
  type CropRect,
} from '../utils/cropUtils';
import {
  computeSelectedDuration,
  computeStepTime,
  formatMediaTimestamp,
  formatSecondsForTrimInput,
  getPreviewErrorMessage,
  hasAudioOnlyStreams,
  parseTimestampToSeconds,
} from '../utils/previewUtils';
import { TermHelpButton } from './GlossaryHelp';

export interface MediaPreviewPlayerProps {
  inputPath: string;
  probeResult?: MediaProbeResult | null;
  ffplayAvailable?: boolean;
  trim?: OperationConfig['trim'];
  fps?: number;
  showKeyframeCopyWarning?: boolean;
  transform?: VideoTransformConfig;
  onTrimChange?: (nextTrim: OperationConfig['trim']) => void;
  onTransformChange?: (nextTransform: VideoTransformConfig) => void;
  onPreviewInFfplay?: (filePath: string) => Promise<void> | void;
  onOpenGlossaryTerm?: (termId?: string) => void;
}

export const MediaPreviewPlayer: React.FC<MediaPreviewPlayerProps> = ({
  inputPath,
  probeResult,
  ffplayAvailable = true,
  trim,
  fps,
  showKeyframeCopyWarning = false,
  transform,
  onTrimChange,
  onTransformChange,
  onPreviewInFfplay,
  onOpenGlossaryTerm,
}) => {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const videoWrapRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    initialOverlay: CropRect;
    renderedBox: BoxRect;
    sourceWidth: number;
    sourceHeight: number;
  } | null>(null);

  const [registration, setRegistration] = useState<PreviewMediaRegistration | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPlayingSelection, setIsPlayingSelection] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [ffplayStatus, setFfplayStatus] = useState<string | null>(null);
  const [isLaunchingFfplay, setIsLaunchingFfplay] = useState(false);
  const launchingFfplayRef = useRef(false);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [thumbnails, setThumbnails] = useState<PreviewThumbnailItem[]>([]);
  const [videoDims, setVideoDims] = useState<{ width: number; height: number }>({
    width: probeResult?.videoStreams[0]?.width ?? 0,
    height: probeResult?.videoStreams[0]?.height ?? 0,
  });
  const [wrapDims, setWrapDims] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const isAudioOnly = hasAudioOnlyStreams(probeResult);

  const inSec = useMemo(
    () => (trim?.enabled && trim.start ? parseTimestampToSeconds(trim.start) : null),
    [trim?.enabled, trim?.start]
  );
  const outSec = useMemo(
    () => (trim?.enabled && trim.end ? parseTimestampToSeconds(trim.end) : null),
    [trim?.enabled, trim?.end]
  );
  const selectedDuration = useMemo(
    () => (trim?.enabled ? computeSelectedDuration(inSec, outSec, duration) : null),
    [trim?.enabled, inSec, outSec, duration]
  );

  const frameStepSec = fps && Number.isFinite(fps) && fps > 0 ? 1 / fps : 1 / 30;

  useEffect(() => {
    const updateWrapDims = () => {
      const el = videoWrapRef.current;
      if (el) {
        setWrapDims({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    updateWrapDims();
    window.addEventListener('resize', updateWrapDims);
    return () => window.removeEventListener('resize', updateWrapDims);
  }, [registration?.url, isAudioOnly]);

  const effectiveSourceW =
    videoDims.width > 0 ? videoDims.width : probeResult?.videoStreams[0]?.width ?? 0;
  const effectiveSourceH =
    videoDims.height > 0 ? videoDims.height : probeResult?.videoStreams[0]?.height ?? 0;

  const renderedBox = useMemo(
    () =>
      computeRenderedVideoBox(
        wrapDims.width,
        wrapDims.height,
        effectiveSourceW,
        effectiveSourceH
      ),
    [wrapDims.width, wrapDims.height, effectiveSourceW, effectiveSourceH]
  );

  const overlayCrop = useMemo(() => {
    if (!transform?.crop.enabled || effectiveSourceW <= 0 || effectiveSourceH <= 0) {
      return null;
    }
    return sourceCropToOverlayRect(
      transform.crop,
      renderedBox,
      effectiveSourceW,
      effectiveSourceH
    );
  }, [transform?.crop, renderedBox, effectiveSourceW, effectiveSourceH]);

  const videoCssTransform = useMemo(() => {
    if (!transform) return undefined;
    const parts: string[] = [];
    if (transform.rotate !== 0) {
      parts.push(`rotate(${transform.rotate}deg)`);
    }
    if (transform.flipHorizontal) {
      parts.push('scaleX(-1)');
    }
    if (transform.flipVertical) {
      parts.push('scaleY(-1)');
    }
    return parts.length > 0 ? parts.join(' ') : undefined;
  }, [transform]);

  const startCropDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    mode: 'move' | 'resize'
  ) => {
    if (!transform || !overlayCrop || effectiveSourceW < 2 || effectiveSourceH < 2) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initialOverlay: overlayCrop,
      renderedBox,
      sourceWidth: effectiveSourceW,
      sourceHeight: effectiveSourceH,
    };
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !transform || !onTransformChange) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const nextOverlay: CropRect =
      drag.mode === 'move'
        ? {
            x: Math.min(
              Math.max(0, drag.initialOverlay.x + dx),
              Math.max(0, drag.renderedBox.width - drag.initialOverlay.width)
            ),
            y: Math.min(
              Math.max(0, drag.initialOverlay.y + dy),
              Math.max(0, drag.renderedBox.height - drag.initialOverlay.height)
            ),
            width: drag.initialOverlay.width,
            height: drag.initialOverlay.height,
          }
        : {
            x: drag.initialOverlay.x,
            y: drag.initialOverlay.y,
            width: Math.max(
              16,
              Math.min(drag.renderedBox.width - drag.initialOverlay.x, drag.initialOverlay.width + dx)
            ),
            height: Math.max(
              16,
              Math.min(drag.renderedBox.height - drag.initialOverlay.y, drag.initialOverlay.height + dy)
            ),
          };

    const nextSourceCrop = clientRectToSourceCrop(
      nextOverlay,
      drag.renderedBox,
      drag.sourceWidth,
      drag.sourceHeight
    );
    onTransformChange({
      ...transform,
      crop: {
        ...transform.crop,
        ...nextSourceCrop,
        aspectPreset: 'free',
      },
    });
  };

  const endCropDrag = () => {
    dragStateRef.current = null;
  };

  useEffect(() => {
    const trimmed = inputPath.trim();
    setRegistration(null);
    setPreviewError(null);
    setFfplayStatus(null);
    setWaveformPeaks([]);
    setThumbnails([]);
    setIsPlaying(false);
    setIsPlayingSelection(false);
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

  useEffect(() => {
    const trimmed = inputPath.trim();
    if (!trimmed) return;
    let cancelled = false;

    const hasAudio = !probeResult || probeResult.audioStreams.length > 0;
    if (hasAudio && typeof window.mediaforge.getPreviewWaveform === 'function') {
      window.mediaforge
        .getPreviewWaveform(trimmed, 100)
        .then((res) => {
          if (!cancelled && Array.isArray(res?.peaks)) {
            setWaveformPeaks(res.peaks);
          }
        })
        .catch(() => {
          // Non-blocking preview waveform failure
        });
    }

    const dur = probeResult?.format.durationSec ?? 0;
    if (
      !isAudioOnly &&
      dur > 0 &&
      typeof window.mediaforge.getPreviewThumbnails === 'function'
    ) {
      window.mediaforge
        .getPreviewThumbnails(trimmed, dur, 8)
        .then((items) => {
          if (!cancelled && Array.isArray(items)) {
            setThumbnails(items);
          }
        })
        .catch(() => {
          // Non-blocking preview thumbnail failure
        });
    }

    return () => {
      cancelled = true;
    };
  }, [inputPath, isAudioOnly, probeResult]);

  const handleTogglePlay = async () => {
    const el = mediaRef.current;
    if (!el) return;
    setIsPlayingSelection(false);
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

  const handleStep = (deltaSeconds: number) => {
    const el = mediaRef.current;
    if (!el) return;
    setIsPlayingSelection(false);
    const nextTime = computeStepTime(el.currentTime, deltaSeconds, duration);
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = mediaRef.current;
    const nextTime = Number(e.target.value);
    if (!el || !Number.isFinite(nextTime)) return;
    setIsPlayingSelection(false);
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = mediaRef.current;
    if (!el || duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const nextTime = ratio * duration;
    setIsPlayingSelection(false);
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleSetIn = () => {
    if (!onTrimChange) return;
    onTrimChange({
      enabled: true,
      start: formatSecondsForTrimInput(currentTime),
      end: trim?.end ?? '',
      accurate: trim?.accurate ?? false,
    });
  };

  const handleSetOut = () => {
    if (!onTrimChange) return;
    onTrimChange({
      enabled: true,
      start: trim?.start ?? '',
      end: formatSecondsForTrimInput(currentTime),
      accurate: trim?.accurate ?? false,
    });
  };

  const handleClearTrim = () => {
    if (!onTrimChange) return;
    setIsPlayingSelection(false);
    onTrimChange({
      enabled: false,
      start: '',
      end: '',
      accurate: trim?.accurate ?? false,
    });
  };

  const handlePlaySelection = async () => {
    const el = mediaRef.current;
    if (!el || !trim?.enabled) return;
    const startTarget = inSec ?? 0;
    el.currentTime = startTarget;
    setCurrentTime(startTarget);
    setIsPlayingSelection(true);
    try {
      await el.play();
    } catch (err) {
      setIsPlayingSelection(false);
      setPreviewError(
        err instanceof Error ? err.message : getPreviewErrorMessage(null)
      );
    }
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
    if (launchingFfplayRef.current) return;
    launchingFfplayRef.current = true;
    setIsLaunchingFfplay(true);
    setFfplayStatus(null);
    try {
      if (onPreviewInFfplay) {
        await onPreviewInFfplay(inputPath);
        return;
      }
      const res = await window.mediaforge.previewInFfplay(inputPath);
      if (!res.launched) {
        setFfplayStatus(res.error ?? 'Failed to launch FFplay preview.');
      }
    } catch (err) {
      setFfplayStatus(
        err instanceof Error ? err.message : 'Failed to launch FFplay preview.'
      );
    } finally {
      launchingFfplayRef.current = false;
      setIsLaunchingFfplay(false);
    }
  };

  const handleToggleTrimStrip = () => {
    if (!onTrimChange) return;
    if (trim?.enabled) {
      setIsPlayingSelection(false);
      onTrimChange({
        enabled: false,
        start: trim.start,
        end: trim.end,
        accurate: trim.accurate,
      });
    } else {
      onTrimChange({
        enabled: true,
        start: trim?.start || formatSecondsForTrimInput(currentTime),
        end: trim?.end ?? '',
        accurate: trim?.accurate ?? false,
      });
    }
  };

  const handleToggleCropStrip = () => {
    if (!onTransformChange || !transform) return;
    const nextEnabled = !transform.crop.enabled;
    if (
      nextEnabled &&
      (transform.crop.width <= 0 || transform.crop.height <= 0) &&
      effectiveSourceW >= 16 &&
      effectiveSourceH >= 16
    ) {
      const w = Math.max(16, roundDownEven(effectiveSourceW * 0.8));
      const h = Math.max(16, roundDownEven(effectiveSourceH * 0.8));
      const x = roundDownEven((effectiveSourceW - w) / 2);
      const y = roundDownEven((effectiveSourceH - h) / 2);
      onTransformChange({
        ...transform,
        crop: {
          ...transform.crop,
          enabled: true,
          x,
          y,
          width: w,
          height: h,
        },
      });
      return;
    }
    onTransformChange({
      ...transform,
      crop: {
        ...transform.crop,
        enabled: nextEnabled,
      },
    });
  };

  const handleCycleRotateStrip = () => {
    if (!onTransformChange || !transform) return;
    const order: VideoRotation[] = [0, 90, 180, 270];
    const next = order[(order.indexOf(transform.rotate) + 1) % order.length];
    onTransformChange({
      ...transform,
      rotate: next,
    });
  };

  const handleToggleFlipStrip = () => {
    if (!onTransformChange || !transform) return;
    onTransformChange({
      ...transform,
      flipHorizontal: !transform.flipHorizontal,
    });
  };

  const handleTimeUpdate = (el: HTMLMediaElement) => {
    const t = el.currentTime;
    setCurrentTime(t);
    if (isPlayingSelection && outSec !== null && t >= outSec) {
      el.pause();
      setIsPlayingSelection(false);
    }
  };

  const inPercent =
    duration > 0 && inSec !== null ? Math.min(100, Math.max(0, (inSec / duration) * 100)) : 0;
  const outPercent =
    duration > 0 && outSec !== null
      ? Math.min(100, Math.max(inPercent, (outSec / duration) * 100))
      : 100;
  const playheadPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <section className="card stack-md" data-testid="media-preview-player" aria-label="Media Preview">
      <div className="section-header">
        <div className="row" style={{ gap: 8 }}>
          {isAudioOnly ? <Music size={16} /> : <Film size={16} />}
          <h2 className="section-heading">Media Preview &amp; Timeline</h2>
          <span className="badge">Preview Only</span>
        </div>
        <button
          type="button"
          className={`btn btn-sm ${previewError ? 'btn-primary' : ''}`}
          disabled={!ffplayAvailable || !inputPath.trim() || isLaunchingFfplay}
          onClick={() => void handleLaunchFfplay()}
          data-testid="preview-ffplay-btn"
          title="Open in external FFplay window (supports all FFmpeg codecs/containers)"
        >
          <ExternalLink size={13} />
          {isLaunchingFfplay ? 'Launching FFplay…' : 'Preview in FFplay'}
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
            disabled={!ffplayAvailable || isLaunchingFfplay}
            onClick={() => void handleLaunchFfplay()}
          >
            {isLaunchingFfplay ? 'Launching…' : 'Open in FFplay'}
          </button>
        </div>
      )}

      {showKeyframeCopyWarning && (
        <div className="alert alert-warning" role="status" data-testid="preview-keyframe-copy-warning">
          <div className="alert-content">
            <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
              <div className="field-label-main">
                <span>
                  Stream copy generally starts from an available keyframe at or before the requested
                  time; enable frame-accurate trim with re-encoding for tighter cut accuracy.
                </span>
                <TermHelpButton
                  termId="keyframe-stream-copy-trimming"
                  onOpenGlossaryTerm={onOpenGlossaryTerm}
                  testId="preview-keyframe-help-btn"
                />
              </div>
            </div>
          </div>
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
                onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => {
                  setIsPlaying(false);
                  setIsPlayingSelection(false);
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  setIsPlayingSelection(false);
                }}
                onError={(e) => {
                  const code = e.currentTarget.error?.code ?? null;
                  setPreviewError(getPreviewErrorMessage(code));
                }}
              />
            </>
          ) : (
            <div ref={videoWrapRef} className="preview-video-wrap">
              <video
                ref={(el) => {
                  mediaRef.current = el;
                }}
                className="preview-video"
                style={videoCssTransform ? { transform: videoCssTransform } : undefined}
                src={registration.url}
                preload="metadata"
                playsInline
                data-testid="preview-media-element"
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  const d = vid.duration;
                  setDuration(Number.isFinite(d) ? d : 0);
                  if (vid.videoWidth > 0 && vid.videoHeight > 0) {
                    setVideoDims({ width: vid.videoWidth, height: vid.videoHeight });
                  }
                  if (videoWrapRef.current) {
                    setWrapDims({
                      width: videoWrapRef.current.clientWidth,
                      height: videoWrapRef.current.clientHeight,
                    });
                  }
                }}
                onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => {
                  setIsPlaying(false);
                  setIsPlayingSelection(false);
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  setIsPlayingSelection(false);
                }}
                onError={(e) => {
                  const code = e.currentTarget.error?.code ?? null;
                  setPreviewError(getPreviewErrorMessage(code));
                }}
              />
              {overlayCrop && renderedBox.width > 0 && (
                <div
                  className="preview-crop-overlay"
                  style={{
                    left: renderedBox.left,
                    top: renderedBox.top,
                    width: renderedBox.width,
                    height: renderedBox.height,
                  }}
                  data-testid="preview-crop-overlay"
                >
                  <div
                    className="preview-crop-box"
                    style={{
                      left: overlayCrop.x,
                      top: overlayCrop.y,
                      width: overlayCrop.width,
                      height: overlayCrop.height,
                    }}
                    onPointerDown={(e) => startCropDrag(e, 'move')}
                    onPointerMove={handleCropPointerMove}
                    onPointerUp={endCropDrag}
                    data-testid="preview-crop-box"
                  >
                    <div
                      className="preview-crop-handle"
                      onPointerDown={(e) => startCropDrag(e, 'resize')}
                      onPointerMove={handleCropPointerMove}
                      onPointerUp={endCropDrag}
                      data-testid="preview-crop-handle-se"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* U2.1 Slim Horizontal Edit Tool Strip */}
          <div
            className="preview-edit-strip"
            role="toolbar"
            aria-label="Quick edit tools"
            data-testid="preview-edit-strip"
          >
            <button
              type="button"
              className={`edit-tool-btn ${trim?.enabled ? 'active' : ''}`}
              aria-pressed={Boolean(trim?.enabled)}
              disabled={!onTrimChange}
              onClick={handleToggleTrimStrip}
              data-testid="preview-strip-trim-btn"
            >
              <Scissors size={13} />
              Trim
            </button>
            <button
              type="button"
              className={`edit-tool-btn ${transform?.crop.enabled ? 'active' : ''}`}
              aria-pressed={Boolean(transform?.crop.enabled)}
              disabled={!onTransformChange || !transform || isAudioOnly}
              onClick={handleToggleCropStrip}
              data-testid="preview-strip-crop-btn"
            >
              <Crop size={13} />
              Crop
            </button>
            <button
              type="button"
              className={`edit-tool-btn ${transform && transform.rotate !== 0 ? 'active' : ''}`}
              disabled={!onTransformChange || !transform || isAudioOnly}
              onClick={handleCycleRotateStrip}
              data-testid="preview-strip-rotate-btn"
              title="Rotate 90° clockwise"
            >
              <RotateCw size={13} />
              {transform && transform.rotate !== 0 ? `Rotate ${transform.rotate}°` : 'Rotate'}
            </button>
            <button
              type="button"
              className={`edit-tool-btn ${transform?.flipHorizontal ? 'active' : ''}`}
              aria-pressed={Boolean(transform?.flipHorizontal)}
              disabled={!onTransformChange || !transform || isAudioOnly}
              onClick={handleToggleFlipStrip}
              data-testid="preview-strip-flip-btn"
            >
              <FlipHorizontal2 size={13} />
              Flip
            </button>
            <div className="edit-tool-spacer" />
            <button
              type="button"
              className="edit-tool-btn"
              disabled={!ffplayAvailable || !inputPath.trim() || isLaunchingFfplay}
              onClick={() => void handleLaunchFfplay()}
              data-testid="preview-strip-ffplay-btn"
              title="Open in external FFplay window"
            >
              <ExternalLink size={13} />
              FFplay
            </button>
          </div>

          {/* U2.2 2-Lane Visual Timeline (Filmstrip + #FFB800 Waveform) */}
          <div
            className="preview-timeline-lanes"
            onClick={handleTimelineClick}
            role="presentation"
            data-testid="preview-timeline-bar"
          >
            {trim?.enabled && duration > 0 && (
              <div
                className="preview-timeline-range"
                style={{
                  left: `${inPercent}%`,
                  width: `${Math.max(0, outPercent - inPercent)}%`,
                }}
                data-testid="preview-timeline-range"
              />
            )}
            {trim?.enabled && inSec !== null && duration > 0 && (
              <div
                className="preview-timeline-marker in"
                style={{ left: `${inPercent}%` }}
                data-testid="preview-in-marker"
                title={`In: ${trim.start}`}
              />
            )}
            {trim?.enabled && outSec !== null && duration > 0 && (
              <div
                className="preview-timeline-marker out"
                style={{ left: `${outPercent}%` }}
                data-testid="preview-out-marker"
                title={`Out: ${trim.end}`}
              />
            )}
            <div
              className="preview-timeline-playhead"
              style={{
                left: `${playheadPercent}%`,
                backgroundColor: 'var(--playhead, #ff5c00)',
              }}
              data-testid="preview-timeline-playhead"
            />

            {/* Lane 1: Thumbnail Filmstrip */}
            {!isAudioOnly && (
              <div className="preview-timeline-lane-thumbs">
                {thumbnails.length > 0 ? (
                  <div className="preview-thumbnail-strip" data-testid="preview-thumbnail-strip">
                    {thumbnails.map((thumb) => (
                      <button
                        key={thumb.timeSec}
                        type="button"
                        className="preview-thumb-btn"
                        title={`Seek to ${formatMediaTimestamp(thumb.timeSec)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          const el = mediaRef.current;
                          if (!el) return;
                          setIsPlayingSelection(false);
                          el.currentTime = thumb.timeSec;
                          setCurrentTime(thumb.timeSec);
                        }}
                      >
                        <img
                          src={thumb.dataUrl}
                          alt={`Frame at ${formatMediaTimestamp(thumb.timeSec)}`}
                          className="preview-thumb-img"
                        />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="preview-timeline-empty-lane">
                    Video filmstrip
                  </div>
                )}
              </div>
            )}

            {/* Lane 2: #FFB800 Amber SVG Audio Waveform */}
            <div className="preview-timeline-lane-waveform">
              {waveformPeaks.length > 0 ? (
                <svg
                  className="preview-waveform"
                  style={{ color: 'var(--waveform, #f7c94b)' }}
                  viewBox={`0 0 ${waveformPeaks.length * 4} 32`}
                  preserveAspectRatio="none"
                  aria-label="Audio waveform"
                  data-testid="preview-waveform-svg"
                >
                  {waveformPeaks.map((peak, idx) => {
                    const h = Math.max(2, Math.round(peak * 28));
                    const y = Math.round((32 - h) / 2);
                    return (
                      <rect
                        key={idx}
                        x={idx * 4}
                        y={y}
                        width={2.5}
                        height={h}
                        rx={1}
                        fill="currentColor"
                      />
                    );
                  })}
                </svg>
              ) : (
                <div className="preview-timeline-empty-lane">
                  {isAudioOnly ? 'Audio waveform' : 'Timeline'}
                </div>
              )}
            </div>

            <div className="preview-timeline-ruler tabular-nums">
              <span>{formatMediaTimestamp(0)}</span>
              <span>{duration > 0 ? formatMediaTimestamp(duration / 2) : '00:00.0'}</span>
              <span>{formatMediaTimestamp(duration)}</span>
            </div>
          </div>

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

          {/* Frame / Time Stepping & Trim Marker Controls */}
          <div className="preview-trim-row" data-testid="preview-step-and-trim">
            <div className="preview-step-group" data-testid="preview-step-controls">
              <button type="button" className="btn btn-sm" onClick={() => handleStep(-5)} data-testid="preview-step-back-5s">
                -5s
              </button>
              <button type="button" className="btn btn-sm" onClick={() => handleStep(-1)} data-testid="preview-step-back-1s">
                -1s
              </button>
              <button type="button" className="btn btn-sm" onClick={() => handleStep(-frameStepSec)} data-testid="preview-step-back-1f">
                -1f
              </button>
              <button type="button" className="btn btn-sm" onClick={() => handleStep(frameStepSec)} data-testid="preview-step-fwd-1f">
                +1f
              </button>
              <button type="button" className="btn btn-sm" onClick={() => handleStep(1)} data-testid="preview-step-fwd-1s">
                +1s
              </button>
              <button type="button" className="btn btn-sm" onClick={() => handleStep(5)} data-testid="preview-step-fwd-5s">
                +5s
              </button>
            </div>

            {onTrimChange && (
              <div className="preview-step-group" data-testid="preview-trim-controls">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleSetIn}
                  data-testid="preview-set-in-btn"
                >
                  <Scissors size={13} />
                  Set In
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleSetOut}
                  data-testid="preview-set-out-btn"
                >
                  <Scissors size={13} />
                  Set Out
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!trim?.enabled || duration <= 0}
                  onClick={() => void handlePlaySelection()}
                  data-testid="preview-play-selection-btn"
                >
                  <Play size={13} />
                  Play Selection
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!trim?.enabled && !trim?.start && !trim?.end}
                  onClick={handleClearTrim}
                  data-testid="preview-clear-trim-btn"
                >
                  <Trash2 size={13} />
                  Clear Trim
                </button>
              </div>
            )}
          </div>

          {trim?.enabled && (
            <div className="preview-trim-summary mono" data-testid="preview-trim-summary">
              <span>In: {trim.start || '00:00.0'}</span>
              <span>Out: {trim.end || formatMediaTimestamp(duration)}</span>
              <span>
                Selected:{' '}
                {selectedDuration !== null ? formatMediaTimestamp(selectedDuration) : '—'}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
