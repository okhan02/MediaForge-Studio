import type {
  AudioCodecOption,
  CropAspectPreset,
  EncodingPreset,
  OperationConfig,
  OutputContainer,
  ResolutionPreset,
  VideoCodecOption,
  VideoRotation,
  WorkflowCompileOptions,
  WorkflowCompileResult,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeType,
  WorkflowValidationResult,
} from './types';
import { createDefaultOperationConfig } from './recipes';

export const WORKFLOW_NODE_TYPES: ReadonlySet<WorkflowNodeType> = new Set([
  'input',
  'trim',
  'transform',
  'audio',
  'output',
]);

export const MAX_WORKFLOW_NODES = 32;
export const MAX_WORKFLOW_EDGES = 64;
export const MAX_WORKFLOW_ID_LENGTH = 80;
export const MAX_WORKFLOW_NAME_LENGTH = 80;
export const MAX_WORKFLOW_DESCRIPTION_LENGTH = 500;

/**
 * Validates a `WorkflowDefinition` DAG: node allowlist, bounded counts,
 * exactly 1 `input` and 1 `output` node, no self-loops, no cycles (Kahn's algorithm),
 * and full connectivity from `input` to `output`.
 */
export function validateWorkflowGraph(
  workflow: WorkflowDefinition
): WorkflowValidationResult {
  const errors: string[] = [];

  if (!Array.isArray(workflow.nodes) || workflow.nodes.length === 0) {
    return { valid: false, errors: ['Workflow must contain at least one node.'], orderedNodeIds: [] };
  }
  if (workflow.nodes.length > MAX_WORKFLOW_NODES) {
    errors.push(`Workflow exceeds maximum of ${MAX_WORKFLOW_NODES} nodes.`);
  }
  if (!Array.isArray(workflow.edges)) {
    return { valid: false, errors: ['Workflow edges must be an array.'], orderedNodeIds: [] };
  }
  if (workflow.edges.length > MAX_WORKFLOW_EDGES) {
    errors.push(`Workflow exceeds maximum of ${MAX_WORKFLOW_EDGES} edges.`);
  }

  const nodeMap = new Map<string, WorkflowNode>();
  const inputNodes: WorkflowNode[] = [];
  const outputNodes: WorkflowNode[] = [];

  for (const node of workflow.nodes) {
    if (!node || typeof node.id !== 'string' || node.id.trim().length === 0) {
      errors.push('Every workflow node must have a non-empty string id.');
      continue;
    }
    if (nodeMap.has(node.id)) {
      errors.push(`Duplicate workflow node id "${node.id}".`);
      continue;
    }
    if (!WORKFLOW_NODE_TYPES.has(node.type)) {
      errors.push(`Unsupported workflow node type "${String(node.type)}".`);
      continue;
    }
    if (
      !node.position ||
      !Number.isFinite(node.position.x) ||
      !Number.isFinite(node.position.y)
    ) {
      errors.push(`Node "${node.id}" has invalid position coordinates.`);
    }
    nodeMap.set(node.id, node);
    if (node.type === 'input') inputNodes.push(node);
    if (node.type === 'output') outputNodes.push(node);
  }

  if (inputNodes.length !== 1) {
    errors.push(`Workflow must contain exactly 1 input node (found ${inputNodes.length}).`);
  }
  if (outputNodes.length !== 1) {
    errors.push(`Workflow must contain exactly 1 output node (found ${outputNodes.length}).`);
  }

  const adj = new Map<string, string[]>();
  const revAdj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const id of nodeMap.keys()) {
    adj.set(id, []);
    revAdj.set(id, []);
    inDegree.set(id, 0);
  }

  const seenEdges = new Set<string>();
  const seenEdgeIds = new Set<string>();

  for (const edge of workflow.edges) {
    if (!edge || typeof edge.id !== 'string' || edge.id.trim().length === 0) {
      errors.push('Every workflow edge must have a non-empty string id.');
      continue;
    }
    if (seenEdgeIds.has(edge.id)) {
      errors.push(`Duplicate workflow edge id "${edge.id}".`);
      continue;
    }
    seenEdgeIds.add(edge.id);

    if (!nodeMap.has(edge.sourceNodeId) || !nodeMap.has(edge.targetNodeId)) {
      errors.push(
        `Edge "${edge.id}" references missing node(s) (${edge.sourceNodeId} -> ${edge.targetNodeId}).`
      );
      continue;
    }
    if (edge.sourceNodeId === edge.targetNodeId) {
      errors.push(`Self-loop detected on node "${edge.sourceNodeId}".`);
      continue;
    }

    const pairKey = `${edge.sourceNodeId}->${edge.targetNodeId}`;
    if (seenEdges.has(pairKey)) {
      errors.push(`Duplicate edge between "${edge.sourceNodeId}" and "${edge.targetNodeId}".`);
      continue;
    }
    seenEdges.add(pairKey);

    adj.get(edge.sourceNodeId)!.push(edge.targetNodeId);
    revAdj.get(edge.targetNodeId)!.push(edge.sourceNodeId);
    inDegree.set(edge.targetNodeId, (inDegree.get(edge.targetNodeId) ?? 0) + 1);
  }

  if (errors.length > 0) {
    return { valid: false, errors, orderedNodeIds: [] };
  }

  // Kahn's topological sort & cycle detection
  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const orderedNodeIds: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    orderedNodeIds.push(current);
    for (const next of adj.get(current) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) {
        queue.push(next);
      }
    }
  }

  if (orderedNodeIds.length !== nodeMap.size) {
    return {
      valid: false,
      errors: ['Workflow graph contains a cycle (must be a directed acyclic graph).'],
      orderedNodeIds: [],
    };
  }

  const inputId = inputNodes[0].id;
  const outputId = outputNodes[0].id;

  const reachableFromInput = new Set<string>([inputId]);
  const fQueue = [inputId];
  while (fQueue.length > 0) {
    const cur = fQueue.shift()!;
    for (const nxt of adj.get(cur) ?? []) {
      if (!reachableFromInput.has(nxt)) {
        reachableFromInput.add(nxt);
        fQueue.push(nxt);
      }
    }
  }

  if (!reachableFromInput.has(outputId)) {
    return {
      valid: false,
      errors: ['No connected path from input node to output node.'],
      orderedNodeIds: [],
    };
  }

  const canReachOutput = new Set<string>([outputId]);
  const bQueue = [outputId];
  while (bQueue.length > 0) {
    const cur = bQueue.shift()!;
    for (const prev of revAdj.get(cur) ?? []) {
      if (!canReachOutput.has(prev)) {
        canReachOutput.add(prev);
        bQueue.push(prev);
      }
    }
  }

  const disconnected = [...nodeMap.keys()].filter(
    (id) => !reachableFromInput.has(id) || !canReachOutput.has(id)
  );
  if (disconnected.length > 0) {
    return {
      valid: false,
      errors: [
        `Workflow contains disconnected or dead-end node(s): ${disconnected.join(', ')}.`,
      ],
      orderedNodeIds: [],
    };
  }

  return { valid: true, errors: [], orderedNodeIds };
}

