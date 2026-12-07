import fs from 'node:fs';
import path from 'node:path';

export type PathSafetyErrorCode =
  | 'EMPTY_PATH'
  | 'CONTROL_CHARS'
  | 'PROTOCOL_REJECTED'
  | 'LEADING_DASH'
  | 'DEVICE_OR_UNC_EDGE'
  | 'TRAVERSAL_REJECTED'
  | 'RESERVED_NAME'
  | 'INVALID_FILENAME'
  | 'NOT_FOUND'
  | 'NOT_A_FILE'
  | 'NOT_A_DIRECTORY'
  | 'OUTPUT_EQUALS_INPUT'
  | 'OUTPUT_EXISTS_NO_OVERWRITE';

export type PathValidationResult =
  | {
      valid: true;
      resolvedPath: string;
      canonicalPath: string;
      compareKey: string;
      fileSizeBytes?: number;
    }
  | {
      valid: false;
      code: PathSafetyErrorCode;
      error: string;
    };

// Matches URL/FFmpeg protocol prefixes (2+ chars before ':') so single-letter Windows drives (C:\) are preserved.
const PROTOCOL_PREFIX_RE = /^[a-zA-Z][a-zA-Z0-9+.-]+:/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;
const WINDOWS_DEVICE_NAMESPACE_RE = /^(?:\\\\|\/\/)[.?](?:\\|\/)/;
const WINDOWS_DRIVE_RELATIVE_RE = /^[A-Za-z]:(?![\\/])/;
const WINDOWS_RESERVED_NAME_RE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;
const INVALID_FILENAME_CHARS_RE = /[<>:"|?*]/;

function checkRawPathSyntax(
  rawPath: string,
  roleLabel: string
): { ok: true; trimmed: string } | { ok: false; code: PathSafetyErrorCode; error: string } {
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0) {
    return { ok: false, code: 'EMPTY_PATH', error: `${roleLabel} path is empty.` };
  }

  const trimmed = rawPath.trim();

  if (CONTROL_CHAR_RE.test(trimmed)) {
    return {
      ok: false,
      code: 'CONTROL_CHARS',
      error: `${roleLabel} path contains invalid control characters.`,
    };
  }

  if (trimmed.startsWith('-')) {
    return {
      ok: false,
      code: 'LEADING_DASH',
      error: `${roleLabel} path cannot start with '-' (flag-like path rejected).`,
    };
  }

  if (PROTOCOL_PREFIX_RE.test(trimmed)) {
    return {
      ok: false,
      code: 'PROTOCOL_REJECTED',
      error: `${roleLabel} path must be a local filesystem path, not a URL or protocol stream.`,
    };
  }

  if (WINDOWS_DEVICE_NAMESPACE_RE.test(trimmed)) {
    return {
      ok: false,
      code: 'DEVICE_OR_UNC_EDGE',
      error: `${roleLabel} path cannot target a Windows device or pipe namespace.`,
    };
  }

  if (WINDOWS_DRIVE_RELATIVE_RE.test(trimmed)) {
    return {
      ok: false,
      code: 'DEVICE_OR_UNC_EDGE',
      error: `${roleLabel} path cannot use a drive-relative Windows path (missing separator after ':').`,
    };
  }

  if (trimmed.startsWith('\\\\') || trimmed.startsWith('//')) {
    const uncParts = trimmed.split(/[\\/]+/).filter(Boolean);
    if (uncParts.length < 3) {
      return {
        ok: false,
        code: 'DEVICE_OR_UNC_EDGE',
        error: `${roleLabel} UNC path is incomplete (expected \\\\server\\share\\path).`,
      };
    }
  }

  return { ok: true, trimmed };
}

function hasTraversalSegment(rawPath: string): boolean {
  return rawPath.split(/[\\/]+/).some((seg) => seg === '..');
}

