import fallbackCatalog from './releases.fallback.json';

export type ReleaseAssetKind =
  | 'nsis-installer'
  | 'portable-exe'
  | 'checksums'
  | 'sbom'
  | 'other';

export interface ReleaseAsset {
  name: string;
  kind: ReleaseAssetKind;
  label: string;
  size: number;
  contentType: string;
  downloadUrl: string;
}

export interface NormalizedRelease {
  tagName: string;
  name: string;
  publishedAt: string;
  prerelease: boolean;
  url: string;
  assets: ReleaseAsset[];
}

export interface ReleasesCatalog {
  generatedAt: string;
  source: 'github-api' | 'fallback' | string;
  repository: string;
  releases: NormalizedRelease[];
}

const generatedModules = import.meta.glob('./releases.generated.json', {
  eager: true,
  import: 'default',
}) as Record<string, ReleasesCatalog>;

export function getReleasesCatalog(): ReleasesCatalog {
  const generated = generatedModules['./releases.generated.json'];
  if (generated && Array.isArray(generated.releases) && generated.releases.length > 0) {
    return generated;
  }
  return fallbackCatalog as ReleasesCatalog;
}

export function getLatestPublishedRelease(): NormalizedRelease | undefined {
  const catalog = getReleasesCatalog();
  return catalog.releases.find((r) => !r.prerelease) ?? catalog.releases[0];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Unknown size';
  const units = ['B', 'KiB', 'MiB', 'GiB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(unitIndex === 0 ? 0 : 2)} ${units[unitIndex]}`;
}

export function formatReleaseDate(iso: string): string {
  if (!iso) return 'Unknown date';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toISOString().slice(0, 10);
}
