import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Download,
  FilePlus2,
  GitBranch,
  Layers,
  Link2,
  PlayCircle,
  Plus,
  Power,
  Save,
  Scissors,
  Sliders,
  Trash2,
  Unlink,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  AppSettings,
  AudioCodecOption,
  BuiltCommand,
  CropAspectPreset,
  EncodingPreset,
  MediaProbeResult,
  OperationConfig,
  OutputContainer,
  ResolutionPreset,
  SourceStreamMeta,
  VideoCodecOption,
  VideoRotation,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeType,
} from '../../shared/types';
import {
  compileWorkflowToConfig,
  createStarterWorkflows,
  validateWorkflowGraph,
} from '../../shared/workflows';
import { WatchFoldersPanel } from './WatchFoldersPanel';

interface WorkflowEditorProps {
  savedWorkflows: WorkflowDefinition[];
  probeResult: MediaProbeResult | null;
  settings: AppSettings;
  inputPath: string;
  outputDir: string;
  onBrowseInput: () => void;
  onSaveWorkflow: (workflow: WorkflowDefinition) => Promise<WorkflowDefinition>;
  onDeleteWorkflow: (workflowId: string) => Promise<boolean>;
  onExportWorkflow: (
    workflow: WorkflowDefinition
  ) => Promise<{ canceled?: boolean; filePath?: string } | boolean | void>;
  onImportWorkflow: () => Promise<WorkflowDefinition | null>;
  onEnqueueWorkflow: (config: OperationConfig, label: string) => Promise<void>;
}

const NODE_WIDTH = 190;
const NODE_HEIGHT = 76;
const COLLAPSED_NODE_HEIGHT = 42;

type FilterNodeType = Exclude<WorkflowNodeType, 'input' | 'output'>;

const NODE_CATEGORY_THEME: Record<
  WorkflowNodeType,
  { accent: string; headerBg: string; pillBg: string }
> = {
  input: {
    accent: 'var(--accent-diamond, #20e7e5)',
    headerBg: 'color-mix(in srgb, var(--accent-diamond, #20e7e5) 14%, transparent)',
    pillBg: 'color-mix(in srgb, var(--accent-diamond, #20e7e5) 18%, transparent)',
  },
  trim: {
    accent: 'var(--waveform, #f7c94b)',
    headerBg: 'color-mix(in srgb, var(--waveform, #f7c94b) 14%, transparent)',
    pillBg: 'color-mix(in srgb, var(--waveform, #f7c94b) 18%, transparent)',
  },
  transform: {
    accent: 'color-mix(in srgb, var(--accent-diamond, #20e7e5) 55%, var(--text-primary, #f2f3fa))',
    headerBg: 'color-mix(in srgb, var(--accent-diamond, #20e7e5) 10%, transparent)',
    pillBg: 'color-mix(in srgb, var(--accent-diamond, #20e7e5) 14%, transparent)',
  },
  audio: {
    accent: 'var(--success, #55dc83)',
    headerBg: 'color-mix(in srgb, var(--success, #55dc83) 14%, transparent)',
    pillBg: 'color-mix(in srgb, var(--success, #55dc83) 18%, transparent)',
  },
  output: {
    accent: 'var(--playhead, #ff5c00)',
    headerBg: 'color-mix(in srgb, var(--playhead, #ff5c00) 14%, transparent)',
    pillBg: 'color-mix(in srgb, var(--playhead, #ff5c00) 18%, transparent)',
  },
};

function isFilterNodeType(type: WorkflowNodeType): type is FilterNodeType {
  return type === 'trim' || type === 'transform' || type === 'audio';
}

function buildDefaultNodeParams(type: FilterNodeType): Record<string, unknown> {
  if (type === 'trim') {
    return { start: '', end: '', duration: '', accurate: true };
  }
  if (type === 'transform') {
    return {
      resolution: '1080p',
      rotate: 0,
      crop: { enabled: false, aspectPreset: 'free' },
    };
  }
  return { codec: 'aac', bitrateKbps: 192, volume: 1, loudnorm: false };
}

function createUniqueId(prefix: string, existingIds: Set<string>, startIndex: number): string {
  let idx = startIndex;
  let candidate = `${prefix}-${idx}`;
  while (existingIds.has(candidate)) {
    idx += 1;
    candidate = `${prefix}-${idx}`;
  }
  return candidate;
}

function canConnectNodes(
  workflow: WorkflowDefinition,
  sourceId: string,
  targetId: string
): { valid: boolean; reason?: string } {
  if (!sourceId || !targetId) {
    return { valid: false, reason: 'Missing source or target node.' };
  }
  if (sourceId === targetId) {
    return { valid: false, reason: 'Cannot connect a node to itself.' };
  }
  const sourceNode = workflow.nodes.find((n) => n.id === sourceId);
  const targetNode = workflow.nodes.find((n) => n.id === targetId);
  if (!sourceNode || !targetNode) {
    return { valid: false, reason: 'Node not found.' };
  }
  if (sourceNode.type === 'output') {
    return { valid: false, reason: 'Output nodes have no outgoing port.' };
  }
  if (targetNode.type === 'input') {
    return { valid: false, reason: 'Input nodes cannot accept incoming wires.' };
  }
  if (workflow.edges.some((e) => e.sourceNodeId === sourceId && e.targetNodeId === targetId)) {
    return { valid: false, reason: 'Connection already exists.' };
  }
  // Cycle check: if sourceId is reachable from targetId, adding sourceId -> targetId creates a cycle.
  const visited = new Set<string>([targetId]);
  const queue = [targetId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === sourceId) {
      return { valid: false, reason: 'Connection would create a cycle.' };
    }
    for (const edge of workflow.edges) {
      if (edge.sourceNodeId === cur && !visited.has(edge.targetNodeId)) {
        visited.add(edge.targetNodeId);
        queue.push(edge.targetNodeId);
      }
    }
  }
  return { valid: true };
}

function makeEmptyWorkflow(): WorkflowDefinition {
  const now = new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 7);
  return {
    id: `workflow-${suffix}`,
    name: 'Untitled Workflow',
    description: 'Custom media processing pipeline',
    schemaVersion: 1,
    nodes: [
      { id: 'input-1', type: 'input', label: 'Source Input', position: { x: 40, y: 120 }, params: {} },
      {
        id: 'output-1',
        type: 'output',
        label: 'Output',
        position: { x: 480, y: 120 },
        params: {
          outputContainer: 'mp4',
          videoCodec: 'libx264',
          crf: 22,
          preset: 'medium',
          fastStart: true,
          outputSuffix: '_workflow',
        },
      },
    ],
    edges: [{ id: 'edge-1', sourceNodeId: 'input-1', targetNodeId: 'output-1' }],
    createdAt: now,
    updatedAt: now,
  };
}

function getNodeLabel(type: WorkflowNodeType): string {
  switch (type) {
    case 'input':
      return 'Source Input';
    case 'trim':
      return 'Trim';
    case 'transform':
      return 'Transform';
    case 'audio':
      return 'Audio';
    case 'output':
      return 'Output';
  }
}

