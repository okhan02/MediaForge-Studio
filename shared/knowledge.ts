import type {
  KnowledgeArticleSummary,
  KnowledgeBlock,
  KnowledgeCategory,
  KnowledgeSearchResult,
} from './types';

export interface KnowledgeAllowlistEntry {
  id: string;
  category: KnowledgeCategory;
  relativePath: string;
  fallbackTitle: string;
}

/**
 * Strictly allowlisted read-only Markdown files inside `toolkit/`.
 * Excludes `.cursor/`, `.github/`, `LICENSE`, `templates/`, and root docs.
 */
export const KNOWLEDGE_ALLOWLIST: readonly KnowledgeAllowlistEntry[] = [
  // Capabilities (9)
  { id: 'capabilities/video', category: 'capabilities', relativePath: 'modules/capabilities/video.md', fallbackTitle: 'Video' },
  { id: 'capabilities/audio', category: 'capabilities', relativePath: 'modules/capabilities/audio.md', fallbackTitle: 'Audio' },
  { id: 'capabilities/audio-video', category: 'capabilities', relativePath: 'modules/capabilities/audio-video.md', fallbackTitle: 'Audio & Video' },
  { id: 'capabilities/subtitles-metadata', category: 'capabilities', relativePath: 'modules/capabilities/subtitles-metadata.md', fallbackTitle: 'Subtitles & Metadata' },
  { id: 'capabilities/hardware', category: 'capabilities', relativePath: 'modules/capabilities/hardware.md', fallbackTitle: 'Hardware Acceleration' },
  { id: 'capabilities/inspection-playback', category: 'capabilities', relativePath: 'modules/capabilities/inspection-playback.md', fallbackTitle: 'Inspection & Playback' },
  { id: 'capabilities/batch', category: 'capabilities', relativePath: 'modules/capabilities/batch.md', fallbackTitle: 'Batch Processing' },
  { id: 'capabilities/streaming', category: 'capabilities', relativePath: 'modules/capabilities/streaming.md', fallbackTitle: 'Streaming' },
  { id: 'capabilities/advanced', category: 'capabilities', relativePath: 'modules/capabilities/advanced.md', fallbackTitle: 'Advanced Capabilities' },

  // Workflows (8)
  { id: 'workflows/intent-and-capability-selection', category: 'workflows', relativePath: 'workflows/intent-and-capability-selection.md', fallbackTitle: 'Intent & Capability Selection' },
  { id: 'workflows/command-generation', category: 'workflows', relativePath: 'workflows/command-generation.md', fallbackTitle: 'Command Generation' },
  { id: 'workflows/command-explanation', category: 'workflows', relativePath: 'workflows/command-explanation.md', fallbackTitle: 'Command Explanation' },
  { id: 'workflows/quality-optimization', category: 'workflows', relativePath: 'workflows/quality-optimization.md', fallbackTitle: 'Quality Optimization' },
  { id: 'workflows/batch-processing', category: 'workflows', relativePath: 'workflows/batch-processing.md', fallbackTitle: 'Batch Processing Workflow' },
  { id: 'workflows/troubleshooting', category: 'workflows', relativePath: 'workflows/troubleshooting.md', fallbackTitle: 'Troubleshooting' },
  { id: 'workflows/verification', category: 'workflows', relativePath: 'workflows/verification.md', fallbackTitle: 'Verification' },
  { id: 'workflows/authorized-execution', category: 'workflows', relativePath: 'workflows/authorized-execution.md', fallbackTitle: 'Authorized Execution' },

  // Recipes (1)
  { id: 'recipes/common-recipes', category: 'recipes', relativePath: 'recipes/common-recipes.md', fallbackTitle: 'Common Recipes' },

  // Examples (3)
  { id: 'examples/windows-powershell', category: 'examples', relativePath: 'examples/windows-powershell.md', fallbackTitle: 'Windows PowerShell Examples' },
  { id: 'examples/linux-bash', category: 'examples', relativePath: 'examples/linux-bash.md', fallbackTitle: 'Linux Bash Examples' },
  { id: 'examples/macos-zsh', category: 'examples', relativePath: 'examples/macos-zsh.md', fallbackTitle: 'macOS Zsh Examples' },

  // Docs (5)
  { id: 'docs/getting-started', category: 'docs', relativePath: 'docs/GETTING-STARTED.md', fallbackTitle: 'Getting Started' },
  { id: 'docs/architecture', category: 'docs', relativePath: 'docs/ARCHITECTURE.md', fallbackTitle: 'Architecture' },
  { id: 'docs/shell-quoting', category: 'docs', relativePath: 'docs/SHELL-QUOTING.md', fallbackTitle: 'Shell Quoting' },
  { id: 'docs/customization', category: 'docs', relativePath: 'docs/CUSTOMIZATION.md', fallbackTitle: 'Customization' },
  { id: 'docs/source-coverage', category: 'docs', relativePath: 'docs/SOURCE-COVERAGE.md', fallbackTitle: 'Source Coverage' },
];

