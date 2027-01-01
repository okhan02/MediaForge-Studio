import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Gauge,
  AlertCircle,
  Info,
  BookmarkPlus,
  Check,
  Copy,
  ListPlus,
  Play,
  Terminal,
  X,
} from 'lucide-react';
import type {
  AudioCodecOption,
  BuiltCommand,
  CropAspectPreset,
  CustomPreset,
  EncodingPreset,
  FfmpegEnvironment,
  MediaProbeResult,
  OperationConfig,
  OutputContainer,
  RecipeCategory,
  ResolutionPreset,
  SavePresetInput,
  SubtitleMode,
  VideoCodecOption,
  VideoRotation,
  VideoTransformConfig,
} from '../../shared/types';
import { applyAspectRatioPreset, roundDownEven } from '../utils/cropUtils';
import { RECIPE_CATEGORIES } from '../../shared/recipes';
import { getKnowledgeArticleIdForSection } from '../../shared/knowledge';
import { buildPresetConfigPatch } from '../../shared/presets';
import {
  calculateTargetSizeCompression,
  getAvailableTargetSizeCodecs,
  isTwoPassSupportedForCodec,
  type TargetSizeUnit,
} from '../../shared/compression';
import { formatBytes, formatDuration } from './MediaInspector';
import { MediaPreviewPlayer } from './MediaPreviewPlayer';
import {
  getEffectiveDurationSeconds,
  shouldWarnKeyframeCopy,
} from '../utils/previewUtils';
import { copyTextToClipboard } from '../utils/clipboard';
import { DisclosureSection, TermHelpButton } from './GlossaryHelp';

export interface OperationBuilderProps {
  config: OperationConfig;
  environment: FfmpegEnvironment | null;
  builtCommand: BuiltCommand | null;
  probeResult?: MediaProbeResult | null;
  onChange: (updater: (prev: OperationConfig) => OperationConfig) => void;
  onBrowseInput: () => void;
  onBrowseOutputDir: () => void;
  onBrowseSubtitleFile: () => void;
  onResetDefaults: () => void;
  onSavePreset?: (input: SavePresetInput) => Promise<CustomPreset>;
  isSubmitting?: boolean;
  executionError?: string | null;
  onDismissExecutionError?: () => void;
  onAddToQueue?: () => Promise<void>;
  onRunNow?: () => Promise<void>;
  onOpenKnowledgeArticle?: (articleId: string) => void;
  onOpenGlossaryTerm?: (termId?: string) => void;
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
  if (codec === 'h264_nvenc' || codec === 'hevc_nvenc' || codec === 'av1_nvenc') return 'nvenc';
  if (codec === 'h264_qsv' || codec === 'hevc_qsv' || codec === 'av1_qsv') return 'qsv';
  if (codec === 'h264_amf' || codec === 'hevc_amf' || codec === 'av1_amf') return 'amf';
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

interface RangeStepperProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  sliderMax?: number;
  step: number;
  testId: string;
  onValueChange: (nextValue: number) => void;
}

const RangeStepper: React.FC<RangeStepperProps> = ({
  id,
  label,
  value,
  min,
  max,
  sliderMax,
  step,
  testId,
  onValueChange,
}) => {
  const effectiveSliderMax = sliderMax ?? max;
  const decimals = step < 1 ? 1 : 0;
  const clampAndRound = (raw: number) => {
    const clamped = Math.min(max, Math.max(min, raw));
    return Number(clamped.toFixed(decimals));
  };

  return (
    <div className="range-stepper-row">
      <input
        type="range"
        className="range-slider"
        min={min}
        max={effectiveSliderMax}
        step={step}
        value={Math.min(effectiveSliderMax, Math.max(min, value))}
        aria-label={`${label} slider`}
        onChange={(e) => {
          const parsed = Number.parseFloat(e.target.value);
          if (Number.isFinite(parsed)) {
            onValueChange(clampAndRound(parsed));
          }
        }}
      />
      <div className="range-stepper">
        <button
          type="button"
          className="range-stepper-btn"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onValueChange(clampAndRound(value - step))}
        >
          -
        </button>
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          className="input mono range-stepper-input"
          value={value}
          onChange={(e) => {
            const parsed = Number.parseFloat(e.target.value);
            onValueChange(Number.isFinite(parsed) ? clampAndRound(parsed) : min);
          }}
          data-testid={testId}
        />
        <button
          type="button"
          className="range-stepper-btn"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onValueChange(clampAndRound(value + step))}
        >
          +
        </button>
      </div>
    </div>
  );
};

