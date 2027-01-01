export type ShellSyntax = 'powershell' | 'bash';

export interface AppSettings {
  ffmpegPath: string;           // "" = auto-detect (PATH -> C:\ffmpeg\bin)
  ffprobePath: string;          // "" = auto-detect
  ffplayPath: string;           // "" = auto-detect
  defaultOutputDir: string;     // "" = same directory as input file
  defaultOutputSuffix: string;  // default "_forge" when operation has no specific suffix
  shellSyntax: ShellSyntax;     // default 'powershell' on win32, 'bash' otherwise
  overwriteByDefault: boolean;  // default false (-n enforced)
  maxConcurrency?: number;      // default 1, bounded 1..4
  maxHardwareConcurrency?: number; // default 1, bounded 1..2
}

export interface BinaryStatus {
  available: boolean;
  path: string | null;
  version: string | null;
  source: 'configured' | 'path' | 'fallback' | 'missing';
  error?: string;
}

export interface EncoderInfo {
  name: string;
  codec: string;
  type: 'video' | 'audio' | 'subtitle';
  hardware: boolean;
  vendor?: 'nvidia' | 'intel' | 'amd' | 'vaapi' | 'apple' | 'software';
  description: string;
}

export interface FfmpegEnvironment {
  ffmpeg: BinaryStatus;
  ffprobe: BinaryStatus;
  ffplay: BinaryStatus;
  encoders: EncoderInfo[];
  hardwareEncoders: {
    nvenc: boolean;
    qsv: boolean;
    amf: boolean;
    vaapi?: boolean;
    videotoolbox?: boolean;
  };
  checkedAt: string;
}

export interface EncoderBenchmarkResult {
  encoder: string;
  usable: boolean;
  fps?: number;
  speedFactor?: number;
  elapsedMs: number;
  errorReason?: string;
}

export interface BenchmarkEncodersResult {
  testedAt: string;
  results: EncoderBenchmarkResult[];
}

export type QualityMetric = 'ssim' | 'psnr' | 'vmaf';

export interface QualityAnalysisRequest {
  referencePath: string;
  distortedPath: string;
  metrics: QualityMetric[];
}

export interface QualityAnalysisResult {
  referencePath: string;
  distortedPath: string;
  ssimAll?: number;
  psnrAvg?: number;
  psnrInfinite?: boolean;
  vmafMean?: number;
  libvmafAvailable: boolean;
  elapsedMs: number;
  warnings: string[];
}

export type WorkflowNodeType = 'input' | 'trim' | 'transform' | 'audio' | 'output';

export interface WorkflowNodePosition {
  x: number;
  y: number;
}

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  label: string;
  position: WorkflowNodePosition;
  params: Record<string, unknown>;
  bypass?: boolean;
  collapsed?: boolean;
}

export interface WorkflowEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  schemaVersion: 1;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowValidationResult {
  valid: boolean;
  errors: string[];
  orderedNodeIds: string[];
}

export interface WorkflowCompileOptions {
  inputPath: string;
  outputDir?: string;
  outputFileName?: string;
  sourceMeta?: SourceStreamMeta;
}

export interface WorkflowCompileResult {
  valid: boolean;
  errors: string[];
  orderedNodeIds: string[];
  config?: OperationConfig;
}

export type MetadataProvenance =
  | 'measured'
  | 'reported'
  | 'estimated'
  | 'inferred'
  | 'unavailable';

export type HdrStatus = 'confirmed' | 'inferred' | 'sdr' | 'unknown';

export interface HdrInfo {
  status: HdrStatus;
  format?: string;
  reasons: string[];
}

export interface StreamDispositions {
  default: boolean;
  forced: boolean;
  hearingImpaired: boolean;
  visualImpaired: boolean;
  captions: boolean;
  dub: boolean;
  original: boolean;
  comment: boolean;
  attachedPic: boolean;
}

export interface ProbeChapter {
  id: number;
  startSec: number;
  endSec: number;
  title?: string;
  tags?: Record<string, string>;
}

