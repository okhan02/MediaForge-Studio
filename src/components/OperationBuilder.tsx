import React from 'react';
import {
  FolderOpen,
  FileVideo,
  ShieldCheck,
  ShieldAlert,
  Scissors,
  Film,
  Volume2,
  Subtitles,
  Wrench,
  AlertTriangle,
} from 'lucide-react';
import type {
  AudioCodecOption,
  BuiltCommand,
  EncodingPreset,
  FfmpegEnvironment,
  OperationConfig,
  OutputContainer,
  ResolutionPreset,
  SubtitleMode,
  VideoCodecOption,
} from '../../shared/types';

export interface OperationBuilderProps {
  config: OperationConfig;
  environment: FfmpegEnvironment | null;
  builtCommand: BuiltCommand | null;
  onChange: (updater: (prev: OperationConfig) => OperationConfig) => void;
  onBrowseInput: () => void;
  onBrowseOutputDir: () => void;
  onBrowseSubtitleFile: () => void;
  onResetDefaults: () => void;
}

const CONTAINERS: Array<{ value: '' | OutputContainer; label: string }> = [
  { value: '', label: 'Auto (match input / audio codec)' },
  { value: 'mp4', label: 'MP4 (.mp4)' },
  { value: 'mkv', label: 'Matroska (.mkv)' },
  { value: 'mov', label: 'QuickTime (.mov)' },
  { value: 'webm', label: 'WebM (.webm)' },
  { value: 'm4a', label: 'M4A Audio (.m4a)' },
  { value: 'mp3', label: 'MP3 Audio (.mp3)' },
  { value: 'opus', label: 'Opus Audio (.opus)' },
  { value: 'flac', label: 'FLAC Audio (.flac)' },
  { value: 'wav', label: 'WAV Audio (.wav)' },
];

const CPU_PRESETS: EncodingPreset[] = [
  'ultrafast',
  'superfast',
  'veryfast',
  'faster',
  'fast',
  'medium',
  'slow',
  'slower',
  'veryslow',
];

const NVENC_PRESETS: EncodingPreset[] = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
const QSV_PRESETS: EncodingPreset[] = [
  'veryfast',
  'faster',
  'fast',
  'medium',
  'slow',
  'slower',
  'veryslow',
];
const AMF_PRESETS: EncodingPreset[] = ['speed', 'balanced', 'quality', 'high_quality'];

function getCodecFamily(codec: VideoCodecOption): 'copy' | 'none' | 'cpu' | 'vpx_av1' | 'nvenc' | 'qsv' | 'amf' {
  if (codec === 'copy') return 'copy';
  if (codec === 'none') return 'none';
  if (codec === 'h264_nvenc' || codec === 'hevc_nvenc') return 'nvenc';
  if (codec === 'h264_qsv' || codec === 'hevc_qsv') return 'qsv';
  if (codec === 'h264_amf' || codec === 'hevc_amf') return 'amf';
  if (codec === 'libvpx-vp9' || codec === 'libaom-av1') return 'vpx_av1';
  return 'cpu';
}

function getPresetsForCodec(codec: VideoCodecOption): EncodingPreset[] {
  const family = getCodecFamily(codec);
  if (family === 'nvenc') return NVENC_PRESETS;
  if (family === 'qsv') return QSV_PRESETS;
  if (family === 'amf') return AMF_PRESETS;
  if (family === 'cpu') return CPU_PRESETS;
  return [];
}