function getNodeSummary(node: WorkflowNode): string {
  const p = node.params ?? {};
  switch (node.type) {
    case 'input':
      return 'Selected media source';
    case 'trim': {
      const start = String(p.start ?? p.startTime ?? '').trim();
      const end = String(p.end ?? p.endTime ?? '').trim();
      const duration = String(p.duration ?? '').trim();
      return start || end || duration
        ? `${start || '0:00'} -> ${end || (duration ? `+${duration}` : 'end')}`
        : 'Full duration';
    }
    case 'transform': {
      const parts: string[] = [];
      if (p.resolution && p.resolution !== 'original' && p.resolution !== 'source') {
        parts.push(String(p.resolution));
      }
      const rot = p.rotate ?? p.rotation;
      if (rot && rot !== 0) parts.push(`${rot}deg`);
      const cropObj =
        p.crop && typeof p.crop === 'object'
          ? (p.crop as { enabled?: boolean; aspectPreset?: string })
          : null;
      if (cropObj?.enabled) {
        parts.push(
          cropObj.aspectPreset && cropObj.aspectPreset !== 'free'
            ? cropObj.aspectPreset
            : 'crop'
        );
      } else if (p.aspectCrop && p.aspectCrop !== 'none') {
        parts.push(String(p.aspectCrop));
      }
      return parts.length > 0 ? parts.join(' • ') : 'No transform';
    }
    case 'audio': {
      const rawCodec = p.codec ? String(p.codec) : 'aac';
      const codec = rawCodec === 'mp3' ? 'libmp3lame' : rawCodec;
      const norm = p.loudnorm ?? p.normalizeLoudness ? ' • EBU R128' : '';
      return `${codec}${norm}`;
    }
    case 'output': {
      const container = p.outputContainer ? String(p.outputContainer) : 'mp4';
      const rawVcodec = p.videoCodec ? String(p.videoCodec) : 'libx264';
      const vcodec = rawVcodec === 'libsvtav1' ? 'libaom-av1' : rawVcodec;
      return `.${container} (${vcodec})`;
    }
  }
}

function extractMetaFromProbe(probe: MediaProbeResult | null): SourceStreamMeta | undefined {
  if (!probe) return undefined;
  const primaryVideo = probe.videoStreams[0];
  return {
    videoCodec: primaryVideo?.codecName,
    audioCodec: probe.audioStreams[0]?.codecName,
    subtitleCodecs: probe.subtitleStreams
      .map((s) => s.codecName)
      .filter((c): c is string => Boolean(c)),
    durationSec: probe.format.durationSec,
    sizeBytes: probe.format.sizeBytes || probe.fileSizeBytes,
    width: primaryVideo?.width,
    height: primaryVideo?.height,
  };
}

function deriveBaseName(inputPath: string): string {
  const file = inputPath.split(/[\\/]/).pop() || 'sample';
  const dot = file.lastIndexOf('.');
  return dot > 0 ? file.slice(0, dot) : file;
}

