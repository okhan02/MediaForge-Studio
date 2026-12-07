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
  assert.ok(first.releases.length >= 2, 'Expected at least 2 releases in CHANGELOG.md');
  const unreleased = first.releases.find((r) => r.version.toLowerCase() === 'unreleased');
  if (unreleased) {
    assert.equal(unreleased.status, 'in-development');
  }
  assert.ok(
    first.releases.some((r) => r.version === '0.1.0' && r.status === 'published'),
    'Expected published 0.1.0 release in CHANGELOG.md'
  );
  assertSanitizedJson('live-changelog', first);
}

// 2b. Validate synthetic 0.2.0 + Unreleased changelog parsing
const syntheticChangelog = parseChangelog(`
## [Unreleased]

### Added
- Future item

## [0.2.0] - 2026-12-06

### Added
- Released v0.2.0 item

## [0.1.0] - 2026-12-04

### Added
- Initial release
`);
assert.equal(syntheticChangelog.releases.length, 3);
assert.equal(syntheticChangelog.releases[0].status, 'in-development');
assert.equal(syntheticChangelog.releases[1].version, '0.2.0');
assert.equal(syntheticChangelog.releases[1].status, 'published');
assert.equal(syntheticChangelog.releases[2].version, '0.1.0');
assert.equal(syntheticChangelog.releases[2].status, 'published');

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

const fallbackReleases = JSON.parse(
  fs.readFileSync(path.join(WEBSITE_ROOT, 'src', 'data', 'releases.fallback.json'), 'utf8')
);
const latestStable = fallbackReleases.releases.find((release) => !release.prerelease);
assert.ok(latestStable, 'Expected a stable published release in the fallback');
const currentNotes = fallbackChangelog.releases.find((release) => `v${release.version}` === latestStable.tagName);
const currentMilestone = fallbackRoadmap.milestones.find((milestone) => milestone.milestone === latestStable.tagName);
assert.equal(currentNotes?.status, 'published', 'Stable release must appear in the fallback changelog');
assert.equal(currentNotes.date, latestStable.publishedAt.slice(0, 10), 'Fallback changelog date must match GitHub');
assert.equal(currentMilestone?.statusBadge, 'published', 'Stable release must appear in the fallback roadmap');

console.log('check:docs PASS — verified changelog/roadmap parsing, determinism, sanitization, and stable fallback release consistency.');
