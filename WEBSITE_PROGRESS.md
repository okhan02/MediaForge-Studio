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

## Homepage Workflow Showcase — 2026-12-07

- Plan: apply the slate/cyan Night and alabaster/cobalt Day palettes, build interactive visuals for the five homepage sections, and capture the built site for owner review before merge.
- Replaced the static workflow list with four selectable steps, an animated flow, and a copyable command excerpt. Added feature illustrations, a keyboard-operable quality comparison, CPU and hardware queue capacity indicators, and a clearly labeled planned v0.5.0 node-graph concept.
- The comparison uses one 960 × 540 `testsrc2` frame and its H.264 CRF 38 encode. FFmpeg measured SSIM 0.986741, PSNR 39.970531 dB, and VMAF 90.479178 for that sample.
- Added a screenshot viewer with native-size zoom, numbered annotations, and a Day/Night frame. The homepage uses a 13.17-second WebM/AV1 loop with an MP4/H.264 fallback and a WebP poster. Both the screenshot and walkthrough are labeled v0.2.0. No v0.4.0 capture was available in the website source or release assets.
- Verification: `npm ci`, `npm run check:releases`, `npm run check:docs`, `npm run check:demos`, `npm run build`, `npm run check:a11y`, and `git diff --check` passed. The build produced 20 pages, and the accessibility script verified 26 theme contrast pairs. The browser check covered desktop and a 360 px viewport, copy, slider keyboard controls, screenshot zoom and annotation, Escape and focus return, theme persistence into docs, reduced motion, and playback in both encodings. npm reported eight dependency audit findings and three blocked install scripts.

## Windows Demo Path Regression — 2026-12-07

- Preserved the literal backslashes in the Command Preview Playground’s default Windows input. Added a post-build check of the input in `dist/demos/index.html` so the website build catches markup regressions that the command simulation checks cannot see.
- The new check failed against the previous HTML with `C:VideosMy Vacation (2026) — clip.mkv` and passed after rebuilding with the fix.
- `npm ci`, `npm run check:releases`, `npm run check:docs`, `npm run check:demos`, `npm run build`, `npm run check:a11y`, and `git diff --check` passed. The build produced 20 pages, and the accessibility check covered 26 contrast pairs. npm reported eight dependency audit findings and three blocked install scripts.

## Animated homepage prototype — 2026-12-07

- Started `feat/website-animated-homepage` from `origin/main` at `2545060` in the assigned website checkout. The baseline source used finite CSS animations for the pipeline connector, command excerpt, and viewer pins, with a static hero background and capability illustrations. The quality slider, screenshot dialog, and historical video were already implemented. Motion was absent from the baseline website package and source.
- Added Motion 15.0.1 to the website package and lockfile. The prototype uses a canvas signal sweep, animated heading, replayable pipeline pulses, scroll-linked workbench chapters and waveform, changing FFmpeg commands, an explicit encoding simulation, and navigation and feature-section motion. The existing simulator generates the preview commands and preserves `-n`. Release, documentation, demo, quality comparison, and viewer routes and controls remain in the build. The workbench uses sample data and performs no file or media processing.
- Passed `npm ci`, `npm run check:releases`, `npm run check:docs`, `npm run check:demos`, `npm run build`, `npm run check:a11y`, and `git diff --check`. A strict TypeScript check of `src/demos/homeMotion.ts` passed. The build emitted 20 pages and the rendered demo path regression passed. npm reported eight audit findings and three blocked install scripts. The first install attempt hit a native Rollup file locked by the previous preview process. After stopping that identified preview, the clean install passed.
- The loopback preview served the prototype HTML and homepage module with HTTP 200. HTML checks confirmed the new workbench, the safe sample command, and the retained screenshot and quality controls. These checks do not exercise animation or input handling.
- Browser rendering remains blocked by Codex Browser's origin approval gate for both `https://okhan02.github.io` and `http://127.0.0.1:4357`. After the owner indicated they could grant access, the normal open flow still returned a saved permission or managed-policy denial. Browser Playwright locators, screenshots, and console logs are available after origin approval. A standalone browser runner was not used to circumvent the denial. Fresh visual audit, interactive verification, screenshots, and recordings remain pending.
- No push, merge, or deployment. See `WEBSITE_PLAN.md` for the local preview command and browser review checklist.

## Cinematic Precision full-site overhaul — 2026-12-07

