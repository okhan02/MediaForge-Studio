import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEBSITE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(WEBSITE_ROOT, '..');

const CHANGELOG_SRC = path.join(REPO_ROOT, 'CHANGELOG.md');
const ROADMAP_SRC = path.join(REPO_ROOT, 'ROADMAP.md');

const CHANGELOG_OUT = path.join(WEBSITE_ROOT, 'src', 'data', 'changelog.generated.json');
const ROADMAP_OUT = path.join(WEBSITE_ROOT, 'src', 'data', 'roadmap.generated.json');
const CHANGELOG_FALLBACK = path.join(WEBSITE_ROOT, 'src', 'data', 'changelog.fallback.json');
const ROADMAP_FALLBACK = path.join(WEBSITE_ROOT, 'src', 'data', 'roadmap.fallback.json');

const GITHUB_BLOB_BASE = 'https://github.com/okhan02/MediaForge-Studio/blob/main/';

const INTERNAL_LINE_PATTERNS = [
  /PROGRESS\.md/i,
  /AGENTS\.md/i,
  /CLAUDE\.md/i,
  /copilot-instructions\.md/i,
  /\bswarm\b/i,
  /\bworktree\b/i,
  /\bagent(?:s)?\b/i,
];

const DRIVE_PATH_RE = /\b[A-Za-z]:\\[^\s)"'`]+/g;
const COMMIT_SHA_RE = /\s*\b[0-9a-f]{7,40}\b/g;

/**
 * Rewrites relative markdown links to full GitHub blob URLs and strips
 * local filesystem paths / internal commit SHAs.
 */
export function sanitizePublicText(input) {
  let text = String(input ?? '');

  // Rewrite relative markdown links [label](target) -> [label](https://github.com/.../target)
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, target) => {
    const trimmed = target.trim();
    if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('mailto:')
    ) {
      return match;
    }
    const cleanTarget = trimmed.replace(/^\.\//, '');
    return `[${label}](${GITHUB_BLOB_BASE}${cleanTarget})`;
  });

  // Strip local drive paths (e.g. C:\Users\..., E:\...)
  text = text.replace(DRIVE_PATH_RE, '[redacted-path]');

  // Strip standalone 7-40 char hex commit SHAs in parentheses or inline
  text = text.replace(/,\s*PR\s*#(\d+)\s*`?[0-9a-f]{7,40}`?/gi, ' (PR #$1)');
  text = text.replace(/\s*\(`?[0-9a-f]{7,40}`?\)/gi, '');
  text = text.replace(COMMIT_SHA_RE, '');

  // Clean up extra whitespace or empty parens left behind
  text = text.replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
  return text;
}

export function shouldExcludeInternalLine(line) {
  return INTERNAL_LINE_PATTERNS.some((re) => re.test(line));
}

/**
 * Parses CHANGELOG.md into structured, sanitized release sections.
 */
