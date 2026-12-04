# Changelog

All notable changes to **MediaForge Studio** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Permanent project governance and maintainer guide ([AGENTS.md](AGENTS.md)).
- Lightweight agent instruction pointers ([CLAUDE.md](CLAUDE.md), [.github/copilot-instructions.md](.github/copilot-instructions.md)).
- Project roadmap and open-source maintenance plan ([ROADMAP.md](ROADMAP.md)).
- Structured progress and handover tracking in [PROGRESS.md](PROGRESS.md).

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