export const KNOWLEDGE_ALLOWLIST_MAP: ReadonlyMap<string, KnowledgeAllowlistEntry> = new Map(
  KNOWLEDGE_ALLOWLIST.map((entry) => [entry.id, entry])
);

const ERROR_CODE_ARTICLE_MAP: Readonly<Record<string, string>> = {
  JOB_INTERRUPTED: 'workflows/batch-processing',
  JOB_CANCELLED: 'workflows/authorized-execution',
  OUTPUT_EXISTS_NO_OVERWRITE: 'workflows/authorized-execution',
  BINARY_NOT_FOUND: 'docs/getting-started',
  PERMISSION_DENIED: 'workflows/troubleshooting',
  ENCODER_UNAVAILABLE: 'capabilities/hardware',
  INVALID_PROCESSING_RANGE: 'workflows/troubleshooting',
  INVALID_INPUT_MEDIA: 'capabilities/inspection-playback',
  CONTAINER_CODEC_MISMATCH: 'capabilities/audio-video',
  FFMPEG_GENERIC_ERROR: 'workflows/troubleshooting',
};

const SECTION_ARTICLE_MAP: Readonly<Record<string, string>> = {
  video: 'capabilities/video',
  audio: 'capabilities/audio',
  subtitles: 'capabilities/subtitles-metadata',
  hardware: 'capabilities/hardware',
  compression: 'workflows/quality-optimization',
  transform: 'capabilities/video',
  trim: 'capabilities/video',
  quoting: 'docs/shell-quoting',
  command: 'workflows/command-explanation',
  batch: 'workflows/batch-processing',
  workflows: 'workflows/intent-and-capability-selection',
  inspector: 'capabilities/inspection-playback',
  presets: 'recipes/common-recipes',
  recipes: 'recipes/common-recipes',
};

export function getKnowledgeArticleIdForError(errorCode: string): string {
  return ERROR_CODE_ARTICLE_MAP[errorCode] ?? 'workflows/troubleshooting';
}

export function getKnowledgeArticleIdForSection(section: string): string {
  return SECTION_ARTICLE_MAP[section.toLowerCase()] ?? 'docs/getting-started';
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

/**
 * Pure Markdown-to-block parser for safe React JSX rendering (zero raw HTML).
 */
export function parseMarkdownToBlocks(markdown: string): KnowledgeBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: KnowledgeBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.length === 0) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = /^(`{3,}|~{3,})([\w+-]*)/.exec(trimmed);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const language = fenceMatch[2] || undefined;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,6})\s+(.+?)\s*#*$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        text: headingMatch[2],
      });
      i += 1;
      continue;
    }

    // Table (header row + separator row)
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', text: quoteLines.join(' ').trim() });
      continue;
    }

    // Unordered or ordered list
    const unorderedMatch = /^[-*+]\s+(.+)$/.exec(trimmed);
    const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (unorderedMatch || orderedMatch) {
      const ordered = Boolean(orderedMatch);
      const items: string[] = [];
      const itemPattern = ordered ? /^\d+\.\s+(.+)$/ : /^[-*+]\s+(.+)$/;
      while (i < lines.length) {
        const match = itemPattern.exec(lines[i].trim());
        if (!match) break;
        items.push(match[1].trim());
        i += 1;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Skip standalone horizontal rules
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      i += 1;
      continue;
    }

    // Paragraph (consume contiguous non-special lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const nextTrimmed = lines[i].trim();
      if (
        !nextTrimmed ||
        /^(?:`{3,}|~{3,})/.test(nextTrimmed) ||
        /^#{1,6}\s+/.test(nextTrimmed) ||
        nextTrimmed.startsWith('>') ||
        /^[-*+]\s+/.test(nextTrimmed) ||
        /^\d+\.\s+/.test(nextTrimmed) ||
        /^(?:-{3,}|\*{3,}|_{3,})$/.test(nextTrimmed) ||
        (nextTrimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(nextTrimmed);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
    }
  }

  return blocks;
}

