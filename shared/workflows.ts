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
      config.trim = {
        enabled: params.enabled !== false,
        start: typeof params.start === 'string' ? params.start : undefined,
        end: typeof params.end === 'string' ? params.end : undefined,
        accurate: params.accurate === true,
      };
    } else if (node.type === 'transform') {
      const hasRotate =
        params.rotate === 0 ||
        params.rotate === 90 ||
        params.rotate === 180 ||
        params.rotate === 270;
      const cropObj =
        params.crop && typeof params.crop === 'object'
          ? (params.crop as Record<string, unknown>)
          : null;
      const flipH = params.flipHorizontal === true;
      const flipV = params.flipVertical === true;
      const rotateVal: VideoRotation = hasRotate ? (params.rotate as VideoRotation) : 0;

      if (hasRotate || flipH || flipV || cropObj) {
        config.transform = {
          rotate: rotateVal,
          flipHorizontal: flipH,
          flipVertical: flipV,
          crop: {
            enabled: cropObj?.enabled === true,
            x: typeof cropObj?.x === 'number' ? cropObj.x : 0,
            y: typeof cropObj?.y === 'number' ? cropObj.y : 0,
            width: typeof cropObj?.width === 'number' ? cropObj.width : 640,
            height: typeof cropObj?.height === 'number' ? cropObj.height : 360,
            aspectPreset:
              typeof cropObj?.aspectPreset === 'string'
                ? (cropObj.aspectPreset as CropAspectPreset)
                : 'free',
          },
        };
      }

      if (typeof params.videoCodec === 'string') {
        config.video.codec = params.videoCodec as VideoCodecOption;
      }
      if (typeof params.resolution === 'string') {
        config.video.resolution = params.resolution as ResolutionPreset;
      }
      if (typeof params.customWidth === 'number') {
        config.video.customWidth = params.customWidth;
      }
      if (typeof params.customHeight === 'number') {
        config.video.customHeight = params.customHeight;
      }
      if (typeof params.preset === 'string') {
        config.video.preset = params.preset as EncodingPreset;
      }
      if (typeof params.crf === 'number') {
        config.video.crf = params.crf;
      }
      if (typeof params.speedFactor === 'number') {
        config.video.speedFactor = params.speedFactor;
      }
    } else if (node.type === 'audio') {
      if (typeof params.codec === 'string') {
        config.audio.codec = params.codec as AudioCodecOption;
      }
      if (typeof params.streamIndex === 'number') {
        config.audio.streamIndex = params.streamIndex;
      }
      if (typeof params.bitrateKbps === 'number') {
        config.audio.bitrateKbps = params.bitrateKbps;
      }
      if (typeof params.volume === 'number') {
        config.audio.volume = params.volume;
      }
      if (typeof params.fadeInSec === 'number') {
        config.audio.fadeInSec = params.fadeInSec;
      }
      if (typeof params.fadeOutSec === 'number') {
        config.audio.fadeOutSec = params.fadeOutSec;
      }
      if (typeof params.loudnorm === 'boolean') {
        config.audio.loudnorm = params.loudnorm;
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
