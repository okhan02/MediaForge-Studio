# MediaForge Studio — Website Plan & Architecture

> Planning and governance document for the official **MediaForge Studio** documentation and product website (`website/`), hosted on GitHub Pages at `https://okhan02.github.io/MediaForge-Studio/`.

---

## 1. Website Architecture

### 1.1 Isolation & Project Boundaries

The website lives in an isolated `website/` subdirectory at the repository root:

- **Framework:** Astro + Starlight + TypeScript
- **Package Isolation:** `website/package.json` and `website/package-lock.json` are completely separate from the root Electron desktop `package.json`. Root scripts (`npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, `npm run package:win`) and desktop directories (`electron/`, `src/`, `shared/`, `scripts/`, `tests/`, `toolkit/`) are untouched.
- **Build Output:** Static HTML/CSS/JS/Pagefind assets generated into `website/dist/` (excluded from Git via `.gitignore`).
- **Deployment Target:** Static hosting on GitHub Pages via `.github/workflows/website.yml`:
  - `site`: `https://okhan02.github.io`
  - `base`: `/MediaForge-Studio`
  - All internal links, navigation items, Starlight routes, and static assets must resolve cleanly under `/MediaForge-Studio/`.

### 1.2 Information Architecture & Navigation

All 9 top-level destinations are accessible from desktop and mobile navigation:

1. **Home** (`/MediaForge-Studio/`) — Product overview, safety guarantees, and quick links
2. **Features** (`/MediaForge-Studio/features/`) — Verified capabilities across Inspector, Recipes, Compression, Command Preview, and Batch Queue
3. **Downloads** (`/MediaForge-Studio/downloads/`) — Published `v0.1.0` Windows NSIS/portable info, prerequisites, and `v0.2.0` status note
4. **Documentation** (`/MediaForge-Studio/docs/`) — Starlight documentation root (Getting Started, Safety Guarantees, Architecture)
5. **Guides** (`/MediaForge-Studio/guides/`) — Practical task-oriented user guides
6. **Changelog** (`/MediaForge-Studio/changelog/`) — Release history distinguishing `v0.1.0` from unreleased `v0.2.0` work
7. **Roadmap** (`/MediaForge-Studio/roadmap/`) — Public product roadmap (`v0.2.0`–`v1.0.0`)
8. **Community** (`/MediaForge-Studio/community/`) — Contributing, Code of Conduct, Security Policy, and issue/PR links
9. **GitHub** (`https://github.com/okhan02/MediaForge-Studio`) — External repository link

---

## 2. Requirements & Constraints

1. **Dark-First Brand Identity:** Match the desktop UI (`src/styles/index.css`) palette and typography:
   - Surfaces: `#0d1117` (`--bg-app`), `#161b22` (`--bg-surface`), `#21262d` (`--bg-elevated`), `#30363d` (`--border`)
   - Text: `#e6edf3` (`--text-primary`), `#8b949e` (`--text-secondary`), `#6e7681` (`--text-muted`)
   - Accents & Status: `#3b82f6` (`--accent`), `#22c55e` (`--success`), `#f59e0b` (`--warning`), `#ef4444` (`--danger`)
   - Typography: Inter / system sans-serif (`--font-sans`) and JetBrains Mono / Cascadia Code / Fira Code (`--font-mono`)
2. **Static-Only Architecture:** No backend server, no database, no user authentication, no paid services, and no third-party tracking/analytics.
3. **Strict Truthfulness:**
   - Document only features and behaviors verified in the repository (`README.md`, `ROADMAP.md`, `CHANGELOG.md`, `shared/`, `electron/`, `src/`).
   - Clearly distinguish published release `v0.1.0` (2026-12-04) from `v0.2.0` features currently in development on `main` (R8–R10) and planned future releases (`v0.3.0`–`v1.0.0`).
   - Do not claim unimplemented features, unsupported platforms, or code-signing where none exists.
4. **Privacy & Security Hygiene:**
   - Never publish internal maintainer/agent workflow details, local filesystem paths, environment variables, or raw entries from `PROGRESS.md`.
   - Maintain clean CSP/static asset hygiene with zero inline secrets or credentials.
5. **Zero Desktop Disruption:** All desktop tests, builds, Electron security boundaries, FFmpeg safety invariants, and `toolkit/` remain completely unaffected.

---

## 3. Milestones (W1–W7)

### Milestone W1 — Foundation, Branding, Navigation, Initial Verified Docs & CI (CURRENT)
**Goal:** Establish the independent Astro + Starlight project in `website/`, dark-first branding, 9-item responsive navigation, initial verified documentation, and GitHub Pages deployment workflow.
**Acceptance Criteria:**
- `website/` builds cleanly with `npm run build` and serves locally with `npm run dev` under `/MediaForge-Studio/`.
- All 9 navigation routes resolve without 404s on desktop and mobile viewports; Starlight Pagefind search index builds and functions.
- Dark-first theme in `website/src/styles/custom.css` matches MediaForge Studio's `#0d1117` / `#3b82f6` design system.
- Initial docs accurately cover Getting Started, Prerequisites (Node 20+, FFmpeg/FFprobe/FFplay), Safety Guarantees (`-n` overwrite protection, explicit execution gate, Electron sandbox), Features, Downloads (`v0.1.0`), Changelog, Roadmap, and Community.
- `.github/workflows/website.yml` is configured for Node 22, `website/` build, and GitHub Pages deployment on `main`.
- Desktop checks (`npm run typecheck`, `npm test`, `npm run build`) remain green and desktop files are untouched.

### Milestone W2 — Complete Documentation & User Guides
**Goal:** Expand documentation into comprehensive, task-oriented user guides covering every MediaForge Studio workbench module.
**Acceptance Criteria:**
- Dedicated guides for **Advanced Media Inspector** (`ffprobe` streams, HDR indicators, provenance, JSON/text export, `ffplay` preview limits), **Recipe Library & Custom Presets** (33 recipes across 8 categories, compatibility badges, JSON bundle import/export), **Operation Builder & Target-Size Compression** (1-pass/2-pass bitrate planning, CPU/NVENC/QSV/AMF encoders), **Batch Queue & Processing History** (persistence, interrupted-job recovery, retry/reorder, CSV/JSON/TXT export), and **Safety & Security Model** (`-n` default, path safety, Electron IPC isolation).
- Cross-links between Features, Guides, and Reference docs verified with zero broken links.

### Milestone W3 — Downloads & Release Synchronization Architecture
**Goal:** Automatically surface verified GitHub Release metadata, Windows installer/portable artifacts, SHA-256 checksums, and CycloneDX SBOM on the Downloads page.
**Acceptance Criteria:**
- Build-time release sync script fetches published release metadata from GitHub Releases API (`okhan02/MediaForge-Studio`) with deterministic offline/rate-limit fallback.
- Downloads page displays current release version, release date, asset links (NSIS setup `.exe`, portable `.exe`), `SHA256SUMS.txt` verification instructions, and `sbom.cdx.json` link (for releases that include `scripts/release-artifacts.mjs` outputs).
- Clear distinction between published releases and unreleased `main` builds.

### Milestone W4 — Automated Changelog & Roadmap Sync
**Goal:** Keep website Changelog and Roadmap pages synchronized with repository `CHANGELOG.md` and `ROADMAP.md` without manual duplication.
**Acceptance Criteria:**
- Build-time sync/transform pipeline parses `CHANGELOG.md` and `ROADMAP.md` into structured Astro content or data files.
- Automated sanitization ensures no internal-only paths or private maintainer notes leak into public pages.
- CI check verifies synced pages stay valid when `CHANGELOG.md` or `ROADMAP.md` changes.

### Milestone W5 — Interactive Demonstrations & Command Preview Playground
**Goal:** Provide safe, static, client-side interactive demos that showcase MediaForge Studio's value without a backend or FFmpeg execution.
**Acceptance Criteria:**
- Client-side interactive **Command Preview Playground** (Astro island) demonstrating PowerShell and Bash command generation, `-n` overwrite protection, and flag-by-flag explanations.
- Interactive **Target-Size Bitrate Calculator** previewing 1-pass vs. 2-pass video/audio bitrate allocation for a given duration and target MB/GB.
- Zero network calls, zero `eval`, and full keyboard accessibility.

### Milestone W6 — Community, Contributor Onboarding, SEO & Accessibility Polish
**Goal:** Make the site welcoming for contributors and accessible to all users, with clean metadata for sharing.
**Acceptance Criteria:**
- Expanded contributor guide covering `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, and running desktop + website checks locally.
- OpenGraph / Twitter Card metadata using `.github/assets/banner.jpg` (or optimized web asset), canonical URLs, `sitemap-index.xml`, and `robots.txt`.
- WCAG 2.1 AA contrast, keyboard navigation, skip links, and responsive layout verified across desktop and mobile breakpoints.

### Milestone W7 — Production Launch, Custom Domain Readiness & Continuous Maintenance
**Goal:** Finalize production GitHub Pages deployment, verify live workflows, and document ongoing maintenance.
**Acceptance Criteria:**
- Live deployment verified at `https://okhan02.github.io/MediaForge-Studio/` after owner approval to enable GitHub Pages and merge to `main`.
- Documented procedure for optional custom domain (`CNAME` + `site`/`base` update) without breaking existing links.
- Maintenance checklist integrated into `WEBSITE_PROGRESS.md` for ongoing releases (`v0.2.0`+).

---

## 4. Architecture Design for Future Capabilities

### 4.1 GitHub Release Synchronization (W3)

- **Mechanism:** A Node.js build-time script (`website/scripts/sync-releases.mjs`) executed during `prebuild` or CI before `astro build`.
- **Data Source:** `GET https://api.github.com/repos/okhan02/MediaForge-Studio/releases` (using `GITHUB_TOKEN` in GitHub Actions to avoid unauthenticated rate limits, and optional unauthenticated fetch locally).
- **Fallback Strategy:** Commit a minimal `website/src/data/releases.fallback.json` snapshot (e.g., `v0.1.0` metadata) so local offline builds and forks always succeed without network access.
- **Artifact Mapping:** Match assets by filename pattern (`*Setup*.exe` for NSIS installer, `*.exe` for portable, `SHA256SUMS.txt`, `sbom.cdx.json`) generated by `npm run package:win` and `npm run release:artifacts`.

### 4.2 Automated Changelog & Roadmap Sync (W4)

- **Mechanism:** A deterministic TypeScript/Node transform (`website/scripts/sync-docs.mjs`) that reads root `../CHANGELOG.md` and `../ROADMAP.md` at build time.
- **Safety Filter:** Strips or rewrites relative repo links (e.g., `AGENTS.md`, `toolkit/`) to full GitHub blob URLs (`https://github.com/okhan02/MediaForge-Studio/blob/main/...`), and never reads `PROGRESS.md`.
- **Triggering:** Expand `.github/workflows/website.yml` `paths` in W4 to also rebuild when `CHANGELOG.md` or `ROADMAP.md` updates on `main`.

### 4.3 Interactive Demonstrations (W5)

- **Mechanism:** Pure client-side TypeScript modules bundled by Astro/Vite as lightweight interactive components (`client:visible` or `client:load`).
- **Logic:** Replicates safe, read-only subsets of command formatting (PowerShell vs. Bash quoting, `-n` flag placement, target-size bitrate math) purely in browser memory—never spawning processes, never accessing local files, and clearly labeled as a static simulation of the desktop app.
