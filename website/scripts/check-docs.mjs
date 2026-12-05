import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseChangelog, parseRoadmap, sanitizePublicText } from './sync-docs.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEBSITE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(WEBSITE_ROOT, '..');

function assertSanitizedJson(label, payload) {
  const serialized = JSON.stringify(payload);
  assert.ok(!/PROGRESS\.md/i.test(serialized), `${label}: must not mention PROGRESS.md`);
  assert.ok(!/AGENTS\.md/i.test(serialized), `${label}: must not mention AGENTS.md`);
  assert.ok(!/CLAUDE\.md/i.test(serialized), `${label}: must not mention CLAUDE.md`);
  assert.ok(!/\b(?:swarm|worktree)\b/i.test(serialized), `${label}: must not mention internal swarm/worktree`);
  assert.ok(!/[A-Za-z]:\\\\/.test(serialized), `${label}: must not contain Windows drive paths`);

  // Ensure no relative markdown links remain
  const mdLinkRe = /\]\(([^)]+)\)/g;
  let match;
  while ((match = mdLinkRe.exec(serialized)) !== null) {
    const target = match[1];
    assert.ok(
      target.startsWith('https://') || target.startsWith('http://') || target.startsWith('#'),
      `${label}: relative markdown link found: ${target}`
    );
  }
}

// 1. Validate sanitizePublicText helper directly
const sample = sanitizePublicText('See [ROADMAP.md](ROADMAP.md) at E:\\secret\\path (PR #1 `cedfa02`)');
assert.ok(sample.includes('https://github.com/okhan02/MediaForge-Studio/blob/main/ROADMAP.md'));
assert.ok(!sample.includes('E:\\secret\\path'));
assert.ok(!sample.includes('cedfa02'));

// 2. Validate live repo CHANGELOG.md & ROADMAP.md if present
const changelogPath = path.join(REPO_ROOT, 'CHANGELOG.md');
const roadmapPath = path.join(REPO_ROOT, 'ROADMAP.md');

if (fs.existsSync(changelogPath)) {
  const rawChangelog = fs.readFileSync(changelogPath, 'utf8');
  const first = parseChangelog(rawChangelog);
  const second = parseChangelog(rawChangelog);
  assert.deepEqual(first, second, 'parseChangelog must be deterministic');
  assert.ok(first.releases.length >= 2, 'Expected Unreleased and 0.1.0 releases');
  assert.equal(first.releases[0].status, 'in-development');
  assert.equal(first.releases[1].version, '0.1.0');
  assert.equal(first.releases[1].status, 'published');
  assertSanitizedJson('live-changelog', first);
}

if (fs.existsSync(roadmapPath)) {
  const rawRoadmap = fs.readFileSync(roadmapPath, 'utf8');
  const first = parseRoadmap(rawRoadmap);
  const second = parseRoadmap(rawRoadmap);
  assert.deepEqual(first, second, 'parseRoadmap must be deterministic');
  assert.ok(first.milestones.length >= 3, 'Expected roadmap milestones');
  assertSanitizedJson('live-roadmap', first);
}

// 3. Validate fallback JSON snapshots
const fallbackChangelog = JSON.parse(
  fs.readFileSync(path.join(WEBSITE_ROOT, 'src', 'data', 'changelog.fallback.json'), 'utf8')
);
const fallbackRoadmap = JSON.parse(
  fs.readFileSync(path.join(WEBSITE_ROOT, 'src', 'data', 'roadmap.fallback.json'), 'utf8')
);
assert.ok(Array.isArray(fallbackChangelog.releases) && fallbackChangelog.releases.length >= 2);
assert.ok(Array.isArray(fallbackRoadmap.milestones) && fallbackRoadmap.milestones.length >= 2);
assertSanitizedJson('fallback-changelog', fallbackChangelog);
assertSanitizedJson('fallback-roadmap', fallbackRoadmap);

console.log('check:docs PASS — verified live & fallback changelog/roadmap parsing, determinism, and sanitization.');
