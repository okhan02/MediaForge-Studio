import { app } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPresetBundle,
  MAX_PRESET_BUNDLE_BYTES,
  MAX_PRESET_NAME_LENGTH,
  MAX_PRESETS_STORED,
  PresetValidationError,
  validatePresetBundlePayload,
  validateSavePresetInput,
  validateStoredPreset,
} from '../shared/presets';
import type {
  CustomPreset,
  PresetImportSkippedItem,
  SavePresetInput,
} from '../shared/types';

export function getPresetsFilePath(): string {
  return path.join(app.getPath('userData'), 'presets.json');
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function makeUniquePresetId(name: string, existingIds: Set<string>): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const base = slug || 'preset';
  let candidate = `${base}-${crypto.randomBytes(3).toString('hex')}`;
  while (existingIds.has(candidate)) {
    candidate = `${base}-${crypto.randomBytes(4).toString('hex')}`;
  }
  return candidate;
}

function makeUniquePresetName(
  desiredName: string,
  existingNamesLower: Set<string>
): string {
  if (!existingNamesLower.has(desiredName.toLowerCase())) {
    return desiredName;
  }
  for (let i = 2; i <= 9999; i += 1) {
    const suffix = ` (${i})`;
    const maxBase = Math.max(1, MAX_PRESET_NAME_LENGTH - suffix.length);
    const candidate = `${desiredName.slice(0, maxBase)}${suffix}`;
    if (!existingNamesLower.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return `${desiredName.slice(0, MAX_PRESET_NAME_LENGTH - 7)}-${crypto.randomBytes(3).toString('hex')}`;
}

export function loadPresets(filePath: string = getPresetsFilePath()): CustomPreset[] {
  try {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_PRESET_BUNDLE_BYTES * 4) {
      return [];
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { presets?: unknown }).presets)
        ? (parsed as { presets: unknown[] }).presets
        : [];

    const valid: CustomPreset[] = [];
    const seenIds = new Set<string>();
    for (const item of list) {
      if (valid.length >= MAX_PRESETS_STORED) break;
      try {
        const preset = validateStoredPreset(item);
        if (!seenIds.has(preset.id)) {
          seenIds.add(preset.id);
          valid.push(preset);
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

export function savePreset(
  rawInput: SavePresetInput,
  filePath: string = getPresetsFilePath()
): CustomPreset {
  const input = validateSavePresetInput(rawInput);
  const existing = loadPresets(filePath);
  const now = new Date().toISOString();

  const existingIdx = input.id ? existing.findIndex((p) => p.id === input.id) : -1;

  if (existingIdx >= 0) {
    const current = existing[existingIdx];
    const otherNamesLower = new Set(
      existing.filter((_, idx) => idx !== existingIdx).map((p) => p.name.toLowerCase())
    );
    const resolvedName = makeUniquePresetName(input.name, otherNamesLower);
    const updated: CustomPreset = {
      id: current.id,
      name: resolvedName,
      description: input.description ?? '',
      category: input.category ?? current.category,
      defaultSuffix: input.defaultSuffix ?? current.defaultSuffix,
      configPatch: input.configPatch,
      createdAt: current.createdAt,
      updatedAt: now,
    };
    const next = [...existing];
    next[existingIdx] = updated;
    writeJsonAtomic(filePath, next);
    return updated;
  }

  if (existing.length >= MAX_PRESETS_STORED) {
    throw new PresetValidationError(
      `Cannot save more than ${MAX_PRESETS_STORED} custom presets.`
    );
  }

  const existingIds = new Set(existing.map((p) => p.id));
  const existingNamesLower = new Set(existing.map((p) => p.name.toLowerCase()));
  const id =
    input.id && !existingIds.has(input.id)
      ? input.id
      : makeUniquePresetId(input.name, existingIds);
  const name = makeUniquePresetName(input.name, existingNamesLower);

  const created: CustomPreset = {
    id,
    name,
    description: input.description ?? '',
    category: input.category ?? 'utilities',
    defaultSuffix: input.defaultSuffix ?? '_custom',
    configPatch: input.configPatch,
    createdAt: now,
    updatedAt: now,
  };

  writeJsonAtomic(filePath, [...existing, created]);
  return created;
}

export function deletePreset(
  presetId: string,
  filePath: string = getPresetsFilePath()
): boolean {
  const existing = loadPresets(filePath);
  const next = existing.filter((p) => p.id !== presetId);
  if (next.length === existing.length) {
    return false;
  }
  writeJsonAtomic(filePath, next);
  return true;
}

export function exportPresetsToFile(
  targetPath: string,
  presetIds?: string[],
  filePath: string = getPresetsFilePath(),
  appVersion?: string
): number {
  const existing = loadPresets(filePath);
  const selected =
    presetIds && presetIds.length > 0
      ? (() => {
          const wanted = new Set(presetIds);
          return existing.filter((p) => wanted.has(p.id));
        })()
      : existing;

  const bundle = buildPresetBundle(selected, appVersion);
  writeJsonAtomic(targetPath, bundle);
  return selected.length;
}

export function importPresetsFromFile(
  sourcePath: string,
  filePath: string = getPresetsFilePath()
): {
  imported: CustomPreset[];
  skipped: PresetImportSkippedItem[];
  totalPresets: number;
} {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(sourcePath);
  } catch {
    throw new PresetValidationError('Selected preset file could not be accessed.');
  }

  if (!stat.isFile()) {
    throw new PresetValidationError('Selected preset path is not a regular file.');
  }

  if (stat.size > MAX_PRESET_BUNDLE_BYTES) {
    throw new PresetValidationError(
      `Preset file exceeds maximum allowed size of ${Math.round(MAX_PRESET_BUNDLE_BYTES / 1024)} KB.`
    );
  }

  let parsed: unknown;
  try {
    const rawText = fs.readFileSync(sourcePath, 'utf8');
    parsed = JSON.parse(rawText) as unknown;
  } catch {
    throw new PresetValidationError('Preset file does not contain valid JSON.');
  }

  const { validPresets, skipped } = validatePresetBundlePayload(parsed);
  const existing = loadPresets(filePath);
  const existingIds = new Set(existing.map((p) => p.id));
  const existingNamesLower = new Set(existing.map((p) => p.name.toLowerCase()));
  const imported: CustomPreset[] = [];
  const next = [...existing];
  const now = new Date().toISOString();

  validPresets.forEach((candidate, idx) => {
    if (next.length >= MAX_PRESETS_STORED) {
      skipped.push({
        index: idx,
        name: candidate.name,
        reason: `Maximum stored presets limit (${MAX_PRESETS_STORED}) reached.`,
      });
      return;
    }

    const id = existingIds.has(candidate.id)
      ? makeUniquePresetId(candidate.name, existingIds)
      : candidate.id;
    const name = makeUniquePresetName(candidate.name, existingNamesLower);

    existingIds.add(id);
    existingNamesLower.add(name.toLowerCase());

    const stored: CustomPreset = {
      ...candidate,
      id,
      name,
      updatedAt: now,
    };
    imported.push(stored);
    next.push(stored);
  });

  if (imported.length > 0) {
    writeJsonAtomic(filePath, next);
  }

  return {
    imported,
    skipped,
    totalPresets: next.length,
  };
}