export interface ProbeStream {
  index: number;
  codecType: 'video' | 'audio' | 'subtitle' | 'data' | 'attachment' | string;
  codecName: string;
  codecLongName?: string;
  profile?: string;
  width?: number;
  height?: number;
  displayAspectRatio?: string;
  sampleAspectRatio?: string;
  pixFmt?: string;
  bitDepth?: number;
  bitDepthSource?: MetadataProvenance;
  colorPrimaries?: string;
  colorTransfer?: string;
  colorSpace?: string;
  colorRange?: string;
  hdr?: HdrInfo;
  rFrameRate?: string;
  avgFrameRate?: string;
  fps?: number;
  sampleRate?: number;
  channels?: number;
  channelLayout?: string;
  bitRate?: number;
  durationSec?: number;
  language?: string;
  title?: string;
  isDefault: boolean;
  dispositions?: StreamDispositions;
  sideDataTypes?: string[];
  tags?: Record<string, string>;
}

export interface ProbeFormat {
  filename: string;
  formatName: string;
  formatLongName?: string;
  durationSec: number;
  durationSource?: MetadataProvenance;
  sizeBytes: number;
  bitRate?: number;
  bitRateSource?: MetadataProvenance;
  estimatedBitRate?: number;
  nbStreams: number;
  tags?: Record<string, string>;
}

export interface MediaProbeSummary {
  hasHdr: boolean;
  hdrStatus: HdrStatus;
  hdrFormat?: string;
  totalVideoStreams: number;
  totalAudioStreams: number;
  totalSubtitleStreams: number;
  totalChapters: number;
}

export interface MediaProbeResult {
  filePath: string;
  fileName: string;
  fileSizeBytes: number;
  format: ProbeFormat;
  streams: ProbeStream[];
  videoStreams: ProbeStream[];
  audioStreams: ProbeStream[];
  subtitleStreams: ProbeStream[];
  chapters: ProbeChapter[];
  summary?: MediaProbeSummary;
  rawCommand: string;
  probedAt: string;
}

export type VideoCodecOption =
  | 'copy'
  | 'libx264'
  | 'libx265'
  | 'h264_nvenc'
  | 'hevc_nvenc'
  | 'h264_qsv'
  | 'hevc_qsv'
  | 'h264_amf'
  | 'hevc_amf'
  | 'libvpx-vp9'
  | 'libaom-av1'
  | 'av1_nvenc'
  | 'av1_qsv'
  | 'av1_amf'
  | 'none';

export type AudioCodecOption =
  | 'copy'
  | 'aac'
  | 'libmp3lame'
  | 'libopus'
  | 'flac'
  | 'none';

export type SubtitleMode = 'keep' | 'none' | 'soft_mux' | 'burn_in';

export type ResolutionPreset = 'original' | '2160p' | '1080p' | '720p' | '480p' | 'custom';

export type EncodingPreset =
  | 'ultrafast'
  | 'superfast'
  | 'veryfast'
  | 'faster'
  | 'fast'
  | 'medium'
  | 'slow'
  | 'slower'
  | 'veryslow'
  | 'p1'
  | 'p2'
  | 'p3'
  | 'p4'
  | 'p5'
  | 'p6'
  | 'p7'
  | 'speed'
  | 'balanced'
  | 'quality'
  | 'high_quality';

export type OutputContainer =
  | 'mp4'
  | 'mkv'
  | 'mov'
  | 'webm'
  | 'm4a'
  | 'mp3'
  | 'opus'
  | 'flac'
  | 'wav';

export interface SourceStreamMeta {
  videoCodec?: string;
  audioCodec?: string;
  subtitleCodecs?: string[];
  durationSec?: number;
  sizeBytes?: number;
  width?: number;
  height?: number;
}

export type CropAspectPreset = 'free' | '16:9' | '9:16' | '4:3' | '1:1';
export type VideoRotation = 0 | 90 | 180 | 270;

export interface VideoCropConfig {
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  aspectPreset?: CropAspectPreset;
}

export interface VideoTransformConfig {
  rotate: VideoRotation;
  flipHorizontal: boolean;
  flipVertical: boolean;
  crop: VideoCropConfig;
}

