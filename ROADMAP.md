# MediaForge Studio Roadmap & Maintenance Plan

> Living product roadmap and open-source maintenance plan. Product direction is set by the repository owner; technical execution, verification, and documentation are managed by coding agents under [AGENTS.md](AGENTS.md).

## Current Release & Baseline

- **`v0.1.0` (Published 2026-12-04):** Initial public release featuring Media Inspector (`ffprobe`), `ffplay` preview, 11 starter recipes, Visual Operation Builder, live PowerShell/Bash command preview, sequential Batch Queue with `-progress pipe:1` telemetry, `-n` overwrite protection by default, sandboxed Electron architecture, and Windows NSIS installer + portable `.exe` artifacts.
- **R7 — Post-Release Verification & Stabilization (Completed 2026-12-05):** Verified `npm run typecheck`, `npm test` (46/46), `npm run build`, `npm run test:e2e`, `npm audit --omit=dev`, realistic FFmpeg scenarios, cross-platform CI (`ubuntu-latest` + `windows-latest`), and `main` branch protection. Resolved `prober.ts` basename handling on Linux, `runner.ts` `SIGKILL` fallback (`hasChildExited`), and GitHub Actions Node.js 20 deprecation warnings.
- **R8 — `v0.2.0` Phase A: Security Hardening & Regression Testing (Merged 2026-12-05, PR #1 `cedfa02`):** Completed threat model, runtime IPC/sender validation across all 16 IPC handlers (`ipcValidator.ts`), canonical filesystem/media path protection (`pathSafety.ts`), FFmpeg argument/filter hardening, Electron navigation/popup/permission/CSP hardening, bounded runner buffers, and 72 new security regression tests (`118/118` total).
- **R9 — `v0.2.0` Phase B: Dependency Security, CI Maintenance & Release Reliability (Merged 2026-12-05, PR #2 `a0ee3e1`):** Upgraded `electron` (`45.6.1`), `electron-builder` (`26.18.0`), and `vitest` (`5.1.2`), resolved `npm audit` critical/high advisories (`0` prod vulnerabilities), added `.github/dependabot.yml`, CI `npm audit --omit=dev` gate, and `scripts/release-artifacts.mjs` (`SHA256SUMS.txt` + CycloneDX 1.5 `sbom.cdx.json`).
- **R10-A — `v0.2.0` Phase C-A: Media Intelligence (Merged, PR #9):** Implemented `R10.1` Advanced Media Inspector (color primaries/transfer/space/range, pixel format, bit depth, confirmed vs. inferred HDR, dispositions, chapters, sanitized tags, provenance tracking, JSON/text report export) and `R10.2` Target-Size Compression Assistant (deterministic MB/GB bitrate planner, 1-pass/2-pass encoding, AV1 hardware encoders, `-n` overwrite protection, FFprobe verification).

---

## Owner-Approved Roadmap (`R10`–`v1.0.0`)

| Milestone / Version | Focus | Status |
|---|---|---|
| **R10-A — `v0.2.0` Phase C-A** | Media intelligence (`R10.1` Advanced Media Inspector, `R10.2` Target-Size Compression Assistant) | **Done** (PR #9) |
| **R10-B — `v0.2.0` Phase C-B** | Reusable operations (`R10.3` 33 categorized recipes & capability checks, `R10.4` custom saved presets with validated import/export) | **Verified Locally / Ready for PR** |
| **R10-C — `v0.2.0` Phase C-C** | Workflow productivity (persistent batch queue, interrupted-job recovery, retry/reorder, processing history/export, explicit resume, FFplay tracking/concurrency review) | **Next (Planned)** |
| **R10-D — `v0.2.0` Phase C-D** | Usability and polish (offline FFmpeg error explanations, searchable recipes, ergonomics, a11y/keyboard nav, integrated regression testing & docs) | Planned |
| **R11 — `v0.2.0` Phase D** | Integration, verification, Windows packaging, and release preparation | Planned |
| **`v0.3.0`** | Visual media editing (visual timelines, trim/cut/crop previews) | Planned |
| **`v0.4.0`** | Performance optimization and parallel encoding | Planned |
| **`v0.5.0`** | Node-based visual FFmpeg workflow engine & watch folders | Planned |
| **`v0.6.0`** | Toolkit knowledge center and optional AI integrations | Planned |
| **`v1.0.0`** | Mature production-ready release | Planned |

---

## Active Milestone: R10-B — `v0.2.0` Phase C-B: Reusable Operations (Verified Locally / Ready for PR)

**Goal:** Expand the curated recipe library with runtime compatibility awareness and let creators save, organize, and safely share reusable custom operation presets.

1. **R10.3 Expanded Recipe Library & Capability Checks:** Expand the recipe library to 33 curated recipes organized across 8 workflow categories (`remux-trim`, `convert`, `compression`, `editing`, `audio`, `subtitles`, `social-web`, `utilities`) with runtime FFmpeg/encoder and stream compatibility checks (`compatible` / `warning` / `incompatible`).
2. **R10.4 Custom Saved Presets:** Support saving Operation Builder configurations as named custom presets, applying/renaming/deleting presets, atomic JSON persistence, and schema-validated JSON bundle import/export with prototype-pollution protection and allowlisted `OperationConfig` validation.

---

## Upcoming `v0.2.0` Phases & Long-Term Releases

- **R10-C — `v0.2.0` Phase C-C (Workflow Productivity — Next):** Add a persistent batch queue with interrupted-job recovery, retry and reorder controls, processing history with export, explicit resume gates (never auto-running on startup), and FFplay process tracking/concurrency review.
- **R10-D — `v0.2.0` Phase C-D (Usability & Polish):** Add offline FFmpeg error explanations, fast searchable recipes, UI ergonomics, accessibility and keyboard navigation improvements, and integrated regression testing & documentation updates.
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
