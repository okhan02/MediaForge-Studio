import { describe, expect, it } from 'vitest';
import { buildFfmpegCommand } from '../electron/ffmpeg/commandBuilder';
import { IpcValidationError, validateWorkflowDefinition } from '../electron/security/ipcValidator';
import type { WorkflowDefinition } from '../shared/types';
import {
  compileWorkflowToConfig,
  createStarterWorkflows,
  validateWorkflowGraph,
} from '../shared/workflows';

function makeBaseWorkflow(
  nodes: WorkflowDefinition['nodes'],
  edges: WorkflowDefinition['edges']
): WorkflowDefinition {
  return {
    id: 'wf-test',
    name: 'Test Workflow',
    description: 'Test DAG',
    schemaVersion: 1,
    nodes,
    edges,
    createdAt: '2026-12-07T00:00:00.000Z',
    updatedAt: '2026-12-07T00:00:00.000Z',
  };
}

describe('R15-A workflow graph model, compiler & IPC validator', () => {
  it('compiles a linear workflow DAG into OperationConfig with -n default and valid FFmpeg args', () => {
    const wf = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'tr',
          type: 'trim',
          label: 'Trim',
          position: { x: 100, y: 0 },
          params: { enabled: true, start: '00:00:01', end: '00:00:06', accurate: true },
        },
        {
          id: 'xf',
          type: 'transform',
          label: 'Transform',
          position: { x: 200, y: 0 },
          params: { rotate: 90, flipHorizontal: true, videoCodec: 'libx264', resolution: '720p' },
        },
        {
          id: 'au',
          type: 'audio',
          label: 'Audio',
          position: { x: 300, y: 0 },
          params: { codec: 'aac', volume: 1.5, fadeInSec: 1 },
        },
        {
          id: 'out',
          type: 'output',
          label: 'Out',
          position: { x: 400, y: 0 },
          params: { outputContainer: 'mp4', fastStart: true },
        },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'tr' },
        { id: 'e2', sourceNodeId: 'tr', targetNodeId: 'xf' },
        { id: 'e3', sourceNodeId: 'xf', targetNodeId: 'au' },
        { id: 'e4', sourceNodeId: 'au', targetNodeId: 'out' },
      ]
    );

    const compiled = compileWorkflowToConfig(wf, {
      inputPath: 'C:\\Media\\sample.mp4',
      sourceMeta: { width: 1920, height: 1080, durationSec: 20 },
    });

    expect(compiled.valid).toBe(true);
    expect(compiled.orderedNodeIds).toEqual(['in', 'tr', 'xf', 'au', 'out']);
    expect(compiled.config?.overwrite).toBe(false);

    const built = buildFfmpegCommand(compiled.config!);
    expect(built.valid).toBe(true);
    expect(built.args[0]).toBe('-n');
    expect(built.args).toContain('-vf');
    expect(built.args[built.args.indexOf('-vf') + 1]).toBe('transpose=1,hflip,scale=-2:720');
    expect(built.args).toContain('-af');
    expect(built.args[built.args.indexOf('-af') + 1]).toBe('volume=1.5,afade=t=in:st=0:d=1');
  });

  it('compiles a branching and rejoining DAG (input -> transform & audio -> output)', () => {
    const wf = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 50 }, params: {} },
        {
          id: 'xf',
          type: 'transform',
          label: 'Transform',
          position: { x: 150, y: 0 },
          params: { videoCodec: 'libx264', resolution: '480p' },
        },
        {
          id: 'au',
          type: 'audio',
          label: 'Audio',
          position: { x: 150, y: 100 },
          params: { codec: 'aac', loudnorm: true },
        },
        {
          id: 'out',
          type: 'output',
          label: 'Out',
          position: { x: 300, y: 50 },
          params: { outputContainer: 'mp4' },
        },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'xf' },
        { id: 'e2', sourceNodeId: 'in', targetNodeId: 'au' },
        { id: 'e3', sourceNodeId: 'xf', targetNodeId: 'out' },
        { id: 'e4', sourceNodeId: 'au', targetNodeId: 'out' },
      ]
    );

    const compiled = compileWorkflowToConfig(wf, { inputPath: 'C:\\Media\\sample.mp4' });
    expect(compiled.valid).toBe(true);
    expect(compiled.orderedNodeIds[0]).toBe('in');
    expect(compiled.orderedNodeIds[3]).toBe('out');
    expect(compiled.config?.video.resolution).toBe('480p');
    expect(compiled.config?.audio.loudnorm).toBe(true);
  });

  it('validates and compiles all starter workflows', () => {
    const starters = createStarterWorkflows();
    expect(starters.length).toBeGreaterThanOrEqual(2);
    for (const wf of starters) {
      const compiled = compileWorkflowToConfig(wf, {
        inputPath: 'C:\\Media\\sample.mp4',
        sourceMeta: { durationSec: 20, width: 1920, height: 1080 },
      });
      expect(compiled.valid).toBe(true);
      expect(buildFfmpegCommand(compiled.config!).valid).toBe(true);
    }
  });

  it('rejects cycles, self-loops, unknown node types, missing input/output, and disconnected nodes', () => {
    // Cycle
    const cycle = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        { id: 'a', type: 'trim', label: 'A', position: { x: 100, y: 0 }, params: {} },
        { id: 'b', type: 'audio', label: 'B', position: { x: 200, y: 0 }, params: {} },
        { id: 'out', type: 'output', label: 'Out', position: { x: 300, y: 0 }, params: {} },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'a' },
        { id: 'e2', sourceNodeId: 'a', targetNodeId: 'b' },
        { id: 'e3', sourceNodeId: 'b', targetNodeId: 'a' },
        { id: 'e4', sourceNodeId: 'b', targetNodeId: 'out' },
      ]
    );
    expect(validateWorkflowGraph(cycle).valid).toBe(false);

    // Self-loop
    const selfLoop = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        { id: 'out', type: 'output', label: 'Out', position: { x: 100, y: 0 }, params: {} },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'out' },
        { id: 'e2', sourceNodeId: 'in', targetNodeId: 'in' },
      ]
    );
    expect(validateWorkflowGraph(selfLoop).valid).toBe(false);

    // Unknown node type
    const badType = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'bad',
          type: 'shell_exec' as unknown as 'trim',
          label: 'Bad',
          position: { x: 50, y: 0 },
          params: {},
        },
        { id: 'out', type: 'output', label: 'Out', position: { x: 100, y: 0 }, params: {} },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'bad' },
        { id: 'e2', sourceNodeId: 'bad', targetNodeId: 'out' },
      ]
    );
    expect(validateWorkflowGraph(badType).valid).toBe(false);

    // Missing output node
    const missingOutput = makeBaseWorkflow(
      [{ id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} }],
      []
    );
    expect(validateWorkflowGraph(missingOutput).valid).toBe(false);

    // Disconnected node
    const disconnected = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        { id: 'orphan', type: 'audio', label: 'Orphan', position: { x: 50, y: 50 }, params: {} },
        { id: 'out', type: 'output', label: 'Out', position: { x: 100, y: 0 }, params: {} },
      ],
      [{ id: 'e1', sourceNodeId: 'in', targetNodeId: 'out' }]
    );
    expect(validateWorkflowGraph(disconnected).valid).toBe(false);
  });

  it('validates workflow payloads in ipcValidator and enforces bounds + prototype-pollution stripping', () => {
    const validRaw = JSON.parse(
      '{"__proto__":{"polluted":"x"},"id":"wf_1","name":"Safe WF","description":"","schemaVersion":1,"nodes":[{"id":"in","type":"input","label":"In","position":{"x":0,"y":0},"params":{}},{"id":"out","type":"output","label":"Out","position":{"x":100,"y":0},"params":{}}],"edges":[{"id":"e1","sourceNodeId":"in","targetNodeId":"out"}],"createdAt":"2026-12-07T00:00:00.000Z","updatedAt":"2026-12-07T00:00:00.000Z"}'
    ) as unknown;

    const validated = validateWorkflowDefinition(validRaw);
    expect(validated.id).toBe('wf_1');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    // Too many nodes (> 32)
    const tooManyNodes = Array.from({ length: 33 }, (_, i) => ({
      id: `n${i}`,
      type: i === 0 ? 'input' : i === 32 ? 'output' : 'trim',
      label: `N${i}`,
      position: { x: i * 10, y: 0 },
      params: {},
    }));
    expect(() =>
      validateWorkflowDefinition({
        id: 'wf-big',
        name: 'Too Big',
        schemaVersion: 1,
        nodes: tooManyNodes,
        edges: [],
      })
    ).toThrow(IpcValidationError);
  });
});