The owner rejected the prototype's mixed mint and copper accents, inconsistent themes, finite background, basic navigation, and static internal pages. The source confirmed that the background had a single 4.5-second Motion tween and the remaining styles included multiple generations of palette overrides. The full-site implementation is local on `feat/website-animated-homepage` from `2545060` in the existing isolated checkout.

### Page inventory

| Routes under `/MediaForge-Studio/` | Local implementation |
| --- | --- |
| `/` | Continuous signal scene, editorial hero, animated pipeline, scroll-linked workbench, asymmetric feature grid, tabbed desktop and quality showcases, release and community sections |
| `/features/` | Matrix scene, interactive source comparison and desktop viewer, and preserved capability descriptions and screenshots |
| `/downloads/` | Pipeline scene, release-backed installer and portable cards, checksums and prerelease handling |
| `/guides/` | Stream scene, interactive workflow stages, structured links to the detailed guides |
| `/changelog/`, `/roadmap/` | Release and milestone disclosures, dated and status-labeled entries, and retained synchronized data |
| `/demos/` | Signal scene, scroll-linked waveform and mock encoding, animated command output, and retained interactive calculator |
| `/community/`, `/news/` | Particle and aurora scenes, contribution paths, latest release lead, historical release links, and a user-controlled archive video |
| `/docs/`, `/docs/getting-started/`, `/docs/features/`, `/docs/safety/`, `/docs/contributing/` | Shared navigation, theme, branded title scene and footer, with native Pagefind search and Starlight sidebar |
| `/docs/guides/media-inspector/`, `/docs/guides/recipes-and-presets/`, `/docs/guides/operation-builder/`, `/docs/guides/batch-queue-and-history/`, `/docs/guides/safety-and-security/` | The same Starlight shell and retained guide content |
| `/404.html` | Shared Starlight shell and title scene |

### Verified locally

- `npm ci` passed with 370 packages installed. `npm run check:releases`, `npm run check:docs`, `npm run check:demos`, `npm run check:scenes`, `npm run build`, `npm run check:a11y`, and `git diff --check` passed. The scene test simulated 480 consecutive animation frames past the old cutoff and verified pause, resume, reduced motion, recoloring, resize, page restoration and cleanup. It uses controlled browser API stand-ins.
- `node_modules/.bin/tsc.cmd --noEmit --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --strict src/ui/siteMotion.ts src/ui/ambientScene.ts src/demos/homeMotion.ts` passed. The build emitted 20 pages, Pagefind indexed 10, and the static accessibility check covered 32 contrast pairs and the shared shell on 20 pages. The shared Motion JavaScript chunk was 29.71 kB gzipped in the build output.
- The loopback preview served all 20 built HTML files and 30 referenced local scripts, styles, and media URLs. The HTTP smoke check verified delivery, without executing browser JavaScript.
- `npm audit --omit=dev --json` reported eight affected packages, with one critical, three high, two moderate, and two low. npm listed Astro, Starlight and Sharp as direct dependencies it would upgrade across major or breaking version boundaries. The other affected packages were `@astrojs/mdx`, `esbuild`, `i18next`, `zod` and `zod-to-ts`. Motion was absent from the advisory report. npm's install policy blocked two esbuild lifecycle hooks and one Sharp hook. Both dependency installation and this Windows build succeeded with that policy in effect. No install hooks were approved and no automated force-upgrade was applied.

### Changed files

- Plan and evidence in `WEBSITE_PLAN.md` and `WEBSITE_PROGRESS.md`. Website dependencies and integration in `website/package.json`, `website/package-lock.json`, and `website/astro.config.mjs`.
- Shared design and motion in `website/src/styles/{custom,home-showcase,home-motion}.css`, `website/src/ui/{ambientScene,siteMotion}.ts`, `website/src/demos/homeMotion.ts`, `website/src/data/navigation.ts`, and `website/src/layouts/SiteLayout.astro`.
- Components in `website/src/components/` were `AmbientScene`, `InteractiveDemos`, `SignalWorkbench`, `SiteFooter`, `SiteHeader`, `StarlightFooter`, `StarlightHeader`, `StarlightTitle`, `ThemeBoot`, `ThemeToggle`, and `WorkbenchShowcase`.
- All nine Astro page files under `website/src/pages/`, plus `website/scripts/check-a11y.mjs` and `website/scripts/check-scenes.mjs`. No desktop files changed.

### Owner review pending