export function parseChangelog(markdown) {
  const lines = String(markdown ?? '').split(/\r?\n/);
  const releases = [];
  let currentRelease = null;
  let currentSection = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Match ## [Unreleased] or ## [0.1.0] - 2026-12-04
    const releaseMatch = line.match(/^##\s+\[([^\]]+)\](?:\s*-\s*(.+))?$/);
    if (releaseMatch) {
      const version = releaseMatch[1].trim();
      const date = releaseMatch[2] ? releaseMatch[2].trim() : undefined;
      const isUnreleased = version.toLowerCase() === 'unreleased';
      currentRelease = {
        version,
        ...(date ? { date } : {}),
        status: isUnreleased ? 'in-development' : 'published',
        statusLabel: isUnreleased ? 'In Development (on main)' : 'Published Release',
        sections: [],
      };
      releases.push(currentRelease);
      currentSection = null;
      continue;
    }

    if (!currentRelease) continue;

    // Match ### Added / ### Changed / ### Fixed
    const sectionMatch = line.match(/^###\s+(.+)$/);
    if (sectionMatch) {
      currentSection = {
        heading: sanitizePublicText(sectionMatch[1]),
        items: [],
      };
      currentRelease.sections.push(currentSection);
      continue;
    }

    // Match list items (- or *)
    const bulletMatch = rawLine.match(/^(\s*)[-*]\s+(.+)$/);
    if (bulletMatch && currentSection) {
      const indent = bulletMatch[1].length;
      const content = bulletMatch[2].trim();
      if (shouldExcludeInternalLine(content)) {
        continue;
      }
      const sanitized = sanitizePublicText(content);
      if (!sanitized) continue;

      if (indent >= 2 && currentSection.items.length > 0) {
        const last = currentSection.items[currentSection.items.length - 1];
        last.subitems.push(sanitized);
      } else {
        currentSection.items.push({ text: sanitized, subitems: [] });
      }
    }
  }

  for (const release of releases) {
    release.sections = release.sections.filter((s) => s.items.length > 0);
  }

  return {
    source: 'repo',
    releases,
  };
}

function normalizeRoadmapStatus(rawStatus) {
  const clean = sanitizePublicText(rawStatus).replace(/\*\*/g, '').trim();
  const lower = clean.toLowerCase();
  if (lower.includes('done') || lower.includes('merged') || lower.includes('published')) {
    if (lower.includes('published')) {
      return { badge: 'published', label: clean };
    }
    return { badge: 'in-development', label: 'Merged on main (unreleased v0.2.0)' };
  }
  if (lower.includes('verified locally') || lower.includes('ready for pr') || lower.includes('in progress')) {
    return { badge: 'in-development', label: 'In development on main (unreleased v0.2.0)' };
  }
  return { badge: 'planned', label: clean || 'Planned' };
}

/**
 * Parses ROADMAP.md into structured, sanitized baseline & roadmap milestones.
 */
export function parseRoadmap(markdown) {
  const lines = String(markdown ?? '').split(/\r?\n/);
  const baseline = [];
  const milestones = [];
  let inBaseline = false;
  let inTable = false;

  // Include v0.1.0 explicitly as published baseline if present
  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (/^##\s+Current Release/i.test(line)) {
      inBaseline = true;
      inTable = false;
      continue;
    }
    if (/^##\s+Owner-Approved Roadmap/i.test(line)) {
      inBaseline = false;
      inTable = true;
      continue;
    }
    if (/^##\s+/.test(line)) {
      inBaseline = false;
      inTable = false;
      continue;
    }

    if (inBaseline && line.startsWith('- ')) {
      const content = line.slice(2).trim();
      if (shouldExcludeInternalLine(content)) continue;
      const sanitized = sanitizePublicText(content);
      if (sanitized) baseline.push(sanitized);
    }

    if (inTable && line.startsWith('|')) {
      if (line.includes('---') || /\|\s*Milestone/i.test(line)) {
        continue;
      }
      const cells = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());
      if (cells.length >= 3) {
        const [milestoneRaw, focusRaw, statusRaw] = cells;
        if (shouldExcludeInternalLine(milestoneRaw) || shouldExcludeInternalLine(focusRaw)) {
          continue;
        }
        const status = normalizeRoadmapStatus(statusRaw);
        milestones.push({
          milestone: sanitizePublicText(milestoneRaw).replace(/\*\*/g, ''),
          focus: sanitizePublicText(focusRaw),
          statusBadge: status.badge,
          statusLabel: status.label,
        });
      }
    }
  }

  return {
    source: 'repo',
    baseline,
    milestones,
  };
}

function readJsonFallback(filePath) {
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return { ...parsed, source: 'fallback' };
}

export function syncDocs() {
  let changelogData;
  if (fs.existsSync(CHANGELOG_SRC)) {
    const rawChangelog = fs.readFileSync(CHANGELOG_SRC, 'utf8');
    changelogData = parseChangelog(rawChangelog);
    console.log(`[sync-docs] Parsed CHANGELOG.md (${changelogData.releases.length} releases).`);
  } else {
    changelogData = readJsonFallback(CHANGELOG_FALLBACK);
    console.warn('[sync-docs] ../CHANGELOG.md not found; using changelog.fallback.json.');
  }

  let roadmapData;
  if (fs.existsSync(ROADMAP_SRC)) {
    const rawRoadmap = fs.readFileSync(ROADMAP_SRC, 'utf8');
    roadmapData = parseRoadmap(rawRoadmap);
    console.log(`[sync-docs] Parsed ROADMAP.md (${roadmapData.milestones.length} milestones).`);
  } else {
    roadmapData = readJsonFallback(ROADMAP_FALLBACK);
    console.warn('[sync-docs] ../ROADMAP.md not found; using roadmap.fallback.json.');
  }

  fs.mkdirSync(path.dirname(CHANGELOG_OUT), { recursive: true });
  fs.writeFileSync(CHANGELOG_OUT, `${JSON.stringify(changelogData, null, 2)}\n`, 'utf8');
  fs.writeFileSync(ROADMAP_OUT, `${JSON.stringify(roadmapData, null, 2)}\n`, 'utf8');

  return { changelogData, roadmapData };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  syncDocs();
}
