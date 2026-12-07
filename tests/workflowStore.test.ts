import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkflowDefinition } from '../shared/types';
import { createStarterWorkflows } from '../shared/workflows';
import { IpcValidationError } from '../electron/security/ipcValidator';

let tempUserDataDir = '';

vi.mock('electron', () => ({
  app: {
    getPath: () => tempUserDataDir,
  },
}));

import {
  MAX_WORKFLOW_IMPORT_BYTES,
  MAX_WORKFLOWS_STORED,
  WorkflowStoreError,
  deleteWorkflow,
  exportWorkflowToFile,
  importWorkflowFromFile,
  loadWorkflows,
  saveWorkflow,
} from '../electron/store/workflowStore';

function makeValidWorkflow(id = 'wf-test-1', name = 'Test Pipeline'): WorkflowDefinition {
  const starter = createStarterWorkflows()[0];
  return {
    ...starter,
    id,
    name,
  };
}

describe('electron/store/workflowStore', () => {
  beforeEach(() => {
    tempUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mediaforge-wf-store-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(tempUserDataDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors on Windows
    }
  });

  it('returns empty list when workflows.json does not exist', () => {
    expect(loadWorkflows()).toEqual([]);
  });

  it('saves, updates, lists, and deletes workflows atomically', () => {
    const wf = makeValidWorkflow('wf-alpha', 'Alpha Pipeline');
    const saved = saveWorkflow(wf);
    expect(saved.id).toBe('wf-alpha');
    expect(loadWorkflows()).toHaveLength(1);

    const updated = saveWorkflow({ ...saved, name: 'Alpha Pipeline v2' });
    expect(updated.name).toBe('Alpha Pipeline v2');
    expect(loadWorkflows()).toHaveLength(1);
    expect(loadWorkflows()[0].name).toBe('Alpha Pipeline v2');

    expect(deleteWorkflow('wf-alpha')).toBe(true);
    expect(deleteWorkflow('wf-alpha')).toBe(false);
    expect(loadWorkflows()).toEqual([]);
  });

  it('rejects saving cyclic or invalid workflows', () => {
    const wf = makeValidWorkflow('wf-cycle', 'Cyclic');
    wf.edges.push({
      id: 'edge-back',
      sourceNodeId: wf.nodes[wf.nodes.length - 1].id,
      targetNodeId: wf.nodes[0].id,
    });
    expect(() => saveWorkflow(wf)).toThrow(IpcValidationError);
    expect(loadWorkflows()).toEqual([]);
  });

  it('exports and imports workflow JSON and resolves ID collisions', () => {
    const wf = makeValidWorkflow('wf-export', 'Exported Workflow');
    saveWorkflow(wf);

    const exportPath = path.join(tempUserDataDir, 'exported.workflow.json');
    exportWorkflowToFile(exportPath, wf, '0.4.0');
    expect(fs.existsSync(exportPath)).toBe(true);

    const imported = importWorkflowFromFile(exportPath);
    expect(imported.name).toBe('Exported Workflow');
    expect(imported.id).not.toBe('wf-export');
    expect(loadWorkflows()).toHaveLength(2);
  });

  it('rejects non-json paths, malformed JSON, cyclic imports, and oversized files', () => {
    const wf = makeValidWorkflow('wf-bad', 'Bad');
    expect(() =>
      exportWorkflowToFile(path.join(tempUserDataDir, 'bad.txt'), wf)
    ).toThrow(WorkflowStoreError);

    const badJsonPath = path.join(tempUserDataDir, 'corrupt.json');
    fs.writeFileSync(badJsonPath, '{not valid json', 'utf8');
    expect(() => importWorkflowFromFile(badJsonPath)).toThrow(WorkflowStoreError);

    const cyclicPath = path.join(tempUserDataDir, 'cyclic.json');
    const cyclic = makeValidWorkflow('wf-cyc', 'Cyclic');
    cyclic.edges.push({
      id: 'edge-loop',
      sourceNodeId: cyclic.nodes[cyclic.nodes.length - 1].id,
      targetNodeId: cyclic.nodes[0].id,
    });
    fs.writeFileSync(cyclicPath, JSON.stringify({ workflow: cyclic }), 'utf8');
    expect(() => importWorkflowFromFile(cyclicPath)).toThrow(WorkflowStoreError);

    const hugePath = path.join(tempUserDataDir, 'huge.json');
    fs.writeFileSync(hugePath, 'x'.repeat(MAX_WORKFLOW_IMPORT_BYTES + 16), 'utf8');
    expect(() => importWorkflowFromFile(hugePath)).toThrow(WorkflowStoreError);
  });

  it('enforces MAX_WORKFLOWS_STORED cap', () => {
    const storePath = path.join(tempUserDataDir, 'workflows.json');
    const seed = Array.from({ length: MAX_WORKFLOWS_STORED }, (_, idx) =>
      makeValidWorkflow(`wf-${idx}`, `Workflow ${idx}`)
    );
    fs.writeFileSync(storePath, JSON.stringify(seed), 'utf8');

    expect(() =>
      saveWorkflow(makeValidWorkflow('wf-overflow', 'Overflow'), storePath)
    ).toThrow(WorkflowStoreError);
  });
});