export function extractArticleMetadata(
  entry: KnowledgeAllowlistEntry,
  blocks: KnowledgeBlock[]
): KnowledgeArticleSummary {
  const firstH1 = blocks.find(
    (b): b is Extract<KnowledgeBlock, { type: 'heading' }> => b.type === 'heading' && b.level === 1
  );
  const title = firstH1?.text ?? entry.fallbackTitle;
  const headings = blocks
    .filter((b): b is Extract<KnowledgeBlock, { type: 'heading' }> => b.type === 'heading' && b.level >= 2 && b.level <= 3)
    .map((b) => b.text)
    .slice(0, 20);

  const firstParagraph = blocks.find(
    (b): b is Extract<KnowledgeBlock, { type: 'paragraph' }> => b.type === 'paragraph'
  );
  const summary = (firstParagraph?.text ?? title).slice(0, 220);

  const tagSet = new Set<string>([entry.category]);
  for (const token of entry.id.split(/[/-]/)) {
    if (token.length >= 2) tagSet.add(token.toLowerCase());
  }

  return {
    id: entry.id,
    category: entry.category,
    title,
    headings,
    tags: [...tagSet],
    summary,
  };
}

/**
 * Deterministic offline search scoring titles, headings, tags, and summaries.
 */
export function searchKnowledgeIndex(
  summaries: readonly KnowledgeArticleSummary[],
  rawQuery: string,
  bodyById?: ReadonlyMap<string, string>
): KnowledgeSearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return summaries.map((article) => ({ article, score: 0 }));
  }

  const tokens = query.split(/\s+/).filter(Boolean);
  const results: KnowledgeSearchResult[] = [];

  for (const article of summaries) {
    const titleLower = article.title.toLowerCase();
    const headingsLower = article.headings.join(' ').toLowerCase();
    const tagsLower = article.tags.join(' ').toLowerCase();
    const summaryLower = article.summary.toLowerCase();
    const bodyLower = (bodyById?.get(article.id) ?? '').toLowerCase();

    let score = 0;
    let allTokensMatched = true;

    for (const token of tokens) {
      let tokenScore = 0;
      if (titleLower.includes(token)) tokenScore += 10;
      if (tagsLower.includes(token)) tokenScore += 6;
      if (headingsLower.includes(token)) tokenScore += 4;
      if (summaryLower.includes(token)) tokenScore += 2;
      if (bodyLower.includes(token)) tokenScore += 1;

      if (tokenScore === 0) {
        allTokensMatched = false;
        break;
      }
      score += tokenScore;
    }

    if (allTokensMatched && score > 0) {
      if (titleLower === query) score += 15;
      else if (titleLower.startsWith(query)) score += 5;

      let matchSnippet: string | undefined;
      if (bodyLower.includes(tokens[0])) {
        const rawBody = bodyById?.get(article.id) ?? '';
        const idx = bodyLower.indexOf(tokens[0]);
        const start = Math.max(0, idx - 40);
        const end = Math.min(rawBody.length, idx + 120);
        matchSnippet = rawBody.slice(start, end).replace(/\s+/g, ' ').trim();
      }

      results.push({ article, score, matchSnippet });
    }
  }

  results.sort((a, b) => b.score - a.score || a.article.title.localeCompare(b.article.title));
  return results;
}

export type InlineMarkdownToken =
  | { type: 'text'; text: string }
  | { type: 'strong'; text: string }
  | { type: 'code'; text: string };

/**
 * Pure, zero-HTML inline Markdown tokenizer supporting `` `code` `` and `**bold**`.
 * Raw HTML tags and `javascript:` links remain inert plain-text tokens.
 */
export function parseInlineMarkdown(text: string): InlineMarkdownToken[] {
  if (!text) return [];
  const tokens: InlineMarkdownToken[] = [];
  const pattern = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', text: raw.slice(1, -1) });
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'strong', text: raw.slice(2, -2) });
    } else {
      tokens.push({ type: 'text', text: raw });
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return tokens;
}