const NVENC_CODECS = new Set(['h264_nvenc', 'hevc_nvenc', 'av1_nvenc']);
const QSV_CODECS = new Set(['h264_qsv', 'hevc_qsv', 'av1_qsv']);
const AMF_CODECS = new Set(['h264_amf', 'hevc_amf', 'av1_amf']);
const NVENC_PRESETS = new Set(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']);
const AMF_PRESETS = new Set(['speed', 'balanced', 'quality', 'high_quality']);
const SOFTWARE_PRESETS = new Set([
  'ultrafast',
  'superfast',
  'veryfast',
  'faster',
  'fast',
  'medium',
  'slow',
  'slower',
  'veryslow',
]);

function parseWorkflowTimestampToSec(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  const hmsMatch = trimmed.match(/^(\d{1,3}):([0-5]\d):([0-5]\d(?:\.\d+)?)$/);
  if (hmsMatch) {
    return Number(hmsMatch[1]) * 3600 + Number(hmsMatch[2]) * 60 + Number(hmsMatch[3]);
  }
  const msMatch = trimmed.match(/^([0-5]?\d):([0-5]\d(?:\.\d+)?)$/);
  if (msMatch) {
    return Number(msMatch[1]) * 60 + Number(msMatch[2]);
  }
  return null;
}

function formatWorkflowSeconds(totalSec: number): string {
  const rounded = Math.round(totalSec * 1000) / 1000;
  const hrs = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded - hrs * 3600 - mins * 60;
  const wholeSecs = Math.floor(secs);
  const fracMs = Math.round((secs - wholeSecs) * 1000);
  const base = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(wholeSecs).padStart(2, '0')}`;
  return fracMs > 0 ? `${base}.${String(fracMs).padStart(3, '0').replace(/0+$/, '')}` : base;
}

function floorEven(n: number): number {
  const floored = Math.floor(n);
  return floored - (floored % 2);
}

function computeCenteredAspectCrop(
  aspect: string,
  sourceWidth: number,
  sourceHeight: number
): { x: number; y: number; width: number; height: number } | null {
  const ratios: Record<string, [number, number]> = {
    '16:9': [16, 9],
    '9:16': [9, 16],
    '1:1': [1, 1],
    '4:3': [4, 3],
    '4:5': [4, 5],
  };
  const pair = ratios[aspect];
  if (!pair) return null;

  const safeW = Math.max(2, floorEven(sourceWidth));
  const safeH = Math.max(2, floorEven(sourceHeight));
  const targetRatio = pair[0] / pair[1];
  const sourceRatio = safeW / safeH;

  let width: number;
  let height: number;
  if (sourceRatio > targetRatio) {
    height = safeH;
    width = Math.max(2, Math.min(safeW, floorEven(height * targetRatio)));
  } else {
    width = safeW;
    height = Math.max(2, Math.min(safeH, floorEven(width / targetRatio)));
  }

  const x = Math.max(0, floorEven((safeW - width) / 2));
  const y = Math.max(0, floorEven((safeH - height) / 2));
  return { x, y, width, height };
}

function normalizeVideoCodec(raw: string): VideoCodecOption {
  const trimmed = raw.trim();
  if (trimmed === 'libsvtav1') {
    return 'libaom-av1';
  }
  return trimmed as VideoCodecOption;
}

function normalizeAudioCodec(raw: string): AudioCodecOption {
  const trimmed = raw.trim();
  if (trimmed === 'mp3') {
    return 'libmp3lame';
  }
  return trimmed as AudioCodecOption;
}

function applyVideoEncodingParams(
  config: OperationConfig,
  params: Record<string, unknown>
): void {
  if (typeof params.videoCodec === 'string' && params.videoCodec.trim()) {
    config.video.codec = normalizeVideoCodec(params.videoCodec);
  }
  const codec = config.video.codec;
  const isHwCq = NVENC_CODECS.has(codec) || QSV_CODECS.has(codec) || AMF_CODECS.has(codec);

  if (typeof params.cq === 'number' && Number.isFinite(params.cq)) {
    config.video.cq = params.cq;
  } else if (typeof params.crf === 'number' && Number.isFinite(params.crf)) {
    if (isHwCq) {
      config.video.cq = params.crf;
    } else {
      config.video.crf = params.crf;
    }
  }

  if (typeof params.preset === 'string' && params.preset.trim()) {
    const preset = params.preset.trim();
    if (NVENC_CODECS.has(codec)) {
      config.video.preset = NVENC_PRESETS.has(preset)
        ? (preset as EncodingPreset)
        : undefined;
    } else if (AMF_CODECS.has(codec)) {
      config.video.preset = AMF_PRESETS.has(preset)
        ? (preset as EncodingPreset)
        : undefined;
    } else if (SOFTWARE_PRESETS.has(preset) || QSV_CODECS.has(codec)) {
      config.video.preset = preset as EncodingPreset;
    }
  } else if (
    (NVENC_CODECS.has(codec) &&
      config.video.preset !== undefined &&
      !NVENC_PRESETS.has(config.video.preset)) ||
    (AMF_CODECS.has(codec) &&
      config.video.preset !== undefined &&
      !AMF_PRESETS.has(config.video.preset))
  ) {
    config.video.preset = undefined;
  }
}

/**
 * Compiles a validated `WorkflowDefinition` DAG into an `OperationConfig`
 * (defaulting `overwrite` to `false` for `-n` protection).
 */
export function compileWorkflowToConfig(
  workflow: WorkflowDefinition,
  options: WorkflowCompileOptions
): WorkflowCompileResult {
  const validation = validateWorkflowGraph(workflow);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      orderedNodeIds: [],
    };
  }

  const config = createDefaultOperationConfig(options.inputPath, false);
  if (options.outputDir !== undefined) config.outputDir = options.outputDir;
  if (options.outputFileName !== undefined) config.outputFileName = options.outputFileName;
  if (options.sourceMeta !== undefined) config.sourceMeta = options.sourceMeta;

  const nodeMap = new Map(workflow.nodes.map((n) => [n.id, n]));

  for (const nodeId of validation.orderedNodeIds) {
    const node = nodeMap.get(nodeId);
    if (!node) continue;
    // Only filter nodes (trim, transform, audio) can be bypassed; input/output are never skipped.
    if (
      node.bypass === true &&
      (node.type === 'trim' || node.type === 'transform' || node.type === 'audio')
    ) {
      continue;
    }
    const params = node.params ?? {};

    if (node.type === 'trim') {
      const rawStart =
        typeof params.start === 'string'
          ? params.start
          : typeof params.startTime === 'string'
          ? params.startTime
          : '';
      const rawEnd =
        typeof params.end === 'string'
          ? params.end
          : typeof params.endTime === 'string'
          ? params.endTime
          : '';
      const rawDuration =
        typeof params.duration === 'string'
          ? params.duration
          : typeof params.duration === 'number' && Number.isFinite(params.duration)
          ? String(params.duration)
          : '';

      const start = rawStart.trim() || undefined;
      let end = rawEnd.trim() || undefined;

      if (!end && rawDuration.trim()) {
        const durSec = parseWorkflowTimestampToSec(rawDuration);
        if (durSec !== null && durSec > 0) {
          const startSec = start ? parseWorkflowTimestampToSec(start) : 0;
          if (startSec !== null) {
            end = formatWorkflowSeconds(startSec + durSec);
          }
        }
      }

      const accurate =
        typeof params.accurate === 'boolean'
          ? params.accurate
          : params.precise === true;
      const hasBounds = Boolean(start || end);
      const enabled =
        params.enabled === false
          ? false
          : params.enabled === true
          ? true
          : hasBounds;

      config.trim = {
        enabled,
        start,
        end,
        accurate,
      };
    } else if (node.type === 'transform') {
      const rawRotate = params.rotate !== undefined ? params.rotate : params.rotation;
      const hasRotate =
        rawRotate === 0 ||
        rawRotate === 90 ||
        rawRotate === 180 ||
        rawRotate === 270;
      const cropObj =
        params.crop && typeof params.crop === 'object'
          ? (params.crop as Record<string, unknown>)
          : null;
      const aspectCropStr =
        typeof params.aspectCrop === 'string' &&
        params.aspectCrop !== 'none' &&
        params.aspectCrop !== 'free'
          ? params.aspectCrop
          : null;
      const flipH = params.flipHorizontal === true;
      const flipV = params.flipVertical === true;
      const rotateVal: VideoRotation = hasRotate ? (rawRotate as VideoRotation) : 0;

      const hasVerifiedSourceDims =
        typeof options.sourceMeta?.width === 'number' &&
        Number.isFinite(options.sourceMeta.width) &&
        options.sourceMeta.width > 0 &&
        typeof options.sourceMeta?.height === 'number' &&
        Number.isFinite(options.sourceMeta.height) &&
        options.sourceMeta.height > 0;

      const MIN_CROP_DIM = 2;
      const MAX_CROP_DIM = 16384;
      const isValidCropCoord = (v: unknown): v is number =>
        typeof v === 'number' &&
        Number.isFinite(v) &&
        Number.isInteger(v) &&
        v >= 0 &&
        v <= MAX_CROP_DIM;
      const isValidCropSize = (v: unknown): v is number =>
        typeof v === 'number' &&
        Number.isFinite(v) &&
        Number.isInteger(v) &&
        v >= MIN_CROP_DIM &&
        v <= MAX_CROP_DIM;

      const hasExplicitCropRect =
        typeof cropObj?.width === 'number' &&
        typeof cropObj?.height === 'number' &&
        Number.isFinite(cropObj.width) &&
        Number.isFinite(cropObj.height);
      const cropAspectPreset =
        typeof cropObj?.aspectPreset === 'string' && cropObj.aspectPreset !== 'free'
          ? cropObj.aspectPreset
          : aspectCropStr;
      const cropEnabled = cropObj ? cropObj.enabled === true : Boolean(aspectCropStr);

      if (hasRotate || flipH || flipV || cropObj || aspectCropStr) {
        // When cropping is disabled, preserve valid integer fields if present, otherwise use
        // schema-valid minimum placeholders (never emitted by FFmpeg when crop.enabled === false).
        let cropX = isValidCropCoord(cropObj?.x) ? cropObj.x : 0;
        let cropY = isValidCropCoord(cropObj?.y) ? cropObj.y : 0;
        let cropW = isValidCropSize(cropObj?.width) ? cropObj.width : MIN_CROP_DIM;
        let cropH = isValidCropSize(cropObj?.height) ? cropObj.height : MIN_CROP_DIM;

        if (cropEnabled && !hasExplicitCropRect) {
          if (!cropAspectPreset) {
            return {
              valid: false,
              errors: [
                `Transform node "${node.label}" enables cropping without explicit pixel dimensions or a valid aspect ratio preset.`,
              ],
              orderedNodeIds: [],
            };
          }
          if (!hasVerifiedSourceDims) {
            return {
              valid: false,
              errors: [
                `Transform node "${node.label}" requires verified source video dimensions to compute a safe ${cropAspectPreset} crop. Inspect the source file first or specify explicit crop width and height.`,
              ],
              orderedNodeIds: [],
            };
          }
          const rawW = options.sourceMeta!.width!;
          const rawH = options.sourceMeta!.height!;
          const effectiveW = rotateVal === 90 || rotateVal === 270 ? rawH : rawW;
          const effectiveH = rotateVal === 90 || rotateVal === 270 ? rawW : rawH;
          const computed = computeCenteredAspectCrop(cropAspectPreset, effectiveW, effectiveH);
          if (
            !computed ||
            !isValidCropCoord(computed.x) ||
            !isValidCropCoord(computed.y) ||
            !isValidCropSize(computed.width) ||
            !isValidCropSize(computed.height)
          ) {
            return {
              valid: false,
              errors: [
                `Transform node "${node.label}" could not compute a safe crop for aspect preset "${cropAspectPreset}".`,
              ],
              orderedNodeIds: [],
            };
          }
          cropX = computed.x;
          cropY = computed.y;
          cropW = computed.width;
          cropH = computed.height;
        } else if (cropEnabled && hasExplicitCropRect) {
          const explicitX = cropObj?.x !== undefined ? cropObj.x : 0;
          const explicitY = cropObj?.y !== undefined ? cropObj.y : 0;
          const explicitW = cropObj?.width;
          const explicitH = cropObj?.height;
          if (
            !isValidCropCoord(explicitX) ||
            !isValidCropCoord(explicitY) ||
            !isValidCropSize(explicitW) ||
            !isValidCropSize(explicitH)
          ) {
            return {
              valid: false,
              errors: [
                `Transform node "${node.label}" has invalid explicit crop coordinates or dimensions.`,
              ],
              orderedNodeIds: [],
            };
          }
          cropX = explicitX;
          cropY = explicitY;
          cropW = explicitW;
          cropH = explicitH;
        }

        const normalizedAspect: CropAspectPreset =
          cropAspectPreset === '16:9' ||
          cropAspectPreset === '9:16' ||
          cropAspectPreset === '4:3' ||
          cropAspectPreset === '1:1'
            ? cropAspectPreset
            : 'free';

        config.transform = {
          rotate: rotateVal,
          flipHorizontal: flipH,
          flipVertical: flipV,
          crop: {
            enabled: cropEnabled,
            x: cropX,
            y: cropY,
            width: cropW,
            height: cropH,
            aspectPreset: normalizedAspect,
          },
        };
      }

      if (typeof params.resolution === 'string') {
        if (params.resolution === 'source') {
          config.video.resolution = 'original';
        } else if (params.resolution === '1440p') {
          config.video.resolution = 'custom';
          config.video.customWidth =
            typeof params.customWidth === 'number' ? params.customWidth : -2;
          config.video.customHeight =
            typeof params.customHeight === 'number' ? params.customHeight : 1440;
        } else if (params.resolution === '360p') {
          config.video.resolution = 'custom';
          config.video.customWidth =
            typeof params.customWidth === 'number' ? params.customWidth : -2;
          config.video.customHeight =
            typeof params.customHeight === 'number' ? params.customHeight : 360;
        } else {
          config.video.resolution = params.resolution as ResolutionPreset;
        }
      }
      if (typeof params.customWidth === 'number') {
        config.video.customWidth = params.customWidth;
      }
      if (typeof params.customHeight === 'number') {
        config.video.customHeight = params.customHeight;
      }
      if (typeof params.speedFactor === 'number') {
        config.video.speedFactor = params.speedFactor;
      }
      applyVideoEncodingParams(config, params);
    } else if (node.type === 'audio') {
      if (typeof params.codec === 'string' && params.codec.trim()) {
        config.audio.codec = normalizeAudioCodec(params.codec);
      }
      if (typeof params.streamIndex === 'number') {
        config.audio.streamIndex = params.streamIndex;
      }
      if (typeof params.bitrateKbps === 'number') {
        config.audio.bitrateKbps = params.bitrateKbps;
      }
      if (typeof params.volume === 'number' && Number.isFinite(params.volume)) {
        config.audio.volume = params.volume;
      } else if (
        typeof params.volumeDb === 'number' &&
        Number.isFinite(params.volumeDb) &&
        params.volumeDb !== 0
      ) {
        const linear = Math.pow(10, params.volumeDb / 20);
        config.audio.volume = Math.min(5, Math.max(0, Number(linear.toFixed(3))));
      }
      if (typeof params.fadeInSec === 'number') {
        config.audio.fadeInSec = params.fadeInSec;
      }
      if (typeof params.fadeOutSec === 'number') {
        config.audio.fadeOutSec = params.fadeOutSec;
      }
      if (typeof params.loudnorm === 'boolean') {
        config.audio.loudnorm = params.loudnorm;
      } else if (typeof params.normalizeLoudness === 'boolean') {
        config.audio.loudnorm = params.normalizeLoudness;
      }
      if (typeof params.speedFactor === 'number') {
        config.audio.speedFactor = params.speedFactor;
      }
    } else if (node.type === 'output') {
      if (typeof params.outputContainer === 'string') {
        config.outputContainer = params.outputContainer as OutputContainer;
      }
      if (typeof params.fastStart === 'boolean') {
        config.fastStart = params.fastStart;
      }
      if (typeof params.mapAllStreams === 'boolean') {
        config.mapAllStreams = params.mapAllStreams;
      }
      applyVideoEncodingParams(config, params);
      config.overwrite = params.overwrite === true;
    }
  }

  return {
    valid: true,
    errors: [],
    orderedNodeIds: validation.orderedNodeIds,
    config,
  };
}

/**
 * Built-in starter workflow templates for R15.
 */
export function createStarterWorkflows(): WorkflowDefinition[] {
  const now = '2026-12-07T00:00:00.000Z';
  const makeEdge = (id: string, sourceNodeId: string, targetNodeId: string): WorkflowEdge => ({
    id,
    sourceNodeId,
    targetNodeId,
  });

  return [
    {
      id: 'starter-web-1080p',
      name: 'Web H.264 1080p + Loudness',
      description: 'Scale to 1080p H.264, normalize audio loudness, and export faststart MP4.',
      schemaVersion: 1,
      createdAt: now,
      updatedAt: now,
      nodes: [
        { id: 'in', type: 'input', label: 'Source Media', position: { x: 40, y: 120 }, params: {} },
        {
          id: 'xf',
          type: 'transform',
          label: '1080p H.264',
          position: { x: 240, y: 120 },
          params: { videoCodec: 'libx264', resolution: '1080p', preset: 'medium', crf: 21 },
        },
        {
          id: 'au',
          type: 'audio',
          label: 'AAC + Loudnorm',
          position: { x: 440, y: 120 },
          params: { codec: 'aac', bitrateKbps: 192, loudnorm: true },
        },
        {
          id: 'out',
          type: 'output',
          label: 'MP4 Output (-n)',
          position: { x: 640, y: 120 },
          params: { outputContainer: 'mp4', fastStart: true, overwrite: false },
        },
      ],
      edges: [
        makeEdge('e1', 'in', 'xf'),
        makeEdge('e2', 'xf', 'au'),
        makeEdge('e3', 'au', 'out'),
      ],
    },
    {
      id: 'starter-trim-fade',
      name: 'Trim & Audio Fade MP4',
      description: 'Trim a clip with frame accuracy and apply smooth audio fade-in/out.',
      schemaVersion: 1,
      createdAt: now,
      updatedAt: now,
      nodes: [
        { id: 'in', type: 'input', label: 'Source Media', position: { x: 40, y: 120 }, params: {} },
        {
          id: 'tr',
          type: 'trim',
          label: 'Trim 0s–10s',
          position: { x: 220, y: 60 },
          params: { enabled: true, start: '00:00:00', end: '00:00:10', accurate: true },
        },
        {
          id: 'au',
          type: 'audio',
          label: 'Audio Fade',
          position: { x: 420, y: 120 },
          params: { codec: 'aac', bitrateKbps: 192, fadeInSec: 1, fadeOutSec: 1 },
        },
        {
          id: 'out',
          type: 'output',
          label: 'MP4 Output (-n)',
          position: { x: 620, y: 120 },
          params: { outputContainer: 'mp4', fastStart: true, overwrite: false },
        },
      ],
      edges: [
        makeEdge('e1', 'in', 'tr'),
        makeEdge('e2', 'tr', 'au'),
        makeEdge('e3', 'au', 'out'),
      ],
    },
  ];
}
