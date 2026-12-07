import { app } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WorkflowDefinition } from '../../shared/types';
import { MAX_WORKFLOW_ID_LENGTH } from '../../shared/workflows';
import {
  IpcValidationError,
  validateWorkflowDefinition,
  validateWorkflowId,
} from '../security/ipcValidator';

export const MAX_WORKFLOWS_STORED = 100;
export const MAX_WORKFLOW_STORE_BYTES = 2 * 1024 * 1024;
export const MAX_WORKFLOW_IMPORT_BYTES = 256 * 1024;

export class WorkflowStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkflowStoreError';
  }
}

export function getWorkflowsFilePath(): string {
  return path.join(app.getPath('userData'), 'workflows.json');
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function assertCanonicalJsonPath(targetPath: string, mustExist: boolean): string {
  if (typeof targetPath !== 'string' || targetPath.includes('\0') || !targetPath.trim()) {
    throw new WorkflowStoreError('Invalid workflow file path.');
  }
  const resolved = path.resolve(targetPath.trim());
  if (path.extname(resolved).toLowerCase() !== '.json') {
    throw new WorkflowStoreError('Workflow file must use a .json extension.');
  }
  if (mustExist) {
    try {
      return fs.realpathSync(resolved);
    } catch {
      throw new WorkflowStoreError('Selected workflow file could not be accessed.');
    }
  }
  return resolved;
}

function makeUniqueWorkflowId(name: string, existingIds: Set<string>): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const base = slug || 'workflow';
  let candidate = `${base}-${crypto.randomBytes(3).toString('hex')}`;
  while (existingIds.has(candidate) || candidate.length > MAX_WORKFLOW_ID_LENGTH) {
    candidate = `${base.slice(0, 32)}-${crypto.randomBytes(4).toString('hex')}`;
  }
  return candidate;
}

/**
 * Loads persisted user workflows from disk, skipping any corrupt entries.
 */
export function loadWorkflows(
  filePath: string = getWorkflowsFilePath()
): WorkflowDefinition[] {
  try {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_WORKFLOW_STORE_BYTES) {
      return [];
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { workflows?: unknown }).workflows)
        ? (parsed as { workflows: unknown[] }).workflows
        : [];

    const valid: WorkflowDefinition[] = [];
    const seenIds = new Set<string>();
    for (const item of list) {
      if (valid.length >= MAX_WORKFLOWS_STORED) break;
      try {
        const wf = validateWorkflowDefinition(item);
        if (!seenIds.has(wf.id)) {
          seenIds.add(wf.id);
          valid.push(wf);
        }
      } catch {
        // Skip corrupt entries while preserving valid ones
      }
    }
    return valid;
  } catch {
    return [];
  }
}

/**
 * Validates and atomically saves or updates a workflow in `workflows.json`.
 */
export function saveWorkflow(
  rawWorkflow: WorkflowDefinition,
  filePath: string = getWorkflowsFilePath()
): WorkflowDefinition {
  const validated = validateWorkflowDefinition(rawWorkflow);
  const existing = loadWorkflows(filePath);
  const now = new Date().toISOString();
  const idx = existing.findIndex((w) => w.id === validated.id);

  if (idx >= 0) {
    const updated: WorkflowDefinition = {
      ...validated,
      createdAt: existing[idx].createdAt || validated.createdAt || now,
      updatedAt: now,
    };
    const next = [...existing];
    next[idx] = updated;
    writeJsonAtomic(filePath, next);
    return updated;
  }

  if (existing.length >= MAX_WORKFLOWS_STORED) {
    throw new WorkflowStoreError(
      `Cannot save more than ${MAX_WORKFLOWS_STORED} workflows.`
    );
  }

  const created: WorkflowDefinition = {
    ...validated,
    createdAt: validated.createdAt || now,
    updatedAt: now,
  };
  writeJsonAtomic(filePath, [...existing, created]);
  return created;
}

/**
 * Deletes a workflow by ID from `workflows.json`. Returns true if removed.
 */
export function deleteWorkflow(
  rawWorkflowId: string,
  filePath: string = getWorkflowsFilePath()
): boolean {
  const workflowId = validateWorkflowId(rawWorkflowId);
  const existing = loadWorkflows(filePath);
  const next = existing.filter((w) => w.id !== workflowId);
  if (next.length === existing.length) {
    return false;
  }
  writeJsonAtomic(filePath, next);
  return true;
}

/**
 * Exports a validated workflow to a JSON file atomically.
 */
export function exportWorkflowToFile(
  targetPath: string,
  rawWorkflow: WorkflowDefinition,
  appVersion?: string
): WorkflowDefinition {
  const canonicalTarget = assertCanonicalJsonPath(targetPath, false);
  const validated = validateWorkflowDefinition(rawWorkflow);
  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    ...(appVersion ? { appVersion } : {}),
    workflow: validated,
  };
  writeJsonAtomic(canonicalTarget, payload);
  return validated;
}

/**
 * Imports a workflow JSON file, validates its DAG & schema, and saves it atomically.
 */
export function importWorkflowFromFile(
  sourcePath: string,
  filePath: string = getWorkflowsFilePath()
): WorkflowDefinition {
  const canonicalSource = assertCanonicalJsonPath(sourcePath, true);
  let stat: fs.Stats;
  try {
    stat = fs.statSync(canonicalSource);
  } catch {
    throw new WorkflowStoreError('Selected workflow file could not be accessed.');
  }

  if (!stat.isFile()) {
    throw new WorkflowStoreError('Selected workflow path is not a regular file.');
  }

  if (stat.size > MAX_WORKFLOW_IMPORT_BYTES) {
    throw new WorkflowStoreError(
      `Workflow file exceeds maximum allowed size of ${Math.round(MAX_WORKFLOW_IMPORT_BYTES / 1024)} KB.`
    );
  }

  let parsed: unknown;
  try {
    const rawText = fs.readFileSync(canonicalSource, 'utf8');
    parsed = JSON.parse(rawText) as unknown;
  } catch {
    throw new WorkflowStoreError('Workflow file does not contain valid JSON.');
  }

  const candidate =
    typeof parsed === 'object' &&
    parsed !== null &&
    'workflow' in parsed &&
    typeof (parsed as { workflow?: unknown }).workflow === 'object'
      ? (parsed as { workflow: unknown }).workflow
      : parsed;

  let validated: WorkflowDefinition;
  try {
    validated = validateWorkflowDefinition(candidate);
  } catch (err) {
    if (err instanceof IpcValidationError) {
      throw new WorkflowStoreError(err.message);
    }
    throw err;
  }

  const existing = loadWorkflows(filePath);
  if (existing.length >= MAX_WORKFLOWS_STORED) {
    throw new WorkflowStoreError(
      `Cannot import workflow: maximum stored limit (${MAX_WORKFLOWS_STORED}) reached.`
    );
  }

  const existingIds = new Set(existing.map((w) => w.id));
  const id = existingIds.has(validated.id)
    ? makeUniqueWorkflowId(validated.name, existingIds)
    : validated.id;

  const now = new Date().toISOString();
  const imported: WorkflowDefinition = {
    ...validated,
    id,
    createdAt: validated.createdAt || now,
    updatedAt: now,
  };

  writeJsonAtomic(filePath, [...existing, imported]);
  return imported;
}