export interface OperationConfig {
  recipeId?: string;
  inputPath: string;
  sourceMeta?: SourceStreamMeta;
  outputDir?: string;
  outputFileName?: string;
  outputContainer?: OutputContainer;
  overwrite: boolean; // MUST default false (-n)
  mapAllStreams?: boolean;
  fastStart?: boolean;
  trim?: {
    enabled: boolean;
    start?: string;
    end?: string;
    accurate?: boolean;
  };
  video: {
    codec: VideoCodecOption;
    crf?: number;
    cq?: number;
    targetBitrateKbps?: number;
    twoPass?: boolean;
    preset?: EncodingPreset;
    pixelFormat?: 'yuv420p' | 'yuv420p10le' | 'auto';
    tag?: string;
    resolution: ResolutionPreset;
    customWidth?: number;
    customHeight?: number;
    speedFactor?: number;
  };
  audio: {
    codec: AudioCodecOption;
    streamIndex?: number;
    bitrateKbps?: number;
    volume?: number;
    fadeInSec?: number;
    fadeOutSec?: number;
    loudnorm?: boolean;
    speedFactor?: number;
  };
  subtitles: {
    mode: SubtitleMode;
    subtitleFilePath?: string;
    language?: string;
  };
  compression?: {
    targetSizeValue: number;
    targetSizeUnit: 'MB' | 'GB';
    targetSizeBytes: number;
    containerOverheadPercent?: number;
  };
  transform?: VideoTransformConfig;
}

export interface CommandFlagExplanation {
  flag: string;
  description: string;
  category: 'safety' | 'input' | 'video' | 'audio' | 'subtitle' | 'filter' | 'container' | 'output';
}

export interface CommandBuildWarning {
  level: 'info' | 'warning' | 'error';
  code: string;
  message: string;
}

export interface BuiltTwoPassPreview {
  enabled: boolean;
  pass1Args: string[];
  pass1CommandLine: string;
  pass2Args: string[];
  pass2CommandLine: string;
  combinedCommandLine: string;
}

export interface BuiltCommand {
  executable: string;
  args: string[];
  commandLine: string;
  shellSyntax: ShellSyntax;
  inputPath: string;
  outputPath: string;
  overwrite: boolean;
  requiresReencode: boolean;
  explanations: CommandFlagExplanation[];
  warnings: CommandBuildWarning[];
  valid: boolean;
  twoPass?: BuiltTwoPassPreview;
}

export type RecipeCategory =
  | 'remux-trim'
  | 'convert'
  | 'compression'
  | 'editing'
  | 'audio'
  | 'subtitles'
  | 'social-web'
  | 'utilities';

export interface RecipeDefinition {
  id: string;
  title: string;
  category: RecipeCategory;
  summary: string;
  badge: string;
  requiresHardware?: 'nvenc' | 'qsv' | 'amf';
  requiresSubtitleFile?: boolean;
  caveat?: string;
  defaultSuffix: string;
  configPatch: Omit<Partial<OperationConfig>, 'inputPath'>;
}

export type RecipeCompatibilityStatus = 'compatible' | 'warning' | 'incompatible';

export interface RecipeCompatibilityResult {
  status: RecipeCompatibilityStatus;
  reasons: string[];
  warnings: string[];
  errors: string[];
  missingEncoders: string[];
}

export interface CustomPreset {
  id: string;
  name: string;
  description: string;
  category: RecipeCategory;
  defaultSuffix: string;
  configPatch: Omit<Partial<OperationConfig>, 'inputPath'>;
  createdAt: string;
  updatedAt: string;
}

export interface PresetBundle {
  schemaVersion: 1;
  exportedAt: string;
  appVersion?: string;
  presets: CustomPreset[];
}

export interface SavePresetInput {
  id?: string;
  name: string;
  description?: string;
  category?: RecipeCategory;
  defaultSuffix?: string;
  configPatch: Omit<Partial<OperationConfig>, 'inputPath'>;
}

export interface PresetImportSkippedItem {
  index: number;
  name?: string;
  reason: string;
}

export interface PresetImportResult {
  canceled: boolean;
  filePath?: string;
  imported: CustomPreset[];
  skipped: PresetImportSkippedItem[];
  totalPresets: number;
}

export interface PresetExportResult {
  canceled: boolean;
  filePath?: string;
  exportedCount: number;
}

export type JobStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'interrupted';

