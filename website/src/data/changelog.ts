import fallbackChangelog from './changelog.fallback.json';
import { formatReleaseDate, getReleasesCatalog } from './releases';

export interface ChangelogItem {
  text: string;
  subitems: string[];
}

export interface ChangelogSection {
  heading: string;
  items: ChangelogItem[];
}

export interface ChangelogRelease {
  version: string;
  date?: string;
  status: 'published' | 'in-development' | string;
  statusLabel: string;
  sections: ChangelogSection[];
}

export interface ChangelogCatalog {
  source: 'repo' | 'fallback' | string;
  releases: ChangelogRelease[];
}

const generatedModules = import.meta.glob('./changelog.generated.json', {
  eager: true,
  import: 'default',
}) as Record<string, ChangelogCatalog>;

export function getChangelogCatalog(): ChangelogCatalog {
  const generated = generatedModules['./changelog.generated.json'];
  const fallback: ChangelogCatalog = fallbackChangelog;
  const primary = generated?.releases?.length ? generated : fallback;
  const releases = new Map(primary.releases.map((release) => [release.version, release]));
  const publicTags = getReleasesCatalog().releases;

  for (const release of fallback.releases) {
    if (!releases.has(release.version) && publicTags.some((tag) => tag.tagName === `v${release.version}`)) {
      releases.set(release.version, release);
    }
  }

  return {
    source: releases.size > primary.releases.length ? 'repo + verified release snapshot' : primary.source,
    releases: [...releases.values()].map((release) => {
      const tag = publicTags.find((tag) => tag.tagName === `v${release.version}`);
      if (!tag) return release;
      return {
        ...release,
        date: formatReleaseDate(tag.publishedAt),
        status: tag.prerelease ? 'prerelease' : 'published',
        statusLabel: tag.prerelease ? 'Pre-release' : 'Published Release',
      };
    }).sort((a, b) => {
      if (a.version.toLowerCase() === 'unreleased') return -1;
      if (b.version.toLowerCase() === 'unreleased') return 1;
      return b.version.localeCompare(a.version, 'en', { numeric: true });
    }),
  };
}

export function renderInlineMarkdownHtml(input: string): string {
  const escaped = input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return escaped
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}
