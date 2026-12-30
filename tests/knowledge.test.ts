import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
  KNOWLEDGE_ALLOWLIST,
  extractArticleMetadata,
  getKnowledgeArticleIdForError,
  getKnowledgeArticleIdForSection,
  parseInlineMarkdown,
  parseMarkdownToBlocks,
  searchKnowledgeIndex,
} from '../shared/knowledge';
import {
  clearKnowledgeIndexCache,
  getKnowledgeArticle,
  loadKnowledgeIndex,
  resolveAllowedArticlePath,
  searchKnowledge,
} from '../electron/knowledge/toolkitIndex';
import {
  validateKnowledgeArticleId,
  validateKnowledgeSearchQuery,
} from '../electron/security/ipcValidator';

const REPO_TOOLKIT_ROOT = path.resolve(__dirname, '..', 'toolkit');

describe('R16-A Toolkit Knowledge Center Engine', () => {
  beforeEach(() => {
    clearKnowledgeIndexCache();
  });

  afterEach(() => {
    clearKnowledgeIndexCache();
  });

  it('indexes all 26 allowlisted toolkit Markdown files and excludes internal/template files', () => {
    expect(KNOWLEDGE_ALLOWLIST).toHaveLength(26);

    const summaries = loadKnowledgeIndex(REPO_TOOLKIT_ROOT);
    expect(summaries).toHaveLength(26);

    const ids = new Set(summaries.map((s) => s.id));
    expect(ids.has('capabilities/hardware')).toBe(true);
    expect(ids.has('workflows/troubleshooting')).toBe(true);
    expect(ids.has('docs/shell-quoting')).toBe(true);
    expect(ids.has('recipes/common-recipes')).toBe(true);

    // Excluded files must never appear
    for (const summary of summaries) {
      expect(summary.id).not.toMatch(/templates|cursor|github|license|readme|skill/i);
    }
  });

  it('rejects traversal, backslashes, null bytes, and non-allowlisted article IDs', () => {
    expect(() => resolveAllowedArticlePath(REPO_TOOLKIT_ROOT, '../package.json')).toThrow();
    expect(() => resolveAllowedArticlePath(REPO_TOOLKIT_ROOT, 'docs/../../secret')).toThrow();
    expect(() => resolveAllowedArticlePath(REPO_TOOLKIT_ROOT, 'docs\\getting-started')).toThrow();
    expect(() => resolveAllowedArticlePath(REPO_TOOLKIT_ROOT, 'docs/getting-started\0')).toThrow();
    expect(() => resolveAllowedArticlePath(REPO_TOOLKIT_ROOT, 'templates/task-intake')).toThrow();
    expect(() => resolveAllowedArticlePath(REPO_TOOLKIT_ROOT, 'capabilities/nonexistent')).toThrow();
  });

  it('rejects symlinks that escape the canonical toolkit root', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-knowledge-'));
    const fakeToolkit = path.join(tmpRoot, 'toolkit');
    const outsideDir = path.join(tmpRoot, 'outside');
    const docsDir = path.join(fakeToolkit, 'docs');
    fs.mkdirSync(docsDir, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });

    const outsideFile = path.join(outsideDir, 'secret.md');
    fs.writeFileSync(outsideFile, '# Secret\nShould not be readable.', 'utf8');

    const linkPath = path.join(docsDir, 'GETTING-STARTED.md');
    try {
      fs.symlinkSync(outsideFile, linkPath, 'file');
    } catch {
      // Windows without Developer Mode / symlink privilege: skip symlink creation safely
      fs.rmSync(tmpRoot, { recursive: true, force: true });
      return;
    }

    try {
      expect(() => resolveAllowedArticlePath(fakeToolkit, 'docs/getting-started')).toThrow(
        /escapes toolkit root/i
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('parses headings, paragraphs, code blocks, lists, tables, and blockquotes safely', () => {
    const md = [
      '# Hardware Acceleration',
      '',
      'Use verified encoders for speed.',
      '',
      '> Always keep `-n` enabled.',
      '',
      '## Example',
      '',
      '```bash',
      'ffmpeg -n -i in.mp4 -c:v libx264 out.mp4',
      '```',
      '',
      '- NVENC',
      '- QSV',
      '',
      '| Encoder | Type |',
      '| --- | --- |',
      '| libx264 | Software |',
    ].join('\n');

    const blocks = parseMarkdownToBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'blockquote',
      'heading',
      'code',
      'list',
      'table',
    ]);

    const meta = extractArticleMetadata(
      {
        id: 'capabilities/hardware',
        category: 'capabilities',
        relativePath: 'modules/capabilities/hardware.md',
        fallbackTitle: 'Hardware',
      },
      blocks
    );
    expect(meta.title).toBe('Hardware Acceleration');
    expect(meta.headings).toEqual(['Example']);
    expect(meta.tags).toContain('hardware');
  });

  it('performs deterministic offline search and loads article content', () => {
    const results = searchKnowledge('nvenc hardware', REPO_TOOLKIT_ROOT);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].article.id).toBe('capabilities/hardware');

    const emptyResults = searchKnowledgeIndex(loadKnowledgeIndex(REPO_TOOLKIT_ROOT), '   ');
    expect(emptyResults).toHaveLength(26);
    expect(emptyResults.every((r) => r.score === 0)).toBe(true);

    const article = getKnowledgeArticle('docs/shell-quoting', REPO_TOOLKIT_ROOT);
    expect(article.sourcePath).toBe('toolkit/docs/SHELL-QUOTING.md');
    expect(article.blocks.length).toBeGreaterThan(0);
  });

  it('maps error codes and builder sections to valid allowlisted articles', () => {
    const allIds = new Set(KNOWLEDGE_ALLOWLIST.map((e) => e.id));
    expect(allIds.has(getKnowledgeArticleIdForError('ENCODER_UNAVAILABLE'))).toBe(true);
    expect(allIds.has(getKnowledgeArticleIdForError('OUTPUT_EXISTS_NO_OVERWRITE'))).toBe(true);
    expect(allIds.has(getKnowledgeArticleIdForError('UNKNOWN_CODE'))).toBe(true);
    expect(allIds.has(getKnowledgeArticleIdForSection('hardware'))).toBe(true);
    expect(allIds.has(getKnowledgeArticleIdForSection('quoting'))).toBe(true);
    expect(allIds.has(getKnowledgeArticleIdForSection('unknown'))).toBe(true);
  });

  it('validates knowledge IPC payloads via ipcValidator', () => {
    expect(validateKnowledgeArticleId('capabilities/hardware')).toBe('capabilities/hardware');
    expect(() => validateKnowledgeArticleId('../etc/passwd')).toThrow();
    expect(() => validateKnowledgeArticleId('CAPS/UPPER')).toThrow();
    expect(() => validateKnowledgeArticleId('')).toThrow();

    expect(validateKnowledgeSearchQuery(undefined)).toBe('');
    expect(validateKnowledgeSearchQuery('  hevc  ')).toBe('hevc');
    expect(() => validateKnowledgeSearchQuery('a'.repeat(201))).toThrow();
  });

  it('tokenizes inline markdown safely and keeps raw HTML and javascript links inert', () => {
    const tokens = parseInlineMarkdown(
      'Use **safe** mode with `-n`, never <script>alert(1)</script> or [bad](javascript:alert(1)).'
    );
    expect(tokens).toEqual([
      { type: 'text', text: 'Use ' },
      { type: 'strong', text: 'safe' },
      { type: 'text', text: ' mode with ' },
      { type: 'code', text: '-n' },
      {
        type: 'text',
        text: ', never <script>alert(1)</script> or [bad](javascript:alert(1)).',
      },
    ]);
    expect(parseInlineMarkdown('')).toEqual([]);
  });
});