function validateFileNameComponent(
  fileName: string
): { ok: true } | { ok: false; code: PathSafetyErrorCode; error: string } {
  if (!fileName || fileName === '.' || fileName === '..') {
    return {
      ok: false,
      code: 'INVALID_FILENAME',
      error: `Invalid output file name: "${fileName}".`,
    };
  }

  if (WINDOWS_RESERVED_NAME_RE.test(fileName)) {
    return {
      ok: false,
      code: 'RESERVED_NAME',
      error: `Output file name "${fileName}" uses a reserved Windows device name.`,
    };
  }

  if (INVALID_FILENAME_CHARS_RE.test(fileName)) {
    return {
      ok: false,
      code: 'INVALID_FILENAME',
      error: `Output file name "${fileName}" contains invalid characters.`,
    };
  }

  if (process.platform === 'win32' && (fileName.endsWith('.') || fileName.endsWith(' '))) {
    return {
      ok: false,
      code: 'INVALID_FILENAME',
      error: `Output file name "${fileName}" cannot end with a dot or space on Windows.`,
    };
  }

  return { ok: true };
}

/**
 * Returns true if the path exists on disk OR is a symlink (even if dangling).
 */
export function existsOrSymlink(targetPath: string): boolean {
  try {
    fs.lstatSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

function realpathSafe(targetPath: string): string {
  return typeof fs.realpathSync.native === 'function'
    ? fs.realpathSync.native(targetPath)
    : fs.realpathSync(targetPath);
}

/**
 * Resolves symlinks and junctions even when the target leaf or nested output
 * directories do not yet exist, by canonicalizing the deepest existing ancestor.
 */
export function canonicalizePath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (fs.existsSync(resolved)) {
    try {
      return realpathSafe(resolved);
    } catch {
      return resolved;
    }
  }

  const missingSegments: string[] = [];
  let current = resolved;

  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) {
      return resolved;
    }
    missingSegments.push(path.basename(current));
    current = parent;
  }

  let canonicalBase = current;
  try {
    canonicalBase = realpathSafe(current);
  } catch {
    canonicalBase = current;
  }

  return path.join(canonicalBase, ...missingSegments.reverse());
}