The local preview is at `http://127.0.0.1:4357/MediaForge-Studio/`. After the owner confirmed both origins were allowed, the in-app browser still returned a saved permission or managed-policy denial for both the preview and GitHub Pages. Fresh rendered reference study, desktop/tablet/mobile owner acceptance, screenshots in both themes, before/after captures, console inspection, and animation recordings are blocked. Allow both origins in the effective in-app browser policy or ask the administrator to adjust its managed decision. The branch remains local and uncommitted. No push, merge, or deployment was performed.

## Owner browser review fixes — 2026-12-07

- Reworked the shared Home and Features comparison with an explicit slider, frame dragging, Source/Split/H.264 presets, and 2× magnification while preserving the original test frames and metrics. The queue panel no longer stretches beside the taller comparison.
- Smoothed Product and Resources menu opening and closing. The compact header retains theme and menu controls and places the download link in the menu. Added pointer-following highlights and 3D tilt on selected non-media panels, gated to fine pointers and no reduced-motion preference.
- Turned the roadmap into status lanes and an expandable milestone archive. The changelog now leads with v0.4.0 highlights and places technical notes behind release and entry disclosures. Prepared four separate logo concepts for owner selection.
- The local origin became available in Codex Browser. Checked the Home and Features slider with keyboard and presets, dragged the Features frame to 75% source, verified magnification and image loads, switched and dismissed both docs menus, checked header overflow at 615 px and 360 px, opened roadmap and changelog entries, and observed a 3D transform on the hero pipeline. No console errors appeared on the sampled local routes.

## Comparison image refresh — 2026-12-07

- Replaced the visible color-bar sample on Home and Features with an original generated scene of a cinema camera at dusk. FFmpeg scaled the frame to 960 × 540 in YUV 4:2:0 and encoded it with libx264 at CRF 38. The source frame and decoded H.264 frame are served as lossless WebP stills. FFmpeg measured SSIM 0.742130, PSNR 27.352094 dB, and VMAF 28.111720 for this sample.

## Studio Monitor restyle — 2026-12-07

- Reworked the existing checkout in place with near-black and phosphor green in dark mode, warm ivory and deep green in light mode, square controls, hard-offset shadows, and a subtle grid. Applied the same tokens to the site shell, product panels, and Starlight. Self-hosted the Pixelify Sans display font and bundled its SIL Open Font License in `website/public/fonts/PixelifySans-OFL.txt`. Body text and code retain their existing font roles.
- Updated the ambient renderer to draw stepped signals and square cells. Kept its viewport and document visibility handling, pause control, and reduced-motion behavior. Page content, assets, routing, and demo logic were preserved.
- Passed `npm run check:releases`, `npm run check:docs`, `npm run check:demos`, `npm run check:scenes`, `npm run build`, `npm run check:a11y`, strict TypeScript checks on the updated motion modules, and `git diff --check`. The build generated 20 HTML pages. The accessibility check passed 32 theme contrast pairs. The scene check also asserts that ambient artwork stays on the four-pixel grid.
- Reviewed the local preview in both themes at 1280 px, 768 px, and 360 px. Checked keyboard menu open and Escape focus return, background pause and resume, theme persistence from Home to Docs, Pagefind search, the mobile Downloads link and release destinations, comparison slider and zoom, and the simulated MP3 encode. The nine internal landing pages also fit at 360 px. Reduced motion was exercised by the automated scene check.
- Release data synchronized during the build identifies v0.5.0 as published and Downloads links to its files. Some retained page copy still describes v0.4.0 as current or v0.5.0 as planned. Release copy was outside the presentation-only restyle. The changes remain local on `feat/website-animated-homepage`.

## 16-bit workstation redesign — 2026-12-07

