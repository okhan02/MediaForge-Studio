# MediaForge Studio Website

Static documentation, downloads, and interactive demo website for **MediaForge Studio**, built with **Astro**, **Starlight**, and **TypeScript**.

## Quick Commands

Run from the repository root (using `--prefix website`) or inside `website/`:

```bash
# Install dependencies (uses website/package-lock.json)
npm --prefix website ci

# Start local dev server (runs sync:releases & sync:docs first)
npm --prefix website run dev

# Build static production site into website/dist/
npm --prefix website run build

# Preview built site locally
npm --prefix website run preview

# Verification checks
npm --prefix website run check:releases
npm --prefix website run check:docs
npm --prefix website run check:demos
npm --prefix website run check:a11y
```

## Architecture Summary

- **Independent Workspace:** `website/` has its own `package.json`, `package-lock.json`, `tsconfig.json`, and `dist/` output, completely isolated from the Electron desktop app.
- **Zero Backend:** Purely static HTML/CSS/JS deployed to GitHub Pages via `.github/workflows/website.yml`.
- **Build-Time Sync & Fallbacks:**
  - `scripts/sync-releases.mjs` fetches published releases from `https://api.github.com/repos/okhan02/MediaForge-Studio/releases` (using `GITHUB_TOKEN` when available) and falls back deterministically to `src/data/releases.fallback.json`.
  - `scripts/sync-docs.mjs` parses root `../CHANGELOG.md` and `../ROADMAP.md` with link/path sanitization and falls back to `src/data/changelog.fallback.json` and `src/data/roadmap.fallback.json`.
  - Generated JSON files (`src/data/*.generated.json`) are gitignored via `website/.gitignore`.
- **Pages & Docs:**
  - Custom Astro pages in `src/pages/` (`index`, `features`, `downloads`, `guides`, `demos`, `changelog`, `roadmap`, `community`) sharing `src/layouts/SiteLayout.astro` and `src/styles/custom.css`.
  - Starlight MDX documentation in `src/content/docs/docs/` with Pagefind static search.
  - Static client-side interactive simulations in `src/demos/` and `src/components/InteractiveDemos.astro` (never executes FFmpeg or makes network calls).

## Custom Domain Procedure

If moving from `https://okhan02.github.io/MediaForge-Studio/` to a custom domain (e.g., `https://mediaforge.example.com`):

1. **Add `CNAME`:** Create `website/public/CNAME` containing your bare domain name (e.g., `mediaforge.example.com`).
2. **Update `website/astro.config.mjs`:**
   - Set `site: 'https://mediaforge.example.com'`.
   - Set `base: '/'`.
   - Update `head` meta tags (`og:image` and `twitter:image`) to `https://mediaforge.example.com/banner.jpg`.
3. **Update `website/public/robots.txt`:**
   - Update `Sitemap:` to `https://mediaforge.example.com/sitemap-index.xml`.
4. **Update Internal Doc Links:**
   - Custom `.astro` pages use `withBase()` from `src/data/navigation.ts` automatically.
   - Update any hardcoded `/MediaForge-Studio/` links inside `src/content/docs/docs/*.mdx` to `/docs/...`.
5. **Verify Before Merging:**
   - Run `npm --prefix website run build` and `npm --prefix website run check:a11y`.
   - Inspect `website/dist/` to confirm all internal `href`/`src` links resolve with no `/MediaForge-Studio/` references left behind.
