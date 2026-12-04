# MediaForge Studio Roadmap & Maintenance Plan

> Living product roadmap and open-source maintenance plan. Product direction is set by the repository owner; technical execution, verification, and documentation are managed by coding agents under [AGENTS.md](AGENTS.md).

## Current Release Baseline

- **`v0.1.0` (Published 2026-12-04):** Initial public release featuring Media Inspector (`ffprobe`), `ffplay` preview, 11 starter recipes, Visual Operation Builder, live PowerShell/Bash command preview, sequential Batch Queue with `-progress pipe:1` telemetry, `-n` overwrite protection by default, sandboxed Electron architecture, and Windows NSIS installer + portable `.exe` artifacts.

---

## Active Milestone: R7 — Post-Release Verification & Stabilization

**Goal:** Establish a fully verified local and remote baseline on `main` before starting new features.

1. **Local Verification Baseline:** Run `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, and `npm run package` on the current checkout and record exact outputs in [PROGRESS.md](PROGRESS.md).
2. **Fix Linux CI Test Failure:** Resolve the cross-platform path assertion failure in `tests/runner.test.ts` (observed in CI run `47247755113` on `ubuntu-latest`) so CI passes on both `windows-latest` and `ubuntu-latest`.
3. **Safety & Architecture Audit:** Verify Electron sandbox boundaries (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, typed IPC) and FFmpeg safety invariants (`-n` default, distinct output paths, no shell string concatenation, explicit execution gate).
4. **Realistic Media & Packaging Checks:** Test spaced/Unicode paths, corrupt inputs, pre-existing outputs, cancellation, missing FFmpeg binaries, and Windows installer/portable launch.
5. **CI & Repository Hardening (with owner approval):** Address GitHub Actions Node.js 20 deprecation warnings, enable branch protection on `main` requiring green CI, and configure Dependabot for dependency updates.

---

## Planned Milestone: `v0.2.0` (Draft — Pending Owner Scope Approval)

Scope will be finalized with the owner after R7 changes are pushed and CI is green. Candidate themes:

- **Security & IPC Hardening (from R7 audit):** Runtime IPC payload validation in `electron/main.ts`, `webContents` navigation/popup guards, stricter option allowlists / `Number.isFinite` / `escapeFilterPath` escaping / `outputFileName` traversal guards in `commandBuilder.ts`, and `devDependencies` advisory updates.
- **Product Improvements:** Expanded media workflow polish, presets, or UI ergonomics requested by the owner.
- **Release & CI Polish:** Automated release artifact checksums and Dependabot configuration.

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
