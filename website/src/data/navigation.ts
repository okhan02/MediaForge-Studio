export interface NavItem {
  label: string;
  href: string;
  external?: boolean;
}

const RAW_BASE = import.meta.env.BASE_URL || '/MediaForge-Studio';
export const BASE_URL = RAW_BASE.endsWith('/') ? RAW_BASE.slice(0, -1) : RAW_BASE;

export function withBase(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_URL}${normalized}`;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Features', href: '/features/' },
  { label: 'Downloads', href: '/downloads/' },
  { label: 'Demos', href: '/demos/' },
  { label: 'Documentation', href: '/docs/' },
  { label: 'Guides', href: '/guides/' },
  { label: 'Changelog', href: '/changelog/' },
  { label: 'Roadmap', href: '/roadmap/' },
  { label: 'News', href: '/news/' },
  { label: 'Community', href: '/community/' },
  { label: 'GitHub', href: 'https://github.com/okhan02/MediaForge-Studio', external: true },
];
