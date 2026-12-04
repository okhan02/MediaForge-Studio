# Changelog

All notable changes to **MediaForge Studio** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **R9 Dependency Security & Release Reliability:**
  - Configured `.github/dependabot.yml` for weekly npm and GitHub Actions dependency updates.
  - Added `scripts/release-artifacts.mjs` (`npm run release:artifacts`) to generate `release/SHA256SUMS.txt` and CycloneDX 1.5 `release/sbom.cdx.json`.
  - Added `npm audit --omit=dev` gate to `.github/workflows/ci.yml`.
- **R8 Security Hardening:**
  - Runtime IPC sender/frame and payload validation in `electron/security/ipcValidator.ts` covering all 16 IPC handlers with sanitized error responses.
  - Canonical filesystem and media path protection in `electron/security/pathSafety.ts` (symlink/junction resolution, Windows reserved device names, traversal/protocol/leading-dash rejection, input/output identity & batch collision checks, and pre-spawn revalidation).
  - Security regression test suites: `tests/ipcSecurity.test.ts` (15 tests), `tests/commandBuilderSecurity.test.ts` (46 tests), and `tests/runnerSecurity.test.ts` (11 tests).
- Permanent project governance and maintainer guide ([AGENTS.md](AGENTS.md)).
- Lightweight agent instruction pointers ([CLAUDE.md](CLAUDE.md), [.github/copilot-instructions.md](.github/copilot-instructions.md)).
- Project roadmap and open-source maintenance plan ([ROADMAP.md](ROADMAP.md)).
- Structured progress and handover tracking in [PROGRESS.md](PROGRESS.md).

### Changed / Hardened
- Hardened `BrowserWindow` in `electron/main.ts` and `index.html` with `will-navigate`, `will-attach-webview`, `setWindowOpenHandler`, `setPermissionRequestHandler`/`setPermissionCheckHandler` deny-all policies, and production CSP.
- Hardened `electron/ffmpeg/commandBuilder.ts` with codec/preset allowlists (including NVENC `p1`–`p7`), `Number.isFinite` and range bounds, `escapeFilterPath` escaping/control-char rejection, `validateOutputFileName`, and `validateSafePath`.
- Hardened `electron/ffmpeg/runner.ts`, `prober.ts`, and `detector.ts` with pre-execution revalidation, bounded log/progress buffering, safe partial-output cleanup, and invalid configured binary path warnings.

### Fixed
- Cross-platform `fileName` and job label extraction in `prober.ts` and `runner.ts` using `selectPathImpl` so Windows-style paths resolve consistently on Linux/macOS CI.
- `SIGKILL` fallback timeout in `runner.ts` (`cancelJob` and `shutdownAll`) so hung FFmpeg processes are force-killed if they ignore `SIGINT`.
- Updated `.github/workflows/ci.yml` to `actions/checkout@v5` and `actions/setup-node@v6` to resolve Node.js 20 deprecation warnings.

## [0.1.0] - 2026-12-04

### Added
- Initial public release of **MediaForge Studio** (Electron + React + TypeScript + Vite).
- **Media Inspector (`ffprobe`)** and instant playback launch via `ffplay`.
- **Starter Recipe Library** with 11 curated FFmpeg recipes ported from `toolkit/recipes/common-recipes.md`.
- **Visual Operation Builder** supporting stream copy, CPU/hardware encoders (`libx264`, `libx265`, `libvpx-vp9`, `libaom-av1`, `NVENC`, `QSV`, `AMF`), scaling, trimming, speed adjustment, loudness normalization (`loudnorm`), and soft/burned-in subtitles.
- **Live Command Preview** for PowerShell and Bash with flag-by-flag explanations.
- **Batch Execution Queue** with `-progress pipe:1` telemetry, cancellation, live log viewer, and post-run `ffprobe` verification.
- **Safety Invariants:** Default `-n` overwrite protection, distinct output paths with collision suffixing, explicit execution gate, and sandboxed Electron `BrowserWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
- Windows NSIS installer (`MediaForge.Studio.Setup.0.1.0.exe`) and portable executable (`MediaForge.Studio.0.1.0.exe`) published via GitHub Releases.
- Community and CI files: `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `LICENSE` (Apache-2.0), GitHub issue/PR templates, and GitHub Actions CI workflow.