export type HistoryJobStatus = 'completed' | 'failed' | 'cancelled' | 'interrupted';

export interface ProcessingHistoryEntry {
  id: string;
  jobId: string;
  label: string;
  status: HistoryJobStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt: string;
  inputPath: string;
  outputPath: string;
  recipeId?: string;
  videoCodec: VideoCodecOption;
  audioCodec: AudioCodecOption;
  outputContainer?: OutputContainer;
  durationSec?: number;
  outputDurationSec?: number;
  inputSizeBytes?: number;
  outputSizeBytes?: number;
  targetSizeBytes?: number;
  targetAchieved?: boolean;
  errorMessage?: string;
}

export type HistoryExportFormat = 'json' | 'txt' | 'csv';

export interface HistoryExportResult {
  canceled: boolean;
  filePath?: string;
  format?: HistoryExportFormat;
  exportedCount: number;
}

export interface ProgressUpdate {
  jobId: string;
  frame?: number;
  fps?: number;
  bitrate?: string;
  totalSizeBytes?: number;
  outTimeUs: number;
  outTimeSec: number;
  speed?: number;
  speedText?: string;
  percent: number;
  etaSec?: number;
  state: 'continue' | 'end';
  pass?: 1 | 2;
  totalPasses?: 1 | 2;
}

export interface VerificationSummary {
  verified: boolean;
  outputExists: boolean;
  inputSizeBytes?: number;
  outputSizeBytes: number;
  sizeDeltaBytes?: number;
  sizeReductionPercent?: number;
  inputDurationSec?: number;
  outputDurationSec: number;
  durationDeltaSec?: number;
  videoCodec?: string;
  audioCodec?: string;
  resolution?: string;
  probeError?: string;
  targetSizeBytes?: number;
  targetAchieved?: boolean;
  targetDeltaBytes?: number;
}

export interface QueueJob {
  id: string;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  label: string;
  inputPath: string;
  outputPath: string;
  config: OperationConfig;
  args: string[];
  commandLine: string;
  status: JobStatus;
  progress: ProgressUpdate | null;
  logs: string[];
  exitCode?: number | null;
  error?: string;
  verification?: VerificationSummary;
}

export type FfmpegErrorSeverity = 'error' | 'warning' | 'info';

export interface FfmpegErrorExplanation {
  code: string;
  title: string;
  explanation: string;
  suggestions: string[];
  severity: FfmpegErrorSeverity;
}

export interface FileDialogFilter {
  name: string;
  extensions: string[];
}

