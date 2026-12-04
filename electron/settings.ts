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
  };
}

function isValidShellSyntax(value: unknown): value is ShellSyntax {
  return value === 'powershell' || value === 'bash';
}

export function normalizeSettings(input?: Partial<AppSettings> | null): AppSettings {
  const defaults = getDefaultSettings();
  const raw = input ?? {};

  const ffmpegPath = typeof raw.ffmpegPath === 'string' ? raw.ffmpegPath.trim() : defaults.ffmpegPath;
  const ffprobePath = typeof raw.ffprobePath === 'string' ? raw.ffprobePath.trim() : defaults.ffprobePath;
  const ffplayPath = typeof raw.ffplayPath === 'string' ? raw.ffplayPath.trim() : defaults.ffplayPath;
  const defaultOutputDir =
    typeof raw.defaultOutputDir === 'string' ? raw.defaultOutputDir.trim() : defaults.defaultOutputDir;
  const rawSuffix =
    typeof raw.defaultOutputSuffix === 'string' ? raw.defaultOutputSuffix.trim() : '';
  const defaultOutputSuffix = rawSuffix.length > 0 ? rawSuffix : defaults.defaultOutputSuffix;
  const shellSyntax: ShellSyntax = isValidShellSyntax(raw.shellSyntax)
    ? raw.shellSyntax
    : defaults.shellSyntax;
  const overwriteByDefault =
    typeof raw.overwriteByDefault === 'boolean'
      ? raw.overwriteByDefault
      : defaults.overwriteByDefault;

  return {
    ffmpegPath,
    ffprobePath,
    ffplayPath,
    defaultOutputDir,
    defaultOutputSuffix,
    shellSyntax,
    overwriteByDefault,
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
