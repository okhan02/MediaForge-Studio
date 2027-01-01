import { describe, expect, it } from 'vitest';
import { buildFfmpegCommand } from '../electron/ffmpeg/commandBuilder';
import {
  IpcValidationError,
  validateOperationConfig,
  validateWorkflowDefinition,
} from '../electron/security/ipcValidator';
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

  it('skips trim, transform, and audio filter nodes when bypass is true, while never bypassing input/output', () => {
    const wf = makeBaseWorkflow(
      [
        {
          id: 'in',
          type: 'input',
          label: 'In',
          position: { x: 0, y: 0 },
          params: {},
          bypass: true,
        },
        {
          id: 'tr',
          type: 'trim',
          label: 'Trim',
          position: { x: 100, y: 0 },
          params: { enabled: true, start: '00:00:02', end: '00:00:08', accurate: true },
          bypass: true,
        },
        {
          id: 'xf',
          type: 'transform',
          label: 'Transform',
          position: { x: 200, y: 0 },
          params: { rotate: 90, flipHorizontal: true, videoCodec: 'libx264', resolution: '720p' },
          bypass: true,
        },
        {
          id: 'au',
          type: 'audio',
          label: 'Audio',
          position: { x: 300, y: 0 },
          params: { codec: 'aac', volume: 1.5, fadeInSec: 1 },
          bypass: true,
        },
        {
          id: 'out',
          type: 'output',
          label: 'Out',
          position: { x: 400, y: 0 },
          params: { outputContainer: 'mkv', fastStart: false, overwrite: false },
          bypass: true,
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
    expect(compiled.config?.trim?.enabled).toBe(false);
    expect(compiled.config?.transform).toBeUndefined();
    expect(compiled.config?.audio?.volume).toBeUndefined();
    expect(compiled.config?.audio?.fadeInSec).toBeUndefined();
    // Output node must never be bypassed
    expect(compiled.config?.outputContainer).toBe('mkv');
    expect(compiled.config?.overwrite).toBe(false);

    const built = buildFfmpegCommand(compiled.config!);
    expect(built.valid).toBe(true);
    expect(built.args[0]).toBe('-n');
    expect(built.args).not.toContain('-vf');
    expect(built.args).not.toContain('-af');
    expect(built.args).not.toContain('-ss');
  });

  it('validates optional boolean bypass and collapsed fields in ipcValidator without breaking legacy payloads', () => {
    const withFlags = validateWorkflowDefinition({
      id: 'wf-flags',
      name: 'Flags WF',
      schemaVersion: 1,
      nodes: [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {}, collapsed: true },
        {
          id: 'tr',
          type: 'trim',
          label: 'Trim',
          position: { x: 100, y: 0 },
          params: {},
          bypass: true,
          collapsed: false,
        },
        { id: 'out', type: 'output', label: 'Out', position: { x: 200, y: 0 }, params: {} },
      ],
      edges: [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'tr' },
        { id: 'e2', sourceNodeId: 'tr', targetNodeId: 'out' },
      ],
    });

    expect(withFlags.nodes[0].collapsed).toBe(true);
    expect(withFlags.nodes[0].bypass).toBeUndefined();
    expect(withFlags.nodes[1].bypass).toBe(true);
    expect(withFlags.nodes[1].collapsed).toBe(false);
    expect(withFlags.nodes[2].bypass).toBeUndefined();
    expect(withFlags.nodes[2].collapsed).toBeUndefined();

    // Non-boolean bypass must fail validation
    expect(() =>
      validateWorkflowDefinition({
        id: 'wf-bad-bypass',
        name: 'Bad Bypass',
        schemaVersion: 1,
        nodes: [
          { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
          {
            id: 'tr',
            type: 'trim',
            label: 'Trim',
            position: { x: 100, y: 0 },
            params: {},
            bypass: 'yes',
          },
          { id: 'out', type: 'output', label: 'Out', position: { x: 200, y: 0 }, params: {} },
        ],
        edges: [
          { id: 'e1', sourceNodeId: 'in', targetNodeId: 'tr' },
          { id: 'e2', sourceNodeId: 'tr', targetNodeId: 'out' },
        ],
      })
    ).toThrow(IpcValidationError);

    // Non-boolean collapsed must fail validation
    expect(() =>
      validateWorkflowDefinition({
        id: 'wf-bad-collapsed',
        name: 'Bad Collapsed',
        schemaVersion: 1,
        nodes: [
          { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {}, collapsed: 1 },
          { id: 'out', type: 'output', label: 'Out', position: { x: 200, y: 0 }, params: {} },
        ],
        edges: [{ id: 'e1', sourceNodeId: 'in', targetNodeId: 'out' }],
      })
    ).toThrow(IpcValidationError);
  });

  it('compiles editor canonical trim, transform, audio, and output node edits accurately', () => {
    const wf = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'tr',
          type: 'trim',
          label: 'Trim',
          position: { x: 100, y: 0 },
          params: { start: '00:00:05', duration: '10', accurate: true },
        },
        {
          id: 'xf',
          type: 'transform',
          label: 'Transform',
          position: { x: 200, y: 0 },
          params: {
            resolution: 'original',
            rotate: 90,
            crop: { enabled: true, aspectPreset: '1:1' },
          },
        },
        {
          id: 'au',
          type: 'audio',
          label: 'Audio',
          position: { x: 300, y: 0 },
          params: { codec: 'libmp3lame', bitrateKbps: 256, volume: 1.25, loudnorm: true },
        },
        {
          id: 'out',
          type: 'output',
          label: 'Out',
          position: { x: 400, y: 0 },
          params: {
            outputContainer: 'mkv',
            videoCodec: 'libx265',
            crf: 24,
            preset: 'slow',
            fastStart: false,
          },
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
      inputPath: 'C:\\Media\\clip.mp4',
      sourceMeta: { width: 1920, height: 1080, durationSec: 30 },
    });

    expect(compiled.valid).toBe(true);
    expect(compiled.config?.trim).toEqual({
      enabled: true,
      start: '00:00:05',
      end: '00:00:15',
      accurate: true,
    });
    expect(compiled.config?.video.resolution).toBe('original');
    expect(compiled.config?.transform?.rotate).toBe(90);
    // After 90deg rotation, effective dimensions are 1080x1920 -> centered 1:1 crop is 1080x1080 at (0, 420)
    expect(compiled.config?.transform?.crop).toEqual({
      enabled: true,
      x: 0,
      y: 420,
      width: 1080,
      height: 1080,
      aspectPreset: '1:1',
    });
    expect(compiled.config?.audio.codec).toBe('libmp3lame');
    expect(compiled.config?.audio.bitrateKbps).toBe(256);
    expect(compiled.config?.audio.volume).toBe(1.25);
    expect(compiled.config?.audio.loudnorm).toBe(true);
    expect(compiled.config?.outputContainer).toBe('mkv');
    expect(compiled.config?.video.codec).toBe('libx265');
    expect(compiled.config?.video.crf).toBe(24);
    expect(compiled.config?.video.preset).toBe('slow');

    const built = buildFfmpegCommand(compiled.config!);
    expect(built.valid).toBe(true);
    expect(built.args[0]).toBe('-n');
    expect(built.args).toContain('-ss');
    expect(built.args[built.args.indexOf('-ss') + 1]).toBe('00:00:05');
    expect(built.args).toContain('-to');
    expect(built.args[built.args.indexOf('-to') + 1]).toBe('00:00:15');
    expect(built.args).toContain('-c:v');
    expect(built.args[built.args.indexOf('-c:v') + 1]).toBe('libx265');
    expect(built.args).toContain('-crf');
    expect(built.args[built.args.indexOf('-crf') + 1]).toBe('24');
    expect(built.args).toContain('-preset');
    expect(built.args[built.args.indexOf('-preset') + 1]).toBe('slow');
    expect(built.args).toContain('-c:a');
    expect(built.args[built.args.indexOf('-c:a') + 1]).toBe('libmp3lame');
  });

  it('preserves backward compatibility with legacy saved workflow parameter keys and values', () => {
    const legacyWf = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'tr',
          type: 'trim',
          label: 'Trim',
          position: { x: 100, y: 0 },
          params: { startTime: '00:00:02', endTime: '00:00:12', precise: true },
        },
        {
          id: 'xf',
          type: 'transform',
          label: 'Transform',
          position: { x: 200, y: 0 },
          params: { resolution: '1440p', rotation: 180, aspectCrop: '16:9' },
        },
        {
          id: 'au',
          type: 'audio',
          label: 'Audio',
          position: { x: 300, y: 0 },
          params: { codec: 'mp3', volumeDb: 6, normalizeLoudness: true },
        },
        {
          id: 'out',
          type: 'output',
          label: 'Out',
          position: { x: 400, y: 0 },
          params: { outputContainer: 'mp4', videoCodec: 'libsvtav1', crf: 28 },
        },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'tr' },
        { id: 'e2', sourceNodeId: 'tr', targetNodeId: 'xf' },
        { id: 'e3', sourceNodeId: 'xf', targetNodeId: 'au' },
        { id: 'e4', sourceNodeId: 'au', targetNodeId: 'out' },
      ]
    );

    const compiled = compileWorkflowToConfig(legacyWf, {
      inputPath: 'C:\\Media\\legacy.mp4',
      sourceMeta: { width: 1920, height: 1080, durationSec: 30 },
    });

    expect(compiled.valid).toBe(true);
    expect(compiled.config?.trim).toEqual({
      enabled: true,
      start: '00:00:02',
      end: '00:00:12',
      accurate: true,
    });
    expect(compiled.config?.video.resolution).toBe('custom');
    expect(compiled.config?.video.customWidth).toBe(-2);
    expect(compiled.config?.video.customHeight).toBe(1440);
    expect(compiled.config?.transform?.rotate).toBe(180);
    expect(compiled.config?.transform?.crop.enabled).toBe(true);
    expect(compiled.config?.audio.codec).toBe('libmp3lame');
    expect(compiled.config?.audio.loudnorm).toBe(true);
    expect(compiled.config?.audio.volume).toBeCloseTo(1.995, 2);
    expect(compiled.config?.video.codec).toBe('libaom-av1');
    expect(compiled.config?.video.crf).toBe(28);

    const built = buildFfmpegCommand(compiled.config!);
    expect(built.valid).toBe(true);
    expect(built.args[0]).toBe('-n');
    expect(built.args).toContain('libaom-av1');
    expect(built.args).toContain('libmp3lame');
  });

  it('keeps blank editor trim nodes disabled until bounds are provided and handles NVENC output presets safely', () => {
    const wf = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'tr',
          type: 'trim',
          label: 'Trim',
          position: { x: 100, y: 0 },
          params: { start: '', end: '', duration: '', accurate: true },
        },
        {
          id: 'out',
          type: 'output',
          label: 'Out',
          position: { x: 200, y: 0 },
          params: {
            outputContainer: 'mp4',
            videoCodec: 'h264_nvenc',
            crf: 23,
            preset: 'medium',
          },
        },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'tr' },
        { id: 'e2', sourceNodeId: 'tr', targetNodeId: 'out' },
      ]
    );

    const compiled = compileWorkflowToConfig(wf, {
      inputPath: 'C:\\Media\\nvenc.mp4',
    });

    expect(compiled.valid).toBe(true);
    expect(compiled.config?.trim?.enabled).toBe(false);
    expect(compiled.config?.video.codec).toBe('h264_nvenc');
    expect(compiled.config?.video.cq).toBe(23);
    expect(compiled.config?.video.preset).toBeUndefined();

    const built = buildFfmpegCommand(compiled.config!);
    expect(built.valid).toBe(true);
    expect(built.args).toContain('h264_nvenc');
    expect(built.args).toContain('-cq');
  });

  it('rejects aspect cropping when source dimensions are unknown and computes exact crop when verified (F-01)', () => {
    const cropWf = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'xf',
          type: 'transform',
          label: 'Square Crop',
          position: { x: 100, y: 0 },
          params: { aspectCrop: '1:1' },
        },
        {
          id: 'out',
          type: 'output',
          label: 'Out',
          position: { x: 200, y: 0 },
          params: { outputContainer: 'mp4', overwrite: false },
        },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'xf' },
        { id: 'e2', sourceNodeId: 'xf', targetNodeId: 'out' },
      ]
    );

    // Unknown dimensions must fail cleanly instead of assuming 1920x1080
    const unknownCompiled = compileWorkflowToConfig(cropWf, {
      inputPath: 'C:\\Media\\unknown.mp4',
    });
    expect(unknownCompiled.valid).toBe(false);
    expect(unknownCompiled.config).toBeUndefined();
    expect(unknownCompiled.errors.join(' ')).toMatch(/verified source video dimensions/i);

    // Zero or invalid dimensions must also be rejected
    const zeroCompiled = compileWorkflowToConfig(cropWf, {
      inputPath: 'C:\\Media\\zero.mp4',
      sourceMeta: { width: 0, height: 0, durationSec: 5 },
    });
    expect(zeroCompiled.valid).toBe(false);
    expect(zeroCompiled.errors.join(' ')).toMatch(/verified source video dimensions/i);

    // Verified 640x360 source produces exact centered square crop 360:360:140:0
    const knownCompiled = compileWorkflowToConfig(cropWf, {
      inputPath: 'C:\\Media\\known.mp4',
      sourceMeta: { width: 640, height: 360, durationSec: 5 },
    });
    expect(knownCompiled.valid).toBe(true);
    expect(knownCompiled.config?.transform?.crop).toEqual({
      enabled: true,
      x: 140,
      y: 0,
      width: 360,
      height: 360,
      aspectPreset: '1:1',
    });

    const built = buildFfmpegCommand(knownCompiled.config!);
    expect(built.valid).toBe(true);
    expect(built.args.join(' ')).toContain('crop=360:360:140:0');
  });

  it('rejects enabled crop without explicit dimensions or aspect preset and rejects invalid explicit crop (F-01)', () => {
    const missingSpecWf = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'xf',
          type: 'transform',
          label: 'Bad Crop',
          position: { x: 100, y: 0 },
          params: { crop: { enabled: true } },
        },
        { id: 'out', type: 'output', label: 'Out', position: { x: 200, y: 0 }, params: {} },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'xf' },
        { id: 'e2', sourceNodeId: 'xf', targetNodeId: 'out' },
      ]
    );
    const missingRes = compileWorkflowToConfig(missingSpecWf, {
      inputPath: 'C:\\Media\\clip.mp4',
      sourceMeta: { width: 1280, height: 720, durationSec: 10 },
    });
    expect(missingRes.valid).toBe(false);
    expect(missingRes.errors.join(' ')).toMatch(/without explicit pixel dimensions/i);

    const invalidRectWf = makeBaseWorkflow(
      [
        { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
        {
          id: 'xf',
          type: 'transform',
          label: 'Negative Crop',
          position: { x: 100, y: 0 },
          params: { crop: { enabled: true, x: -10, y: 0, width: 320, height: 240 } },
        },
        { id: 'out', type: 'output', label: 'Out', position: { x: 200, y: 0 }, params: {} },
      ],
      [
        { id: 'e1', sourceNodeId: 'in', targetNodeId: 'xf' },
        { id: 'e2', sourceNodeId: 'xf', targetNodeId: 'out' },
      ]
    );
    const invalidRectRes = compileWorkflowToConfig(invalidRectWf, {
      inputPath: 'C:\\Media\\clip.mp4',
    });
    expect(invalidRectRes.valid).toBe(false);
    expect(invalidRectRes.errors.join(' ')).toMatch(/invalid explicit crop/i);
  });

  it('passes validateOperationConfig IPC validation for rotation-only, flip-only, disabled crop, and valid enabled crop (F-05)', () => {
    const compileAndValidate = (
      params: Record<string, unknown>,
      sourceMeta?: { width?: number; height?: number; durationSec?: number }
    ) => {
      const wf = makeBaseWorkflow(
        [
          { id: 'in', type: 'input', label: 'In', position: { x: 0, y: 0 }, params: {} },
          { id: 'xf', type: 'transform', label: 'Transform', position: { x: 100, y: 0 }, params },
          {
            id: 'out',
            type: 'output',
            label: 'Out',
            position: { x: 200, y: 0 },
            params: { outputContainer: 'mp4', overwrite: false },
          },
        ],
        [
          { id: 'e1', sourceNodeId: 'in', targetNodeId: 'xf' },
          { id: 'e2', sourceNodeId: 'xf', targetNodeId: 'out' },
        ]
      );
      const compiled = compileWorkflowToConfig(wf, {
        inputPath: 'C:\\Media\\sample.mp4',
        ...(sourceMeta ? { sourceMeta } : {}),
      });
      return compiled;
    };

    // Rotate 90° without crop
    const rot90 = compileAndValidate({ rotate: 90 });
    expect(rot90.valid).toBe(true);
    const rot90Validated = validateOperationConfig(rot90.config!);
    expect(rot90Validated.transform?.crop.enabled).toBe(false);
    expect(rot90Validated.transform?.crop.width).toBeGreaterThanOrEqual(2);
    expect(rot90Validated.transform?.crop.height).toBeGreaterThanOrEqual(2);
    const rot90Cmd = buildFfmpegCommand(rot90Validated);
    expect(rot90Cmd.valid).toBe(true);
    expect(rot90Cmd.args.join(' ')).toContain('transpose=1');
    expect(rot90Cmd.args.join(' ')).not.toContain('crop=');

    // Horizontal flip without crop
    const flipH = compileAndValidate({ flipHorizontal: true });
    expect(flipH.valid).toBe(true);
    const flipHValidated = validateOperationConfig(flipH.config!);
    expect(flipHValidated.transform?.crop.enabled).toBe(false);
    const flipHCmd = buildFfmpegCommand(flipHValidated);
    expect(flipHCmd.valid).toBe(true);
    expect(flipHCmd.args.join(' ')).toContain('hflip');
    expect(flipHCmd.args.join(' ')).not.toContain('crop=');

    // Vertical flip without crop
    const flipV = compileAndValidate({ flipVertical: true });
    expect(flipV.valid).toBe(true);
    const flipVValidated = validateOperationConfig(flipV.config!);
    expect(flipVValidated.transform?.crop.enabled).toBe(false);
    const flipVCmd = buildFfmpegCommand(flipVValidated);
    expect(flipVCmd.valid).toBe(true);
    expect(flipVCmd.args.join(' ')).toContain('vflip');
    expect(flipVCmd.args.join(' ')).not.toContain('crop=');

    // Explicitly disabled crop (empty, zeroed, and valid integer fields)
    const disabledEmpty = compileAndValidate({ crop: { enabled: false } });
    expect(disabledEmpty.valid).toBe(true);
    const disabledEmptyValidated = validateOperationConfig(disabledEmpty.config!);
    expect(disabledEmptyValidated.transform?.crop.enabled).toBe(false);
    expect(buildFfmpegCommand(disabledEmptyValidated).args.join(' ')).not.toContain('crop=');

    const disabledZero = compileAndValidate({
      crop: { enabled: false, x: 0, y: 0, width: 0, height: 0 },
    });
    expect(disabledZero.valid).toBe(true);
    const disabledZeroValidated = validateOperationConfig(disabledZero.config!);
    expect(disabledZeroValidated.transform?.crop.enabled).toBe(false);
    expect(disabledZeroValidated.transform?.crop.width).toBeGreaterThanOrEqual(2);
    expect(disabledZeroValidated.transform?.crop.height).toBeGreaterThanOrEqual(2);
    expect(buildFfmpegCommand(disabledZeroValidated).args.join(' ')).not.toContain('crop=');

    const disabledValid = compileAndValidate({
      crop: { enabled: false, x: 10, y: 20, width: 320, height: 180 },
    });
    expect(disabledValid.valid).toBe(true);
    const disabledValidValidated = validateOperationConfig(disabledValid.config!);
    expect(disabledValidValidated.transform?.crop).toEqual({
      enabled: false,
      x: 10,
      y: 20,
      width: 320,
      height: 180,
      aspectPreset: 'free',
    });
    expect(buildFfmpegCommand(disabledValidValidated).args.join(' ')).not.toContain('crop=');

    // Enabled square crop with known 640x360 source passes validateOperationConfig
    const enabledKnown = compileAndValidate(
      { aspectCrop: '1:1' },
      { width: 640, height: 360, durationSec: 5 }
    );
    expect(enabledKnown.valid).toBe(true);
    const enabledKnownValidated = validateOperationConfig(enabledKnown.config!);
    expect(buildFfmpegCommand(enabledKnownValidated).args.join(' ')).toContain(
      'crop=360:360:140:0'
    );

    // Enabled square crop with unknown source dimensions is rejected
    expect(compileAndValidate({ aspectCrop: '1:1' }).valid).toBe(false);

    // Enabled explicit crop with invalid bounds (width: 1, non-integer 100.5) is rejected
    expect(
      compileAndValidate({ crop: { enabled: true, x: 0, y: 0, width: 1, height: 100 } }).valid
    ).toBe(false);
    expect(
      compileAndValidate({ crop: { enabled: true, x: 0, y: 0, width: 100.5, height: 100 } }).valid
    ).toBe(false);
  });
});