export interface PreviewMediaRegistration {
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PreviewWaveformResult {
  peaks: number[];
}

export interface PreviewThumbnailItem {
  timeSec: number;
  dataUrl: string;
}

export interface WorkflowExportResult {
  canceled: boolean;
  filePath?: string;
  workflowId?: string;
}

export interface WorkflowImportResult {
  canceled: boolean;
  filePath?: string;
  workflow?: WorkflowDefinition;
  error?: string;
}

export interface WatchFolderRule {
  id: string;
  name: string;
  folderPath: string;
  outputDir: string;
  workflowId: string;
  extensions: string[];
  stabilityMs: number;
  enabled: boolean;
  autoStart: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WatchFolderStatus {
  ruleId: string;
  watching: boolean;
  pendingFiles: number;
  processedCount: number;
  lastScanAt?: string;
  lastError?: string;
}

export interface WatchScanResult {
  ruleId: string;
  enqueuedCount: number;
  skippedCount: number;
  error?: string;
}

export type KnowledgeCategory =
  | 'capabilities'
  | 'workflows'
  | 'recipes'
  | 'examples'
  | 'docs';

export type KnowledgeBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; language?: string; code: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'blockquote'; text: string };

export interface KnowledgeArticleSummary {
  id: string;
  category: KnowledgeCategory;
  title: string;
  headings: string[];
  tags: string[];
  summary: string;
}

export interface KnowledgeArticle extends KnowledgeArticleSummary {
  blocks: KnowledgeBlock[];
  sourcePath: string;
}

export interface KnowledgeSearchResult {
  article: KnowledgeArticleSummary;
  score: number;
  matchSnippet?: string;
}

export interface MediaForgeApi {
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: Partial<AppSettings>) => Promise<AppSettings>;
  openFiles: (options?: { multiple?: boolean; filters?: FileDialogFilter[] }) => Promise<string[]>;
  openDirectory: () => Promise<string | null>;
  saveFile: (defaultPath?: string) => Promise<string | null>;
  detectEnvironment: (overrideSettings?: Partial<AppSettings>) => Promise<FfmpegEnvironment>;
  benchmarkEncoders?: (encoders?: string[]) => Promise<BenchmarkEncodersResult>;
  analyzeMediaQuality?: (request: QualityAnalysisRequest) => Promise<QualityAnalysisResult>;
  probeFile: (filePath: string) => Promise<MediaProbeResult>;
  registerPreviewMedia: (filePath: string) => Promise<PreviewMediaRegistration>;
  getPreviewWaveform: (filePath: string, bucketCount?: number) => Promise<PreviewWaveformResult>;
  getPreviewThumbnails: (
    filePath: string,
    durationSec: number,
    count?: number
  ) => Promise<PreviewThumbnailItem[]>;
  previewInFfplay: (
    filePath: string
  ) => Promise<{
    launched: boolean;
    pid?: number;
    error?: string;
    activeCount?: number;
    limit?: number;
  }>;
  buildCommand: (
    config: OperationConfig,
    options?: { shellSyntax?: ShellSyntax; existingFilesCheck?: boolean }
  ) => Promise<BuiltCommand>;
  enqueueJobs: (items: Array<{ label?: string; config: OperationConfig }>) => Promise<QueueJob[]>;
  startQueue: () => Promise<void>;
  resumeQueue: () => Promise<void>;
  retryJob: (jobId: string) => Promise<QueueJob | null>;
  reorderQueue: (orderedJobIds: string[]) => Promise<QueueJob[]>;
  cancelJob: (jobId: string) => Promise<boolean>;
  removeJob: (jobId: string) => Promise<boolean>;
  clearFinishedJobs: () => Promise<void>;
  getJobs: () => Promise<QueueJob[]>;
  listHistory: () => Promise<ProcessingHistoryEntry[]>;
  removeHistoryEntry: (entryId: string) => Promise<boolean>;
  clearHistory: () => Promise<void>;
  exportHistory: (format?: HistoryExportFormat) => Promise<HistoryExportResult>;
  openPathInFolder: (filePath: string) => Promise<void>;
  getPathForFile: (file: File) => string;
  listPresets: () => Promise<CustomPreset[]>;
  savePreset: (input: SavePresetInput) => Promise<CustomPreset>;
  deletePreset: (presetId: string) => Promise<boolean>;
  exportPresets: (presetIds?: string[]) => Promise<PresetExportResult>;
  importPresets: () => Promise<PresetImportResult>;
  listWorkflows: () => Promise<WorkflowDefinition[]>;
  saveWorkflow: (workflow: WorkflowDefinition) => Promise<WorkflowDefinition>;
  deleteWorkflow: (workflowId: string) => Promise<boolean>;
  exportWorkflow: (workflow: WorkflowDefinition) => Promise<WorkflowExportResult>;
  importWorkflow: () => Promise<WorkflowImportResult>;
  listWatchFolders: () => Promise<WatchFolderRule[]>;
  saveWatchFolder: (rule: WatchFolderRule) => Promise<WatchFolderRule>;
  deleteWatchFolder: (ruleId: string) => Promise<boolean>;
  getWatchFolderStatus: () => Promise<WatchFolderStatus[]>;
  scanWatchFolder: (ruleId: string) => Promise<WatchScanResult>;
  listKnowledgeArticles: () => Promise<KnowledgeArticleSummary[]>;
  getKnowledgeArticle: (articleId: string) => Promise<KnowledgeArticle>;
  searchKnowledge: (query: string) => Promise<KnowledgeSearchResult[]>;
  onQueueUpdated: (cb: (jobs: QueueJob[]) => void) => () => void;
  onJobProgress: (cb: (progress: ProgressUpdate) => void) => () => void;
  onJobLog: (cb: (payload: { jobId: string; line: string }) => void) => () => void;
}

declare global {
  interface Window {
    mediaforge: MediaForgeApi;
  }
}
