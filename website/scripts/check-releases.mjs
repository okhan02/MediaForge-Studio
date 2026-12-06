import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyAssetKind, normalizeReleases } from './sync-releases.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FALLBACK_PATH = path.resolve(__dirname, '../src/data/releases.fallback.json');

// 1. Validate asset filename pattern mapping
assert.equal(classifyAssetKind('MediaForge.Studio.Setup.0.1.0.exe').kind, 'nsis-installer');
assert.equal(classifyAssetKind('MediaForge.Studio.0.1.0.exe').kind, 'portable-exe');
assert.equal(classifyAssetKind('SHA256SUMS.txt').kind, 'checksums');
assert.equal(classifyAssetKind('sbom.cdx.json').kind, 'sbom');
assert.equal(classifyAssetKind('notes.txt').kind, 'other');

// 2. Validate committed fallback JSON
const fallback = JSON.parse(fs.readFileSync(FALLBACK_PATH, 'utf8'));
assert.equal(fallback.repository, 'okhan02/MediaForge-Studio');
assert.ok(Array.isArray(fallback.releases) && fallback.releases.length >= 1);

const normalizedFallback = normalizeReleases(fallback.releases);
assert.equal(normalizedFallback.length, fallback.releases.length);
assert.equal(normalizedFallback[0].tagName, 'v0.2.0');
assert.equal(normalizedFallback[0].prerelease, false);
assert.deepEqual(
  normalizedFallback[0].assets.map((a) => a.kind),
  ['nsis-installer', 'portable-exe', 'checksums', 'sbom']
);

// 3. Validate draft skipping, prerelease flagging, and R9+ checksum/SBOM mapping
const syntheticApiResponse = [
  {
    tag_name: 'v0.2.0-rc.1',
    name: 'MediaForge Studio v0.2.0-rc.1',
    published_at: '2026-12-10T00:00:00Z',
    draft: false,
    prerelease: true,
    html_url: 'https://github.com/okhan02/MediaForge-Studio/releases/tag/v0.2.0-rc.1',
    assets: [
      {
        name: 'sbom.cdx.json',
        size: 12345,
        content_type: 'application/json',
        browser_download_url: 'https://github.com/okhan02/MediaForge-Studio/releases/download/v0.2.0-rc.1/sbom.cdx.json',
      },
      {
        name: 'SHA256SUMS.txt',
        size: 256,
        content_type: 'text/plain',
        browser_download_url: 'https://github.com/okhan02/MediaForge-Studio/releases/download/v0.2.0-rc.1/SHA256SUMS.txt',
      },
      {
        name: 'MediaForge.Studio.Setup.0.2.0-rc.1.exe',
        size: 90000000,
        content_type: 'application/x-msdownload',
        browser_download_url: 'https://github.com/okhan02/MediaForge-Studio/releases/download/v0.2.0-rc.1/MediaForge.Studio.Setup.0.2.0-rc.1.exe',
      },
    ],
  },
  {
    tag_name: 'v0.2.0-draft',
    draft: true,
    prerelease: false,
    assets: [],
  },
];

const normalizedSynthetic = normalizeReleases(syntheticApiResponse);
assert.equal(normalizedSynthetic.length, 1);
assert.equal(normalizedSynthetic[0].tagName, 'v0.2.0-rc.1');
assert.equal(normalizedSynthetic[0].prerelease, true);
assert.deepEqual(
  normalizedSynthetic[0].assets.map((a) => a.kind),
  ['nsis-installer', 'checksums', 'sbom']
);

console.log('check:releases PASS — verified asset mapping, draft filtering, prerelease flagging, and fallback JSON.');
