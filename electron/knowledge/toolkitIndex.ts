import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  KNOWLEDGE_ALLOWLIST,
  KNOWLEDGE_ALLOWLIST_MAP,
  extractArticleMetadata,
  parseMarkdownToBlocks,
  searchKnowledgeIndex,
  type KnowledgeAllowlistEntry,
} from '../../shared/knowledge';
import type {
  KnowledgeArticle,
  KnowledgeArticleSummary,
  KnowledgeSearchResult,
} from '../../shared/types';
import { canonicalizePath, toCompareKey } from '../security/pathSafety';

const MAX_ARTICLE_BYTES = 512 * 1024; // 512 KiB safety cap

export function resolveToolkitRoot(options?: {
  isPackaged?: boolean;
  resourcesPath?: string;
  appPath?: string;
}): string {
  const isPackaged = options?.isPackaged ?? app?.isPackaged ?? false;
  if (isPackaged) {
    const resPath = options?.resourcesPath ?? process.resourcesPath;
    return path.join(resPath, 'toolkit');
  }
  const appPath = options?.appPath ?? app?.getAppPath() ?? process.cwd();
  return path.join(appPath, 'toolkit');
}

function isWithinCanonicalRoot(canonicalRoot: string, canonicalTarget: string): boolean {
  const rootKey = toCompareKey(canonicalRoot);
  const targetKey = toCompareKey(canonicalTarget);
  if (targetKey === rootKey) return false;
  const prefix = rootKey.endsWith(path.sep) ? rootKey : `${rootKey}${path.sep}`;
  return targetKey.startsWith(prefix);
}

/**
 * Resolves an allowlisted Knowledge Center article ID to a confined canonical
 * `.md` file path inside `toolkitRoot`, rejecting traversal and symlink escapes.
 */
export function resolveAllowedArticlePath(
  toolkitRoot: string,
  articleId: string
): { entry: KnowledgeAllowlistEntry; canonicalPath: string } {
  if (typeof articleId !== 'string' || articleId.trim().length === 0) {
    throw new Error('Knowledge article ID is required.');
  }
  if (articleId.includes('..') || articleId.includes('\\') || articleId.includes('\0')) {
    throw new Error('Invalid knowledge article ID.');
  }

  const entry = KNOWLEDGE_ALLOWLIST_MAP.get(articleId);
  if (!entry) {
    throw new Error(`Unknown or disallowed knowledge article ID: "${articleId}".`);
  }

  if (!entry.relativePath.toLowerCase().endsWith('.md')) {
    throw new Error('Only Markdown knowledge articles are allowed.');
  }

  const canonicalRoot = canonicalizePath(toolkitRoot);
  const candidate = path.resolve(canonicalRoot, entry.relativePath);
  const canonicalTarget = canonicalizePath(candidate);

  if (!isWithinCanonicalRoot(canonicalRoot, canonicalTarget)) {
    throw new Error(`Knowledge article path escapes toolkit root: "${articleId}".`);
  }

  const stat = fs.statSync(canonicalTarget);
  if (!stat.isFile()) {
    throw new Error(`Knowledge article is not a regular file: "${articleId}".`);
  }
  if (stat.size > MAX_ARTICLE_BYTES) {
    throw new Error(`Knowledge article exceeds size limit: "${articleId}".`);
  }

  return { entry, canonicalPath: canonicalTarget };
}

interface CachedKnowledgeIndex {
  rootKey: string;
  summaries: KnowledgeArticleSummary[];
  bodyById: Map<string, string>;
}

let cachedIndex: CachedKnowledgeIndex | null = null;

export function clearKnowledgeIndexCache(): void {
  cachedIndex = null;
}

export function loadKnowledgeIndex(toolkitRoot?: string): KnowledgeArticleSummary[] {
  const root = toolkitRoot ?? resolveToolkitRoot();
  const canonicalRoot = canonicalizePath(root);
  const rootKey = toCompareKey(canonicalRoot);

  if (cachedIndex && cachedIndex.rootKey === rootKey) {
    return cachedIndex.summaries;
  }

  const summaries: KnowledgeArticleSummary[] = [];
  const bodyById = new Map<string, string>();

  for (const entry of KNOWLEDGE_ALLOWLIST) {
    try {
      const { canonicalPath } = resolveAllowedArticlePath(canonicalRoot, entry.id);
      const raw = fs.readFileSync(canonicalPath, 'utf8');
      const blocks = parseMarkdownToBlocks(raw);
      summaries.push(extractArticleMetadata(entry, blocks));
      bodyById.set(entry.id, raw);
    } catch {
      // Skip missing or confined-check failures without failing the whole index
    }
  }

  cachedIndex = { rootKey, summaries, bodyById };
  return summaries;
}

export function getKnowledgeArticle(
  articleId: string,
  toolkitRoot?: string
): KnowledgeArticle {
  const root = toolkitRoot ?? resolveToolkitRoot();
  const { entry, canonicalPath } = resolveAllowedArticlePath(root, articleId);
  const raw = fs.readFileSync(canonicalPath, 'utf8');
  const blocks = parseMarkdownToBlocks(raw);
  const summary = extractArticleMetadata(entry, blocks);

  return {
    ...summary,
    blocks,
    sourcePath: `toolkit/${entry.relativePath}`,
  };
}

export function searchKnowledge(
  query: string,
  toolkitRoot?: string
): KnowledgeSearchResult[] {
  const root = toolkitRoot ?? resolveToolkitRoot();
  const summaries = loadKnowledgeIndex(root);
  const bodyById = cachedIndex?.bodyById;
  return searchKnowledgeIndex(summaries, query, bodyById);
}
