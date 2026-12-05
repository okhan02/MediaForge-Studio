import fallbackChangelog from './changelog.fallback.json';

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
  if (generated && Array.isArray(generated.releases) && generated.releases.length > 0) {
    return generated;
  }
  return fallbackChangelog as ChangelogCatalog;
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
