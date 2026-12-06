import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { socialCard } from './src/data/social-card.mjs';

const site = 'https://okhan02.github.io';
const base = '/MediaForge-Studio';
const socialImage = new URL(base + socialCard.path, site).toString();

export default defineConfig({
  site,
  base,
  integrations: [
    starlight({
      title: 'MediaForge Studio',
      description:
        'Open-source, dark-mode desktop media workbench for FFmpeg, FFprobe, and FFplay with overwrite protection and live command explanations.',
      head: [
        { tag: 'meta', attrs: { name: 'theme-color', content: '#0d1117' } },
        { tag: 'meta', attrs: { property: 'og:site_name', content: 'MediaForge Studio' } },
        { tag: 'meta', attrs: { property: 'og:image', content: socialImage } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: String(socialCard.width) } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: String(socialCard.height) } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: socialCard.alt } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: socialImage } },
        { tag: 'meta', attrs: { name: 'twitter:image:alt', content: socialCard.alt } },
      ],
      customCss: ['./src/styles/custom.css'],
      components: {
        Header: './src/components/StarlightHeader.astro',
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/okhan02/MediaForge-Studio',
        },
      ],
      sidebar: [
        {
          label: 'Documentation',
          items: [
            { label: 'Overview', slug: 'docs' },
            { label: 'Getting Started', slug: 'docs/getting-started' },
            { label: 'Safety Guarantees', slug: 'docs/safety' },
            { label: 'Features & Architecture', slug: 'docs/features' },
            { label: 'Contributing', slug: 'docs/contributing' },
          ],
        },
        {
          label: 'User Guides',
          items: [
            { label: 'Media Inspector & FFplay', slug: 'docs/guides/media-inspector' },
            { label: 'Recipe Library & Presets', slug: 'docs/guides/recipes-and-presets' },
            { label: 'Operation Builder & Compression', slug: 'docs/guides/operation-builder' },
            { label: 'Batch Queue & History', slug: 'docs/guides/batch-queue-and-history' },
            { label: 'Safety & Security Model', slug: 'docs/guides/safety-and-security' },
          ],
        },
        {
          label: 'Project Sections',
          items: [
            { label: 'Home', link: '/' },
            { label: 'Features', link: '/features/' },
            { label: 'Downloads', link: '/downloads/' },
            { label: 'Guides', link: '/guides/' },
            { label: 'Changelog', link: '/changelog/' },
            { label: 'Roadmap', link: '/roadmap/' },
            { label: 'News & Updates', link: '/news/' },
            { label: 'Community', link: '/community/' },
          ],
        },
      ],
    }),
  ],
});