export const OperationBuilder: React.FC<OperationBuilderProps> = ({
  config,
  environment,
  builtCommand,
  probeResult,
  onChange,
  onBrowseInput,
  onBrowseOutputDir,
  onBrowseSubtitleFile,
  onResetDefaults,
  onSavePreset,
  isSubmitting: isSubmittingProp,
  executionError: executionErrorProp,
  onDismissExecutionError,
  onAddToQueue,
  onRunNow,
  onOpenKnowledgeArticle,
  onOpenGlossaryTerm,
}) => {
  const [activeBuilderTab, setActiveBuilderTab] = useState<'basic' | 'codec' | 'command'>('basic');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const commandFallbackRef = useRef<HTMLTextAreaElement | null>(null);
  const [isFooterSubmitting, setIsFooterSubmitting] = useState(false);
  const [localExecutionError, setLocalExecutionError] = useState<string | null>(null);
  const footerSubmittingRef = useRef(false);
  const [isSavePresetOpen, setIsSavePresetOpen] = useState(false);

  const isJobSubmitting = Boolean(isSubmittingProp) || isFooterSubmitting;
  const displayedExecutionError = executionErrorProp ?? localExecutionError;

  const sanitizeExecutionError = (err: unknown, fallback: string): string => {
    const raw = err instanceof Error ? err.message : String(err ?? '');
    const clean = raw
      .replace(/^Error invoking remote method '[^']+':\s*(?:[A-Za-z]*Error:\s*)?/i, '')
      .split(/\r?\n/)[0]
      ?.trim();
    return clean || fallback;
  };

  const displayedBuilderCommand =
    builtCommand?.twoPass?.enabled && builtCommand.twoPass.combinedCommandLine
      ? builtCommand.twoPass.combinedCommandLine
      : builtCommand?.commandLine || '';

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopyStatus('idle');
    setCopyError(null);
  }, [displayedBuilderCommand]);

  const handleCopyBuilderCommand = async () => {
    if (!displayedBuilderCommand) return;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    const result = await copyTextToClipboard(displayedBuilderCommand);
    if (result.ok) {
      setCopyStatus('copied');
      setCopyError(null);
      copyTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle');
        copyTimerRef.current = null;
      }, 1800);
    } else {
      setCopyStatus('failed');
      setCopyError(result.error || 'Clipboard copy was blocked.');
    }
  };
  const [presetName, setPresetName] = useState('');
  const [presetDescription, setPresetDescription] = useState('');
  const [presetCategory, setPresetCategory] = useState<RecipeCategory>('utilities');
  const [presetSuffix, setPresetSuffix] = useState('_custom');
  const [presetSaveError, setPresetSaveError] = useState<string | null>(null);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [savedPresetName, setSavedPresetName] = useState<string | null>(null);

  const openSavePresetModal = () => {
    setPresetName('');
    setPresetDescription('');
    setPresetCategory('utilities');
    setPresetSuffix('_custom');
    setPresetSaveError(null);
    setIsSavePresetOpen(true);
  };

  useEffect(() => {
    if (!isSavePresetOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSavingPreset) {
        e.preventDefault();
        setIsSavePresetOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSavePresetOpen, isSavingPreset]);

  const handleSavePresetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSavePreset) return;
    const trimmedName = presetName.trim();
    if (!trimmedName) {
      setPresetSaveError('Please enter a preset name.');
      return;
    }

    setIsSavingPreset(true);
    setPresetSaveError(null);
    try {
      const configPatch = buildPresetConfigPatch(config);
      const saved = await onSavePreset({
        name: trimmedName,
        description: presetDescription.trim(),
        category: presetCategory,
        defaultSuffix: presetSuffix.trim() || '_custom',
        configPatch,
      });
      setIsSavePresetOpen(false);
      setSavedPresetName(saved.name);
    } catch (err) {
      setPresetSaveError(err instanceof Error ? err.message : 'Failed to save custom preset.');
    } finally {
      setIsSavingPreset(false);
    }
  };
  const isTargetSizeMode =
    config.recipeId === 'compress-target-size' || Boolean(config.compression);
  const availableEncoderNames = useMemo(
    () => environment?.encoders.map((e) => e.name),
    [environment]
  );
  const targetSizeCodecs = useMemo(
    () => getAvailableTargetSizeCodecs(availableEncoderNames),
    [availableEncoderNames]
  );

  const sourceDurationSec =
    probeResult?.format.durationSec ?? config.sourceMeta?.durationSec ?? 0;
  const effectiveDurationSec =
    getEffectiveDurationSeconds(
      sourceDurationSec > 0 ? sourceDurationSec : null,
      config.trim
    ) ?? sourceDurationSec;
  const sourceSizeBytes =
    probeResult?.format.sizeBytes ||
    probeResult?.fileSizeBytes ||
    config.sourceMeta?.sizeBytes;
  const primaryVideo = probeResult?.videoStreams[0];
  const targetSizeValue = config.compression?.targetSizeValue ?? 25;
  const targetSizeUnit: TargetSizeUnit = config.compression?.targetSizeUnit ?? 'MB';

  const targetSizeCalc = useMemo(() => {
    if (!isTargetSizeMode) return null;
    const audioMode =
      config.audio.codec === 'none'
        ? 'none'
        : config.audio.codec === 'copy'
        ? 'copy'
        : 'encode';
    return calculateTargetSizeCompression({
      durationSec: effectiveDurationSec,
      targetSizeValue,
      targetSizeUnit,
      videoCodec: config.video.codec,
      audioMode,
      audioCodec: config.audio.codec,
      audioBitrateKbps: config.audio.bitrateKbps ?? 128,
      retainedAudioStreams: probeResult?.audioStreams.map((s) => ({
        index: s.index,
        codecName: s.codecName,
        bitrateBps: s.bitRate,
        channels: s.channels,
      })),
      container: config.outputContainer,
      sourceSizeBytes,
      sourceWidth: primaryVideo?.width,
      sourceHeight: primaryVideo?.height,
      targetResolution: config.video.resolution,
      customWidth: config.video.customWidth,
      customHeight: config.video.customHeight,
      availableEncoders: availableEncoderNames,
      twoPass: config.video.twoPass ?? isTwoPassSupportedForCodec(config.video.codec),
    });
  }, [
    isTargetSizeMode,
    effectiveDurationSec,
    targetSizeValue,
    targetSizeUnit,
    config.video.codec,
    config.video.resolution,
    config.video.customWidth,
    config.video.customHeight,
    config.video.twoPass,
    config.audio.codec,
    config.audio.bitrateKbps,
    config.outputContainer,
    probeResult,
    sourceSizeBytes,
    primaryVideo?.width,
    primaryVideo?.height,
    availableEncoderNames,
  ]);

  useEffect(() => {
    if (!isTargetSizeMode || !targetSizeCalc) return;
    const nextTargetBitrate = targetSizeCalc.valid ? targetSizeCalc.videoBitrateKbps : undefined;
    const nextTwoPass = targetSizeCalc.twoPassEnabled;
    const nextTargetBytes = targetSizeCalc.targetSizeBytes;
    const nextOverhead = targetSizeCalc.containerOverheadPercent;

    if (
      config.video.targetBitrateKbps !== nextTargetBitrate ||
      config.video.twoPass !== nextTwoPass ||
      config.compression?.targetSizeBytes !== nextTargetBytes ||
      config.compression?.containerOverheadPercent !== nextOverhead
    ) {
      onChange((prev) => ({
        ...prev,
        compression: {
          targetSizeValue: prev.compression?.targetSizeValue ?? targetSizeValue,
          targetSizeUnit: prev.compression?.targetSizeUnit ?? targetSizeUnit,
          targetSizeBytes: nextTargetBytes,
          containerOverheadPercent: nextOverhead,
        },
        video: {
          ...prev.video,
          targetBitrateKbps: nextTargetBitrate,
          twoPass: nextTwoPass,
        },
      }));
    }
  }, [
    isTargetSizeMode,
    targetSizeCalc,
    targetSizeValue,
    targetSizeUnit,
    config.video.targetBitrateKbps,
    config.video.twoPass,
    config.compression?.targetSizeBytes,
    config.compression?.containerOverheadPercent,
    onChange,
  ]);

  const handleToggleTargetSizeMode = () => {
    if (isTargetSizeMode) {
      onChange((prev) => ({
        ...prev,
        recipeId: prev.recipeId === 'compress-target-size' ? undefined : prev.recipeId,
        compression: undefined,
        video: {
          ...prev.video,
          targetBitrateKbps: undefined,
          twoPass: undefined,
        },
      }));
    } else {
      const defaultMb =
        sourceSizeBytes && sourceSizeBytes > 0
          ? Math.max(1, Math.round(sourceSizeBytes / (2 * 1024 * 1024)))
          : 25;
      onChange((prev) => {
        const nextCodec: VideoCodecOption =
          prev.video.codec === 'copy' || prev.video.codec === 'none'
            ? 'libx264'
            : prev.video.codec;
        return {
          ...prev,
          recipeId: 'compress-target-size',
          outputContainer: prev.outputContainer ?? 'mp4',
          fastStart: true,
          compression: {
            targetSizeValue: defaultMb,
            targetSizeUnit: 'MB',
            targetSizeBytes: defaultMb * 1024 * 1024,
          },
          video: {
            ...prev.video,
            codec: nextCodec,
            twoPass: isTwoPassSupportedForCodec(nextCodec),
            preset: prev.video.preset ?? 'medium',
            pixelFormat: prev.video.pixelFormat ?? 'yuv420p',
          },
          audio: {
            ...prev.audio,
            codec: prev.audio.codec === 'copy' ? 'aac' : prev.audio.codec,
            bitrateKbps: prev.audio.bitrateKbps ?? 128,
          },
        };
      });
    }
  };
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
        recipeId: prev.recipeId === 'compress-target-size' ? prev.recipeId : undefined,
        video: {
          ...prev.video,
          codec: nextCodec,
          preset: nextPreset,
          twoPass: prev.compression ? isTwoPassSupportedForCodec(nextCodec) : prev.video.twoPass,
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
          {onSavePreset && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={openSavePresetModal}
              data-testid="builder-save-preset-btn"
            >
              <BookmarkPlus size={15} />
              Save as Preset
            </button>
          )}
          <button
            type="button"
            className={`btn ${isTargetSizeMode ? 'btn-primary' : ''}`}
            onClick={handleToggleTargetSizeMode}
            data-testid="toggle-target-size-assistant"
          >
            <Gauge size={15} />
            {isTargetSizeMode ? 'Target-Size Mode: On' : 'Target-Size Assistant'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={onResetDefaults}
            data-testid="builder-reset-btn"
          >
            Reset Defaults
          </button>
          {onOpenKnowledgeArticle && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                const section = isTargetSizeMode
                  ? 'compression'
                  : activeBuilderTab === 'command'
                  ? 'quoting'
                  : config.video.codec.includes('nvenc') ||
                    config.video.codec.includes('qsv') ||
                    config.video.codec.includes('amf')
                  ? 'hardware'
                  : 'video';
                onOpenKnowledgeArticle(getKnowledgeArticleIdForSection(section));
              }}
              data-testid="builder-knowledge-btn"
            >
              FFmpeg Guide
            </button>
          )}
          {onOpenGlossaryTerm && (
            <button
              type="button"
              className="btn"
              onClick={() => onOpenGlossaryTerm()}
              data-testid="builder-glossary-btn"
            >
              Glossary
            </button>
          )}
        </div>
      </div>

      {savedPresetName && (
        <div className="alert alert-success" data-testid="preset-saved-banner">
          <div className="alert-content">
            <Check size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Saved custom preset <strong>{savedPresetName}</strong>. You can apply, rename, or
              export it from the <strong>Recipe Library</strong> tab.
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSavedPresetName(null)}
            aria-label="Dismiss saved preset notice"
          >
            <X size={13} />
          </button>
        </div>
      )}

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

      {/* Integrated Media Preview & Controls Split Layout */}
      <div className={config.inputPath.trim() ? 'builder-split-layout' : 'stack-lg'}>
        {config.inputPath.trim() && (
          <div className="builder-preview-col">
            <MediaPreviewPlayer
              inputPath={config.inputPath}
              probeResult={probeResult}
              ffplayAvailable={Boolean(environment?.ffplay.available)}
              trim={config.trim}
              fps={primaryVideo?.fps}
              showKeyframeCopyWarning={shouldWarnKeyframeCopy(config)}
              transform={config.transform}
              onTrimChange={(nextTrim) =>
                onChange((prev) => ({
                  ...prev,
                  trim: nextTrim,
                }))
              }
              onTransformChange={(nextTransform) =>
                onChange((prev) => ({
                  ...prev,
                  transform: nextTransform,
                }))
              }
              onOpenGlossaryTerm={onOpenGlossaryTerm}
            />
          </div>
        )}

        <div className="builder-controls-col stack-lg">
          <div className="builder-tablist" role="tablist" aria-label="Operation settings sections">
            {(['basic', 'codec', 'command'] as const).map((tabKey, idx, list) => {
              const labelMap = {
                basic: 'Basic',
                codec: 'Codec',
                command: 'Command',
              };
              const isSelected = activeBuilderTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  id={`builder-tab-${tabKey}`}
                  aria-selected={isSelected}
                  aria-controls={`builder-panel-${tabKey}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={`builder-tab ${isSelected ? 'active' : ''}`}
                  onClick={() => setActiveBuilderTab(tabKey)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      const next = list[(idx + 1) % list.length];
                      setActiveBuilderTab(next);
                      document.getElementById(`builder-tab-${next}`)?.focus();
                    } else if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      const prev = list[(idx - 1 + list.length) % list.length];
                      setActiveBuilderTab(prev);
                      document.getElementById(`builder-tab-${prev}`)?.focus();
                    }
                  }}
                  data-testid={`builder-tab-${tabKey}`}
                >
                  {tabKey === 'command' && <Terminal size={13} />}
                  {labelMap[tabKey]}
                </button>
              );
            })}
          </div>

          {activeBuilderTab === 'basic' && (
            <div
              id="builder-panel-basic"
              role="tabpanel"
              aria-labelledby="builder-tab-basic"
              className="builder-tabpanel"
            >
          {/* Target-Size Compression Assistant */}
      {isTargetSizeMode && (
        <section className="card stack-md" data-testid="target-size-assistant">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">
              <Gauge size={15} />
              Target-Size Compression Assistant
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {targetSizeCalc?.twoPassEnabled && (
                <span className="badge badge-accent">2-Pass VBR</span>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleToggleTargetSizeMode}
                data-testid="close-target-size-assistant"
              >
                Exit Assistant
              </button>
            </div>
          </div>

          {/* Source File Summary Strip */}
          <div className="card-elevated" data-testid="target-size-source-summary">
            {config.inputPath ? (
              <div className="stream-meta-grid">
                <span className="stream-meta-item">
                  Duration:{' '}
                  <strong className="mono">
                    {sourceDurationSec > 0 ? formatDuration(sourceDurationSec) : 'Unavailable'}
                  </strong>
                </span>
                <span className="stream-meta-item">
                  Source Size:{' '}
                  <strong className="mono">
                    {sourceSizeBytes ? formatBytes(sourceSizeBytes) : 'Unavailable'}
                  </strong>
                </span>
                <span className="stream-meta-item">
                  Resolution:{' '}
                  <strong className="mono">
                    {primaryVideo?.width && primaryVideo?.height
                      ? `${primaryVideo.width}×${primaryVideo.height}`
                      : 'Unavailable'}
                  </strong>
                </span>
                {probeResult && (
                  <span className="stream-meta-item">
                    Streams:{' '}
                    <strong>
                      {probeResult.videoStreams.length}V / {probeResult.audioStreams.length}A /{' '}
                      {probeResult.subtitleStreams.length}S
                    </strong>
                  </span>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Select a media file to inspect duration, resolution, and streams for bitrate calculation.
                </span>
                <button type="button" className="btn btn-sm btn-primary" onClick={onBrowseInput}>
                  <FolderOpen size={13} />
                  Browse Media File
                </button>
              </div>
            )}
          </div>

          <div className="grid-4">
            <div className="field">
              <label className="field-label" htmlFor="target-size-value">
                Target File Size
              </label>
              <div className="input-row">
                <input
                  id="target-size-value"
                  type="number"
                  min="0.1"
                  step="any"
                  className="input mono"
                  value={targetSizeValue}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    onChange((prev) => ({
                      ...prev,
                      compression: {
                        targetSizeValue: Number.isFinite(val) ? val : 0,
                        targetSizeUnit: prev.compression?.targetSizeUnit ?? 'MB',
                        targetSizeBytes: prev.compression?.targetSizeBytes ?? 0,
                        containerOverheadPercent: prev.compression?.containerOverheadPercent,
                      },
                    }));
                  }}
                  data-testid="target-size-value"
                />
                <select
                  aria-label="Target size unit"
                  className="select"
                  style={{ width: 78 }}
                  value={targetSizeUnit}
                  onChange={(e) => {
                    const unit = e.target.value as TargetSizeUnit;
                    onChange((prev) => ({
                      ...prev,
                      compression: {
                        targetSizeValue: prev.compression?.targetSizeValue ?? 25,
                        targetSizeUnit: unit,
                        targetSizeBytes: prev.compression?.targetSizeBytes ?? 0,
                        containerOverheadPercent: prev.compression?.containerOverheadPercent,
                      },
                    }));
                  }}
                  data-testid="target-size-unit"
                >
                  <option value="MB">MB</option>
                  <option value="GB">GB</option>
                </select>
              </div>
            </div>

            <div className="field">
              <div className="field-label-row">
                <div className="field-label-main">
                  <label className="field-label" htmlFor="target-size-codec">
                    Video Compression Format (Codec)
                  </label>
                  <TermHelpButton
                    termId="container-vs-codec"
                    onOpenGlossaryTerm={onOpenGlossaryTerm}
                    testId="target-size-codec-help"
                  />
                </div>
                <span className="field-hint">detected encoders</span>
              </div>
              <select
                id="target-size-codec"
                className="select"
                value={config.video.codec}
                onChange={(e) => handleVideoCodecChange(e.target.value as VideoCodecOption)}
                data-testid="target-size-codec"
              >
                {targetSizeCodecs.map((opt) => (
                  <option key={opt.codec} value={opt.codec}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="target-size-audio-mode">
                Audio Handling
              </label>
              <select
                id="target-size-audio-mode"
                className="select"
                value={config.audio.codec}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    audio: {
                      ...prev.audio,
                      codec: e.target.value as AudioCodecOption,
                      bitrateKbps:
                        e.target.value === 'copy' || e.target.value === 'none'
                          ? prev.audio.bitrateKbps
                          : prev.audio.bitrateKbps ?? 128,
                    },
                  }))
                }
                data-testid="target-size-audio-mode"
              >
                <option value="aac">Encode AAC (Recommended)</option>
                <option value="libopus">Encode Opus</option>
                <option value="copy">Copy Source Audio</option>
                <option value="none">Strip Audio (-an)</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="target-size-resolution">
                Resolution
                <span className="field-hint">original by default</span>
              </label>
              <select
                id="target-size-resolution"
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
                data-testid="target-size-resolution"
              >
                <option value="original">Preserve Original</option>
                <option value="1080p">Reduce to 1080p</option>
                <option value="720p">Reduce to 720p</option>
                <option value="480p">Reduce to 480p</option>
                <option value="custom">Custom Width / Height</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            {config.audio.codec !== 'copy' && config.audio.codec !== 'none' && (
              <div className="field" style={{ width: 180 }}>
                <div className="field-label-row">
                  <div className="field-label-main">
                    <label className="field-label" htmlFor="target-size-audio-bitrate">
                      Audio Bitrate (kbps)
                    </label>
                    <TermHelpButton
                      termId="bitrate"
                      onOpenGlossaryTerm={onOpenGlossaryTerm}
                      testId="target-size-bitrate-help"
                    />
                  </div>
                </div>
                <input
                  id="target-size-audio-bitrate"
                  type="number"
                  min="32"
                  max="512"
                  step="16"
                  className="input mono"
                  value={config.audio.bitrateKbps ?? 128}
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
                  data-testid="target-size-audio-bitrate"
                />
              </div>
            )}

            <div className="checkbox-with-help" style={{ paddingTop: 14 }}>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(targetSizeCalc?.twoPassEnabled)}
                  disabled={!targetSizeCalc?.twoPassSupported}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      video: {
                        ...prev.video,
                        twoPass: e.target.checked,
                      },
                    }))
                  }
                  data-testid="target-size-twopass"
                />
                <span>
                  Two-pass encoding{' '}
                  {targetSizeCalc && !targetSizeCalc.twoPassSupported && (
                    <span className="field-hint">(not supported for {config.video.codec})</span>
                  )}
                </span>
              </label>
              <TermHelpButton
                termId="two-pass-encoding"
                onOpenGlossaryTerm={onOpenGlossaryTerm}
                testId="target-size-twopass-help"
              />
            </div>
          </div>

          {targetSizeCalc && (
            <>
              <div className="grid-4" data-testid="target-size-summary">
                <div className="stat-tile">
                  <div className="stat-label">Calculated Video Bitrate</div>
                  <div className="stat-value mono" data-testid="calculated-video-bitrate">
                    {targetSizeCalc.valid ? `${targetSizeCalc.videoBitrateKbps} kbps` : '—'}
                  </div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Audio Bitrate Budget</div>
                  <div className="stat-value mono">
                    {targetSizeCalc.audioBitrateKbps} kbps
                    {targetSizeCalc.audioBitrateEstimated ? ' (est.)' : ''}
                  </div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Estimated Output Size</div>
                  <div className="stat-value mono" data-testid="estimated-output-size">
                    {targetSizeCalc.valid ? formatBytes(targetSizeCalc.estimatedOutputBytes) : '—'}
                  </div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Compression Ratio</div>
                  <div className="stat-value mono" data-testid="estimated-compression-ratio">
                    {targetSizeCalc.valid && targetSizeCalc.estimatedCompressionRatio
                      ? `${targetSizeCalc.estimatedCompressionRatio.toFixed(2)}× (${
                          targetSizeCalc.estimatedReductionPercent?.toFixed(1) ?? '0'
                        }% smaller)`
                      : '—'}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Info size={13} style={{ flexShrink: 0 }} />
                <span>
                  {targetSizeCalc.overheadExplanation} — {targetSizeCalc.estimateNote}
                </span>
              </div>

              {!targetSizeCalc.valid && targetSizeCalc.errorMessage && (
                <div className="alert alert-danger" role="alert" data-testid="target-size-error">
                  <div className="alert-content">
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{targetSizeCalc.errorMessage}</span>
                  </div>
                </div>
              )}

              {targetSizeCalc.warnings.length > 0 && (
                <div className="stack-sm" data-testid="target-size-warnings">
                  {targetSizeCalc.warnings.map((w, idx) => (
                    <div
                      key={`${w.code}-${idx}`}
                      className={`alert ${
                        w.level === 'error'
                          ? 'alert-danger'
                          : w.level === 'warning'
                          ? 'alert-warning'
                          : 'alert-info'
                      }`}
                      role="alert"
                    >
                      <div className="alert-content">
                        <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{w.message}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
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
            <div className="field-label-row">
              <div className="field-label-main">
                <label className="field-label" htmlFor="builder-container">
                  Output Format (Container)
                </label>
                <TermHelpButton
                  termId="container-vs-codec"
                  onOpenGlossaryTerm={onOpenGlossaryTerm}
                  testId="builder-container-help"
                />
              </div>
            </div>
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
              <div className="checkbox-with-help" style={{ paddingBottom: 7 }}>
                <label className="checkbox-row">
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
                  <span>Frame-accurate trim (-ss after -i)</span>
                </label>
                <TermHelpButton
                  termId="keyframe-stream-copy-trimming"
                  onOpenGlossaryTerm={onOpenGlossaryTerm}
                  testId="builder-trim-help"
                />
              </div>
            </div>
          </div>
        )}

        <div className="grid-2">
          <div className="field">
            <label className="field-label" htmlFor="builder-video-speed">
              Video Speed Factor
              <span className="field-hint">1 = normal, 2 = 2× faster (re-encodes)</span>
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
              <span className="field-hint">1 = normal, chains atempo (re-encodes)</span>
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

      {/* Crop & Transform Card (R13-C) */}
      <section className="card stack-md" data-testid="transform-controls">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <Scissors size={15} />
            Crop &amp; Transform
          </h2>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!config.transform}
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                transform: undefined,
              }))
            }
            data-testid="transform-reset-btn"
          >
            Reset Transform
          </button>
        </div>

        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div className="row" style={{ gap: 6 }}>
            <span className="field-label" style={{ marginBottom: 0 }}>Rotate:</span>
            {([0, 90, 180, 270] as VideoRotation[]).map((deg) => {
              const currentRotate = config.transform?.rotate ?? 0;
              const label =
                deg === 0 ? '0°' : deg === 90 ? '90° CW' : deg === 180 ? '180°' : '90° CCW';
              return (
                <button
                  key={deg}
                  type="button"
                  className={`btn btn-sm ${currentRotate === deg ? 'btn-primary' : ''}`}
                  onClick={() =>
                    onChange((prev) => {
                      const srcW = roundDownEven(primaryVideo?.width ?? prev.sourceMeta?.width ?? 640);
                      const srcH = roundDownEven(primaryVideo?.height ?? prev.sourceMeta?.height ?? 360);
                      const cur = prev.transform ?? {
                        rotate: 0,
                        flipHorizontal: false,
                        flipVertical: false,
                        crop: { enabled: false, x: 0, y: 0, width: srcW, height: srcH, aspectPreset: 'free' },
                      };
                      return { ...prev, transform: { ...cur, rotate: deg } };
                    })
                  }
                  data-testid={`transform-rotate-${deg}`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="row" style={{ gap: 6 }}>
            <span className="field-label" style={{ marginBottom: 0 }}>Flip:</span>
            <button
              type="button"
              className={`btn btn-sm ${config.transform?.flipHorizontal ? 'btn-primary' : ''}`}
              onClick={() =>
                onChange((prev) => {
                  const srcW = roundDownEven(primaryVideo?.width ?? prev.sourceMeta?.width ?? 640);
                  const srcH = roundDownEven(primaryVideo?.height ?? prev.sourceMeta?.height ?? 360);
                  const cur = prev.transform ?? {
                    rotate: 0,
                    flipHorizontal: false,
                    flipVertical: false,
                    crop: { enabled: false, x: 0, y: 0, width: srcW, height: srcH, aspectPreset: 'free' },
                  };
                  return { ...prev, transform: { ...cur, flipHorizontal: !cur.flipHorizontal } };
                })
              }
              data-testid="transform-flip-h"
            >
              Flip H
            </button>
            <button
              type="button"
              className={`btn btn-sm ${config.transform?.flipVertical ? 'btn-primary' : ''}`}
              onClick={() =>
                onChange((prev) => {
                  const srcW = roundDownEven(primaryVideo?.width ?? prev.sourceMeta?.width ?? 640);
                  const srcH = roundDownEven(primaryVideo?.height ?? prev.sourceMeta?.height ?? 360);
                  const cur = prev.transform ?? {
                    rotate: 0,
                    flipHorizontal: false,
                    flipVertical: false,
                    crop: { enabled: false, x: 0, y: 0, width: srcW, height: srcH, aspectPreset: 'free' },
                  };
                  return { ...prev, transform: { ...cur, flipVertical: !cur.flipVertical } };
                })
              }
              data-testid="transform-flip-v"
            >
              Flip V
            </button>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={Boolean(config.transform?.crop.enabled)}
              onChange={(e) =>
                onChange((prev) => {
                  const rawW = primaryVideo?.width ?? prev.sourceMeta?.width ?? 640;
                  const rawH = primaryVideo?.height ?? prev.sourceMeta?.height ?? 360;
                  const rot = prev.transform?.rotate ?? 0;
                  const effW = roundDownEven(rot === 90 || rot === 270 ? rawH : rawW);
                  const effH = roundDownEven(rot === 90 || rot === 270 ? rawW : rawH);
                  const cur: VideoTransformConfig = prev.transform ?? {
                    rotate: 0,
                    flipHorizontal: false,
                    flipVertical: false,
                    crop: { enabled: false, x: 0, y: 0, width: effW, height: effH, aspectPreset: 'free' },
                  };
                  return {
                    ...prev,
                    transform: {
                      ...cur,
                      crop: {
                        ...cur.crop,
                        enabled: e.target.checked,
                        width: cur.crop.width >= 2 ? cur.crop.width : effW,
                        height: cur.crop.height >= 2 ? cur.crop.height : effH,
                      },
                    },
                  };
                })
              }
              data-testid="transform-crop-enabled"
            />
            Enable Crop
          </label>
        </div>

        {config.transform?.crop.enabled && (
          <div className="stack-sm">
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span className="field-label" style={{ marginBottom: 0 }}>Aspect:</span>
              {(['free', '16:9', '9:16', '4:3', '1:1'] as CropAspectPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`btn btn-sm ${
                    (config.transform?.crop.aspectPreset ?? 'free') === preset ? 'btn-primary' : ''
                  }`}
                  onClick={() =>
                    onChange((prev) => {
                      if (!prev.transform) return prev;
                      const rawW = primaryVideo?.width ?? prev.sourceMeta?.width ?? 640;
                      const rawH = primaryVideo?.height ?? prev.sourceMeta?.height ?? 360;
                      const rot = prev.transform.rotate;
                      const effW = rot === 90 || rot === 270 ? rawH : rawW;
                      const effH = rot === 90 || rot === 270 ? rawW : rawH;
                      const adjusted = applyAspectRatioPreset(prev.transform.crop, preset, effW, effH);
                      return {
                        ...prev,
                        transform: {
                          ...prev.transform,
                          crop: {
                            ...prev.transform.crop,
                            ...adjusted,
                            aspectPreset: preset,
                          },
                        },
                      };
                    })
                  }
                  data-testid={`transform-aspect-${preset}`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="grid-4">
              {(
                [
                  ['x', 'Crop X', 'transform-crop-x', 0],
                  ['y', 'Crop Y', 'transform-crop-y', 0],
                  ['width', 'Crop Width', 'transform-crop-w', 2],
                  ['height', 'Crop Height', 'transform-crop-h', 2],
                ] as const
              ).map(([field, label, testId, minVal]) => (
                <div className="field" key={field}>
                  <label className="field-label" htmlFor={testId}>
                    {label}
                  </label>
                  <input
                    id={testId}
                    type="number"
                    min={minVal}
                    step={field === 'width' || field === 'height' ? 2 : 1}
                    className="input mono"
                    value={config.transform?.crop[field] ?? minVal}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      if (!Number.isFinite(val)) return;
                      onChange((prev) => {
                        if (!prev.transform) return prev;
                        return {
                          ...prev,
                          transform: {
                            ...prev.transform,
                            crop: {
                              ...prev.transform.crop,
                              [field]: Math.max(minVal, val),
                              aspectPreset: 'free',
                            },
                          },
                        };
                      });
                    }}
                    data-testid={testId}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
            </div>
          )}

          {activeBuilderTab === 'codec' && (
            <div
              id="builder-panel-codec"
              role="tabpanel"
              aria-labelledby="builder-tab-codec"
              className="builder-tabpanel"
            >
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
            <div className="field-label-row">
              <div className="field-label-main">
                <label className="field-label" htmlFor="builder-video-codec">
                  Video Compression Format (Codec)
                </label>
                <TermHelpButton
                  termId="encoding-vs-stream-copy"
                  onOpenGlossaryTerm={onOpenGlossaryTerm}
                  testId="builder-video-codec-help"
                />
              </div>
            </div>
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
              <option value="av1_nvenc">av1_nvenc ({hwLabel(hw?.nvenc, 'NVIDIA NVENC AV1')})</option>
              <option value="av1_qsv">av1_qsv ({hwLabel(hw?.qsv, 'Intel QSV AV1')})</option>
              <option value="av1_amf">av1_amf ({hwLabel(hw?.amf, 'AMD AMF AV1')})</option>
              <option value="none">none (-vn Strip Video)</option>
            </select>
          </div>

          {videoEditable && isTargetSizeMode && config.video.targetBitrateKbps && (
            <div className="alert alert-info" style={{ padding: '8px 10px' }}>
              <div className="alert-content">
                <Gauge size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Target-Size Bitrate active: <strong className="mono">{config.video.targetBitrateKbps} kbps</strong>
                  {config.video.twoPass ? ' (2-pass)' : ''}
                </span>
              </div>
            </div>
          )}

          <DisclosureSection
            id="builder-encoder-guide"
            summary="Compare Stream Copy, CPU (software), and GPU (hardware) encoders"
            testId="builder-encoder-guide"
          >
            <p className="term-help-text">
              <strong>Stream Copy</strong> avoids re-encoding (fast, cannot apply visual filters).{' '}
              <strong>CPU encoders</strong> (libx264, libx265) often achieve smaller files at
              similar visual quality depending on source and settings.{' '}
              <strong>GPU encoders</strong> (NVENC, QSV, AMF) are often faster — run the benchmark
              in Settings to verify hardware usability.
            </p>
            {onOpenGlossaryTerm && (
              <div className="term-help-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onOpenGlossaryTerm('encoding-vs-stream-copy')}
                >
                  Re-Encoding vs. Stream Copy
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onOpenGlossaryTerm('hardware-vs-software-encoding')}
                >
                  Hardware vs. Software
                </button>
              </div>
            )}
          </DisclosureSection>

          {videoEditable && (
            <>
              <div className="grid-2">
                {usesCrf && !isTargetSizeMode && (
                  <div className="field">
                    <div className="field-label-row">
                      <div className="field-label-main">
                        <label className="field-label" htmlFor="builder-video-crf">
                          Visual Quality (CRF)
                        </label>
                        <TermHelpButton
                          termId="crf"
                          onOpenGlossaryTerm={onOpenGlossaryTerm}
                          testId="builder-crf-help"
                        />
                      </div>
                      <span className="field-hint">lower generally keeps more detail; varies by encoder</span>
                    </div>
                    <RangeStepper
                      id="builder-video-crf"
                      label="Quality (CRF)"
                      value={config.video.crf ?? 20}
                      min={0}
                      max={51}
                      step={1}
                      testId="builder-video-crf"
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          video: {
                            ...prev.video,
                            crf: v,
                          },
                        }))
                      }
                    />
                  </div>
                )}

                {usesCq && !isTargetSizeMode && (
                  <div className="field">
                    <div className="field-label-row">
                      <div className="field-label-main">
                        <label className="field-label" htmlFor="builder-video-cq">
                          Hardware Quality (CQ / QP)
                        </label>
                        <TermHelpButton
                          termId="crf"
                          onOpenGlossaryTerm={onOpenGlossaryTerm}
                          testId="builder-cq-help"
                        />
                      </div>
                      <span className="field-hint">
                        {videoFamily === 'nvenc'
                          ? '-cq with -rc vbr (lower generally higher detail)'
                          : videoFamily === 'qsv'
                          ? '-global_quality (lower generally higher detail)'
                          : '-rc cqp -qp_i/-qp_p (lower generally higher detail)'}
                      </span>
                    </div>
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
                    <div className="field-label-row">
                      <div className="field-label-main">
                        <label className="field-label" htmlFor="builder-video-preset">
                          {videoFamily === 'amf' ? 'Quality Mode' : 'Encoder Preset'}
                        </label>
                        <TermHelpButton
                          termId="encoder-preset"
                          onOpenGlossaryTerm={onOpenGlossaryTerm}
                          testId="builder-preset-help"
                        />
                      </div>
                      <span className="field-hint">trades speed vs. compression; varies by encoder</span>
                    </div>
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
                  <div className="field-label-row">
                    <div className="field-label-main">
                      <label className="field-label" htmlFor="builder-video-resolution">
                        Resolution (Frame Size)
                      </label>
                      <TermHelpButton
                        termId="resolution-and-framerate"
                        onOpenGlossaryTerm={onOpenGlossaryTerm}
                        testId="builder-resolution-help"
                      />
                    </div>
                  </div>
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
                  <div className="field-label-row">
                    <div className="field-label-main">
                      <label className="field-label" htmlFor="builder-video-pixfmt">
                        Pixel Format (Color &amp; Bit Depth)
                      </label>
                      <TermHelpButton
                        termId="pixel-format"
                        onOpenGlossaryTerm={onOpenGlossaryTerm}
                        testId="builder-pixfmt-help"
                      />
                    </div>
                  </div>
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
                    <option value="yuv420p">yuv420p (8-bit — broadest compatibility)</option>
                    <option value="yuv420p10le">yuv420p10le (10-bit — finer gradients; does not create HDR alone)</option>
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

            <DisclosureSection
              id="builder-compat-flags-help"
              summary="What do -tag:v, -map 0, and -movflags +faststart do?"
              testId="builder-compat-flags-help"
            >
              <p className="term-help-text">
                <code className="knowledge-inline-code">-tag:v hvc1</code> labels HEVC video for
                Apple players. <code className="knowledge-inline-code">-map 0</code> keeps all
                audio and subtitle tracks instead of only defaults.{' '}
                <code className="knowledge-inline-code">-movflags +faststart</code> moves MP4 index
                data to the start so web playback begins sooner.
              </p>
              {onOpenGlossaryTerm && (
                <div className="term-help-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenGlossaryTerm('faststart-and-stream-mapping')}
                  >
                    Open in Glossary
                  </button>
                </div>
              )}
            </DisclosureSection>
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
                <div className="field-label-row">
                  <div className="field-label-main">
                    <label className="field-label" htmlFor="builder-audio-codec">
                      Audio Format (Codec)
                    </label>
                    <TermHelpButton
                      termId="lossy-vs-lossless"
                      onOpenGlossaryTerm={onOpenGlossaryTerm}
                      testId="builder-audio-codec-help"
                    />
                  </div>
                </div>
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
                  <div className="field-label-row">
                    <div className="field-label-main">
                      <label className="field-label" htmlFor="builder-audio-bitrate">
                        Audio Bitrate (kbps)
                      </label>
                      <TermHelpButton
                        termId="bitrate"
                        onOpenGlossaryTerm={onOpenGlossaryTerm}
                        testId="builder-audio-bitrate-help"
                      />
                    </div>
                  </div>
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
                Normalize playback loudness (<code className="mono">loudnorm=I=-16:TP=-1.5:LRA=11</code>)
              </span>
            </label>

            {config.audio.codec !== 'none' && (
              <div className="stack-sm">
                {(probeResult?.audioStreams.length ?? 0) > 0 && (
                  <div className="field">
                    <label className="field-label" htmlFor="builder-audio-stream-index">
                      Audio Track
                    </label>
                    <select
                      id="builder-audio-stream-index"
                      className="select"
                      value={
                        config.audio.streamIndex !== undefined
                          ? String(config.audio.streamIndex)
                          : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          audio: {
                            ...prev.audio,
                            streamIndex: raw === '' ? undefined : Number.parseInt(raw, 10),
                          },
                        }));
                      }}
                      data-testid="builder-audio-stream-index"
                    >
                      <option value="">Default / All Mapped Audio</option>
                      {probeResult?.audioStreams.map((stream, audioIdx) => (
                        <option key={stream.index} value={String(audioIdx)}>
                          Track #{audioIdx} ({stream.codecName}
                          {stream.language ? ` · ${stream.language}` : ''}
                          {stream.channels ? ` · ${stream.channels}ch` : ''})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="stack-md">
                  <div className="field">
                    <label className="field-label" htmlFor="builder-audio-volume">
                      Volume ({(config.audio.volume ?? 1).toFixed(1)}×)
                    </label>
                    <RangeStepper
                      id="builder-audio-volume"
                      label="Volume"
                      value={config.audio.volume ?? 1}
                      min={0}
                      max={5}
                      step={0.1}
                      testId="builder-audio-volume"
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          audio: {
                            ...prev.audio,
                            volume: v !== 1 ? v : undefined,
                          },
                        }))
                      }
                    />
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="builder-audio-fade-in">
                      Fade In (s)
                    </label>
                    <RangeStepper
                      id="builder-audio-fade-in"
                      label="Fade In"
                      value={config.audio.fadeInSec ?? 0}
                      min={0}
                      max={3600}
                      sliderMax={30}
                      step={0.5}
                      testId="builder-audio-fade-in"
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          audio: {
                            ...prev.audio,
                            fadeInSec: v > 0 ? v : undefined,
                          },
                        }))
                      }
                    />
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="builder-audio-fade-out">
                      Fade Out (s)
                    </label>
                    <RangeStepper
                      id="builder-audio-fade-out"
                      label="Fade Out"
                      value={config.audio.fadeOutSec ?? 0}
                      min={0}
                      max={3600}
                      sliderMax={30}
                      step={0.5}
                      testId="builder-audio-fade-out"
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          audio: {
                            ...prev.audio,
                            fadeOutSec: v > 0 ? v : undefined,
                          },
                        }))
                      }
                    />
                  </div>
                </div>

                {effectiveDurationSec > 0 && (
                  <div className="field-hint mono" data-testid="builder-audio-estimate">
                    Effective duration: {formatDuration(effectiveDurationSec)}
                    {audioEditable && config.audio.codec !== 'flac'
                      ? ` · Est. audio size: ~${formatBytes(
                          ((config.audio.bitrateKbps ?? 192) * 1000 * effectiveDurationSec) / 8
                        )}`
                      : ''}
                  </div>
                )}
              </div>
            )}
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
                <option value="none">Remove subtitles (-sn)</option>
                <option value="soft_mux">Attach toggleable subtitle track (soft mux)</option>
                <option value="burn_in">Burn subtitles into video (hardcode, requires re-encoding)</option>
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
                      Track Language Code (3-letter ISO 639-2, e.g. eng)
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
          )}

          {activeBuilderTab === 'command' && (
            <div
              id="builder-panel-command"
              role="tabpanel"
              aria-labelledby="builder-tab-command"
              className="builder-tabpanel"
              data-testid="builder-command-panel"
            >
              <section className="card stack-md">
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <h2 className="card-title">
                    <Terminal size={15} />
                    Generated FFmpeg Command
                  </h2>
                  <div className="row" style={{ gap: 6 }}>
                    <span
                      className={`badge ${builtCommand?.overwrite ? 'badge-danger' : 'badge-success'}`}
                    >
                      {builtCommand?.overwrite ? <ShieldAlert size={11} /> : <ShieldCheck size={11} />}
                      {builtCommand?.overwrite ? '-y Overwrite' : '-n No Overwrite'}
                    </span>
                    {builtCommand && (
                      <span className={`badge ${builtCommand.valid ? 'badge-accent' : 'badge-danger'}`}>
                        {builtCommand.valid ? 'Ready' : 'Incomplete / Invalid'}
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!displayedBuilderCommand}
                      title={!displayedBuilderCommand ? 'Select an input file to generate a command' : undefined}
                      onClick={() => void handleCopyBuilderCommand()}
                      data-testid="builder-copy-command-btn"
                    >
                      {copyStatus === 'copied' ? (
                        <Check size={13} style={{ color: 'var(--success)' }} />
                      ) : copyStatus === 'failed' ? (
                        <AlertTriangle size={13} style={{ color: 'var(--warning)' }} />
                      ) : (
                        <Copy size={13} />
                      )}
                      {copyStatus === 'copied'
                        ? 'Copied'
                        : copyStatus === 'failed'
                        ? 'Copy Failed'
                        : 'Copy'}
                    </button>
                  </div>
                </div>

                {copyStatus === 'failed' && displayedBuilderCommand && (
                  <div
                    className="alert alert-warning clipboard-fallback-box"
                    role="alert"
                    data-testid="builder-copy-fallback"
                  >
                    <div className="clipboard-fallback-body">
                      <div className="alert-content">
                        <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>
                          <strong>Automatic copy failed:</strong> {copyError} Select the command
                          below and press <kbd>Ctrl+C</kbd>.
                        </span>
                      </div>
                      <div className="clipboard-fallback-row">
                        <textarea
                          ref={commandFallbackRef}
                          readOnly
                          rows={2}
                          className="input mono clipboard-fallback-textarea"
                          aria-label="Manual copy FFmpeg command"
                          value={displayedBuilderCommand}
                          onFocus={(e) => e.currentTarget.select()}
                        />
                        <div className="clipboard-fallback-actions">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              commandFallbackRef.current?.focus();
                              commandFallbackRef.current?.select();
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
                            }}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <pre className="command-code-box" style={{ maxHeight: 140 }} data-testid="builder-command-code">
                  {displayedBuilderCommand ||
                    'Select an input file to generate the FFmpeg command…'}
                </pre>

                {builtCommand?.outputPath && (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span>Output Target:</span>
                    <code className="mono" style={{ color: 'var(--text-primary)' }}>
                      {builtCommand.outputPath}
                    </code>
                  </div>
                )}

                {builtCommand && builtCommand.warnings.length > 0 && (
                  <div className="stack-sm">
                    {builtCommand.warnings.map((w, idx) => (
                      <div
                        key={`${w.code}-${idx}`}
                        className={`alert ${
                          w.level === 'error'
                            ? 'alert-danger'
                            : w.level === 'warning'
                            ? 'alert-warning'
                            : 'alert-info'
                        }`}
                        style={{ padding: '7px 10px' }}
                      >
                        <div className="alert-content">
                          {w.level === 'error' ? (
                            <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : w.level === 'warning' ? (
                            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : (
                            <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                          )}
                          <span>
                            <strong className="mono" style={{ fontSize: 11, marginRight: 6 }}>
                              [{w.code}]
                            </strong>
                            {w.message}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {builtCommand && builtCommand.explanations.length > 0 && (
                  <div className="explanations-list">
                    {builtCommand.explanations.map((exp, idx) => (
                      <div key={`${exp.flag}-${idx}`} className="explanation-item">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span className="explanation-flag">{exp.flag}</span>
                          <span className="badge" style={{ fontSize: 10 }}>
                            {exp.category}
                          </span>
                        </div>
                        <span className="explanation-desc">{exp.description}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Pinned Full-Width Action Footer */}
          {displayedExecutionError && (
            <div
              className="alert alert-danger"
              role="alert"
              style={{ marginBottom: 8 }}
              data-testid="builder-execution-error"
            >
              <div className="alert-content" style={{ justifyContent: 'space-between', width: '100%' }}>
                <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 6 }}>
                  <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{displayedExecutionError}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label="Dismiss execution error"
                  onClick={() => {
                    setLocalExecutionError(null);
                    onDismissExecutionError?.();
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}
          <div className="builder-action-footer" data-testid="builder-action-footer">
            <button
              type="button"
              className="btn btn-full"
              disabled={!builtCommand?.valid || isJobSubmitting}
              title={
                isJobSubmitting
                  ? 'Submitting job…'
                  : !displayedBuilderCommand
                  ? 'Select an input file first'
                  : !builtCommand?.valid
                  ? 'Resolve command errors before queueing'
                  : undefined
              }
              onClick={async () => {
                if (!builtCommand?.valid || isJobSubmitting || footerSubmittingRef.current) return;
                if (onAddToQueue) {
                  footerSubmittingRef.current = true;
                  setIsFooterSubmitting(true);
                  setLocalExecutionError(null);
                  try {
                    await onAddToQueue();
                  } catch (err) {
                    setLocalExecutionError(
                      sanitizeExecutionError(err, 'Failed to add job to queue.')
                    );
                  } finally {
                    footerSubmittingRef.current = false;
                    setIsFooterSubmitting(false);
                  }
                } else {
                  document.querySelector<HTMLButtonElement>('[data-testid="add-to-queue-btn"]')?.click();
                }
              }}
              data-testid="builder-add-to-queue-btn"
            >
              <ListPlus size={15} />
              {isJobSubmitting ? 'Submitting…' : 'Add to Queue'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-full"
              disabled={!builtCommand?.valid || isJobSubmitting}
              title={
                isJobSubmitting
                  ? 'Submitting job…'
                  : !displayedBuilderCommand
                  ? 'Select an input file first'
                  : !builtCommand?.valid
                  ? 'Resolve command errors before running'
                  : undefined
              }
              onClick={async () => {
                if (!builtCommand?.valid || isJobSubmitting || footerSubmittingRef.current) return;
                if (onRunNow) {
                  footerSubmittingRef.current = true;
                  setIsFooterSubmitting(true);
                  setLocalExecutionError(null);
                  try {
                    await onRunNow();
                  } catch (err) {
                    setLocalExecutionError(
                      sanitizeExecutionError(err, 'Failed to start job execution.')
                    );
                  } finally {
                    footerSubmittingRef.current = false;
                    setIsFooterSubmitting(false);
                  }
                } else {
                  document.querySelector<HTMLButtonElement>('[data-testid="run-now-btn"]')?.click();
                }
              }}
              data-testid="builder-run-now-btn"
            >
              <Play size={15} />
              {isJobSubmitting ? 'Submitting…' : 'Run Now'}
            </button>
          </div>
        </div>
      </div>

      {isSavePresetOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-preset-modal-title"
          data-testid="save-preset-modal"
        >
          <form className="modal-panel" onSubmit={(e) => void handleSavePresetSubmit(e)}>
            <div className="modal-header">
              <h2 id="save-preset-modal-title" className="card-title">
                <BookmarkPlus size={16} style={{ color: 'var(--accent)' }} />
                Save Current Configuration as Custom Preset
              </h2>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setIsSavePresetOpen(false)}
                aria-label="Close modal"
              >
                <X size={14} />
              </button>
            </div>

            <div className="modal-body">
              <div className="field">
                <label className="field-label" htmlFor="preset-name-input">
                  Preset Name
                </label>
                <input
                  id="preset-name-input"
                  type="text"
                  className="input"
                  placeholder="e.g. Discord 1080p Fast"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  maxLength={80}
                  autoFocus
                  data-testid="save-preset-name-input"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="preset-desc-input">
                  Description (optional)
                </label>
                <textarea
                  id="preset-desc-input"
                  className="input"
                  rows={2}
                  placeholder="Short note about when to use this preset…"
                  value={presetDescription}
                  onChange={(e) => setPresetDescription(e.target.value)}
                  maxLength={240}
                  data-testid="save-preset-desc-input"
                />
              </div>

              <div className="grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="preset-category-select">
                    Category
                  </label>
                  <select
                    id="preset-category-select"
                    className="select"
                    value={presetCategory}
                    onChange={(e) => setPresetCategory(e.target.value as RecipeCategory)}
                    data-testid="save-preset-category-select"
                  >
                    {RECIPE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="preset-suffix-input">
                    Default Output Suffix
                  </label>
                  <input
                    id="preset-suffix-input"
                    type="text"
                    className="input mono"
                    placeholder="_custom"
                    value={presetSuffix}
                    onChange={(e) => setPresetSuffix(e.target.value)}
                    maxLength={40}
                    data-testid="save-preset-suffix-input"
                  />
                </div>
              </div>

              {presetSaveError && (
                <div className="alert alert-danger" role="alert">
                  <div className="alert-content">
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{presetSaveError}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn"
                onClick={() => setIsSavePresetOpen(false)}
                disabled={isSavingPreset}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSavingPreset}
                data-testid="confirm-save-preset-btn"
              >
                <Check size={14} />
                {isSavingPreset ? 'Saving…' : 'Save Preset'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