export const OperationBuilder: React.FC<OperationBuilderProps> = ({
  config,
  environment,
  builtCommand,
  onChange,
  onBrowseInput,
  onBrowseOutputDir,
  onBrowseSubtitleFile,
  onResetDefaults,
}) => {
  const videoFamily = getCodecFamily(config.video.codec);
  const availablePresets = getPresetsForCodec(config.video.codec);
  const usesCq = videoFamily === 'nvenc' || videoFamily === 'qsv' || videoFamily === 'amf';
  const usesCrf = videoFamily === 'cpu' || videoFamily === 'vpx_av1';
  const videoEditable = videoFamily !== 'copy' && videoFamily !== 'none';
  const audioEditable = config.audio.codec !== 'copy' && config.audio.codec !== 'none';

  const hasVideoFilterCopyError = builtCommand?.warnings.some(
    (w) => w.code === 'VIDEO_FILTER_WITH_COPY'
  );
  const hasAudioFilterCopyError = builtCommand?.warnings.some(
    (w) => w.code === 'AUDIO_FILTER_WITH_COPY'
  );

  const hw = environment?.hardwareEncoders;
  const hwLabel = (available: boolean | undefined, vendor: string) => {
    if (!environment) return `${vendor}`;
    return available ? `${vendor} — Available` : `${vendor} — Unavailable`;
  };

  const handleVideoCodecChange = (nextCodec: VideoCodecOption) => {
    onChange((prev) => {
      const nextFamily = getCodecFamily(nextCodec);
      const validPresets = getPresetsForCodec(nextCodec);
      let nextPreset = prev.video.preset;
      if (validPresets.length > 0 && (!nextPreset || !validPresets.includes(nextPreset))) {
        if (nextFamily === 'nvenc') nextPreset = 'p5';
        else if (nextFamily === 'amf') nextPreset = 'balanced';
        else nextPreset = 'medium';
      }
      if (nextFamily === 'copy' || nextFamily === 'none' || nextFamily === 'vpx_av1') {
        nextPreset = undefined;
      }

      const nextUsesCq = nextFamily === 'nvenc' || nextFamily === 'qsv' || nextFamily === 'amf';
      const nextUsesCrf = nextFamily === 'cpu' || nextFamily === 'vpx_av1';

      return {
        ...prev,
        recipeId: undefined,
        video: {
          ...prev.video,
          codec: nextCodec,
          preset: nextPreset,
          cq: nextUsesCq ? prev.video.cq ?? 23 : undefined,
          crf: nextUsesCrf ? prev.video.crf ?? (nextCodec === 'libx265' ? 24 : 20) : undefined,
        },
      };
    });
  };

  return (
    <div className="stack-lg">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Operation Builder</h1>
          <p className="workspace-subtitle">
            Configure input/output paths, overwrite safety, trimming, codecs, filters, and subtitles.
          </p>
        </div>
        <div className="workspace-actions">
          <button
            type="button"
            className="btn"
            onClick={onResetDefaults}
            data-testid="builder-reset-btn"
          >
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Inline filter + stream copy fix helpers */}
      {(hasVideoFilterCopyError || hasAudioFilterCopyError) && (
        <div className="stack-sm" data-testid="filter-copy-fix-banner">
          {hasVideoFilterCopyError && (
            <div className="alert alert-danger" role="alert">
              <div className="alert-content">
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Video Filter + Stream Copy Conflict:</strong> Scaling, speed change, or
                  subtitle burn-in requires re-encoding and cannot be used with{' '}
                  <code className="mono">-c:v copy</code> or <code className="mono">-vn</code>.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-warning"
                data-testid="fix-video-copy-btn"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    recipeId: undefined,
                    video: {
                      ...prev.video,
                      codec: 'libx264',
                      crf: prev.video.crf ?? 20,
                      preset: 'medium',
                    },
                  }))
                }
              >
                <Wrench size={13} />
                Switch Video to libx264
              </button>
            </div>
          )}

          {hasAudioFilterCopyError && (
            <div className="alert alert-danger" role="alert">
              <div className="alert-content">
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Audio Filter + Stream Copy Conflict:</strong> Loudness normalization or
                  audio speed requires re-encoding and cannot be used with{' '}
                  <code className="mono">-c:a copy</code> or <code className="mono">-an</code>.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-warning"
                data-testid="fix-audio-copy-btn"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    recipeId: undefined,
                    audio: {
                      ...prev.audio,
                      codec: 'aac',
                      bitrateKbps: prev.audio.bitrateKbps ?? 192,
                    },
                  }))
                }
              >
                <Wrench size={13} />
                Switch Audio to AAC
              </button>
            </div>
          )}
        </div>
      )}

      {/* Input & Output Card */}
      <section className="card stack-md">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <FileVideo size={15} />
            Input &amp; Output
          </h2>
          {config.overwrite ? (
            <span className="badge badge-danger" data-testid="builder-safety-badge">
              <ShieldAlert size={12} />
              -y Overwrite Enabled
            </span>
          ) : (
            <span className="badge badge-success" data-testid="builder-safety-badge">
              <ShieldCheck size={12} />
              -n Safety Active
            </span>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="builder-input-path">
            Input File Path
          </label>
          <div className="input-row">
            <input
              id="builder-input-path"
              type="text"
              className="input mono"
              placeholder="Select or drop a media file…"
              value={config.inputPath}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  inputPath: e.target.value,
                }))
              }
              data-testid="builder-input-path"
            />
            <button type="button" className="btn" onClick={onBrowseInput}>
              <FolderOpen size={14} />
              Browse
            </button>
          </div>
        </div>

        <div className="grid-3">
          <div className="field">
            <label className="field-label" htmlFor="builder-output-dir">
              Output Directory
              <span className="field-hint">blank = same folder</span>
            </label>
            <div className="input-row">
              <input
                id="builder-output-dir"
                type="text"
                className="input mono"
                placeholder="Same as input (or default)"
                value={config.outputDir ?? ''}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    outputDir: e.target.value || undefined,
                  }))
                }
                data-testid="builder-output-dir"
              />
              <button type="button" className="btn" onClick={onBrowseOutputDir}>
                Browse
              </button>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="builder-output-filename">
              Output Filename Override
              <span className="field-hint">optional</span>
            </label>
            <input
              id="builder-output-filename"
              type="text"
              className="input mono"
              placeholder="Auto distinct name (e.g. clip_h264.mp4)"
              value={config.outputFileName ?? ''}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  outputFileName: e.target.value || undefined,
                }))
              }
              data-testid="builder-output-filename"
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="builder-container">
              Output Container
            </label>
            <select
              id="builder-container"
              className="select"
              value={config.outputContainer ?? ''}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  outputContainer: (e.target.value || undefined) as OutputContainer | undefined,
                }))
              }
              data-testid="builder-container-select"
            >
              {CONTAINERS.map((c) => (
                <option key={c.value || 'auto'} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={config.overwrite}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  overwrite: e.target.checked,
                }))
              }
              data-testid="builder-overwrite-toggle"
            />
            <span>
              Overwrite existing file (<code className="mono">-y</code>) — default OFF (
              <code className="mono">-n</code>)
            </span>
          </label>
        </div>

        {config.overwrite && (
          <div className="alert alert-warning" role="alert" data-testid="overwrite-warning-banner">
            <div className="alert-content">
              <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Overwrite (-y) is enabled.</strong> FFmpeg will replace any existing file at
                the destination path without prompting.
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Trim & Speed Card */}
      <section className="card stack-md">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <Scissors size={15} />
            Trim &amp; Speed
          </h2>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={Boolean(config.trim?.enabled)}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  trim: {
                    enabled: e.target.checked,
                    start: prev.trim?.start ?? '00:00:00',
                    end: prev.trim?.end ?? '',
                    accurate: prev.trim?.accurate ?? false,
                  },
                }))
              }
              data-testid="builder-trim-enabled"
            />
            <span>Enable Trim</span>
          </label>
        </div>

        {config.trim?.enabled && (
          <div className="grid-3">
            <div className="field">
              <label className="field-label" htmlFor="builder-trim-start">
                Start Time
                <span className="field-hint">HH:MM:SS or sec</span>
              </label>
              <input
                id="builder-trim-start"
                type="text"
                className="input mono"
                placeholder="00:00:00"
                value={config.trim?.start ?? ''}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    trim: {
                      ...prev.trim,
                      enabled: true,
                      start: e.target.value,
                    },
                  }))
                }
                data-testid="builder-trim-start"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="builder-trim-end">
                End Time
                <span className="field-hint">HH:MM:SS or sec</span>
              </label>
              <input
                id="builder-trim-end"
                type="text"
                className="input mono"
                placeholder="00:00:10"
                value={config.trim?.end ?? ''}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    trim: {
                      ...prev.trim,
                      enabled: true,
                      end: e.target.value,
                    },
                  }))
                }
                data-testid="builder-trim-end"
              />
            </div>

            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <label className="checkbox-row" style={{ paddingBottom: 7 }}>
                <input
                  type="checkbox"
                  checked={Boolean(config.trim?.accurate)}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      trim: {
                        ...prev.trim,
                        enabled: true,
                        accurate: e.target.checked,
                      },
                    }))
                  }
                  data-testid="builder-trim-accurate"
                />
                <span>Frame-accurate (-ss after -i)</span>
              </label>
            </div>
          </div>
        )}

        <div className="grid-2">
          <div className="field">
            <label className="field-label" htmlFor="builder-video-speed">
              Video Speed Factor
              <span className="field-hint">1 = normal, 2 = 2x faster</span>
            </label>
            <input
              id="builder-video-speed"
              type="number"
              min="0.1"
              max="8"
              step="0.25"
              className="input mono"
              value={config.video.speedFactor ?? 1}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                onChange((prev) => ({
                  ...prev,
                  video: {
                    ...prev.video,
                    speedFactor: Number.isFinite(v) && v > 0 && v !== 1 ? v : undefined,
                  },
                }));
              }}
              data-testid="builder-video-speed"
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="builder-audio-speed">
              Audio Speed Factor
              <span className="field-hint">1 = normal, chains atempo</span>
            </label>
            <input
              id="builder-audio-speed"
              type="number"
              min="0.25"
              max="8"
              step="0.25"
              className="input mono"
              value={config.audio.speedFactor ?? 1}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                onChange((prev) => ({
                  ...prev,
                  audio: {
                    ...prev.audio,
                    speedFactor: Number.isFinite(v) && v > 0 && v !== 1 ? v : undefined,
                  },
                }));
              }}
              data-testid="builder-audio-speed"
            />
          </div>
        </div>
      </section>

      {/* Video & Audio Grid */}
      <div className="grid-2">
        {/* Video Card */}
        <section className="card stack-md">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">
              <Film size={15} />
              Video Encoding
            </h2>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="builder-video-codec">
              Video Codec
            </label>
            <select
              id="builder-video-codec"
              className="select"
              value={config.video.codec}
              onChange={(e) => handleVideoCodecChange(e.target.value as VideoCodecOption)}
              data-testid="builder-video-codec"
            >
              <option value="copy">copy — Stream Copy (Lossless, No Re-encode)</option>
              <option value="libx264">libx264 — H.264 CPU (Universal)</option>
              <option value="libx265">libx265 — H.265 / HEVC CPU (Compact)</option>
              <option value="h264_nvenc">
                h264_nvenc ({hwLabel(hw?.nvenc, 'NVIDIA NVENC')})
              </option>
              <option value="hevc_nvenc">
                hevc_nvenc ({hwLabel(hw?.nvenc, 'NVIDIA NVENC HEVC')})
              </option>
              <option value="h264_qsv">h264_qsv ({hwLabel(hw?.qsv, 'Intel QSV')})</option>
              <option value="hevc_qsv">hevc_qsv ({hwLabel(hw?.qsv, 'Intel QSV HEVC')})</option>
              <option value="h264_amf">h264_amf ({hwLabel(hw?.amf, 'AMD AMF')})</option>
              <option value="hevc_amf">hevc_amf ({hwLabel(hw?.amf, 'AMD AMF HEVC')})</option>
              <option value="libvpx-vp9">libvpx-vp9 — VP9 (WebM)</option>
              <option value="libaom-av1">libaom-av1 — AV1</option>
              <option value="none">none (-vn Strip Video)</option>
            </select>
          </div>

          {videoEditable && (
            <>
              <div className="grid-2">
                {usesCrf && (
                  <div className="field">
                    <label className="field-label" htmlFor="builder-video-crf">
                      Quality (CRF)
                      <span className="field-hint">lower = better</span>
                    </label>
                    <input
                      id="builder-video-crf"
                      type="number"
                      min="0"
                      max="51"
                      className="input mono"
                      value={config.video.crf ?? 20}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        onChange((prev) => ({
                          ...prev,
                          video: {
                            ...prev.video,
                            crf: Number.isFinite(v) ? v : undefined,
                          },
                        }));
                      }}
                      data-testid="builder-video-crf"
                    />
                  </div>
                )}

                {usesCq && (
                  <div className="field">
                    <label className="field-label" htmlFor="builder-video-cq">
                      Hardware Quality (CQ / QP)
                      <span className="field-hint">lower = better</span>
                    </label>
                    <input
                      id="builder-video-cq"
                      type="number"
                      min="1"
                      max="51"
                      className="input mono"
                      value={config.video.cq ?? 23}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        onChange((prev) => ({
                          ...prev,
                          video: {
                            ...prev.video,
                            cq: Number.isFinite(v) ? v : undefined,
                          },
                        }));
                      }}
                      data-testid="builder-video-cq"
                    />
                  </div>
                )}

                {availablePresets.length > 0 && (
                  <div className="field">
                    <label className="field-label" htmlFor="builder-video-preset">
                      {videoFamily === 'amf' ? 'Quality Mode' : 'Encoder Preset'}
                    </label>
                    <select
                      id="builder-video-preset"
                      className="select"
                      value={config.video.preset ?? availablePresets[0]}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          video: {
                            ...prev.video,
                            preset: e.target.value as EncodingPreset,
                          },
                        }))
                      }
                      data-testid="builder-video-preset"
                    >
                      {availablePresets.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="builder-video-resolution">
                    Resolution
                  </label>
                  <select
                    id="builder-video-resolution"
                    className="select"
                    value={config.video.resolution}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        video: {
                          ...prev.video,
                          resolution: e.target.value as ResolutionPreset,
                        },
                      }))
                    }
                    data-testid="builder-video-resolution"
                  >
                    <option value="original">Original (No Scaling)</option>
                    <option value="2160p">4K / 2160p (scale=-2:2160)</option>
                    <option value="1080p">1080p (scale=-2:1080)</option>
                    <option value="720p">720p (scale=-2:720)</option>
                    <option value="480p">480p (scale=-2:480)</option>
                    <option value="custom">Custom Width / Height</option>
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="builder-video-pixfmt">
                    Pixel Format
                  </label>
                  <select
                    id="builder-video-pixfmt"
                    className="select"
                    value={config.video.pixelFormat ?? 'auto'}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        video: {
                          ...prev.video,
                          pixelFormat: e.target.value as 'auto' | 'yuv420p' | 'yuv420p10le',
                        },
                      }))
                    }
                    data-testid="builder-video-pixfmt"
                  >
                    <option value="auto">Auto</option>
                    <option value="yuv420p">yuv420p (8-bit, Max Compatibility)</option>
                    <option value="yuv420p10le">yuv420p10le (10-bit)</option>
                  </select>
                </div>
              </div>

              {config.video.resolution === 'custom' && (
                <div className="grid-2">
                  <div className="field">
                    <label className="field-label" htmlFor="builder-custom-width">
                      Custom Width
                      <span className="field-hint">-2 = auto aspect</span>
                    </label>
                    <input
                      id="builder-custom-width"
                      type="number"
                      className="input mono"
                      value={config.video.customWidth ?? -2}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          video: {
                            ...prev.video,
                            customWidth: parseInt(e.target.value, 10) || -2,
                          },
                        }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="builder-custom-height">
                      Custom Height
                      <span className="field-hint">-2 = auto aspect</span>
                    </label>
                    <input
                      id="builder-custom-height"
                      type="number"
                      className="input mono"
                      value={config.video.customHeight ?? 1080}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          video: {
                            ...prev.video,
                            customHeight: parseInt(e.target.value, 10) || -2,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="field">
                <label className="field-label" htmlFor="builder-video-tag">
                  Video Codec Tag (<code className="mono">-tag:v</code>)
                  <span className="field-hint">e.g. hvc1 for Apple HEVC</span>
                </label>
                <input
                  id="builder-video-tag"
                  type="text"
                  className="input mono"
                  placeholder="Optional (e.g. hvc1)"
                  value={config.video.tag ?? ''}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      video: {
                        ...prev.video,
                        tag: e.target.value.trim() || undefined,
                      },
                    }))
                  }
                />
              </div>
            </>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(config.mapAllStreams)}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    mapAllStreams: e.target.checked,
                  }))
                }
                data-testid="builder-map-all"
              />
              <span>
                Map all streams (<code className="mono">-map 0</code>)
              </span>
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(config.fastStart)}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    fastStart: e.target.checked,
                  }))
                }
                data-testid="builder-faststart"
              />
              <span>
                Web streaming metadata (<code className="mono">-movflags +faststart</code>)
              </span>
            </label>
          </div>
        </section>

        {/* Audio & Subtitles Column */}
        <div className="stack-md">
          <section className="card stack-md">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 className="card-title">
                <Volume2 size={15} />
                Audio Encoding
              </h2>
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="builder-audio-codec">
                  Audio Codec
                </label>
                <select
                  id="builder-audio-codec"
                  className="select"
                  value={config.audio.codec}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      recipeId: undefined,
                      audio: {
                        ...prev.audio,
                        codec: e.target.value as AudioCodecOption,
                      },
                    }))
                  }
                  data-testid="builder-audio-codec"
                >
                  <option value="copy">copy — Stream Copy</option>
                  <option value="aac">aac — AAC (MP4 / M4A)</option>
                  <option value="libmp3lame">libmp3lame — MP3</option>
                  <option value="libopus">libopus — Opus (WebM / MKV)</option>
                  <option value="flac">flac — FLAC (Lossless)</option>
                  <option value="none">none (-an Strip Audio)</option>
                </select>
              </div>

              {audioEditable && config.audio.codec !== 'flac' && (
                <div className="field">
                  <label className="field-label" htmlFor="builder-audio-bitrate">
                    Bitrate (kbps)
                  </label>
                  <input
                    id="builder-audio-bitrate"
                    type="number"
                    min="32"
                    max="512"
                    step="16"
                    className="input mono"
                    value={config.audio.bitrateKbps ?? 192}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      onChange((prev) => ({
                        ...prev,
                        audio: {
                          ...prev.audio,
                          bitrateKbps: Number.isFinite(v) ? v : undefined,
                        },
                      }));
                    }}
                    data-testid="builder-audio-bitrate"
                  />
                </div>
              )}
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(config.audio.loudnorm)}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    audio: {
                      ...prev.audio,
                      loudnorm: e.target.checked,
                    },
                  }))
                }
                data-testid="builder-audio-loudnorm"
              />
              <span>
                Loudness normalize (<code className="mono">loudnorm=I=-16:TP=-1.5:LRA=11</code>)
              </span>
            </label>
          </section>

          <section className="card stack-md">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 className="card-title">
                <Subtitles size={15} />
                Subtitles
              </h2>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="builder-subtitles-mode">
                Subtitle Mode
              </label>
              <select
                id="builder-subtitles-mode"
                className="select"
                value={config.subtitles.mode}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    subtitles: {
                      ...prev.subtitles,
                      mode: e.target.value as SubtitleMode,
                    },
                  }))
                }
                data-testid="builder-subtitles-mode"
              >
                <option value="keep">Keep existing subtitle tracks (default)</option>
                <option value="none">Strip subtitles (-sn)</option>
                <option value="soft_mux">Soft mux external subtitle file</option>
                <option value="burn_in">Burn in (hardcode) external subtitle file</option>
              </select>
            </div>

            {(config.subtitles.mode === 'soft_mux' || config.subtitles.mode === 'burn_in') && (
              <>
                <div className="field">
                  <label className="field-label" htmlFor="builder-subtitle-path">
                    Subtitle File (.srt / .vtt / .ass)
                  </label>
                  <div className="input-row">
                    <input
                      id="builder-subtitle-path"
                      type="text"
                      className="input mono"
                      placeholder="Select subtitle file…"
                      value={config.subtitles.subtitleFilePath ?? ''}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          subtitles: {
                            ...prev.subtitles,
                            subtitleFilePath: e.target.value || undefined,
                          },
                        }))
                      }
                      data-testid="builder-subtitle-path"
                    />
                    <button type="button" className="btn" onClick={onBrowseSubtitleFile}>
                      <FolderOpen size={14} />
                      Browse
                    </button>
                  </div>
                </div>

                {config.subtitles.mode === 'soft_mux' && (
                  <div className="field">
                    <label className="field-label" htmlFor="builder-subtitle-lang">
                      Track Language Code (ISO 639-2)
                    </label>
                    <input
                      id="builder-subtitle-lang"
                      type="text"
                      className="input mono"
                      placeholder="eng"
                      value={config.subtitles.language ?? 'eng'}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          subtitles: {
                            ...prev.subtitles,
                            language: e.target.value.trim() || 'eng',
                          },
                        }))
                      }
                      data-testid="builder-subtitle-lang"
                    />
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
