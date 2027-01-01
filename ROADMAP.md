# MediaForge Studio Roadmap & Maintenance Plan

> Living product roadmap and open-source maintenance plan. Product direction is set by the repository owner; technical execution, verification, and documentation are managed by coding agents under [AGENTS.md](AGENTS.md).

## Current Release & Baseline

- **`v0.1.0` (Published 2026-12-04):** Initial public release featuring Media Inspector (`ffprobe`), `ffplay` preview, 11 starter recipes, Visual Operation Builder, live PowerShell/Bash command preview, sequential Batch Queue with `-progress pipe:1` telemetry, `-n` overwrite protection by default, sandboxed Electron architecture, and Windows NSIS installer + portable `.exe` artifacts.
- **R7 — Post-Release Verification & Stabilization (Completed 2026-12-05):** Verified `npm run typecheck`, `npm test` (46/46), `npm run build`, `npm run test:e2e`, `npm audit --omit=dev`, realistic FFmpeg scenarios, cross-platform CI (`ubuntu-latest` + `windows-latest`), and `main` branch protection. Resolved `prober.ts` basename handling on Linux, `runner.ts` `SIGKILL` fallback (`hasChildExited`), and GitHub Actions Node.js 20 deprecation warnings.
- **R8 — `v0.2.0` Phase A: Security Hardening & Regression Testing (Merged 2026-12-05, PR #1 `cedfa02`):** Completed threat model, runtime IPC/sender validation across all 16 IPC handlers (`ipcValidator.ts`), canonical filesystem/media path protection (`pathSafety.ts`), FFmpeg argument/filter hardening, Electron navigation/popup/permission/CSP hardening, bounded runner buffers, and 72 new security regression tests (`118/118` total).
- **R9 — `v0.2.0` Phase B: Dependency Security, CI Maintenance & Release Reliability (Merged 2026-12-05, PR #2 `a0ee3e1`):** Upgraded `electron` (`45.6.1`), `electron-builder` (`26.18.0`), and `vitest` (`5.1.2`), resolved `npm audit` critical/high advisories (`0` prod vulnerabilities), added `.github/dependabot.yml`, CI `npm audit --omit=dev` gate, and `scripts/release-artifacts.mjs` (`SHA256SUMS.txt` + CycloneDX 1.5 `sbom.cdx.json`).
- **R10-A — `v0.2.0` Phase C-A: Media Intelligence (Merged, PR #9):** Implemented `R10.1` Advanced Media Inspector (color primaries/transfer/space/range, pixel format, bit depth, confirmed vs. inferred HDR, dispositions, chapters, sanitized tags, provenance tracking, JSON/text report export) and `R10.2` Target-Size Compression Assistant (deterministic MB/GB bitrate planner, 1-pass/2-pass encoding, AV1 hardware encoders, `-n` overwrite protection, FFprobe verification).
- **R10-B — `v0.2.0` Phase C-B: Reusable Operations (Merged, PR #10 `564a45d`):** Implemented `R10.3` Expanded Recipe Library & Capability Checks (33 curated recipes across 8 categories with `checkRecipeCompatibility` indicators) and `R10.4` Custom Saved Presets (save/apply/rename/delete presets, atomic JSON persistence, and validated JSON bundle import/export).
- **R10-C — `v0.2.0` Phase C-C: Workflow Productivity (Merged, PR #11 `6e3dd5f`):** Implemented `R10.5` Persistent Batch Queue & Safe Interrupted-Job Recovery (atomic `queue.json` persistence, startup hydration without auto-executing FFmpeg, `interrupted` recovery, explicit Resume Queue, Retry, and Move Up/Down), `R10.6` Processing History & Report Export (atomic `history.json`, JSON/TXT/CSV export), and `F-009` FFplay Process Tracking (`PreviewProcessManager`, max 2 concurrent previews).
- **R10-D — `v0.2.0` Phase C-D: Usability and Polish (Merged, PR #13 `bb0709e`):** Implemented `R10.7` Offline FFmpeg Error Explanations (`shared/errorExplainer.ts` with stack-trace sanitization and collapsible diagnostics in Queue and Processing History) and `R10.8` Searchable Recipes, Keyboard Navigation & Accessibility (`/` search focus, `Ctrl+1`–`Ctrl+4`, `Escape`, ARIA `tablist`/`tab`/`tabpanel`/`dialog` semantics, and `:focus-visible` focus rings).
- **R11 — `v0.2.0` Phase D: Integration, Verification & Release Preparation (Published 2026-12-05, PR #14 `16b88c5`):** Verified `v0.2.0` release candidate (`typecheck`, `164/164` unit tests, `build`, `test:e2e`, `npm audit --omit=dev` 0 vulns), built Windows NSIS installer and portable `.exe`, generated `SHA256SUMS.txt` and CycloneDX `sbom.cdx.json`, merged PR #14 (`16b88c5`), tagged `v0.2.0`, and published the `v0.2.0` GitHub Release (`MediaForge.Studio.Setup.0.2.0.exe`, `MediaForge.Studio.0.2.0.exe`, `SHA256SUMS.txt`, `sbom.cdx.json`).
- **W1–W7 — Official Website & GitHub Pages Launch (Merged 2026-12-06, PR #12 `8a6f8cb`):** Launched the Astro + Starlight documentation and product website (`website/`) at `https://okhan02.github.io/MediaForge-Studio/` via `.github/workflows/website.yml`.
- **R12 — Post-`v0.2.0` Stabilization, Repository Overhaul & Website Sync (Merged 2026-12-06, PR #15 `d7b36c7`):** Completed `R12-A` release-artifact filename/SBOM fixes, `R12-B` repository documentation & `check:docs` governance, `R12-C` visual assets & Mermaid diagrams, and `R12-D` website `v0.2.0` sync.
- **R13 — `v0.3.0` Visual Media Editing (Published 2026-12-06, PR #16 `2797038`):** Implemented `R13-A` (`mediaforge-media:` safe local-media protocol + `MediaPreviewPlayer`), `R13-B` (interactive timeline, In/Out markers, frame stepping), `R13-C` (visual crop overlay, rotate/flip, coordinate mapping), `R13-D` (audio track selection, volume, fade in/out, thumbnail strip & SVG waveform), and `R13-E` (docs, diagrams, and `v0.3.0` GitHub Release with `MediaForge.Studio.Setup.0.3.0.exe`, `MediaForge.Studio.0.3.0.exe`, `SHA256SUMS.txt`, and `sbom.cdx.json`).
- **R14 — `v0.4.0` Performance Optimization, Benchmarking, Quality Analysis & Parallel Encoding (Published 2026-12-06, PR #19 `3cfe8c2`):** Implemented `R14-A` (synthetic `lavfi` encoder benchmarking in `detector.ts` + Settings UI), `R14-B` (`qualityAnalyzer.ts` SSIM/PSNR/VMAF with `scale2ref`/`setsar=1` normalization + `QualityModal`), `R14-C` (bounded multi-worker `JobQueueManager` `1..4` CPU / `1..2` GPU), and `R14-D` (`v0.4.0` GitHub Release with `MediaForge.Studio.Setup.0.4.0.exe`, `MediaForge.Studio.0.4.0.exe`, `SHA256SUMS.txt`, and `sbom.cdx.json`).
- **R15 — `v0.5.0` Node-Based Visual Workflows & Watch Folders (Published 2026-12-07, PR #29 `c815948`):** Implemented `R15-A` (`shared/workflows.ts` DAG validator & compiler with `-n` default), `R15-B/C` (`WorkflowEditor.tsx` SVG canvas & atomic `workflowStore.ts` import/export), `R15-D` (`WatchFolderManager` with `validateWatchFolderPaths` loop prevention, `stabilityMs` debounce, and `autoStart: false` default), and `R15-E` (`v0.5.0` GitHub Release with `MediaForge.Studio.Setup.0.5.0.exe`, `MediaForge.Studio.0.5.0.exe`, `SHA256SUMS.txt`, and `sbom.cdx.json`).
- **U1–U5 — UI/UX Polish & Visual Editing Workspace (Verified 2026-12-07):** Completed `U1` (CSS palette tokens, WCAG `:focus-visible` rings, and `tabular-nums`), `U2` (slim Edit Tool Strip, 2-lane thumbnail + waveform timeline with playhead, accessible `OperationBuilder` `tablist`/`tabpanel` + numeric steppers + pinned action footer), `U3` (workflow node category headers/pills, collapse toggle, wire hover validation, inline `+` edge insert, and filter node `bypass` with `ipcValidator` & `compileWorkflowToConfig` support), `U4` (compact 16:9 Queue cards with semantic status pills and 3-column Quick-Start empty states), and `U5` (full verification & roadmap sync).
- **`v0.5.1` — UI/UX Polish & Minecraft Night/Day Pixel Theme (Published 2026-12-08, PR #32 `e4ea8db`; Website Sync PR #33 `1219898` & PR #34 `a08dc0e`):** Built on `U1–U5` with blocky `0px`-radius pixel bevels, hard-offset shadows, dual Night (`[data-theme="dark"]`) and Day (`[data-theme="light"]`) themes, accessible Day/Night header toggle (`mediaforge-theme`), theme-aware `WorkflowEditor`/`BatchQueue`/`MediaInspector`/`MediaPreviewPlayer`, updated `v0.5.1` screenshots & demo in `README.md`, published `v0.5.1` GitHub Release assets (`MediaForge.Studio.Setup.0.5.1.exe`, `MediaForge.Studio.0.5.1.exe`, `SHA256SUMS.txt`, `sbom.cdx.json`), and deployed GitHub Pages website.
- **`v0.6.0` — Offline Toolkit Knowledge Center (Published 2026-12-30, PR #43 `d66fb44`, tag `v0.6.0`):** Added read-only offline Toolkit Knowledge Center engine (`shared/knowledge.ts`, `electron/knowledge/toolkitIndex.ts`, `knowledge:{list,get-article,search}` IPC, `pathSafety.ts` confinement across 26 allowlisted `toolkit/` Markdown guides), pure React `SafeMarkdownView.tsx` (zero `dangerouslySetInnerHTML`), `KnowledgeCenter.tsx` (`Knowledge` tab `Ctrl+6`, `/` offline search), and contextual help links from Queue errors, Operation Builder, and Media Inspector. Published GitHub Release assets: `MediaForge.Studio.Setup.0.6.0.exe`, `MediaForge.Studio.0.6.0.exe`, `SHA256SUMS.txt`, and `sbom.cdx.json`. Optional AI backend & UI (`R16-C` + `R16-D`) remain deferred together without a release assignment (`docs/design/r16c-v0.6.0-implementation-plan.md`).

---

## Owner-Approved Roadmap (`R10`–`v1.0.0`)

| Milestone / Version | Focus | Status |
|---|---|---|
| **R10-A — `v0.2.0` Phase C-A** | Media intelligence (`R10.1` Advanced Media Inspector, `R10.2` Target-Size Compression Assistant) | **Done** (PR #9) |
| **R10-B — `v0.2.0` Phase C-B** | Reusable operations (`R10.3` 33 categorized recipes & capability checks, `R10.4` custom saved presets with validated import/export) | **Done** (PR #10) |
| **R10-C — `v0.2.0` Phase C-C** | Workflow productivity (`R10.5` persistent batch queue, interrupted-job recovery, retry/reorder, explicit resume; `R10.6` processing history & export; `F-009` FFplay tracking & concurrency limits) | **Done** (PR #11) |
| **R10-D — `v0.2.0` Phase C-D** | Usability and polish (`R10.7` offline FFmpeg error explanations; `R10.8` searchable recipes, keyboard navigation & accessibility) | **Done** (PR #13) |
| **R11 — `v0.2.0` Phase D** | Integration, verification, Windows packaging, and GitHub Release `v0.2.0` | **Released (`v0.2.0`, 2026-12-05)** |
| **W1–W7 — Website** | Astro + Starlight website, interactive demos, and GitHub Pages deployment | **Released (PR #12 `8a6f8cb`)** |
| **R12 — Stabilization & Overhaul** | Post-release artifact/SBOM fixes, README/docs overhaul, visual assets, and website `v0.2.0` sync | **Done (PR #15 `d7b36c7`)** |
| **`v0.3.0`** | Visual media editing (in-app preview, visual timeline/trim, crop/rotate/flip, audio volume/fade, waveform/thumbnails) | **Released (`v0.3.0`, 2026-12-06)** |
| **`v0.4.0`** | Performance optimization, synthetic encoder benchmarking, SSIM/PSNR/VMAF quality analysis, and controlled parallel encoding (`R14-A`..`R14-D`) | **Released (`v0.4.0`, 2026-12-06)** |
| **`v0.5.0`** | Node-based visual FFmpeg workflow engine & watch folders (`R15-A`..`R15-E`) | **Released (`v0.5.0`, 2026-12-07)** |
| **`v0.5.1`** | `U1–U5` UI/UX polish, Minecraft-inspired Night/Day pixel UI, Day/Night header toggle, workflow node bypass & inline `+` insert, compact queue cards & Quick-Start strip, `v0.5.1` visual docs | **Released (`v0.5.1`, 2026-12-08)** |
| **`v0.6.0`** | Offline Toolkit Knowledge Center (`R16-A` engine + `R16-B` `SafeMarkdownView` UI & contextual deep-links) | **Released (`v0.6.0`, PR #43 `d66fb44`, 2026-12-30)** |
| **`v0.7.0` (`R17`)** | **Usability & Reliability** (`R17-A`–`R17-E`; see [R17 Specification](docs/design/r17-v0.7.0-specification.md)) | **In Progress (`R17-A` Active)** |
| **`v0.8.0` (`R18`)** | **Onboarding, Knowledge & Brand Identity** (`R18-A` FFmpeg Installation & Environment Assistant, `R18-B` Professional Knowledge Center Redesign, `R18-C` Official Brand Identity, `R18-D` Repository Presentation Overhaul, `R18-E` Website Redesign, `R18-F` Audit, Maintenance & Release) | Planned |
| **`v0.9.0` (`R19`)** | **Production Readiness** (`R19-A` Feature completeness & reliability audit, `R19-B` Security, privacy, dependencies & supply-chain review, `R19-C` Performance, resources & error recovery, `R19-D` Real-world usability, accessibility & compatibility testing, `R19-E` Release candidate verification, maintenance & publication) | Planned |
| **`v1.0.0`** | **First Production Release** (scope to be finalized) | Planned |
| **Deferred (`R16-C` + `R16-D`)** | Optional AI backend & credential security (`R16-C`) + optional AI assistant UI & settings (`R16-D`) — retained together without release assignment | **Deferred** |

---

## Active Milestone: `v0.7.0` (`R17`) — Usability & Reliability

**Goal:** Harden everyday desktop usability, contrast, responsive layout, toolchain clarity, and functional reliability on top of published `v0.6.0` (`d66fb44`, PR #43). Formal approved specification and owner design decisions (2027-01-01): [docs/design/r17-v0.7.0-specification.md](docs/design/r17-v0.7.0-specification.md).

1. **`R17-A` — Functional Reliability, Contrast, Layout & Toolchain Status *(Active Implementation Subpart)*:** Interactive control audit (`A1`), shared renderer clipboard utility (`A2`), interface consistency (`A3`), WCAG AA Day/Night theme contrast (`>= 4.5:1` normal / `>= 3:1` large & UI) retaining pixel-inspired design (`A4`), responsive desktop layout `1024x680`–`1920x1080` @ `100–150%` (`A5`), FFmpeg Toolchain Status Panel distinguishing detected vs. benchmarked usability (`A6`), Quality Check reliability including infinite PSNR on identical videos (`A7`), Settings & Binary Paths draft/Cancel isolation (`A8`), and functional feedback/error states (`A9`).
2. **`R17-B` — Terminology, Offline Glossary & Progressive Disclosure *(Planned)*:** Beginner-friendly terminology, offline glossary, and progressive disclosure (no Simple/Advanced mode).
3. **`R17-C` — Preview & Operation Builder Refinement *(Planned)*:** `MediaPreviewPlayer` fullscreen and audio-only support, grouped collapsible Operation Builder settings, hide/restore configuration panel without losing state, and expandable FFmpeg commands & explanations.
4. **`R17-D` — Workflow Editor & Watch Folders Clarity/Safety *(Planned)*:** Incremental refinements to the existing `WorkflowEditor` and clearer, loop-safe Watch Folders with auto-execution off by default.
5. **`R17-E` — Integrated Audit, Maintenance & `v0.7.0` Release *(Planned)*:** 11-area impact review, Tier 3 verification, GitHub Actions Windows artifacts, `SHA256SUMS.txt` + Electron-inclusive `sbom.cdx.json` parity, and fresh-subagent critique.

---

## Upcoming Releases (`v0.8.0`–`v1.0.0`) & Deferred Work

- **`v0.8.0` (`R18`) — Onboarding, Knowledge & Brand Identity *(Planned)*:**
  - `R18-A`: FFmpeg Installation & Environment Assistant
  - `R18-B`: Professional Knowledge Center Redesign
  - `R18-C`: Official Brand Identity
  - `R18-D`: Repository Presentation Overhaul
  - `R18-E`: Website Redesign
  - `R18-F`: Audit, Maintenance & Release
- **`v0.9.0` (`R19`) — Production Readiness *(Planned)*:**
  - `R19-A`: Feature completeness & reliability audit
  - `R19-B`: Security, privacy, dependencies & supply-chain review
  - `R19-C`: Performance, resources & error recovery
  - `R19-D`: Real-world usability, accessibility & compatibility testing
  - `R19-E`: Release candidate verification, maintenance & publication
- **`v1.0.0` — First Production Release *(To Be Finalized)*:** Final scope and launch checklist to be determined after `v0.9.0`.
- **Deferred (`R16-C` + `R16-D`, Unassigned):** Optional AI backend & credential security (`R16-C`, saved plan in [docs/design/r16c-v0.6.0-implementation-plan.md](docs/design/r16c-v0.6.0-implementation-plan.md)) and optional AI assistant UI/settings (`R16-D`) remain deferred together with no assigned release.

---

## Open-Source Maintenance Workflow

| Area | Standard Process |
|---|---|
| **Git & Branching** | Work on focused feature/fix branches when appropriate; keep commits atomic; never force-push or rewrite `main` history; exclude build/media/private files via `.gitignore`. |
| **GitHub Settings & Permissions** | Keep repository public under Apache-2.0; require PRs and passing CI (`windows-latest` + `ubuntu-latest`) on `main` once branch protection is approved by the owner. |
| **CI & Automated Testing** | `.github/workflows/ci.yml` runs `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` on pushes and PRs to `main`/`master`. |
| **Versioning** | Semantic Versioning (`MAJOR.MINOR.PATCH`): patch for compatible bug fixes, minor for compatible features, major for breaking changes. Current version: `0.6.0` (published). |
| **Release & Windows Packaging** | Verify clean diff, green CI, `CHANGELOG.md`, and `package.json` version; build via `npm run package:win` (NSIS + portable `.exe`); publish GitHub Release only with owner approval. |
| **Issues & Pull Requests** | Triage using `.github/ISSUE_TEMPLATE/` and `.github/PULL_REQUEST_TEMPLATE.md`; verify reproducibility, tests, and safety invariants; public replies/merges require owner approval. |
| **Security & Dependencies** | Private vulnerability reporting via [SECURITY.md](SECURITY.md) (GitHub Security Advisories); review dependencies for license, necessity, and advisories (`npm audit`). |
| **Backup, Recovery & Rollback** | Preserve Git history and logs; for a bad release, halt rollout, document affected versions, and publish a patched release or rollback with owner approval. |
| **Progress & Handover** | Update [PROGRESS.md](PROGRESS.md) after every milestone or substantial task so any future agent can resume without guesswork. |
