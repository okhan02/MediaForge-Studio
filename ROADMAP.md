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
- **R11 — `v0.2.0` Phase D: Integration, Verification & Release Preparation (Verified Locally 2026-12-06):** Verified `v0.2.0` release candidate (`typecheck`, `164/164` unit tests, `build`, `test:e2e`, `npm audit --omit=dev` 0 vulns), built Windows NSIS installer and portable `.exe` (`npm run package:win`), and generated `SHA256SUMS.txt` and CycloneDX `sbom.cdx.json` (`npm run release:artifacts`). Ready for owner approval to publish `v0.2.0`.

---

## Owner-Approved Roadmap (`R10`–`v1.0.0`)

| Milestone / Version | Focus | Status |
|---|---|---|
| **R10-A — `v0.2.0` Phase C-A** | Media intelligence (`R10.1` Advanced Media Inspector, `R10.2` Target-Size Compression Assistant) | **Done** (PR #9) |
| **R10-B — `v0.2.0` Phase C-B** | Reusable operations (`R10.3` 33 categorized recipes & capability checks, `R10.4` custom saved presets with validated import/export) | **Done** (PR #10) |
| **R10-C — `v0.2.0` Phase C-C** | Workflow productivity (`R10.5` persistent batch queue, interrupted-job recovery, retry/reorder, explicit resume; `R10.6` processing history & export; `F-009` FFplay tracking & concurrency limits) | **Done** (PR #11) |
| **R10-D — `v0.2.0` Phase C-D** | Usability and polish (`R10.7` offline FFmpeg error explanations; `R10.8` searchable recipes, keyboard navigation & accessibility) | **Done** (PR #13) |
| **R11 — `v0.2.0` Phase D** | Integration, verification, Windows packaging, and release preparation | **Verified Locally / Ready for `v0.2.0` Release Approval** |
| **`v0.3.0`** | Visual media editing (visual timelines, trim/cut/crop previews) | Planned |
| **`v0.4.0`** | Performance optimization and parallel encoding | Planned |
| **`v0.5.0`** | Node-based visual FFmpeg workflow engine & watch folders | Planned |
| **`v0.6.0`** | Toolkit knowledge center and optional AI integrations | Planned |
| **`v1.0.0`** | Mature production-ready release | Planned |

---

## Active Milestone: R11 — `v0.2.0` Phase D: Integration, Verification & Release Preparation (Verified Locally / Ready for `v0.2.0` Release Approval)

**Goal:** Validate the integrated `v0.2.0` release candidate end-to-end, produce Windows installer/portable packages with SHA-256 checksums and SBOM, and prepare release documentation for owner approval.

1. **Full Release-Candidate Verification:** `npm run typecheck`, `npm test` (`164/164`), `npm run build`, `npm run test:e2e`, and `npm audit --omit=dev` (`0` vulnerabilities) all verified on `feat/r11-release-v0.2.0`.
2. **Windows Packaging & Release Artifacts:** Built `MediaForge Studio Setup 0.2.0.exe` and `MediaForge Studio 0.2.0.exe` via `npm run package:win` and generated `release/SHA256SUMS.txt` and `release/sbom.cdx.json` via `npm run release:artifacts`.
3. **Documentation & Release Readiness:** Finalized `CHANGELOG.md` (`[0.2.0] - 2026-12-06`), `PROGRESS.md`, `ROADMAP.md`, and `README.md`; awaiting owner approval to push, merge, tag `v0.2.0`, and publish the GitHub Release.

---

## Long-Term Releases (`v0.3.0`–`v1.0.0`)

- **Later Milestones (`v0.3.0`–`v1.0.0`):** Progress through visual timelines and editing (`v0.3.0`), parallel encoding and performance optimization (`v0.4.0`), node-based workflows and watch folders (`v0.5.0`), toolkit knowledge center and optional AI integrations (`v0.6.0`), and a mature `v1.0.0` release.

---

## Open-Source Maintenance Workflow

| Area | Standard Process |
|---|---|
| **Git & Branching** | Work on focused feature/fix branches when appropriate; keep commits atomic; never force-push or rewrite `main` history; exclude build/media/private files via `.gitignore`. |
| **GitHub Settings & Permissions** | Keep repository public under Apache-2.0; require PRs and passing CI (`windows-latest` + `ubuntu-latest`) on `main` once branch protection is approved by the owner. |
| **CI & Automated Testing** | `.github/workflows/ci.yml` runs `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` on pushes and PRs to `main`/`master`. |
| **Versioning** | Semantic Versioning (`MAJOR.MINOR.PATCH`): patch for compatible bug fixes, minor for compatible features, major for breaking changes. Current version: `0.2.0` (release candidate). |
| **Release & Windows Packaging** | Verify clean diff, green CI, `CHANGELOG.md`, and `package.json` version; build via `npm run package:win` (NSIS + portable `.exe`); publish GitHub Release only with owner approval. |
| **Issues & Pull Requests** | Triage using `.github/ISSUE_TEMPLATE/` and `.github/PULL_REQUEST_TEMPLATE.md`; verify reproducibility, tests, and safety invariants; public replies/merges require owner approval. |
| **Security & Dependencies** | Private vulnerability reporting via [SECURITY.md](SECURITY.md) (GitHub Security Advisories); review dependencies for license, necessity, and advisories (`npm audit`). |
| **Backup, Recovery & Rollback** | Preserve Git history and logs; for a bad release, halt rollout, document affected versions, and publish a patched release or rollback with owner approval. |
| **Progress & Handover** | Update [PROGRESS.md](PROGRESS.md) after every milestone or substantial task so any future agent can resume without guesswork. |
