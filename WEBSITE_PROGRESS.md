# MediaForge Studio — Website Progress Log

> Dedicated progress tracker for the MediaForge Studio website (`website/`). Desktop application progress remains in [PROGRESS.md](PROGRESS.md). Use `PASS`, `FAIL`, `PENDING`, `NOT RUN`, or `BLOCKED` with exact commands and observed outputs.

---

## Current Snapshot

| Field | Value |
|---|---|
| Active Milestone | **R12-D** — Website `v0.2.0` Synchronization, Visual Assets & News/Updates (following W1–W7 PR #12) |
| Target URL | `https://okhan02.github.io/MediaForge-Studio/` |
| Stack | Astro + Starlight + TypeScript (isolated in `website/`) |
| Git / PR State | W1–W7 merged to `main` via PR #12 (`8a6f8cb`); R12-D website `v0.2.0` sync on `feat/r12d-website-synchronization` |
| Overall Status | **LIVE AT GITHUB PAGES (`HTTP 200`) / R12-D `v0.2.0` SYNC IN PROGRESS** — `check:releases`, `check:docs`, and `check:demos` PASS |

---

## Milestone W1 Scope & Architectural Decisions

1. **Isolated Subproject (`website/`):**
   - Separate `website/package.json` and `website/package-lock.json` so desktop dependencies (`electron`, `vite`, `vitest`) and website dependencies (`astro`, `@astrojs/starlight`) never conflict.
   - Added `website/node_modules/`, `website/dist/`, and `website/.astro/` to root `.gitignore`.
2. **GitHub Pages Configuration:**
   - Configured `site: 'https://okhan02.github.io'` and `base: '/MediaForge-Studio'` so all routes, Starlight docs, Pagefind search, and assets work under `/MediaForge-Studio/`.
   - Added `.github/workflows/website.yml` using Node 22, `actions/checkout@v7`, `actions/setup-node@v6` (cached on `website/package-lock.json`), `actions/upload-pages-artifact@v3`, and `actions/deploy-pages@v4`, triggered on `push` to `main` (`website/**`, `.github/workflows/website.yml`) and `workflow_dispatch`.
3. **Dark-First Brand Identity:**
   - Styled `website/src/styles/custom.css` from `src/styles/index.css` (`#0d1117` background, `#161b22` surface, `#30363d` border, `#e6edf3` text, `#3b82f6` primary accent).
4. **Verified Content Only:**
   - All docs distinguish published `v0.1.0` from `v0.2.0` features in development on `main` and planned `v0.3.0`–`v1.0.0` milestones.
   - No private maintainer details from `PROGRESS.md` or unimplemented feature claims are included.

---

## File Inventory (W1)

### Planning, Governance & CI (`@planner-docs`)
- `WEBSITE_PLAN.md` — Website architecture, constraints, W1–W7 milestones, and W3–W5 technical designs
- `WEBSITE_PROGRESS.md` — Website workstream progress and verification log
- `.github/workflows/website.yml` — GitHub Pages build and deployment workflow
- `.gitignore` — Excludes `website/node_modules/`, `website/dist/`, and `website/.astro/`

### Astro + Starlight Site (`@astro-architect`, `website/`)
- `website/package.json` & `website/package-lock.json` — Independent Astro + Starlight dependencies
- `website/astro.config.mjs` & `website/tsconfig.json` — GitHub Pages `site`/`base`, navigation, and TypeScript config
- `website/src/styles/custom.css` — Dark-first MediaForge Studio theme tokens
- `website/src/content/docs/**` & `website/src/pages/**` — Homepage and verified documentation sections (Home, Features, Downloads, Docs, Guides, Changelog, Roadmap, Community)

---

## Verification (W1)

| Check | Command / Method | Result | Notes / Evidence |
|---|---|---|---|
| Website dev server | `node website/node_modules/astro/astro.js dev --root website --port 4329 --host 127.0.0.1` + HTTP probes | `PASS` | HTTP 200 on all 8 internal routes under `/MediaForge-Studio/` (`/`, `/features/`, `/downloads/`, `/docs/`, `/guides/`, `/changelog/`, `/roadmap/`, `/community/`); dev server stopped cleanly |
| Website production build | `npm --prefix website run build` | `PASS` | Exited 0; built 12 static pages in 3.45s (`website/dist/`), `sitemap-index.xml`, `sitemap-0.xml`, `banner.jpg`, `_astro/*`; all root-relative `href`/`src` attributes across 12 HTML files verified to use `/MediaForge-Studio` |
| Navigation, mobile & search | Inspect `SiteHeader.astro`, `custom.css`, `website/dist/pagefind/` | `PASS` | 9 nav items via `withBase()`, `#mf-menu-toggle` + `#mf-mobile-drawer` (`aria-expanded`), `@media` breakpoints (`1080px`, `980px`, `900px`), Pagefind v1.6.0 indexed 4 docs pages (476 words) |
| Desktop dependencies | `npm ci` (repo root) | `PASS` | Exited 0 (added 389 packages in 33s; `package-lock.json` unmodified) |
| Desktop typecheck | `npm run typecheck` (repo root) | `PASS` | Exited 0 (`tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.node.json --noEmit`) |
| Desktop unit tests | `npm test` (repo root) | `PASS` | Exited 0 (`vitest run`: 12 files, `155/155` tests passed in 1.12s) |
| Desktop production build | `npm run build` (repo root) | `PASS` | Exited 0 (`vite v6.4.6` built `dist/` in 2.50s; `scripts/build-electron.mjs` built `dist-electron/preload.cjs` 3.5kb & `dist-electron/main.cjs` 229.2kb) |
| Isolation & safety | `git status --short` + `Test-Path website/.git` | `PASS` | Only `M .gitignore`, `?? .github/workflows/website.yml`, `?? WEBSITE_PLAN.md`, `?? WEBSITE_PROGRESS.md`, `?? website/`; no nested `.git`; desktop sources & `PROGRESS.md` untouched |

## Handover Note (W1–W7)

- **W1** (`6b699a6`), **W2** (`6b8654e`), **W3** (`3809bac`), **W4** (`96a54a9`), **W5** (`6b9e8f0`), and **W6** (`88ad058`) are committed and pushed to `origin/feat/website-foundation` on PR #12 (`https://github.com/okhan02/MediaForge-Studio/pull/12`, unmerged pending owner review).
- **W7** (Production Launch Readiness) is prepared and awaiting explicit owner action/approval to enable GitHub Pages and merge PR #12 into `main`.

---

## Milestone W2 Scope & Deliverables

- **5 Verified User Guides (`website/src/content/docs/docs/guides/`):**
  - `media-inspector.mdx` (`/MediaForge-Studio/docs/guides/media-inspector/`)
  - `recipes-and-presets.mdx` (`/MediaForge-Studio/docs/guides/recipes-and-presets/`)
  - `operation-builder.mdx` (`/MediaForge-Studio/docs/guides/operation-builder/`)
  - `batch-queue-and-history.mdx` (`/MediaForge-Studio/docs/guides/batch-queue-and-history/`)
  - `safety-and-security.mdx` (`/MediaForge-Studio/docs/guides/safety-and-security/`)
- **Navigation, Cross-Links & Assets:**
  - Updated `website/astro.config.mjs` (Starlight `User Guides` sidebar group), `website/src/pages/guides.astro`, `website/src/pages/features.astro`, and `website/src/content/docs/docs/index.mdx` with `/MediaForge-Studio/docs/guides/...` links.
  - Added dark-first `website/public/favicon.svg` and linked it via `withBase('/favicon.svg')` in `website/src/layouts/SiteLayout.astro`.

## Verification (W2)

| Check | Command / Method | Result | Notes / Evidence |
|---|---|---|---|
| Website production build & Pagefind | `npm --prefix website run build` (`node website/node_modules/astro/astro.js build --root website`) | `PASS` | Exited 0; built **17 static pages** in 3.91s; Pagefind v1.6.0 indexed **9 docs pages** (**902 words**) into `website/dist/pagefind/` |
| Dev server HTTP 200 probe | `node website/node_modules/astro/astro.js dev --root website --port 4330 --host 127.0.0.1` + HTTP probes | `PASS` | HTTP 200 on all 5 `/MediaForge-Studio/docs/guides/*` routes plus `/guides/`, `/features/`, and `/docs/`; dev server stopped cleanly |
| Base-path & broken-link scan | Scan all 17 HTML files in `website/dist/` (post-`favicon.svg` rebuild) | `PASS` | `HTML_FILES=17`, `CHECKED_LINKS=537`, `BAD_BASE=0`, `BROKEN_LINKS=0`, `FAVICON_EXISTS=True` |
| Desktop typecheck | `node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit` & `tsconfig.node.json --noEmit` | `PASS` | Exit 0 (`TSC_APP=0`, `TSC_NODE=0`) |
| Desktop unit tests | `node node_modules/vitest/vitest.mjs run` | `PASS` | Exit 0 (`Test Files 12 passed (12)`, `Tests 155 passed (155)` in 1.18s) |
| Desktop production build | `node node_modules/vite/bin/vite.js build` & `node scripts/build-electron.mjs` | `PASS` | Exit 0 (`dist/` in 6.58s; `dist-electron/preload.cjs` 3.5kb, `dist-electron/main.cjs` 229.2kb) |
| Git isolation | `git status --short` | `PASS` | Only `website/` files modified/added (`astro.config.mjs`, `docs/index.mdx`, `SiteLayout.astro`, `features.astro`, `guides.astro`, `public/favicon.svg`, `docs/guides/*`); zero desktop/lockfile/toolkit changes |

---

## Milestone W3 Scope & Deliverables

- **Release Sync & Fallback (`website/scripts/sync-releases.mjs`, `website/src/data/releases.fallback.json`, `website/src/data/releases.ts`):**
  - Build-time fetch of `https://api.github.com/repos/okhan02/MediaForge-Studio/releases` (using `GITHUB_TOKEN` when set, 10s timeout, skips drafts, flags prereleases, classifies `nsis-installer`, `portable-exe`, `checksums`, `sbom`, `other`) with deterministic fallback to committed `releases.fallback.json` (`v0.1.0`) on network/rate-limit failure.
  - Added `sync:releases`, `predev`, `prebuild`, and `check:releases` in `website/package.json`; ignored `src/data/releases.generated.json` in `website/.gitignore`; updated `.github/workflows/website.yml` to pass `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}`.
- **Downloads Page (`website/src/pages/downloads.astro`):**
  - Renders latest published release version/date, actual asset links and exact sizes, PowerShell `Get-FileHash` SHA-256 verification instructions, conditional checksum/SBOM links when present, and an explicit note that unreleased `main` (`v0.2.0` in development) is not downloadable.

## Verification (W3)

| Check | Command / Method | Result | Notes / Evidence |
|---|---|---|---|
| Release check & sync | `node website/scripts/check-releases.mjs` & `node website/scripts/sync-releases.mjs` | `PASS` | `check:releases` exited 0; `sync-releases` synced 1 release (`v0.1.0`) from GitHub API |
| Website build & asset accuracy | `node website/node_modules/astro/astro.js build --root website` + `gh release view v0.1.0` | `PASS` | Built **17 static pages** in 3.43s; Pagefind indexed 9 pages / 902 words; `downloads/index.html` matches `v0.1.0` (`MediaForge.Studio.Setup.0.1.0.exe` 88136913B, `MediaForge.Studio.0.1.0.exe` 87970496B), `Get-FileHash`, and `v0.2.0` note |
| Base-path & broken-link scan | Scan all 17 HTML files in `website/dist/` | `PASS` | `CHECKED_LINKS=537`, `BAD_BASE=0`, `BROKEN_LINKS=0` |
| Offline fallback test | Override `globalThis.fetch` to reject (`Simulated offline`) + Astro build | `PASS` | `FALLBACK_SOURCE=fallback RELEASES=1`; Astro build succeeded (`17 page(s) built in 3.81s`); restored online sync (`17 page(s) built in 3.86s`) |
| Dev server `/downloads/` probe | `node website/node_modules/astro/astro.js dev --root website --port 4331 --host 127.0.0.1` | `PASS` | HTTP 200 on `/MediaForge-Studio/downloads/` (`39678` bytes); stopped cleanly |
| Secret scan | Scan `releases.generated.json` & `website/dist/` (`*.html,*.js,*.json`) | `PASS` | 0 token/secret matches (`SECRET_HITS_IN_DIST=0`) |
| Desktop regression & isolation | `tsc` (`app` & `node`), `vitest run`, `vite build`, `build-electron.mjs`, `git status --short` | `PASS` | `TSC_APP=0`, `TSC_NODE=0`, `VITEST=0` (`12` files, `155/155` tests), `VITE_BUILD=0`, `ELECTRON_BUILD=0`; `releases.generated.json` gitignored; zero desktop/lockfile/toolkit changes |

---

## Milestone W4 Scope & Deliverables

- **Automated Changelog & Roadmap Sync (`website/scripts/sync-docs.mjs`, `website/scripts/check-docs.mjs`, `website/src/data/{changelog,roadmap}.{ts,fallback.json}`):**
  - Build-time parser reads root `../CHANGELOG.md` and `../ROADMAP.md` deterministically into gitignored `changelog.generated.json` and `roadmap.generated.json` (with committed `*.fallback.json` snapshots when root files are absent).
  - Sanitizes output: rewrites relative repo links to `https://github.com/okhan02/MediaForge-Studio/blob/main/...`, excludes internal-only lines (`PROGRESS.md`, `AGENTS.md`, `CLAUDE.md`, `copilot-instructions.md`, `swarm`, `worktree`, `agent`), strips drive paths and commit SHAs, and normalizes roadmap statuses (`Published` vs. `Merged on main (unreleased v0.2.0)` / `In development on main (unreleased v0.2.0)` / `Planned`).
  - Wired `sync:docs` into `predev` and `prebuild` in `website/package.json` and added `check:docs`.
- **Pages & CI Workflow (`website/src/pages/{changelog,roadmap}.astro`, `.github/workflows/website.yml`):**
  - Updated `changelog.astro` and `roadmap.astro` to render from typed synced loaders.
  - Expanded `.github/workflows/website.yml` `push` and `pull_request` `paths` to include `CHANGELOG.md` and `ROADMAP.md`, running `check:releases`, `check:docs`, and `npm run build` on PRs while gating artifact upload and GitHub Pages deploy to non-PR events (`if: github.event_name != 'pull_request'`).

## Verification (W4)

| Check | Command / Method | Result | Notes / Evidence |
|---|---|---|---|
| Docs & release checks | `node website/scripts/check-docs.mjs` & `check-releases.mjs` & `sync-docs.mjs` | `PASS` | Exited 0; parsed `CHANGELOG.md` (`2` releases) and `ROADMAP.md` (`10` milestones); determinism & sanitization verified |
| Website build & Pagefind | `node website/node_modules/astro/astro.js build --root website` | `PASS` | Exited 0; **17 static pages** built in 3.60s; Pagefind indexed 9 pages / 902 words |
| Sanitization & source parity | Inspect `changelog.generated.json`, `roadmap.generated.json`, `dist/{changelog,roadmap}/index.html` | `PASS` | `SANITIZE_HITS=0`, `SHA_CANDIDATES=0`, `REL_MD_LINKS=0`; `Unreleased(3s)` & `0.1.0(1s)` + all 10 roadmap milestones rendered with truthful statuses |
| Missing-file fallback test | Stub `fs.existsSync` for `CHANGELOG.md`/`ROADMAP.md` + `syncDocs()` | `PASS` | Used `changelog.fallback.json` & `roadmap.fallback.json`; restored live sync cleanly |
| Workflow YAML & PR guard | Python `yaml` parse of `.github/workflows/website.yml` | `PASS` | `YAML_OK jobs=['build', 'deploy'] deploy_if=github.event_name != 'pull_request'`; `Upload Pages artifact` also gated; `paths` includes `CHANGELOG.md` & `ROADMAP.md` |
| Base-path, links & dev probe | Scan all 17 HTML files + dev server (`port 4332`) | `PASS` | `CHECKED_LINKS=537`, `BAD_BASE=0`, `BROKEN_LINKS=0`; `/MediaForge-Studio/changelog/` & `/roadmap/` HTTP 200; stopped cleanly |
| Desktop regression & isolation | `tsc` (`app` & `node`), `vitest run`, `vite build`, `build-electron.mjs`, `git status --short` | `PASS` | `TSC_APP=0`, `TSC_NODE=0`, `VITEST=0` (`12` files, `155/155` tests in 744ms), `VITE_BUILD=0`, `ELECTRON_BUILD=0`; generated JSONs gitignored; zero desktop/lockfile/toolkit changes |

---

## Milestone W5 Scope & Deliverables

- **Static Interactive Demonstrations (`website/src/demos/{commandPreviewSim,bitrateCalculatorSim}.ts`, `website/src/components/InteractiveDemos.astro`, `website/src/pages/demos.astro`):**
  - **Command Preview Playground:** Pure client-side simulation (zero dependencies, zero network calls, zero `eval`/`new Function`) replicating `quoteArg` from `electron/ffmpeg/commandBuilder.ts` for PowerShell and Bash, `-n` default overwrite protection with `_1` collision suffixing (or explicit `-y` with warning), and flag-by-flag explanations for 5 verified operations (`remux-mp4`, `fast-trim`, `convert-h264`, `compress-target`, `extract-audio`).
  - **Target-Size Bitrate Calculator:** Mirrors `shared/compression.ts` overhead rates, audio budget, 50 kbps minimum floor, and 1-pass vs. 2-pass encoder rules.
  - Accessible & responsive UI (`aria-live="polite"`, labeled inputs, `:focus-visible`, `@media` breakpoints, clipboard `execCommand` fallback, static simulation disclaimer), linked from Home, Features, and Guides while preserving all 9 top nav items.
  - Added `website/scripts/check-demos.mjs` (`npm run check:demos` in `website/package.json`) and wired it into `.github/workflows/website.yml`.

## Verification (W5)

| Check | Command / Method | Result | Notes / Evidence |
|---|---|---|---|
| Demo, docs & release checks | `node website/scripts/check-demos.mjs` & `check-docs.mjs` & `check-releases.mjs` | `PASS` | All exited 0; `check:demos` verified bitrate parity with `shared/compression.ts`, quoting (spaces, Unicode, quotes, `$`, backticks, `;`), and `-n`/`-y` safety |
| Website build & Pagefind | `node website/node_modules/astro/astro.js build --root website` | `PASS` | Exited 0; **18 static pages** built in 3.77s (including `/demos/index.html`); Pagefind indexed 9 pages / 902 words |
| Static / no-network / no-eval scan | Scan `website/src/demos/*`, `InteractiveDemos.astro`, `website/dist/_astro/InteractiveDemos.*.js` | `PASS` | `UNSAFE_CALLS=0`, `BUILT_JS_UNSAFE=0` (zero `fetch`, `XMLHttpRequest`, `WebSocket`, `eval`, or `new Function`) |
| Accessibility, nav & links | Scan 18 HTML files in `website/dist/` + dev server (`port 4333`) | `PASS` | `HTML_FILES=18`, `CHECKED_LINKS=565`, `BAD_BASE=0`, `BROKEN_LINKS=0`; `/MediaForge-Studio/demos/` HTTP 200 (`57745` bytes); 9 nav items intact; `aria-live`, labels, `:focus-visible`, `@media` verified |
| Desktop regression & isolation | `tsc` (`app` & `node`), `vitest run`, `vite build`, `build-electron.mjs`, `git status --short` | `PASS` | `TSC_APP=0`, `TSC_NODE=0`, `VITEST=0` (`12` files, `155/155` tests in 670ms), `VITE_BUILD=0`, `ELECTRON_BUILD=0`; zero desktop/lockfile/toolkit changes |

---

## Milestone W6 Scope & Deliverables

- **Contributor Onboarding (`website/src/content/docs/docs/contributing.mdx`, `website/src/pages/community.astro`, `website/astro.config.mjs`):**
  - Added `/MediaForge-Studio/docs/contributing/` to the Starlight sidebar and expanded `community.astro` with GitHub blob links to `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/ISSUE_TEMPLATE/`, and `.github/PULL_REQUEST_TEMPLATE.md`, plus verified local desktop & website check commands.
- **SEO & Metadata (`website/public/robots.txt`, `website/src/layouts/SiteLayout.astro`, `website/astro.config.mjs`):**
  - Added `robots.txt` (`Sitemap: https://okhan02.github.io/MediaForge-Studio/sitemap-index.xml`), `<html lang="en">`, `rel="canonical"`, `theme-color` (`#0d1117`), OpenGraph, and Twitter Card (`summary_large_image`, `https://okhan02.github.io/MediaForge-Studio/banner.jpg`) across both custom and Starlight pages; zero tracking/analytics.
- **Accessibility (WCAG 2.1 AA) & Checks (`website/src/styles/custom.css`, `website/src/components/SiteHeader.astro`, `website/scripts/check-a11y.mjs`, `.github/workflows/website.yml`):**
  - Added `.mf-skip-link` + `<main id="main-content" tabindex="-1">`, `Escape`/focus-return handling in mobile drawer, `prefers-reduced-motion: reduce`, and tuned `--mf-text-muted` (`#848d97`) and `--mf-accent` (`#2563eb` / hover `#1d4ed8`) for `>= 4.5:1` contrast.
  - Added `check:a11y` in `website/package.json` and wired it into `.github/workflows/website.yml`.

## Verification (W6)

| Check | Command / Method | Result | Notes / Evidence |
|---|---|---|---|
| Website build & all 4 check scripts | `astro build` + `check-releases`, `check-docs`, `check-demos`, `check-a11y` | `PASS` | Built **19 static pages** in 3.88s (Pagefind indexed 10 docs / 964 words); `check:a11y` verified **10 WCAG AA contrast pairs (`>= 4.5:1`)** across 19 built HTML pages |
| Contributor docs & privacy | Inspect `community/index.html`, `docs/contributing/index.html`, repo blob targets | `PASS` | All linked repo files exist; `PRIVATE_HITS=0` (no `PROGRESS.md`, `worktree`, or `swarm`) |
| SEO, `robots.txt` & no tracking | Inspect `website/dist/robots.txt`, custom & Starlight HTML, `*.html`/`*.js` | `PASS` | `robots.txt` sitemap valid; canonical, OG, Twitter, `theme-color`, `lang="en"` present; `TRACKING_HITS=0` |
| Accessibility, nav & links | Inspect `.mf-skip-link`, `SiteHeader.astro`, scan 19 HTML files + dev server (`port 4334`) | `PASS` | `HTML_FILES=19`, `CHECKED_LINKS=613`, `BAD_BASE=0`, `BROKEN_LINKS=0`; 9 nav items intact; `/community/`, `/docs/contributing/`, `/robots.txt` HTTP 200; workflow `YAML_OK` |
| Desktop regression & isolation | `tsc` (`app` & `node`), `vitest run`, `vite build`, `build-electron.mjs`, `git status --short` | `PASS` | `TSC_APP=0`, `TSC_NODE=0`, `VITEST=0` (`12` files, `155/155` tests in 677ms), `VITE_BUILD=0`, `ELECTRON_BUILD=0`; zero desktop/lockfile/toolkit changes |

---

## Milestone W7 — Launch Readiness & Ongoing Maintenance

### Launch Readiness & Owner Actions Required

- **GitHub Pages Status:** `gh api repos/okhan02/MediaForge-Studio/pages` currently returns `404 Not Found` (GitHub Pages is not yet enabled on the repository).
- **Required Owner Actions:**
  1. Enable GitHub Pages in repository **Settings -> Pages** with source set to **GitHub Actions**.
  2. Review and approve merging **PR #12** (`origin/feat/website-foundation` -> `main`) so `.github/workflows/website.yml` builds and deploys the site to `https://okhan02.github.io/MediaForge-Studio/`.

### Ongoing Release Maintenance Checklist (`v0.2.0`+)

Before and after each desktop release:
- [ ] Verify `CHANGELOG.md` and `ROADMAP.md` are updated on `main` (truthful release status, no internal/private notes).
- [ ] Confirm `.github/workflows/website.yml` passes all checks (`check:releases`, `check:docs`, `check:demos`, `check:a11y`, `npm run build`) and deploys to GitHub Pages.
- [ ] Periodically refresh committed fallback snapshots (`website/src/data/releases.fallback.json`, `website/src/data/changelog.fallback.json`, `website/src/data/roadmap.fallback.json`) so offline/isolated builds stay current.
- [ ] Verify live site routes (`/MediaForge-Studio/`, `/docs/`, `/downloads/`, `/demos/`), Downloads asset links/sizes, and PowerShell `Get-FileHash` SHA-256 verification instructions after deployment.

## Website UX refresh — pending verification

- Reworked the homepage around an outcome-led hero, a semantic ordered four-step workflow, a clearly illustrative command preview, focused download and quick-start actions, and capability cards that link directly to relevant docs.
- Kept the v0.2.0 banner and walkthrough as historical release visuals, along with download/news/demo routes and SEO metadata. Current-release wording now reflects v0.3.0, verified on GitHub.
- Refined the existing dark visual system with responsive spacing and hierarchy, visible focus treatment, mobile tap targets, command wrapping, and reduced-motion handling. Existing release and download content remains in place.
- Latest published release: v0.3.0 (Visual Media Editing), verified from GitHub Releases and origin/main; v0.4.0 remains planned.
- Verification: completed on rebased `feat/website-ux` (2026-12-06). Exact results follow.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | PASS (exit 0; added 366 packages). npm reported 8 audit findings (2 low, 2 moderate, 3 high, 1 critical), not triaged. Install scripts for 3 packages were blocked by the existing allowScripts policy; the build passed. |
| Release data | `npm run check:releases` | PASS (exit 0; asset mapping, draft filtering, prerelease flagging, and fallback JSON verified). |
| Synced docs | `npm run check:docs` | PASS (exit 0; live and fallback parsing, determinism, and sanitization verified). |
| Demos | `npm run check:demos` | PASS (exit 0; bitrate parity, quoting, and `-n`/`-y` safety verified). |
| Production build | `npm run build` | PASS (exit 0; synced 3 GitHub releases, parsed 4 changelog releases and 12 roadmap milestones, built 20 static pages; Pagefind indexed 10 pages / 1,008 words). |
| Accessibility | `npm run check:a11y` | PASS (exit 0; 10 WCAG AA contrast pairs and 20 built HTML pages verified). |
| Whitespace | `git diff --check` | PASS (exit 0). |

GitHub Releases returned v0.3.0 as latest published; the homepage now labels it current and keeps v0.2.0 artwork as historical release media. No dependency or generated-data changes are included.

## v0.4.0 Website Synchronization — 2026-12-06

- Updated the homepage release band to v0.4.0 and added a concise overview of synthetic encoder benchmarks, SSIM/PSNR/optional VMAF analysis, and bounded parallel jobs. The v0.2.0 walkthrough remains explicitly historical; v0.5.0 node-based workflows and watch folders are marked planned.
- Updated Features and Guides pages with v0.4.0 release status and links to the relevant guides. Updated News metadata and release title to reflect the latest published release.
- Expanded Starlight feature and user documentation with benchmark behavior and limits, quality metric availability and caveats, and 1–4 CPU / 1–2 hardware queue concurrency. Corrected earlier sequential-only queue wording and consolidated the docs index links to avoid duplicate entries.
- Files changed: `website/src/pages/index.astro`, `news.astro`, `features.astro`, `guides.astro`; `website/src/content/docs/docs/index.mdx`, `features.mdx`, `guides/operation-builder.mdx`, `guides/batch-queue-and-history.mdx`.
- Verification on `feat/website-v040-polish`: `npm ci` PASS (366 packages installed; npm reported 8 audit findings: 2 low, 2 moderate, 3 high, 1 critical; three package install scripts were blocked by the configured allowScripts policy); `npm run check:releases` PASS; `npm run check:docs` PASS; `npm run check:demos` PASS; `npm run build` PASS (20 static pages, 10 pages / 1,077 words indexed); `npm run check:a11y` PASS (10 WCAG AA contrast pairs across 20 HTML pages); `git diff --check` PASS.
- Git handoff: branch `feat/website-v040-polish` created from standalone clone `main` at `c18d6d1`; implementation committed as `7c080e9` and pushed to `origin`. Pull request #21 is open for owner review: https://github.com/okhan02/MediaForge-Studio/pull/21. No merge or deployment was performed.

## Visual Theme & Navigation Refresh — 2026-12-06

### Plan

1. Reproduce the reported docs sidebar hover/selection issue and inspect the site’s shared layout, navigation, and theme tokens.
2. Correct active, hover, and keyboard-focus states so sidebar labels remain legible in both themes.
3. Add one accessible day/night switch shared across marketing pages and Starlight docs; follow the system theme initially and remember a manual choice across routes.
4. Apply one original “field notes” identity—warm paper, graphite, and citrus green—with page-specific heading, card, and section treatments while keeping layouts responsive and reduced-motion friendly.
5. Verify the built site, both themes, sidebar interaction, and all website checks; prepare a focused review branch.

### Findings & implementation

- The live docs showed `Overview` with blue foreground and the same blue active fill, making the selected label look blank. The active item now uses high-contrast foreground/background, while hover and keyboard focus have a separate surface treatment.
- Added a shared, labelled theme button. It follows the system choice on first visit and stores day/night selection for both the marketing layout and Starlight.
- Applied the original paper/graphite/citrus palette and differentiated Features, Downloads, Guides, News, Changelog, Roadmap, Community, Demos, Home, and docs surfaces.
- Design cues reviewed: Vercel Docs’ clear documentation navigation and mobile treatment ([docs](https://vercel.com/docs), [navigation update](https://vercel.com/changelog/dashboard-navigation-redesign-rollout)); Raycast’s product-led framing and light/dark asset pairing ([press kit](https://www.raycast.com/press)). The palette, typography treatment, and layouts are original to MediaForge.
- Changed: `website/src/components/ThemeToggle.astro`, `SiteHeader.astro`, `StarlightHeader.astro`, `website/src/layouts/SiteLayout.astro`, `website/src/styles/custom.css`, and this progress log.

### Verification

- `npm ci`: PASS; installed 366 packages. npm reported 8 audit findings (2 low, 2 moderate, 3 high, 1 critical) and blocked install scripts for `esbuild`/`sharp` under the configured allowScripts policy.
- `npm run check:releases`: PASS.
- `npm run check:docs`: PASS.
- `npm run check:demos`: PASS.
- `npm run build`: PASS; 20 static pages built; Pagefind indexed 10 pages / 1,077 words.
- `npm run check:a11y`: PASS; 10 WCAG AA contrast pairs and 20 built HTML pages. The first run exposed light-theme muted text at 4.26:1; darkened the token and reran successfully.
- Local browser check: PASS; selected Overview text and fill have contrasting colors, hover treatment is distinct, toggle changed both themes, and dark preference persisted after navigating from docs to a marketing page.
- `git diff --check`: PASS.
- Branch/commit/PR: `feat/website-visual-theme` created from current `main` (`d6a72fd`); implementation commit `e2591e3` is pushed to `origin`; PR #22 is open for owner review: https://github.com/okhan02/MediaForge-Studio/pull/22. No merge or deployment was performed. Local browser preview used port `4334`; it is not the public deployment.

## Homepage Workflow & Day/Night Art Direction — 2026-12-07

### Plan

1. Apply the supplied dark-slate/cyan and light-alabaster/cobalt palette while preserving shared day/night controls and readable text.
2. Turn the homepage workflow, capability, v0.4.0, and roadmap sections into clear visual explanations using verified product facts.
3. Frame the existing desktop capture as a keyboard-accessible zoom viewer, keep its historical version visible, and remove the old GIF from the homepage.
4. Verify both themes, mobile layout, the viewer interaction, and the website checks; prepare the branch for owner review before merge.

### Findings & implementation

- Replaced the homepage hero list with four linked workflow stages and an animated connector; kept the `-n` command explicitly illustrative and partial.
- Added small UI illustrations for inspecting metadata, configuring recipes, and reviewing protected output.
- Added a side-by-side quality-analysis illustration that names SSIM, PSNR, and optional VMAF without inventing example scores, plus a worker-slot display that reflects the published limits (up to four CPU and two hardware-encoder jobs).
- Added a blueprint teaser for node-based workflows and watch folders, clearly marked planned for v0.5.0.
- Replaced the v0.2.0 GIF on the homepage with a framed, zoomable desktop screenshot, including a fit/100% control. No v0.4.0 screen capture is present in the website assets, so the screenshot is labeled historical v0.2.0; no current-app screenshot was fabricated.
- Updated shared theme tokens to the requested obsidian/cyan/emerald/amber and alabaster/cobalt/forest/amber direction. The light-theme accent used for white button text is darkened to meet WCAG AA contrast; the brighter cobalt remains as the visual accent.
- Changed: `website/src/pages/index.astro`, `website/src/styles/custom.css`, and this progress log.

### Verification

- `npm ci`: PASS; installed 366 packages. npm reported 8 audit findings (2 low, 2 moderate, 3 high, 1 critical); install scripts for `esbuild` and `sharp` were blocked by the existing allowScripts policy.
- `npm run check:releases`: PASS.
- `npm run check:docs`: PASS.
- `npm run check:demos`: PASS.
- `npm run build`: PASS; 20 static pages built; Pagefind indexed 10 pages / 1,077 words.
- `npm run check:a11y`: PASS; 10 WCAG AA contrast pairs and 20 built HTML pages.
- Local browser review: PASS; day and night themes rendered, mobile layout at 375 px had no page overflow, and the screenshot dialog opened/closed with Escape. The 100% zoom control rendered the 1440 px source width on desktop and mobile while containing overflow inside the dialog.
- `git diff --check`: PASS.
- Git handoff: implementation commit `f4b6d0e` is on `feat/website-design-system` from `origin/main` (`09c368a`). Draft PR #26 is open for visual review: https://github.com/okhan02/MediaForge-Studio/pull/26. No merge or deployment has been performed. Draft PR #25 is a parallel implementation of this request.
