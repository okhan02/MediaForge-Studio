import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings, ShellSyntax } from '../shared/types';

export function getDefaultSettings(): AppSettings {
  return {
    ffmpegPath: '',
    ffprobePath: '',
    ffplayPath: '',
    defaultOutputDir: '',
    defaultOutputSuffix: '_forge',
    shellSyntax: process.platform === 'win32' ? 'powershell' : 'bash',
    overwriteByDefault: false,
    maxConcurrency: 1,
    maxHardwareConcurrency: 1,
  };
}

function isValidShellSyntax(value: unknown): value is ShellSyntax {
  return value === 'powershell' || value === 'bash';
}

function sanitizeSettingString(value: unknown, fallback: string, maxLength = 4096): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/\0/g, '').trim();
  return cleaned.length <= maxLength ? cleaned : cleaned.slice(0, maxLength);
}

export function normalizeSettings(input?: Partial<AppSettings> | null): AppSettings {
  const defaults = getDefaultSettings();
  const raw = input ?? {};

  const ffmpegPath = sanitizeSettingString(raw.ffmpegPath, defaults.ffmpegPath);
  const ffprobePath = sanitizeSettingString(raw.ffprobePath, defaults.ffprobePath);
  const ffplayPath = sanitizeSettingString(raw.ffplayPath, defaults.ffplayPath);
  const defaultOutputDir = sanitizeSettingString(raw.defaultOutputDir, defaults.defaultOutputDir);
  const rawSuffix = sanitizeSettingString(raw.defaultOutputSuffix, '', 64).replace(/[\\/]/g, '');
  const defaultOutputSuffix = rawSuffix.length > 0 ? rawSuffix : defaults.defaultOutputSuffix;
  const shellSyntax: ShellSyntax = isValidShellSyntax(raw.shellSyntax)
    ? raw.shellSyntax
    : defaults.shellSyntax;
  const overwriteByDefault =
    typeof raw.overwriteByDefault === 'boolean'
      ? raw.overwriteByDefault
      : defaults.overwriteByDefault;
  const maxConcurrency =
    typeof raw.maxConcurrency === 'number' &&
    Number.isInteger(raw.maxConcurrency) &&
    raw.maxConcurrency >= 1 &&
    raw.maxConcurrency <= 4
      ? raw.maxConcurrency
      : defaults.maxConcurrency;
  const maxHardwareConcurrency =
    typeof raw.maxHardwareConcurrency === 'number' &&
    Number.isInteger(raw.maxHardwareConcurrency) &&
    raw.maxHardwareConcurrency >= 1 &&
    raw.maxHardwareConcurrency <= 2
      ? raw.maxHardwareConcurrency
      : defaults.maxHardwareConcurrency;

  return {
    ffmpegPath,
    ffprobePath,
    ffplayPath,
    defaultOutputDir,
    defaultOutputSuffix,
    shellSyntax,
    overwriteByDefault,
    maxConcurrency,
    maxHardwareConcurrency,
  };
}

export function getSettingsFilePath(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

export function loadSettings(): AppSettings {
  const filePath = getSettingsFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      return getDefaultSettings();
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return normalizeSettings(parsed);
  } catch {
    return getDefaultSettings();
  }
}

export function saveSettings(patch: Partial<AppSettings>): AppSettings {
  const current = loadSettings();
  const next = normalizeSettings({ ...current, ...patch });
  const filePath = getSettingsFilePath();
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });

  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
  return next;
}
