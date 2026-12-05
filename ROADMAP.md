# MediaForge Studio Roadmap & Maintenance Plan

> Living product roadmap and open-source maintenance plan. Product direction is set by the repository owner; technical execution, verification, and documentation are managed by coding agents under [AGENTS.md](AGENTS.md).

## Current Release & Baseline

- **`v0.1.0` (Published 2026-12-04):** Initial public release featuring Media Inspector (`ffprobe`), `ffplay` preview, 11 starter recipes, Visual Operation Builder, live PowerShell/Bash command preview, sequential Batch Queue with `-progress pipe:1` telemetry, `-n` overwrite protection by default, sandboxed Electron architecture, and Windows NSIS installer + portable `.exe` artifacts.
- **R7 — Post-Release Verification & Stabilization (Completed 2026-12-05):** Verified `npm run typecheck`, `npm test` (46/46), `npm run build`, `npm run test:e2e`, `npm audit --omit=dev`, realistic FFmpeg scenarios, cross-platform CI (`ubuntu-latest` + `windows-latest`), and `main` branch protection. Resolved `prober.ts` basename handling on Linux, `runner.ts` `SIGKILL` fallback (`hasChildExited`), and GitHub Actions Node.js 20 deprecation warnings.
- **R8 — `v0.2.0` Phase A: Security Hardening & Regression Testing (Merged 2026-12-05, PR #1 `cedfa02`):** Completed threat model, runtime IPC/sender validation across all 16 IPC handlers (`ipcValidator.ts`), canonical filesystem/media path protection (`pathSafety.ts`), FFmpeg argument/filter hardening, Electron navigation/popup/permission/CSP hardening, bounded runner buffers, and 72 new security regression tests (`118/118` total).
- **R9 — `v0.2.0` Phase B: Dependency Security, CI Maintenance & Release Reliability (Merged 2026-12-05, PR #2 `a0ee3e1`):** Upgraded `electron` (`45.6.1`), `electron-builder` (`26.18.0`), and `vitest` (`5.1.2`), resolved `npm audit` critical/high advisories (`0` prod vulnerabilities), added `.github/dependabot.yml`, CI `npm audit --omit=dev` gate, and `scripts/release-artifacts.mjs` (`SHA256SUMS.txt` + CycloneDX 1.5 `sbom.cdx.json`).
- **R10-A — `v0.2.0` Phase C-A: Media Intelligence (Merged, PR #9):** Implemented `R10.1` Advanced Media Inspector (color primaries/transfer/space/range, pixel format, bit depth, confirmed vs. inferred HDR, dispositions, chapters, sanitized tags, provenance tracking, JSON/text report export) and `R10.2` Target-Size Compression Assistant (deterministic MB/GB bitrate planner, 1-pass/2-pass encoding, AV1 hardware encoders, `-n` overwrite protection, FFprobe verification).
- **R10-B — `v0.2.0` Phase C-B: Reusable Operations (Merged, PR #10 `564a45d`):** Implemented `R10.3` Expanded Recipe Library & Capability Checks (33 curated recipes across 8 categories with `checkRecipeCompatibility` indicators) and `R10.4` Custom Saved Presets (save/apply/rename/delete presets, atomic JSON persistence, and validated JSON bundle import/export).

---

## Owner-Approved Roadmap (`R10`–`v1.0.0`)

| Milestone / Version | Focus | Status |
|---|---|---|
| **R10-A — `v0.2.0` Phase C-A** | Media intelligence (`R10.1` Advanced Media Inspector, `R10.2` Target-Size Compression Assistant) | **Done** (PR #9) |
| **R10-B — `v0.2.0` Phase C-B** | Reusable operations (`R10.3` 33 categorized recipes & capability checks, `R10.4` custom saved presets with validated import/export) | **Done** (PR #10) |
| **R10-C — `v0.2.0` Phase C-C** | Workflow productivity (`R10.5` persistent batch queue, interrupted-job recovery, retry/reorder, explicit resume; `R10.6` processing history & export; `F-009` FFplay tracking & concurrency limits) | **Verified Locally / Ready for PR** |
| **R10-D — `v0.2.0` Phase C-D** | Usability and polish (offline FFmpeg error explanations, searchable recipes, ergonomics, a11y/keyboard nav, integrated regression testing & docs) | **Next (Planned)** |
| **R11 — `v0.2.0` Phase D** | Integration, verification, Windows packaging, and release preparation | Planned |
| **`v0.3.0`** | Visual media editing (visual timelines, trim/cut/crop previews) | Planned |
| **`v0.4.0`** | Performance optimization and parallel encoding | Planned |
| **`v0.5.0`** | Node-based visual FFmpeg workflow engine & watch folders | Planned |
| **`v0.6.0`** | Toolkit knowledge center and optional AI integrations | Planned |
| **`v1.0.0`** | Mature production-ready release | Planned |

---

## Active Milestone: R10-C — `v0.2.0` Phase C-C: Workflow Productivity (Verified Locally / Ready for PR)

**Goal:** Persist batch queue and processing history safely across app restarts without auto-executing FFmpeg, add explicit resume/retry/reorder controls, support report export, and bound concurrent `ffplay` previews.

1. **R10.5 Persistent Batch Queue, Safe Interrupted-Job Recovery, Retry & Reorder:** Atomic JSON queue persistence (`userData/queue.json`), startup hydration without auto-starting FFmpeg, recovering previously `running` jobs as `interrupted`, explicit **Resume Queue** and per-job **Retry** (preserving `-n` overwrite safety), and **Move Up / Move Down** reordering for `queued` jobs.
2. **R10.6 Processing History & Report Export:** Bounded atomic JSON history persistence (`userData/history.json`), `Processing History` sub-tab in `BatchQueue.tsx`, per-entry remove/clear controls, and validated JSON/TXT/CSV report export via `dialog.showSaveDialog`.
3. **FFplay Process Tracking & Concurrency Limits (`F-009`):** Tracked `PreviewProcessManager` (`detached: false`) enforcing a max of `2` concurrent `ffplay` previews, exit/error cleanup, and clean termination on `before-quit` / `will-quit`.

---

## Upcoming `v0.2.0` Phases & Long-Term Releases

- **R10-D — `v0.2.0` Phase C-D (Usability & Polish — Next):** Add offline FFmpeg error explanations, fast searchable recipes, UI ergonomics, accessibility and keyboard navigation improvements, and integrated regression testing & documentation updates.
- **R11 — `v0.2.0` Phase D (Integration, Verification & Release Preparation):** Full end-to-end verification, Windows installer/portable packaging checks with checksums/SBOM, `CHANGELOG.md` / `PROGRESS.md` finalization, and owner-approved `v0.2.0` release preparation.
- **Later Milestones (`v0.3.0`–`v1.0.0`):** Progress through visual timelines and editing (`v0.3.0`), parallel encoding and performance optimization (`v0.4.0`), node-based workflows and watch folders (`v0.5.0`), toolkit knowledge center and optional AI integrations (`v0.6.0`), and a mature `v1.0.0` release.

---

## Open-Source Maintenance Workflow

| Area | Standard Process |
|---|---|
| **Git & Branching** | Work on focused feature/fix branches when appropriate; keep commits atomic; never force-push or rewrite `main` history; exclude build/media/private files via `.gitignore`. |
| **GitHub Settings & Permissions** | Keep repository public under Apache-2.0; require PRs and passing CI (`windows-latest` + `ubuntu-latest`) on `main` once branch protection is approved by the owner. |
| **CI & Automated Testing** | `.github/workflows/ci.yml` runs `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` on pushes and PRs to `main`/`master`. |
| **Versioning** | Semantic Versioning (`MAJOR.MINOR.PATCH`): patch for compatible bug fixes, minor for compatible features, major for breaking changes. Current version: `0.1.0`. |
| **Release & Windows Packaging** | Verify clean diff, green CI, `CHANGELOG.md`, and `package.json` version; build via `npm run package:win` (NSIS + portable `.exe`); publish GitHub Release only with owner approval. |
| **Issues & Pull Requests** | Triage using `.github/ISSUE_TEMPLATE/` and `.github/PULL_REQUEST_TEMPLATE.md`; verify reproducibility, tests, and safety invariants; public replies/merges require owner approval. |
| **Security & Dependencies** | Private vulnerability reporting via [SECURITY.md](SECURITY.md) (GitHub Security Advisories); review dependencies for license, necessity, and advisories (`npm audit`). |
| **Backup, Recovery & Rollback** | Preserve Git history and logs; for a bad release, halt rollout, document affected versions, and publish a patched release or rollback with owner approval. |
| **Progress & Handover** | Update [PROGRESS.md](PROGRESS.md) after every milestone or substantial task so any future agent can resume without guesswork. |