export function WorkflowEditor({
  savedWorkflows,
  probeResult,
  settings,
  inputPath,
  outputDir,
  onBrowseInput,
  onSaveWorkflow,
  onDeleteWorkflow,
  onExportWorkflow,
  onImportWorkflow,
  onEnqueueWorkflow,
}: WorkflowEditorProps) {
  const starterWorkflows = useMemo(() => createStarterWorkflows(), []);
  const [workflow, setWorkflow] = useState<WorkflowDefinition>(() => starterWorkflows[0]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    () => starterWorkflows[0]?.nodes[0]?.id ?? 'input-1'
  );
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [connectTargetPick, setConnectTargetPick] = useState<string>('');
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [insertMenuEdgeId, setInsertMenuEdgeId] = useState<string | null>(null);
  const [builtCommand, setBuiltCommand] = useState<BuiltCommand | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const dragRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const validation = useMemo(() => validateWorkflowGraph(workflow), [workflow]);

  const effectiveInputPath = inputPath || 'sample.mp4';
  const effectiveOutputDir = outputDir || settings.defaultOutputDir || '';
  const outputNode = workflow.nodes.find((n) => n.type === 'output');
  const outputSuffix =
    typeof outputNode?.params?.outputSuffix === 'string' && outputNode.params.outputSuffix.trim()
      ? outputNode.params.outputSuffix.trim()
      : '_workflow';

  const compiled = useMemo(() => {
    return compileWorkflowToConfig(workflow, {
      inputPath: effectiveInputPath,
      outputDir: effectiveOutputDir,
      outputFileName: `${deriveBaseName(effectiveInputPath)}${outputSuffix}`,
      sourceMeta: extractMetaFromProbe(probeResult),
    });
  }, [workflow, effectiveInputPath, effectiveOutputDir, outputSuffix, probeResult]);

  useEffect(() => {
    let active = true;
    if (!compiled.valid || !compiled.config) {
      setBuiltCommand(null);
      return;
    }
    window.mediaforge
      .buildCommand(compiled.config, {
        shellSyntax: settings.shellSyntax,
        existingFilesCheck: false,
      })
      .then((res) => {
        if (active) setBuiltCommand(res);
      })
      .catch(() => {
        if (active) setBuiltCommand(null);
      });
    return () => {
      active = false;
    };
  }, [compiled, settings.shellSyntax]);

  const selectedNode = useMemo(
    () => workflow.nodes.find((n) => n.id === selectedNodeId) ?? workflow.nodes[0] ?? null,
    [workflow.nodes, selectedNodeId]
  );

  const isSavedWorkflow = useMemo(
    () => savedWorkflows.some((w) => w.id === workflow.id),
    [savedWorkflows, workflow.id]
  );

  const loadWorkflowIntoEditor = useCallback((next: WorkflowDefinition) => {
    const cloned = structuredClone(next);
    setWorkflow(cloned);
    setSelectedNodeId(cloned.nodes[0]?.id ?? '');
    setConnectSourceId(null);
    setStatusMessage(null);
    setErrorMessage(null);
  }, []);

  const handleLoadStarter = useCallback(
    (starter: WorkflowDefinition) => {
      const copy = structuredClone(starter);
      copy.id = `${starter.id}-${Math.random().toString(36).slice(2, 6)}`;
      loadWorkflowIntoEditor(copy);
    },
    [loadWorkflowIntoEditor]
  );

  const updateNodeParams = useCallback(
    (nodeId: string, patch: Record<string, unknown>) => {
      setWorkflow((prev) => ({
        ...prev,
        nodes: prev.nodes.map((node) =>
          node.id === nodeId
            ? { ...node, params: { ...(node.params ?? {}), ...patch } }
            : node
        ),
      }));
    },
    []
  );

  const handleAddNode = useCallback(
    (type: FilterNodeType) => {
      const existingIds = new Set(workflow.nodes.map((n) => n.id));
      const id = createUniqueId(type, existingIds, workflow.nodes.length + 1);
      const x = 180 + ((workflow.nodes.length - 1) % 4) * 110;
      const y = 70 + ((workflow.nodes.length - 1) % 3) * 95;
      const newNode: WorkflowNode = {
        id,
        type,
        label: getNodeLabel(type),
        position: { x, y },
        params: buildDefaultNodeParams(type),
      };
      setWorkflow((prev) => ({
        ...prev,
        nodes: [...prev.nodes, newNode],
      }));
      setSelectedNodeId(id);
      setStatusMessage(null);
      setErrorMessage(null);
    },
    [workflow.nodes]
  );

  const handleToggleNodeBypass = useCallback((nodeId: string) => {
    setWorkflow((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) => {
        if (node.id !== nodeId || !isFilterNodeType(node.type)) {
          return node;
        }
        return { ...node, bypass: !node.bypass };
      }),
    }));
  }, []);

  const handleToggleNodeCollapse = useCallback((nodeId: string) => {
    setWorkflow((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) =>
        node.id === nodeId ? { ...node, collapsed: !node.collapsed } : node
      ),
    }));
  }, []);

  const handleInsertNodeOnEdge = useCallback(
    (edgeId: string, type: FilterNodeType) => {
      const targetEdge = workflow.edges.find((e) => e.id === edgeId);
      if (!targetEdge) return;
      const src = workflow.nodes.find((n) => n.id === targetEdge.sourceNodeId);
      const dst = workflow.nodes.find((n) => n.id === targetEdge.targetNodeId);
      if (!src || !dst) return;

      const existingNodeIds = new Set(workflow.nodes.map((n) => n.id));
      const newNodeId = createUniqueId(type, existingNodeIds, workflow.nodes.length + 1);
      const newNode: WorkflowNode = {
        id: newNodeId,
        type,
        label: getNodeLabel(type),
        position: {
          x: Math.max(12, Math.min(720, Math.round((src.position.x + dst.position.x) / 2))),
          y: Math.max(12, Math.min(340, Math.round((src.position.y + dst.position.y) / 2))),
        },
        params: buildDefaultNodeParams(type),
      };

      const existingEdgeIds = new Set(
        workflow.edges.filter((e) => e.id !== edgeId).map((e) => e.id)
      );
      const edgeId1 = createUniqueId('edge', existingEdgeIds, workflow.edges.length + 1);
      existingEdgeIds.add(edgeId1);
      const edgeId2 = createUniqueId('edge', existingEdgeIds, workflow.edges.length + 2);

      setWorkflow((prev) => ({
        ...prev,
        nodes: [...prev.nodes, newNode],
        edges: [
          ...prev.edges.filter((e) => e.id !== edgeId),
          { id: edgeId1, sourceNodeId: targetEdge.sourceNodeId, targetNodeId: newNodeId },
          { id: edgeId2, sourceNodeId: newNodeId, targetNodeId: targetEdge.targetNodeId },
        ],
      }));
      setSelectedNodeId(newNodeId);
      setInsertMenuEdgeId(null);
      setHoveredEdgeId(null);
      setStatusMessage(`Inserted ${getNodeLabel(type)} between ${src.id} and ${dst.id}.`);
      setErrorMessage(null);
    },
    [workflow.edges, workflow.nodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      const target = workflow.nodes.find((n) => n.id === nodeId);
      if (!target || target.type === 'input' || target.type === 'output') {
        return;
      }
      setWorkflow((prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== nodeId),
        edges: prev.edges.filter(
          (e) => e.sourceNodeId !== nodeId && e.targetNodeId !== nodeId
        ),
      }));
      if (selectedNodeId === nodeId) {
        setSelectedNodeId(workflow.nodes[0]?.id ?? '');
      }
      if (connectSourceId === nodeId) {
        setConnectSourceId(null);
      }
    },
    [workflow.nodes, selectedNodeId, connectSourceId]
  );

  const handleConnectNodes = useCallback(
    (sourceId: string, targetId: string) => {
      const check = canConnectNodes(workflow, sourceId, targetId);
      if (!check.valid) {
        setConnectSourceId(null);
        setHoveredTargetId(null);
        if (check.reason) {
          setErrorMessage(check.reason);
        }
        return;
      }
      const existingEdgeIds = new Set(workflow.edges.map((e) => e.id));
      const edgeId = createUniqueId('edge', existingEdgeIds, workflow.edges.length + 1);
      const nextEdge: WorkflowEdge = {
        id: edgeId,
        sourceNodeId: sourceId,
        targetNodeId: targetId,
      };
      setWorkflow((prev) => ({
        ...prev,
        edges: [...prev.edges, nextEdge],
      }));
      setConnectSourceId(null);
      setHoveredTargetId(null);
      setConnectTargetPick('');
      setErrorMessage(null);
    },
    [workflow]
  );

  const handleDeleteEdge = useCallback((edgeId: string) => {
    setWorkflow((prev) => ({
      ...prev,
      edges: prev.edges.filter((e) => e.id !== edgeId),
    }));
  }, []);

  const handleNodePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    node: WorkflowNode
  ) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setSelectedNodeId(node.id);
    dragRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.position.x,
      origY: node.position.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleNodePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    const nextX = Math.max(12, Math.min(720, Math.round(drag.origX + dx)));
    const nextY = Math.max(12, Math.min(340, Math.round(drag.origY + dy)));
    setWorkflow((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) =>
        n.id === drag.nodeId ? { ...n, position: { x: nextX, y: nextY } } : n
      ),
    }));
  };

  const handleNodePointerUp = () => {
    dragRef.current = null;
  };

  const handleNodeKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    node: WorkflowNode
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (connectSourceId && connectSourceId !== node.id) {
        handleConnectNodes(connectSourceId, node.id);
      } else {
        setSelectedNodeId(node.id);
      }
      return;
    }
    const step = e.shiftKey ? 40 : 20;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else return;

    e.preventDefault();
    setWorkflow((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) =>
        n.id === node.id
          ? {
              ...n,
              position: {
                x: Math.max(12, Math.min(720, n.position.x + dx)),
                y: Math.max(12, Math.min(340, n.position.y + dy)),
              },
            }
          : n
      ),
    }));
  };

  const handleSave = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!validation.valid) {
      setErrorMessage(validation.errors[0] || 'Fix workflow graph errors before saving.');
      return;
    }
    setIsBusy(true);
    try {
      const saved = await onSaveWorkflow(workflow);
      setWorkflow(saved);
      setStatusMessage(`Saved workflow "${saved.name}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save workflow.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!isSavedWorkflow) return;
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const removed = await onDeleteWorkflow(workflow.id);
      if (removed) {
        setStatusMessage(`Deleted workflow "${workflow.name}".`);
        loadWorkflowIntoEditor(starterWorkflows[0]);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete workflow.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleImport = async () => {
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const imported = await onImportWorkflow();
      if (imported) {
        loadWorkflowIntoEditor(imported);
        setStatusMessage(`Imported workflow "${imported.name}".`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import workflow.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleExport = async () => {
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await onExportWorkflow(workflow);
      if (
        result === false ||
        (result !== null && typeof result === 'object' && result.canceled)
      ) {
        return;
      }
      setStatusMessage(`Exported "${workflow.name}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to export workflow.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleEnqueue = async () => {
    if (!inputPath) {
      setErrorMessage('Select a media file first before enqueuing this workflow.');
      return;
    }
    if (!compiled.valid || !compiled.config) {
      setErrorMessage(compiled.errors[0] || 'Workflow is not valid for compilation.');
      return;
    }
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await onEnqueueWorkflow(compiled.config, workflow.name);
      setStatusMessage(`Enqueued "${workflow.name}" for ${deriveBaseName(inputPath)}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to enqueue workflow.');
    } finally {
      setIsBusy(false);
    }
  };

  const nodeMap = useMemo(() => {
    const map = new Map<string, WorkflowNode>();
    for (const node of workflow.nodes) {
      map.set(node.id, node);
    }
    return map;
  }, [workflow.nodes]);

  const selectedIncoming = useMemo(
    () =>
      selectedNode
        ? workflow.edges.filter((e) => e.targetNodeId === selectedNode.id)
        : [],
    [workflow.edges, selectedNode]
  );

  const selectedOutgoing = useMemo(
    () =>
      selectedNode
        ? workflow.edges.filter((e) => e.sourceNodeId === selectedNode.id)
        : [],
    [workflow.edges, selectedNode]
  );

  const hoveredConnectCheck = useMemo(() => {
    if (!connectSourceId || !hoveredTargetId || hoveredTargetId === connectSourceId) {
      return null;
    }
    return canConnectNodes(workflow, connectSourceId, hoveredTargetId);
  }, [workflow, connectSourceId, hoveredTargetId]);

  return (
    <div className="workflow-workspace" data-testid="workflow-editor">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Visual Workflow Editor</h1>
          <p className="workspace-subtitle">
            Build reusable FFmpeg DAG pipelines with live validation and -n overwrite protection.
          </p>
        </div>
        <div className="workspace-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => loadWorkflowIntoEditor(makeEmptyWorkflow())}
            disabled={isBusy}
            data-testid="workflow-new-btn"
          >
            <FilePlus2 size={14} />
            New
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => void handleSave()}
            disabled={isBusy || !validation.valid}
            data-testid="workflow-save-btn"
          >
            <Save size={14} />
            Save
          </button>
          {isSavedWorkflow && (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => void handleDelete()}
              disabled={isBusy}
              data-testid="workflow-delete-btn"
            >
              <Trash2 size={14} />
              Delete
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void handleImport()}
            disabled={isBusy}
            data-testid="workflow-import-btn"
          >
            <Upload size={14} />
            Import JSON
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void handleExport()}
            disabled={isBusy || !validation.valid}
            data-testid="workflow-export-btn"
          >
            <Download size={14} />
            Export JSON
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="workflow-banner workflow-banner-error" role="alert">
          {errorMessage}
        </div>
      )}
      {statusMessage && (
        <div className="workflow-banner workflow-banner-success" role="status">
          {statusMessage}
        </div>
      )}

      <div className="workflow-layout">
        {/* Left column: Starter & Saved Workflows */}
        <aside className="card workflow-library-pane" aria-label="Workflow Templates and Saved">
          <div className="workflow-meta-fields">
            <label className="form-label" htmlFor="workflow-name-input">
              Workflow Name
            </label>
            <input
              id="workflow-name-input"
              type="text"
              className="form-input"
              value={workflow.name}
              maxLength={80}
              onChange={(e) =>
                setWorkflow((prev) => ({ ...prev, name: e.target.value }))
              }
              data-testid="workflow-name-input"
            />
            <label className="form-label" htmlFor="workflow-desc-input">
              Description
            </label>
            <input
              id="workflow-desc-input"
              type="text"
              className="form-input"
              value={workflow.description}
              maxLength={500}
              onChange={(e) =>
                setWorkflow((prev) => ({ ...prev, description: e.target.value }))
              }
            />
          </div>

          <div className="workflow-list-section">
            <div className="workflow-list-heading">
              <GitBranch size={13} />
              Starter Workflows
            </div>
            <div className="workflow-list-items">
              {starterWorkflows.map((starter) => (
                <button
                  key={starter.id}
                  type="button"
                  className="workflow-list-item"
                  onClick={() => handleLoadStarter(starter)}
                  data-testid={`workflow-starter-${starter.id}`}
                >
                  <span className="workflow-list-item-name">{starter.name}</span>
                  <span className="workflow-list-item-meta">
                    {starter.nodes.length} nodes
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="workflow-list-section">
            <div className="workflow-list-heading">
              <Layers size={13} />
              Saved Workflows ({savedWorkflows.length})
            </div>
            <div className="workflow-list-items" data-testid="saved-workflows-list">
              {savedWorkflows.length === 0 ? (
                <p className="workflow-empty-hint">
                  No saved workflows yet. Click Save to store this pipeline.
                </p>
              ) : (
                savedWorkflows.map((saved) => (
                  <button
                    key={saved.id}
                    type="button"
                    className={`workflow-list-item ${saved.id === workflow.id ? 'active' : ''}`}
                    onClick={() => loadWorkflowIntoEditor(saved)}
                    data-testid={`workflow-saved-${saved.id}`}
                  >
                    <span className="workflow-list-item-name">{saved.name}</span>
                    <span className="workflow-list-item-meta">
                      {saved.nodes.length} nodes
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* Center: Interactive Node Canvas */}
        <section className="card workflow-canvas-pane">
          <div className="workflow-canvas-toolbar">
            <div className="workflow-add-nodes">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleAddNode('trim')}
                data-testid="add-node-trim"
              >
                <Plus size={13} />
                <Scissors size={13} />
                Trim
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleAddNode('transform')}
                data-testid="add-node-transform"
              >
                <Plus size={13} />
                <Sliders size={13} />
                Transform
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleAddNode('audio')}
                data-testid="add-node-audio"
              >
                <Plus size={13} />
                <Volume2 size={13} />
                Audio
              </button>
            </div>
            <div className="workflow-canvas-hint">
              {connectSourceId
                ? hoveredConnectCheck
                  ? hoveredConnectCheck.valid
                    ? `Compatible target "${hoveredTargetId}" — click to connect`
                    : `Incompatible: ${hoveredConnectCheck.reason}`
                  : `Click a target node to connect from "${connectSourceId}" (or Esc to cancel)`
                : 'Drag nodes, hover a wire to insert (+), or use Arrow keys'}
            </div>
          </div>

          <div
            className="workflow-canvas"
            data-testid="workflow-canvas"
            style={{
              backgroundColor: 'var(--bg-app, #121417)',
              backgroundImage:
                'linear-gradient(to right, var(--grid-line, rgba(255, 255, 255, 0.03)) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line, rgba(255, 255, 255, 0.03)) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
              borderRadius: 0,
              border: '2px solid var(--bevel-dark, #0b0c0e)',
              boxShadow: 'inset 2px 2px 0 var(--shadow-color, #090a0d)',
            }}
            onClick={() => {
              if (insertMenuEdgeId) setInsertMenuEdgeId(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (connectSourceId) {
                  setConnectSourceId(null);
                  setHoveredTargetId(null);
                }
                if (insertMenuEdgeId) {
                  setInsertMenuEdgeId(null);
                }
              }
            }}
          >
            <svg
              className="workflow-svg-edges"
              data-testid="workflow-svg-edges"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="workflow-arrow"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="var(--accent-light, #68e7f4)" />
                </marker>
                <marker
                  id="workflow-arrow-valid"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="var(--success, #55dc83)" />
                </marker>
                <marker
                  id="workflow-arrow-invalid"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="var(--playhead, #ff5c00)" />
                </marker>
              </defs>
              {workflow.edges.map((edge) => {
                const src = nodeMap.get(edge.sourceNodeId);
                const dst = nodeMap.get(edge.targetNodeId);
                if (!src || !dst) return null;
                const x1 = src.position.x + NODE_WIDTH;
                const y1 =
                  src.position.y +
                  (src.collapsed ? COLLAPSED_NODE_HEIGHT / 2 : NODE_HEIGHT / 2);
                const x2 = dst.position.x;
                const y2 =
                  dst.position.y +
                  (dst.collapsed ? COLLAPSED_NODE_HEIGHT / 2 : NODE_HEIGHT / 2);
                const dx = Math.max(40, Math.abs(x2 - x1) * 0.45);
                const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                const isEdgeActive =
                  hoveredEdgeId === edge.id || insertMenuEdgeId === edge.id;
                return (
                  <g
                    key={edge.id}
                    onMouseEnter={() => setHoveredEdgeId(edge.id)}
                    onMouseLeave={() =>
                      setHoveredEdgeId((curr) => (curr === edge.id ? null : curr))
                    }
                  >
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={16}
                      style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                    />
                    <path
                      d={d}
                      className="workflow-edge-path"
                      style={
                        isEdgeActive
                          ? { stroke: 'var(--accent-diamond, #20e7e5)', strokeWidth: 3 }
                          : { stroke: 'var(--accent-light, #68e7f4)' }
                      }
                      markerEnd="url(#workflow-arrow)"
                    />
                  </g>
                );
              })}
              {connectSourceId &&
                hoveredTargetId &&
                hoveredTargetId !== connectSourceId &&
                (() => {
                  const src = nodeMap.get(connectSourceId);
                  const dst = nodeMap.get(hoveredTargetId);
                  if (!src || !dst) return null;
                  const x1 = src.position.x + NODE_WIDTH;
                  const y1 =
                    src.position.y +
                    (src.collapsed ? COLLAPSED_NODE_HEIGHT / 2 : NODE_HEIGHT / 2);
                  const x2 = dst.position.x;
                  const y2 =
                    dst.position.y +
                    (dst.collapsed ? COLLAPSED_NODE_HEIGHT / 2 : NODE_HEIGHT / 2);
                  const dx = Math.max(40, Math.abs(x2 - x1) * 0.45);
                  const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                  const valid = hoveredConnectCheck?.valid ?? false;
                  return (
                    <path
                      d={d}
                      fill="none"
                      stroke={valid ? 'var(--success, #55dc83)' : 'var(--playhead, #ff5c00)'}
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      markerEnd={
                        valid
                          ? 'url(#workflow-arrow-valid)'
                          : 'url(#workflow-arrow-invalid)'
                      }
                    />
                  );
                })()}
            </svg>

            {/* Inline + badge on SVG edge hover to insert a filter node without manual rewiring */}
            {workflow.edges.map((edge) => {
              if (hoveredEdgeId !== edge.id && insertMenuEdgeId !== edge.id) {
                return null;
              }
              const src = nodeMap.get(edge.sourceNodeId);
              const dst = nodeMap.get(edge.targetNodeId);
              if (!src || !dst) return null;
              const x1 = src.position.x + NODE_WIDTH;
              const y1 =
                src.position.y +
                (src.collapsed ? COLLAPSED_NODE_HEIGHT / 2 : NODE_HEIGHT / 2);
              const x2 = dst.position.x;
              const y2 =
                dst.position.y +
                (dst.collapsed ? COLLAPSED_NODE_HEIGHT / 2 : NODE_HEIGHT / 2);
              const midX = Math.round((x1 + x2) / 2);
              const midY = Math.round((y1 + y2) / 2);
              const menuOpen = insertMenuEdgeId === edge.id;

              return (
                <div
                  key={`edge-insert-${edge.id}`}
                  style={{
                    position: 'absolute',
                    left: midX - 12,
                    top: midY - 12,
                    zIndex: 5,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                  }}
                  onMouseEnter={() => setHoveredEdgeId(edge.id)}
                  onMouseLeave={() =>
                    setHoveredEdgeId((curr) => (curr === edge.id ? null : curr))
                  }
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    aria-label={`Insert filter node on edge ${edge.id}`}
                    title="Insert filter node"
                    data-testid={`workflow-edge-insert-${edge.id}`}
                    onClick={() =>
                      setInsertMenuEdgeId((curr) => (curr === edge.id ? null : edge.id))
                    }
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 0,
                      borderTop: `2px solid ${menuOpen ? 'var(--accent-bevel-light, #63c74d)' : 'var(--bevel-light, #4b525e)'}`,
                      borderLeft: `2px solid ${menuOpen ? 'var(--accent-bevel-light, #63c74d)' : 'var(--bevel-light, #4b525e)'}`,
                      borderRight: `2px solid ${menuOpen ? 'var(--accent-bevel-dark, #255617)' : 'var(--bevel-dark, #0b0c0e)'}`,
                      borderBottom: `2px solid ${menuOpen ? 'var(--accent-bevel-dark, #255617)' : 'var(--bevel-dark, #0b0c0e)'}`,
                      backgroundColor: menuOpen ? 'var(--accent, #3c8527)' : 'var(--bg-elevated, #282c34)',
                      color: menuOpen ? '#ffffff' : 'var(--accent-diamond, #20e7e5)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '2px 2px 0 var(--shadow-color, #090a0d)',
                    }}
                  >
                    <Plus size={13} />
                  </button>
                  {menuOpen && (
                    <div
                      role="menu"
                      aria-label="Insert node type"
                      data-testid={`workflow-edge-insert-menu-${edge.id}`}
                      style={{
                        display: 'flex',
                        gap: 4,
                        padding: '4px 6px',
                        borderRadius: 0,
                        borderTop: '2px solid var(--bevel-light, #4b525e)',
                        borderLeft: '2px solid var(--bevel-light, #4b525e)',
                        borderRight: '2px solid var(--bevel-dark, #0b0c0e)',
                        borderBottom: '2px solid var(--bevel-dark, #0b0c0e)',
                        backgroundColor: 'var(--bg-surface, #1c1f24)',
                        boxShadow: '4px 4px 0 var(--shadow-color, #090a0d)',
                      }}
                    >
                      {(['trim', 'transform', 'audio'] as FilterNodeType[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          role="menuitem"
                          className="btn btn-sm"
                          data-testid={`workflow-edge-insert-${edge.id}-${t}`}
                          onClick={() => handleInsertNodeOnEdge(edge.id, t)}
                          style={{
                            padding: '2px 6px',
                            fontSize: 11,
                            borderRadius: 0,
                            borderColor: NODE_CATEGORY_THEME[t].accent,
                          }}
                        >
                          {getNodeLabel(t)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {workflow.nodes.map((node) => {
              const isSelected = selectedNode?.id === node.id;
              const isConnectSource = connectSourceId === node.id;
              const isFilter = isFilterNodeType(node.type);
              const isBypassed = isFilter && Boolean(node.bypass);
              const isCollapsed = Boolean(node.collapsed);
              const theme = NODE_CATEGORY_THEME[node.type];
              const isHoverTarget =
                Boolean(connectSourceId) &&
                connectSourceId !== node.id &&
                hoveredTargetId === node.id;
              const hoverValid = isHoverTarget ? (hoveredConnectCheck?.valid ?? false) : null;

              const portBorderColor =
                hoverValid === true
                  ? 'var(--success, #55dc83)'
                  : hoverValid === false
                    ? 'var(--playhead, #ff5c00)'
                    : undefined;

              const nodeShadow =
                hoverValid === true
                  ? '0 0 0 2px var(--success, #55dc83), 4px 4px 0 var(--shadow-color, #090a0d)'
                  : hoverValid === false
                    ? '0 0 0 2px var(--playhead, #ff5c00), 4px 4px 0 var(--shadow-color, #090a0d)'
                    : isConnectSource
                      ? '0 0 0 2px var(--waveform, #f7c94b), 4px 4px 0 var(--shadow-color, #090a0d)'
                      : isSelected
                        ? '0 0 0 2px var(--accent-diamond, #20e7e5), 4px 4px 0 var(--shadow-color, #090a0d)'
                        : isBypassed
                          ? '2px 2px 0 var(--shadow-color, #090a0d)'
                          : '4px 4px 0 var(--shadow-color, #090a0d)';

              return (
                <div
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${getNodeLabel(node.type)} node ${node.id}${isBypassed ? ' (bypassed)' : ''}`}
                  className={`workflow-node-card workflow-node-${node.type} ${
                    isSelected ? 'selected' : ''
                  } ${isConnectSource ? 'connect-source' : ''}`}
                  style={{
                    left: node.position.x,
                    top: node.position.y,
                    minHeight: isCollapsed ? COLLAPSED_NODE_HEIGHT : NODE_HEIGHT,
                    borderRadius: 0,
                    borderTop: `2px solid ${portBorderColor ?? (isSelected ? 'var(--accent-diamond, #20e7e5)' : 'var(--bevel-light, #4b525e)')}`,
                    borderRight: `2px solid ${portBorderColor ?? 'var(--bevel-dark, #0b0c0e)'}`,
                    borderBottom: `2px solid ${portBorderColor ?? 'var(--bevel-dark, #0b0c0e)'}`,
                    borderLeft: `4px solid ${portBorderColor ?? theme.accent}`,
                    borderStyle: isBypassed ? 'dashed' : undefined,
                    opacity: isBypassed ? 0.65 : 1,
                    boxShadow: nodeShadow,
                  }}
                  data-testid={`workflow-node-${node.id}`}
                  data-port-valid={hoverValid === null ? undefined : String(hoverValid)}
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  onPointerMove={handleNodePointerMove}
                  onPointerUp={handleNodePointerUp}
                  onMouseEnter={() => {
                    if (connectSourceId && connectSourceId !== node.id) {
                      setHoveredTargetId(node.id);
                    }
                  }}
                  onMouseLeave={() => {
                    if (hoveredTargetId === node.id) {
                      setHoveredTargetId(null);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (connectSourceId && connectSourceId !== node.id) {
                      handleConnectNodes(connectSourceId, node.id);
                    } else {
                      setSelectedNodeId(node.id);
                    }
                  }}
                  onKeyDown={(e) => handleNodeKeyDown(e, node)}
                >
                  {node.type !== 'input' && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: -7,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: 10,
                        height: 10,
                        borderRadius: 0,
                        backgroundColor: portBorderColor ?? theme.accent,
                        border: '2px solid var(--bevel-dark, #0b0c0e)',
                      }}
                    />
                  )}
                  {node.type !== 'output' && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        right: -6,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: 10,
                        height: 10,
                        borderRadius: 0,
                        backgroundColor: isConnectSource ? 'var(--waveform, #f7c94b)' : theme.accent,
                        border: '2px solid var(--bevel-dark, #0b0c0e)',
                      }}
                    />
                  )}

                  <div
                    className="workflow-node-header"
                    style={{
                      backgroundColor: theme.headerBg,
                      borderRadius: 0,
                      padding: '3px 6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span
                        className="badge"
                        style={{
                          backgroundColor: theme.pillBg,
                          color: theme.accent,
                          border: `1px solid ${theme.accent}`,
                          borderRadius: 0,
                          fontSize: 10,
                          padding: '1px 5px',
                        }}
                      >
                        {node.type}
                      </span>
                      {isBypassed && (
                        <span
                          className="badge"
                          data-testid={`workflow-node-bypassed-badge-${node.id}`}
                          style={{
                            borderRadius: 0,
                            fontSize: 9,
                            padding: '1px 4px',
                            backgroundColor: 'color-mix(in srgb, var(--waveform, #f7c94b) 18%, transparent)',
                            color: 'var(--waveform, #f7c94b)',
                            border: '1px solid var(--waveform, #f7c94b)',
                          }}
                        >
                          BYPASS
                        </span>
                      )}
                    </div>
                    <div className="workflow-node-actions">
                      {isFilter && (
                        <button
                          type="button"
                          className="workflow-node-icon-btn"
                          title={isBypassed ? 'Resume filter node' : 'Bypass filter node'}
                          aria-label={`Bypass ${node.id}`}
                          aria-pressed={isBypassed}
                          data-testid={`workflow-node-bypass-${node.id}`}
                          style={
                            isBypassed
                              ? { borderColor: 'var(--waveform, #f7c94b)', color: 'var(--waveform, #f7c94b)' }
                              : undefined
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleNodeBypass(node.id);
                          }}
                        >
                          <Power size={11} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="workflow-node-icon-btn"
                        title={isCollapsed ? 'Expand node' : 'Collapse to titlebar'}
                        aria-label={isCollapsed ? `Expand ${node.id}` : `Collapse ${node.id}`}
                        aria-expanded={!isCollapsed}
                        data-testid={`workflow-node-collapse-${node.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleNodeCollapse(node.id);
                        }}
                      >
                        {isCollapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
                      </button>
                      {node.type !== 'output' && (
                        <button
                          type="button"
                          className="workflow-node-icon-btn"
                          title="Connect from this node"
                          aria-label={`Connect from ${node.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setHoveredTargetId(null);
                            setConnectSourceId((curr) =>
                              curr === node.id ? null : node.id
                            );
                          }}
                        >
                          <Link2 size={12} />
                        </button>
                      )}
                      {isFilter && (
                        <button
                          type="button"
                          className="workflow-node-icon-btn danger"
                          title="Delete node"
                          aria-label={`Delete ${node.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteNode(node.id);
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                  {!isCollapsed && (
                    <>
                      <div className="workflow-node-title">{getNodeLabel(node.type)}</div>
                      <div className="workflow-node-summary">
                        {isBypassed ? 'Bypassed (skipped)' : getNodeSummary(node)}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Validation + Live Compiled Command Preview */}
          <div className="workflow-validation-bar">
            {validation.valid ? (
              <span className="badge badge-success" data-testid="workflow-dag-valid">
                Valid DAG ({validation.orderedNodeIds.length} nodes)
              </span>
            ) : (
              <span className="badge badge-danger" data-testid="workflow-dag-invalid">
                Invalid DAG: {validation.errors[0]}
              </span>
            )}

            <span className="badge badge-success" data-testid="workflow-safety-badge">
              -n No Overwrite
            </span>

            <button
              type="button"
              className="btn btn-sm btn-success"
              onClick={() => void handleEnqueue()}
              disabled={isBusy || !validation.valid || !compiled.valid || !inputPath}
              data-testid="workflow-enqueue-btn"
            >
              <PlayCircle size={14} />
              Enqueue for Selected Files
            </button>
          </div>

          <div className="workflow-command-box">
            <div className="workflow-command-label">
              Compiled Workflow Command Preview
              {!inputPath && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onBrowseInput}
                >
                  Select Input Media
                </button>
              )}
            </div>
            <pre
              className="workflow-command-code mono"
              data-testid="workflow-command-preview"
            >
              {builtCommand?.commandLine ||
                (validation.valid
                  ? 'Building command...'
                  : 'Fix DAG validation errors to compile command.')}
            </pre>
          </div>
        </section>

        {/* Right column: Selected Node Parameter Inspector */}
        <aside
          className="card workflow-inspector-pane"
          data-testid="workflow-node-inspector"
          aria-label="Node Parameter Inspector"
        >
          {selectedNode ? (
            <>
              <div className="card-header">
                <span className="card-title">
                  {getNodeLabel(selectedNode.type)} ({selectedNode.id})
                </span>
              </div>

              {isFilterNodeType(selectedNode.type) && (
                <div className="workflow-inspector-fields" style={{ marginBottom: 8 }}>
                  <label className="workflow-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.bypass)}
                      onChange={() => handleToggleNodeBypass(selectedNode.id)}
                      data-testid="workflow-inspector-bypass"
                    />
                    Bypass node (skip filter in command)
                  </label>
                </div>
              )}

              {selectedNode.type === 'input' && (
                <div className="workflow-inspector-fields">
                  <p className="workflow-inspector-note">
                    Source media input node. Connects into downstream processing stages.
                  </p>
                  <div className="workflow-input-path mono">
                    {inputPath || 'No file selected (using sample.mp4 for preview)'}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={onBrowseInput}
                  >
                    Choose Media File
                  </button>
                </div>
              )}

              {selectedNode.type === 'trim' && (
                <div className="workflow-inspector-fields">
                  <label className="form-label" htmlFor="wf-trim-start">
                    Start Time (HH:MM:SS or sec)
                  </label>
                  <input
                    id="wf-trim-start"
                    type="text"
                    className="form-input mono"
                    value={String(
                      selectedNode.params?.start ?? selectedNode.params?.startTime ?? ''
                    )}
                    placeholder="00:00:00"
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        start: e.target.value,
                        startTime: undefined,
                      })
                    }
                  />
                  <label className="form-label" htmlFor="wf-trim-end">
                    End Time (optional)
                  </label>
                  <input
                    id="wf-trim-end"
                    type="text"
                    className="form-input mono"
                    value={String(
                      selectedNode.params?.end ?? selectedNode.params?.endTime ?? ''
                    )}
                    placeholder="00:00:30"
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        end: e.target.value,
                        endTime: undefined,
                      })
                    }
                  />
                  <label className="form-label" htmlFor="wf-trim-dur">
                    Duration (optional)
                  </label>
                  <input
                    id="wf-trim-dur"
                    type="text"
                    className="form-input mono"
                    value={String(selectedNode.params?.duration ?? '')}
                    placeholder="15"
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, { duration: e.target.value })
                    }
                  />
                  <label className="workflow-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(
                        selectedNode.params?.accurate ?? selectedNode.params?.precise ?? true
                      )}
                      onChange={(e) =>
                        updateNodeParams(selectedNode.id, {
                          accurate: e.target.checked,
                          precise: undefined,
                        })
                      }
                    />
                    Frame-accurate re-encode trim
                  </label>
                </div>
              )}

              {selectedNode.type === 'transform' && (
                <div className="workflow-inspector-fields">
                  <label className="form-label" htmlFor="wf-tx-res">
                    Resolution
                  </label>
                  <select
                    id="wf-tx-res"
                    className="form-input"
                    value={
                      selectedNode.params?.resolution === 'source'
                        ? 'original'
                        : String(selectedNode.params?.resolution ?? 'original')
                    }
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        resolution: e.target.value as ResolutionPreset,
                      })
                    }
                  >
                    <option value="original">Keep Original</option>
                    <option value="2160p">2160p (4K)</option>
                    <option value="1080p">1080p</option>
                    <option value="720p">720p</option>
                    <option value="480p">480p</option>
                  </select>

                  <label className="form-label" htmlFor="wf-tx-rot">
                    Rotation
                  </label>
                  <select
                    id="wf-tx-rot"
                    className="form-input"
                    value={Number(
                      selectedNode.params?.rotate ?? selectedNode.params?.rotation ?? 0
                    )}
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        rotate: Number(e.target.value) as VideoRotation,
                        rotation: undefined,
                      })
                    }
                  >
                    <option value={0}>0°</option>
                    <option value={90}>90° CW</option>
                    <option value={180}>180°</option>
                    <option value={270}>270° CW</option>
                  </select>

                  <label className="form-label" htmlFor="wf-tx-crop">
                    Aspect Crop
                  </label>
                  <select
                    id="wf-tx-crop"
                    className="form-input"
                    value={(() => {
                      const cropObj =
                        selectedNode.params?.crop &&
                        typeof selectedNode.params.crop === 'object'
                          ? (selectedNode.params.crop as {
                              enabled?: boolean;
                              aspectPreset?: string;
                            })
                          : null;
                      if (cropObj) {
                        return cropObj.enabled && cropObj.aspectPreset && cropObj.aspectPreset !== 'free'
                          ? cropObj.aspectPreset
                          : 'none';
                      }
                      const legacy = String(selectedNode.params?.aspectCrop ?? 'none');
                      return legacy === '4:5' ? 'none' : legacy;
                    })()}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateNodeParams(selectedNode.id, {
                        crop:
                          val === 'none'
                            ? { enabled: false, aspectPreset: 'free' }
                            : { enabled: true, aspectPreset: val as CropAspectPreset },
                        aspectCrop: undefined,
                      });
                    }}
                  >
                    <option value="none">None</option>
                    <option value="16:9">16:9</option>
                    <option value="9:16">9:16 (Vertical)</option>
                    <option value="1:1">1:1 (Square)</option>
                    <option value="4:3">4:3</option>
                  </select>

                  <label className="workflow-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.params?.flipHorizontal)}
                      onChange={(e) =>
                        updateNodeParams(selectedNode.id, {
                          flipHorizontal: e.target.checked,
                        })
                      }
                    />
                    Flip Horizontal
                  </label>
                  <label className="workflow-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.params?.flipVertical)}
                      onChange={(e) =>
                        updateNodeParams(selectedNode.id, {
                          flipVertical: e.target.checked,
                        })
                      }
                    />
                    Flip Vertical
                  </label>
                </div>
              )}

              {selectedNode.type === 'audio' && (
                <div className="workflow-inspector-fields">
                  <label className="form-label" htmlFor="wf-aud-codec">
                    Audio Codec
                  </label>
                  <select
                    id="wf-aud-codec"
                    className="form-input"
                    value={
                      selectedNode.params?.codec === 'mp3'
                        ? 'libmp3lame'
                        : String(selectedNode.params?.codec ?? 'aac')
                    }
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        codec: e.target.value as AudioCodecOption,
                      })
                    }
                  >
                    <option value="copy">Copy</option>
                    <option value="aac">AAC</option>
                    <option value="libopus">Opus</option>
                    <option value="libmp3lame">MP3 (libmp3lame)</option>
                    <option value="flac">FLAC</option>
                    <option value="none">Strip Audio</option>
                  </select>

                  <label className="form-label" htmlFor="wf-aud-bitrate">
                    Bitrate (kbps)
                  </label>
                  <input
                    id="wf-aud-bitrate"
                    type="number"
                    min={32}
                    max={512}
                    className="form-input"
                    value={Number(selectedNode.params?.bitrateKbps ?? 192)}
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        bitrateKbps: Number(e.target.value) || 192,
                      })
                    }
                  />

                  <label className="form-label" htmlFor="wf-aud-vol">
                    Volume Multiplier (0–5, 1 = original)
                  </label>
                  <input
                    id="wf-aud-vol"
                    type="number"
                    min={0}
                    max={5}
                    step={0.1}
                    className="form-input"
                    value={(() => {
                      if (typeof selectedNode.params?.volume === 'number') {
                        return selectedNode.params.volume;
                      }
                      if (
                        typeof selectedNode.params?.volumeDb === 'number' &&
                        selectedNode.params.volumeDb !== 0
                      ) {
                        return Math.min(
                          5,
                          Math.max(
                            0,
                            Number(Math.pow(10, selectedNode.params.volumeDb / 20).toFixed(2))
                          )
                        );
                      }
                      return 1;
                    })()}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateNodeParams(selectedNode.id, {
                        volume: Number.isFinite(val) ? Math.min(5, Math.max(0, val)) : 1,
                        volumeDb: undefined,
                      });
                    }}
                  />

                  <label className="workflow-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(
                        selectedNode.params?.loudnorm ??
                          selectedNode.params?.normalizeLoudness ??
                          false
                      )}
                      onChange={(e) =>
                        updateNodeParams(selectedNode.id, {
                          loudnorm: e.target.checked,
                          normalizeLoudness: undefined,
                        })
                      }
                    />
                    Normalize Loudness (EBU R128)
                  </label>
                </div>
              )}

              {selectedNode.type === 'output' && (
                <div className="workflow-inspector-fields">
                  <label className="form-label" htmlFor="wf-out-container">
                    Container
                  </label>
                  <select
                    id="wf-out-container"
                    className="form-input"
                    value={String(selectedNode.params?.outputContainer ?? 'mp4')}
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        outputContainer: e.target.value as OutputContainer,
                      })
                    }
                  >
                    <option value="mp4">MP4</option>
                    <option value="mkv">MKV</option>
                    <option value="webm">WebM</option>
                    <option value="mov">MOV</option>
                    <option value="mp3">MP3</option>
                    <option value="m4a">M4A</option>
                    <option value="flac">FLAC</option>
                    <option value="wav">WAV</option>
                  </select>

                  <label className="form-label" htmlFor="wf-out-vcodec">
                    Video Codec
                  </label>
                  <select
                    id="wf-out-vcodec"
                    className="form-input"
                    value={
                      selectedNode.params?.videoCodec === 'libsvtav1'
                        ? 'libaom-av1'
                        : String(selectedNode.params?.videoCodec ?? 'libx264')
                    }
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        videoCodec: e.target.value as VideoCodecOption,
                      })
                    }
                  >
                    <option value="copy">Copy</option>
                    <option value="libx264">H.264 (libx264)</option>
                    <option value="libx265">HEVC (libx265)</option>
                    <option value="libaom-av1">AV1 (libaom-av1)</option>
                    <option value="libvpx-vp9">VP9 (libvpx-vp9)</option>
                    <option value="h264_nvenc">H.264 NVENC</option>
                    <option value="hevc_nvenc">HEVC NVENC</option>
                  </select>

                  <label className="form-label" htmlFor="wf-out-crf">
                    CRF Quality (0–51)
                  </label>
                  <input
                    id="wf-out-crf"
                    type="number"
                    min={0}
                    max={51}
                    className="form-input"
                    value={Number(selectedNode.params?.crf ?? 22)}
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        crf: Number(e.target.value),
                      })
                    }
                  />

                  <label className="form-label" htmlFor="wf-out-preset">
                    Encoder Preset
                  </label>
                  <select
                    id="wf-out-preset"
                    className="form-input"
                    value={String(selectedNode.params?.preset ?? 'medium')}
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        preset: e.target.value as EncodingPreset,
                      })
                    }
                  >
                    <option value="ultrafast">ultrafast</option>
                    <option value="veryfast">veryfast</option>
                    <option value="fast">fast</option>
                    <option value="medium">medium</option>
                    <option value="slow">slow</option>
                  </select>

                  <label className="form-label" htmlFor="wf-out-suffix">
                    Output Suffix
                  </label>
                  <input
                    id="wf-out-suffix"
                    type="text"
                    className="form-input mono"
                    value={String(selectedNode.params?.outputSuffix ?? '_workflow')}
                    onChange={(e) =>
                      updateNodeParams(selectedNode.id, {
                        outputSuffix: e.target.value,
                      })
                    }
                  />

                  <label className="workflow-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.params?.fastStart ?? true)}
                      onChange={(e) =>
                        updateNodeParams(selectedNode.id, {
                          fastStart: e.target.checked,
                        })
                      }
                    />
                    MP4 FastStart (+faststart)
                  </label>
                </div>
              )}

              {/* Edge Connections Management */}
              <div className="workflow-edges-section">
                <div className="workflow-list-heading">Edges</div>
                {selectedIncoming.map((edge) => (
                  <div key={edge.id} className="workflow-edge-row">
                    <span>
                      {edge.sourceNodeId} <ArrowRight size={12} /> {edge.targetNodeId}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Disconnect ${edge.sourceNodeId} to ${edge.targetNodeId}`}
                      onClick={() => handleDeleteEdge(edge.id)}
                    >
                      <Unlink size={12} />
                    </button>
                  </div>
                ))}
                {selectedOutgoing.map((edge) => (
                  <div key={edge.id} className="workflow-edge-row">
                    <span>
                      {edge.sourceNodeId} <ArrowRight size={12} /> {edge.targetNodeId}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Disconnect ${edge.sourceNodeId} to ${edge.targetNodeId}`}
                      onClick={() => handleDeleteEdge(edge.id)}
                    >
                      <Unlink size={12} />
                    </button>
                  </div>
                ))}
                {selectedNode.type !== 'output' && (
                  <div className="workflow-connect-row">
                    <select
                      aria-label="Target node to connect"
                      className="form-input"
                      value={connectTargetPick}
                      onChange={(e) => setConnectTargetPick(e.target.value)}
                    >
                      <option value="">Connect to node...</option>
                      {workflow.nodes
                        .filter((n) => n.id !== selectedNode.id && n.type !== 'input')
                        .map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.id} ({n.type})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!connectTargetPick}
                      onClick={() =>
                        handleConnectNodes(selectedNode.id, connectTargetPick)
                      }
                    >
                      <Link2 size={12} />
                      Add
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="workflow-empty-hint">Select a node to edit its parameters.</p>
          )}
        </aside>
      </div>

      <WatchFoldersPanel savedWorkflows={savedWorkflows} />
    </div>
  );
}
