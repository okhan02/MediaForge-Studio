# MediaForge Studio Roadmap & Maintenance Plan

> Living product roadmap and open-source maintenance plan. Product direction is set by the repository owner; technical execution, verification, and documentation are managed by coding agents under [AGENTS.md](AGENTS.md).

## Current Release & Baseline

- **`v0.1.0` (Published 2026-12-04):** Initial public release featuring Media Inspector (`ffprobe`), `ffplay` preview, 11 starter recipes, Visual Operation Builder, live PowerShell/Bash command preview, sequential Batch Queue with `-progress pipe:1` telemetry, `-n` overwrite protection by default, sandboxed Electron architecture, and Windows NSIS installer + portable `.exe` artifacts.
- **R7 — Post-Release Verification & Stabilization (Completed 2026-12-05):** Verified `npm run typecheck`, `npm test` (46/46), `npm run build`, `npm run test:e2e`, `npm audit --omit=dev`, realistic FFmpeg scenarios, cross-platform CI (`ubuntu-latest` + `windows-latest`), and `main` branch protection. Resolved `prober.ts` basename handling on Linux, `runner.ts` `SIGKILL` fallback (`hasChildExited`), and GitHub Actions Node.js 20 deprecation warnings.

---

## Owner-Approved Roadmap (`R8`–`v1.0.0`)

| Milestone / Version | Focus | Status |
|---|---|---|
| **R8 — `v0.2.0` Phase A** | Security hardening and regression testing | **Active** |
| **R9 — `v0.2.0` Phase B** | Dependency security, CI maintenance and release reliability | Planned |
| **R10 — `v0.2.0` Phase C** | Enhanced media workbench and product improvements | Planned |
| **R11 — `v0.2.0` Phase D** | Integration, verification and release preparation | Planned |
| **`v0.3.0`** | Visual media editing | Planned |
| **`v0.4.0`** | Performance optimization and media analysis | Planned |
| **`v0.5.0`** | Visual FFmpeg workflow engine | Planned |
| **`v0.6.0`** | Toolkit knowledge center and optional intelligent media assistant | Planned |
| **`v1.0.0`** | Mature production-ready release | Planned |

---

## Active Milestone: R8 — `v0.2.0` Phase A: Security Hardening & Regression Testing

**Goal:** Harden Electron, IPC, filesystem/media path handling, FFmpeg command construction, and process resource boundaries, backed by targeted security regression tests.

1. **R8.1 Threat Model & Baseline Verification:** Document trust boundaries, IPC/media/FFmpeg/Electron/process/dependency risks, and verify baseline build, E2E, `npm audit`, and CI status.
2. **R8.2 Runtime IPC Validation:** Validate sender frame origins and all privileged IPC payloads (enums, codecs, `Number.isFinite` & ranges, string bounds) with structured, stack-free errors.
3. **R8.3 Filesystem & Media Path Protection:** Validate local input files, canonicalize paths to prevent input/output identity collisions (including symlinks/junctions and Windows case-insensitivity), guard output directories/filenames, and revalidate before spawn.
4. **R8.4 FFmpeg Argument & Filter Hardening:** Enforce codec/preset/audio allowlists, numeric bounds, hardened `escapeFilterPath` escaping, `outputFileName` traversal/reserved-name guards, and leading-dash/protocol rejection while preserving `-n` default overwrite protection.
5. **R8.5 Electron Security Hardening:** Preserve `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`; add `will-navigate`, `setWindowOpenHandler`, permission deny-all handlers, external URL blocking, and production CSP.
6. **R8.6 Process Execution & Resource Safety:** Enforce `shell: false` argument arrays, bounded stderr/progress log buffering, safe cleanup without deleting pre-existing files, clear missing-binary errors, and `SIGKILL` fallback cancellation.

---

## Upcoming `v0.2.0` Phases & Long-Term Releases

- **R9 — `v0.2.0` Phase B (Dependency Security, CI Maintenance & Release Reliability):** Address `devDependencies` audit advisories, configure Dependabot, and add automated release artifact checksums and packaging/CI reliability improvements.
- **R10 — `v0.2.0` Phase C (Enhanced Media Workbench & Product Improvements):** Expanded media workflow polish, presets, and UI ergonomics guided by owner priorities.
- **R11 — `v0.2.0` Phase D (Integration, Verification & Release Preparation):** End-to-end verification, Windows installer/portable packaging checks, `CHANGELOG.md` / `PROGRESS.md` updates, and owner-approved `v0.2.0` release preparation.
- **`v0.3.0`–`v1.0.0`:** Progress through visual media editing (`v0.3.0`), performance optimization and media analysis (`v0.4.0`), a visual FFmpeg workflow engine (`v0.5.0`), a toolkit knowledge center and optional intelligent media assistant (`v0.6.0`), and a mature production-ready `v1.0.0` release.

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
