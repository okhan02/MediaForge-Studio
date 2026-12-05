import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: 'https://okhan02.github.io',
  base: '/MediaForge-Studio',
  integrations: [
    starlight({
      title: 'MediaForge Studio',
      description:
        'Open-source, dark-mode desktop media workbench for FFmpeg, FFprobe, and FFplay with overwrite protection and live command explanations.',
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
            { label: 'Community', link: '/community/' },
          ],
        },
      ],
    }),
  ],
});
