import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEBSITE_ROOT = path.resolve(__dirname, '..');
const FALLBACK_PATH = path.join(WEBSITE_ROOT, 'src', 'data', 'releases.fallback.json');
const GENERATED_PATH = path.join(WEBSITE_ROOT, 'src', 'data', 'releases.generated.json');
const REPOSITORY = 'okhan02/MediaForge-Studio';
const RELEASES_API_URL = `https://api.github.com/repos/${REPOSITORY}/releases`;

/**
 * Classifies a GitHub release asset filename into a known MediaForge Studio artifact kind.
 * @param {string} name
 * @returns {{ kind: 'nsis-installer' | 'portable-exe' | 'checksums' | 'sbom' | 'other'; label: string }}
 */
export function classifyAssetKind(name) {
  const lower = String(name || '').toLowerCase();
  if (/setup.*\.exe$/i.test(lower)) {
    return { kind: 'nsis-installer', label: 'Windows NSIS Installer' };
  }
  if (/\.exe$/i.test(lower)) {
    return { kind: 'portable-exe', label: 'Windows Portable Executable' };
  }
  if (lower === 'sha256sums.txt') {
    return { kind: 'checksums', label: 'SHA-256 Checksums' };
  }
  if (lower === 'sbom.cdx.json') {
    return { kind: 'sbom', label: 'CycloneDX SBOM (JSON)' };
  }
  return { kind: 'other', label: 'Release Asset' };
}

/**
 * Normalizes a GitHub Releases API object (or fallback release object) into a safe public shape.
 * @param {Record<string, any>} raw
 */
export function normalizeRelease(raw) {
  const tagName = String(raw.tag_name ?? raw.tagName ?? '');
  const name = String(raw.name || tagName);
  const publishedAt = String(raw.published_at ?? raw.publishedAt ?? raw.created_at ?? '');
  const prerelease = Boolean(raw.prerelease ?? raw.isPrerelease ?? false);
  const url = String(
    raw.html_url ?? raw.url ?? `https://github.com/${REPOSITORY}/releases/tag/${encodeURIComponent(tagName)}`
  );

  const rawAssets = Array.isArray(raw.assets) ? raw.assets : [];
  const assets = rawAssets
    .filter((asset) => asset && typeof asset.name === 'string')
    .map((asset) => {
      const { kind, label } = classifyAssetKind(asset.name);
      return {
        name: asset.name,
        kind,
        label,
        size: typeof asset.size === 'number' && Number.isFinite(asset.size) ? asset.size : 0,
        contentType: String(asset.content_type ?? asset.contentType ?? 'application/octet-stream'),
        downloadUrl: String(asset.browser_download_url ?? asset.downloadUrl ?? asset.url ?? ''),
      };
    })
    .filter((asset) => asset.downloadUrl.startsWith('https://'));

  // Sort installers first, then portable, checksums, sbom, other
  const order = {
    'nsis-installer': 0,
    'portable-exe': 1,
    checksums: 2,
    sbom: 3,
    other: 4,
  };
  assets.sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name));

  return {
    tagName,
    name,
    publishedAt,
    prerelease,
    url,
    assets,
  };
}

/**
 * Filters out drafts and normalizes a list of GitHub releases.
 * @param {unknown} rawList
 */
export function normalizeReleases(rawList) {
  if (!Array.isArray(rawList)) {
    return [];
  }
  return rawList
    .filter((item) => item && typeof item === 'object' && !item.draft && !item.isDraft)
    .map(normalizeRelease)
    .filter((release) => release.tagName.length > 0);
}

function readFallbackCatalog() {
  const raw = fs.readFileSync(FALLBACK_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  return {
    generatedAt: String(parsed.generatedAt || new Date().toISOString()),
    source: 'fallback',
    repository: REPOSITORY,
    releases: Array.isArray(parsed.releases) ? parsed.releases : [],
  };
}

export async function syncReleases() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'mediaforge-studio-website-build',
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  let catalog;
  try {
    const response = await fetch(RELEASES_API_URL, {
      headers,
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`GitHub API returned HTTP ${response.status}`);
    }

    const json = await response.json();
    const releases = normalizeReleases(json);
    if (releases.length === 0) {
      throw new Error('GitHub API returned zero published non-draft releases');
    }

    catalog = {
      generatedAt: new Date().toISOString(),
      source: 'github-api',
      repository: REPOSITORY,
      releases,
    };
    console.log(`[sync-releases] Synced ${releases.length} release(s) from GitHub API.`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[sync-releases] Using committed fallback (${message}).`);
    catalog = readFallbackCatalog();
  }

  fs.mkdirSync(path.dirname(GENERATED_PATH), { recursive: true });
  fs.writeFileSync(GENERATED_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  return catalog;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  await syncReleases();
}
