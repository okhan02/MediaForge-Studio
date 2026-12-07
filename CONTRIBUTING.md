# Contributing to MediaForge Studio

Thank you for your interest in contributing to **MediaForge Studio**! Contributions are welcome under the [Apache License, Version 2.0](LICENSE). Please also follow our [Code of Conduct](CODE_OF_CONDUCT.md) and report security vulnerabilities privately via [SECURITY.md](SECURITY.md). Maintainers and AI coding agents should follow [AGENTS.md](AGENTS.md).

## Development Setup

1. Ensure **Node.js 20+** and **FFmpeg / FFprobe / FFplay** are installed.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run checks before submitting changes:
   ```bash
   npm run typecheck
   npm test
   npm run build
   npm run check:docs
   ```

## Core Safety & Architecture Rules

1. **Preserve `-n` Overwrite Protection:** Never remove `-n` as the default flag or allow auto-generated output paths to equal the input path. `-y` must remain an explicit opt-in.
2. **Preserve the Explicit Execution Gate:** Inspection, recipe selection, and command preview must never spawn `ffmpeg` or `ffplay` without explicit user action.
3. **Keep `commandBuilder.ts` Pure:** `electron/ffmpeg/commandBuilder.ts` must have no direct `fs` or `electron` imports so unit tests remain fast, deterministic, and cross-platform.
4. **Maintain Electron Sandbox Isolation:** Keep `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. Renderer code in `src/` must never import Node/Electron built-ins directly.
5. **Do Not Modify `toolkit/`:** The bundled `toolkit/` directory is a read-only reference copy of `FFmpeg-Agent-Toolkit`.
6. **Do Not Commit Media Files:** `.gitignore` excludes video, audio, subtitle, and log artifacts; keep test fixtures synthetic and generated in temporary directories.

## Pull Request Checklist

- [ ] `npm run typecheck` passes with zero errors
- [ ] `npm test` passes (and new unit tests cover new command builder or parser behavior)
- [ ] `npm run build` completes cleanly
- [ ] `npm run check:docs` passes with zero broken links or version mismatches
- [ ] Release changes follow [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md)
- [ ] Changes respect `-n` overwrite protection and explicit execution rules