export function toCompareKey(canonicalPath: string): string {
  const normalized = path.normalize(canonicalPath);
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

export function canonicalizeForCompare(targetPath: string): string {
  return toCompareKey(canonicalizePath(targetPath));
}

export function validateLocalInputFile(rawPath: string): PathValidationResult {
  const syntax = checkRawPathSyntax(rawPath, 'Input');
  if (!syntax.ok) {
    return { valid: false, code: syntax.code, error: syntax.error };
  }

  const resolvedPath = path.resolve(syntax.trimmed);

  let stat: fs.Stats;
  try {
    stat = fs.statSync(resolvedPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') {
      return {
        valid: false,
        code: 'NOT_FOUND',
        error: `Input file does not exist: ${resolvedPath}`,
      };
    }
    return {
      valid: false,
      code: 'NOT_FOUND',
      error: `Unable to access input file "${resolvedPath}": ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!stat.isFile()) {
    return {
      valid: false,
      code: 'NOT_A_FILE',
      error: `Input path is not a regular file: ${resolvedPath}`,
    };
  }

  const canonicalPath = canonicalizePath(resolvedPath);
  const compareKey = toCompareKey(canonicalPath);

  return {
    valid: true,
    resolvedPath,
    canonicalPath,
    compareKey,
    fileSizeBytes: stat.size,
  };
}

export interface OutputValidationOptions {
  outputPath: string;
  inputPath?: string;
  overwrite: boolean;
  outputDir?: string;
  outputFileName?: string;
}

export function validateOutputTarget(options: OutputValidationOptions): PathValidationResult {
  if (options.outputFileName !== undefined && options.outputFileName.trim().length > 0) {
    const rawName = options.outputFileName.trim();
    if (CONTROL_CHAR_RE.test(rawName)) {
      return {
        valid: false,
        code: 'CONTROL_CHARS',
        error: 'Output file name contains invalid control characters.',
      };
    }
    if (rawName.startsWith('-')) {
      return {
        valid: false,
        code: 'LEADING_DASH',
        error: 'Output file name cannot start with "-".',
      };
    }
    if (/[\\/]/.test(rawName) || hasTraversalSegment(rawName)) {
      return {
        valid: false,
        code: 'TRAVERSAL_REJECTED',
        error: 'Output file name cannot contain path separators or traversal segments.',
      };
    }
    if (PROTOCOL_PREFIX_RE.test(rawName) || /^[A-Za-z]:/.test(rawName)) {
      return {
        valid: false,
        code: 'INVALID_FILENAME',
        error: 'Output file name cannot contain a drive prefix or protocol.',
      };
    }
    const nameCheck = validateFileNameComponent(rawName);
    if (!nameCheck.ok) {
      return { valid: false, code: nameCheck.code, error: nameCheck.error };
    }
  }

  if (options.outputDir !== undefined && options.outputDir.trim().length > 0) {
    const dirSyntax = checkRawPathSyntax(options.outputDir, 'Output directory');
    if (!dirSyntax.ok) {
      return { valid: false, code: dirSyntax.code, error: dirSyntax.error };
    }
    if (hasTraversalSegment(dirSyntax.trimmed)) {
      return {
        valid: false,
        code: 'TRAVERSAL_REJECTED',
        error: 'Output directory cannot contain ".." traversal segments.',
      };
    }
    const resolvedDir = path.resolve(dirSyntax.trimmed);
    if (fs.existsSync(resolvedDir)) {
      try {
        if (!fs.statSync(resolvedDir).isDirectory()) {
          return {
            valid: false,
            code: 'NOT_A_DIRECTORY',
            error: `Output directory path is not a directory: ${resolvedDir}`,
          };
        }
      } catch (err) {
        return {
          valid: false,
          code: 'NOT_A_DIRECTORY',
          error: `Unable to inspect output directory "${resolvedDir}": ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    }
  }

  const outSyntax = checkRawPathSyntax(options.outputPath, 'Output');
  if (!outSyntax.ok) {
    return { valid: false, code: outSyntax.code, error: outSyntax.error };
  }

  if (hasTraversalSegment(outSyntax.trimmed)) {
    return {
      valid: false,
      code: 'TRAVERSAL_REJECTED',
      error: 'Output path cannot contain ".." traversal segments.',
    };
  }

  const resolvedPath = path.resolve(outSyntax.trimmed);
  const parentDir = path.dirname(resolvedPath);
  if (parentDir === resolvedPath) {
    return {
      valid: false,
      code: 'INVALID_FILENAME',
      error: `Output path cannot be a filesystem root: ${resolvedPath}`,
    };
  }

  const baseCheck = validateFileNameComponent(path.basename(resolvedPath));
  if (!baseCheck.ok) {
    return { valid: false, code: baseCheck.code, error: baseCheck.error };
  }

  if (fs.existsSync(parentDir)) {
    try {
      if (!fs.statSync(parentDir).isDirectory()) {
        return {
          valid: false,
          code: 'NOT_A_DIRECTORY',
          error: `Output parent path is not a directory: ${parentDir}`,
        };
      }
    } catch (err) {
      return {
        valid: false,
        code: 'NOT_A_DIRECTORY',
        error: `Unable to inspect output parent directory "${parentDir}": ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  const canonicalPath = canonicalizePath(resolvedPath);
  const compareKey = toCompareKey(canonicalPath);

  if (options.inputPath && options.inputPath.trim().length > 0) {
    const inputCompareKey = canonicalizeForCompare(options.inputPath);
    if (compareKey === inputCompareKey) {
      return {
        valid: false,
        code: 'OUTPUT_EQUALS_INPUT',
        error: 'Output path resolves to the same file as the input file. Choose a distinct output path.',
      };
    }
  }

  if (existsOrSymlink(resolvedPath)) {
    try {
      const lstat = fs.lstatSync(resolvedPath);
      if (lstat.isDirectory()) {
        return {
          valid: false,
          code: 'NOT_A_FILE',
          error: `Output path points to an existing directory: ${resolvedPath}`,
        };
      }
    } catch {
      // Ignore lstat race; handled by overwrite check below
    }

    if (!options.overwrite) {
      return {
        valid: false,
        code: 'OUTPUT_EXISTS_NO_OVERWRITE',
        error: 'Output file already exists and overwrite (-y) is disabled.',
      };
    }
  }

  return {
    valid: true,
    resolvedPath,
    canonicalPath,
    compareKey,
  };
}

export function assertValidLocalInputFile(rawPath: string): {
  resolvedPath: string;
  canonicalPath: string;
  compareKey: string;
  fileSizeBytes: number;
} {
  const result = validateLocalInputFile(rawPath);
  if (!result.valid) {
    throw new Error(result.error);
  }
  return {
    resolvedPath: result.resolvedPath,
    canonicalPath: result.canonicalPath,
    compareKey: result.compareKey,
    fileSizeBytes: result.fileSizeBytes ?? 0,
  };
}

export function assertValidOutputTarget(options: OutputValidationOptions): {
  resolvedPath: string;
  canonicalPath: string;
  compareKey: string;
} {
  const result = validateOutputTarget(options);
  if (!result.valid) {
    throw new Error(result.error);
  }
  return {
    resolvedPath: result.resolvedPath,
    canonicalPath: result.canonicalPath,
    compareKey: result.compareKey,
  };
}

export type WatchFolderPathValidationResult =
  | {
      valid: true;
      canonicalWatchDir: string;
      canonicalOutputDir: string;
    }
  | {
      valid: false;
      error: string;
    };

function normalizeDirCompareKey(dirPath: string): string {
  const cleaned = path.resolve(dirPath).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? cleaned.toLowerCase() : cleaned;
}

function canonicalizeDirectoryPath(
  rawDir: string,
  mustExist: boolean
): { ok: true; canonicalPath: string } | { ok: false; error: string } {
  const resolved = path.resolve(rawDir);
  if (fs.existsSync(resolved)) {
    let stat: fs.Stats;
    try {
      stat = fs.statSync(resolved);
    } catch {
      return { ok: false, error: `Directory could not be accessed: ${resolved}` };
    }
    if (!stat.isDirectory()) {
      return { ok: false, error: `Path is not a directory: ${resolved}` };
    }
    try {
      return { ok: true, canonicalPath: fs.realpathSync(resolved) };
    } catch {
      return { ok: true, canonicalPath: resolved };
    }
  }
  if (mustExist) {
    return { ok: false, error: `Watch folder does not exist: ${resolved}` };
  }
  // Canonicalize nearest existing parent so symlinks/junctions are resolved
  const parts: string[] = [];
  let cursor = resolved;
  while (!fs.existsSync(cursor)) {
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    parts.unshift(path.basename(cursor));
    cursor = parent;
  }
  try {
    const base = fs.existsSync(cursor) ? fs.realpathSync(cursor) : cursor;
    return { ok: true, canonicalPath: path.join(base, ...parts) };
  } catch {
    return { ok: true, canonicalPath: resolved };
  }
}

/**
 * Validates watch folder and output directory paths:
 * - Rejects control chars, protocols, leading dashes, traversal (`..`), and device namespaces.
 * - Canonicalizes both directories.
 * - Refuses `outputDir === folderPath` or `outputDir` inside `folderPath` to prevent infinite loops.
 */
export function validateWatchFolderPaths(
  folderPath: string,
  outputDir: string
): WatchFolderPathValidationResult {
  const watchSyntax = checkRawPathSyntax(folderPath, 'Watch folder');
  if (!watchSyntax.ok) {
    return { valid: false, error: watchSyntax.error };
  }
  if (hasTraversalSegment(watchSyntax.trimmed)) {
    return { valid: false, error: 'Watch folder path must not contain traversal segments (..).' };
  }

  const outSyntax = checkRawPathSyntax(outputDir, 'Output directory');
  if (!outSyntax.ok) {
    return { valid: false, error: outSyntax.error };
  }
  if (hasTraversalSegment(outSyntax.trimmed)) {
    return { valid: false, error: 'Output directory path must not contain traversal segments (..).' };
  }

  const watchCanon = canonicalizeDirectoryPath(watchSyntax.trimmed, true);
  if (!watchCanon.ok) {
    return { valid: false, error: watchCanon.error };
  }

  const outCanon = canonicalizeDirectoryPath(outSyntax.trimmed, false);
  if (!outCanon.ok) {
    return { valid: false, error: outCanon.error };
  }

  const watchKey = normalizeDirCompareKey(watchCanon.canonicalPath);
  const outKey = normalizeDirCompareKey(outCanon.canonicalPath);
  const rel = path.relative(watchKey, outKey);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    return {
      valid: false,
      error: 'Output directory must be outside the watch folder to prevent infinite processing loops.',
    };
  }

  return {
    valid: true,
    canonicalWatchDir: watchCanon.canonicalPath,
    canonicalOutputDir: outCanon.canonicalPath,
  };
}