- Rebuilt the homepage around an original pixel-art CRT workstation, with the product headline, Inspect / Build / Process modules, and the current release strip. Applied the midnight navy, cyan, and amber palette and Pixelify Sans headings across the shared shell. Kept a high-contrast light theme, optional background animation, and reduced-motion support.
- Gave Features, Downloads, Docs, Guides, Demos, Changelog, Roadmap, News, and Community distinct layouts. Preserved the interactive comparison, workbench viewer, Pagefind search, Windows release links, and browser-only demos. Synchronized website release information with GitHub's published v0.5.0 release and kept earlier releases in their archives.
- `npm ci` passed after restarting the local preview that held a Rollup file open. It installed 370 packages. npm reported eight dependency advisories and blocked three existing install hooks. The build completed with those hooks blocked.
- `npm run check:releases`, `npm run check:docs`, `npm run check:demos`, `npm run check:scenes`, `npm run build`, `npm run check:a11y`, and `git diff --check` passed. The build emitted 20 pages, indexed 10 docs pages, and passed the rendered demo check. The accessibility script checked 32 contrast pairs and all 20 pages.
- Rendered all 10 landing pages at 360 px without horizontal overflow. Checked tablet Downloads at 768 px, both themes, theme persistence from Docs to Downloads, keyboard menu open and Escape focus restoration, background pause and resume, Pagefind search, comparison slider and 2× detail, MP3 simulation, bitrate recalculation, changelog disclosure, and the v0.5.0 download destinations. The sampled browser console logs contained no errors. Windows executables were not downloaded or run during website verification.
- The [owner review preview](http://127.0.0.1:4357/MediaForge-Studio/) runs from the existing website worktree on `feat/website-animated-homepage`. Changes remain local and uncommitted.

## Full desk homepage — 2026-12-07

- Rebuilt the homepage against the owner's 1487 × 1058 reference. The homepage now has an edge-to-edge navigation bar, two-line headline, full night desk illustration, three linked pixel panels, and a catalog-driven release strip. The illustrated screen represents a sample workflow. Its WebP asset is 217,948 bytes. Small steam and indicator animations respond to the pause control, viewport visibility, and reduced-motion preference.
- Kept the existing interactive pipeline, signal simulator, viewer, and comparison below the release. The homepage explicitly opts into the new header so the shared component can keep its internal-page presentation.
- Browser review confirmed the full composition fits at the reference size. Checked layout widths of 1280, 1024, 768, 390, and 360 pixels with no horizontal overflow. Tested keyboard menu dismissal, theme switching, desk pause/resume, and the comparison slider. Sampled browser console contained no errors.
- Passed `npm ci`, `npm run check:releases`, `npm run check:docs`, `npm run check:demos`, `npm run check:scenes`, `npm run build` (including the rendered demo check), `npm run check:a11y`, and `git diff --check`. Build produced 20 pages and Pagefind indexed 10. npm reported eight dependency advisories. The local preview runs on port 4357 for owner review.

## v0.5.1 website synchronization — 2026-12-08

- Copied the five `v0.5.1` desktop screenshots (`01-night-quickstart.png`, `02-day-theme-toggle.png`, `03-timeline-builder.png`, `04-workflow-editor.png`, `05-batch-queue.png`) and animated walkthrough (`mediaforge-v0.5.1-demo.gif`) into `website/public/assets/v0.5.1/`.
- Updated `website/src/data/releases.fallback.json`, `website/src/data/changelog.fallback.json`, `website/src/data/roadmap.fallback.json`, and `website/scripts/check-releases.mjs` for `v0.5.1` (Night/Day Minecraft-inspired pixel UI, header Day/Night toggle, `U1–U5` timeline, tabbed Operation Builder, Workflow node `Bypass`/collapse/`+` edge insert, compact 16:9 Batch Queue cards, and 3-column Quick-Start strip).
- Updated `website/src/components/WorkbenchShowcase.astro`, `website/src/pages/features.astro`, and `website/src/pages/demos.astro` to showcase the `v0.5.1` screenshots and animated demo while preserving all existing uncommitted daylight/desk-scene WIP (`home-daylight.css`, `desk-scene.css`, `DeskScene.astro`, `index.astro`, `mediaforge-day-desk.webp`).

## Full v0.5.1 website & Starlight docs audit — 2026-12-08

- Updated Starlight documentation (`website/src/content/docs/docs/getting-started.mdx`, `index.mdx`, and `features.mdx`) to reference published **`v0.5.1`** (`MediaForge.Studio.Setup.0.5.1.exe`, `MediaForge.Studio.0.5.1.exe`), document the `U1–U5` UI/UX & Night/Day Minecraft-inspired pixel UI highlights, and replace the legacy `v0.2.0` GIF in `features.mdx` with `/MediaForge-Studio/assets/v0.5.1/mediaforge-v0.5.1-demo.gif`.
- Audited `downloads.astro`, `guides.astro`, `demos.astro`, `roadmap.astro`, and `community.astro`: confirmed all internal links use `withBase()`, `downloads.astro` and `roadmap.astro` dynamically resolve live `v0.5.1` release assets and milestone state, and `demos.astro` embeds `v0.5.1` assets with zero stale `v0.2.0`/`v0.4.0`/`v0.5.0` references.
