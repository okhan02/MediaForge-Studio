![MediaForge Studio Banner](.github/assets/banner.jpg)

# MediaForge Studio

An open-source, dark-mode desktop workbench for **FFmpeg**, **FFprobe**, and **FFplay**, built with Electron, React, TypeScript, and Vite around the safety-first workflows of [`toolkit/`](toolkit/README.md).

## Key Features

- **Advanced Media Inspector (`ffprobe`)**: Drag-and-drop or browse any media file to inspect container metadata, selectable video/audio/subtitle streams, pixel format, bit depth, color primaries/transfer/space, confirmed vs. inferred HDR indicators, chapters, tags, provenance (`measured` / `reported` / `estimated` / `inferred`), copyable JSON/text reports, and tracked playback via `ffplay` (capped at 2 concurrent previews with clean termination on quit).
- **Recipe Library & Compatibility Checks**: 33 curated recipes across 8 workflow categories (`Remux & Trim`, `Convert`, `Compression`, `Editing`, `Audio`, `Subtitles`, `Social & Web`, `Utilities`), instantly searchable across built-in recipes and custom presets (`/` to focus search, `Escape` to clear) and filterable with runtime FFmpeg/encoder and media-stream compatibility badges (`Compatible`, `Warning`, `Incompatible`).
- **Custom Saved Presets**: Save Operation Builder configurations as named custom presets with descriptions, apply/rename/delete saved presets, and export or import preset bundles as schema-validated JSON files.
- **Visual Operation Builder & Target-Size Compression Assistant**: Configure stream copy vs. re-encoding across CPU (`libx264`, `libx265`, `libvpx-vp9`, `libaom-av1`) and hardware (`NVENC`, `QSV`, `AMF`) encoders, target output file size (MB/GB) with deterministic 1-pass/2-pass bitrate planning and audio/container overhead budgeting, resolution scaling, trimming, speed adjustment, audio loudness normalization (`loudnorm`), and soft/burned-in subtitles with real-time validation.
- **Live Command Preview**: Inspect the exact generated FFmpeg command (1-pass or 2-pass) formatted for **PowerShell** or **Bash**, complete with flag-by-flag explanations, compatibility warnings, and copy-to-clipboard.
- **Batch Execution Queue & Processing History**: Run single jobs or multi-file batches sequentially with real-time `-progress pipe:1` progress (including `Pass 1/2` and `Pass 2/2`), speed/FPS/ETA telemetry, cancellation (`SIGINT` + `SIGKILL` fallback with temp passlog cleanup), rolling live log viewer, offline plain-language **FFmpeg error explanations & suggested fixes** on failed or interrupted jobs, and post-run `ffprobe` Verification Summary (including actual output size vs. target). Queued jobs persist safely across restarts without auto-executing FFmpeg—previously running jobs recover as `interrupted` with explicit **Resume Queue**, per-job **Retry**, and **Move Up / Move Down** reorder controls. The **Processing History** sub-tab records completed/failed/cancelled/interrupted outcomes with JSON/Text/CSV report export and remove/clear controls.
- **Keyboard Shortcuts & Accessibility**: Switch workspaces with `Ctrl+1`–`Ctrl+4`, jump to recipe search with `/`, navigate tabs with `ArrowLeft`/`ArrowRight`/`Home`/`End`, dismiss modals or clear search with `Escape`, and use full ARIA `tablist`/`tabpanel`/`dialog` semantics with `:focus-visible` focus rings.
- **Environment & Path Settings**: Auto-detects `ffmpeg`, `ffprobe`, and `ffplay` from configured paths, `PATH`, or `C:\ffmpeg\bin` (Windows), plus available hardware encoders.

## Safety Guarantees

- **Overwrite Protection by Default (`-n`)**: Generated commands always include `-n` (refuse to overwrite) and derive a distinct output path (with `_1`, `_2` collision suffixing) unless overwrite (`-y`) is explicitly enabled.
- **Explicit Execution Gate**: Selecting a recipe, inspecting a file, or editing builder options never runs FFmpeg/FFplay automatically; execution happens only when you click **Preview in FFplay**, **Run Now**, or **Start Queue**.
- **Sandboxed Electron Architecture**: `BrowserWindow` runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`, communicating solely through the typed `contextBridge` API.

## Prerequisites

- **Node.js** `20+` (verified with Node `v26.13.0` and npm `12`)
- **FFmpeg**, **FFprobe**, and **FFplay** installed on `PATH`, in `C:\ffmpeg\bin` (Windows), or configured in the app Settings modal

## Quick Start

```bash
# Install dependencies
npm install

# Start Vite dev server + Electron desktop app
npm run dev
```

### Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Build Electron bundles and launch Vite + Electron in development mode |
| `npm run typecheck` | Run TypeScript type-checking for renderer, Electron, shared, and tests |
| `npm test` | Run Vitest unit and integration test suites |
| `npm run build` | Build production renderer (`dist/`) and Electron (`dist-electron/`) bundles |
| `npm run test:e2e` | Run dependency-free synthetic `lavfi` end-to-end verification |
| `npm run package` | Build and package an unpacked desktop distribution (`release/`) |
| `npm run package:win` | Build Windows NSIS installer and portable `.exe` (`release/`) |
| `npm run release:artifacts` | Generate `release/SHA256SUMS.txt` and CycloneDX `release/sbom.cdx.json` |

## Project Structure

```text
MediaForge-Studio/
├── electron/          # Main process, preload bridge, FFmpeg detector/prober/builder/runner
├── shared/            # Shared TypeScript contracts and starter recipe definitions
├── src/               # Dark-mode React desktop UI and stylesheets
├── scripts/           # esbuild bundler for Electron main & preload (.cjs)
├── tests/             # Vitest unit tests and synthetic E2E verification
└── toolkit/           # Read-only FFmpeg Agent Toolkit reference modules & recipes
```

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request.

- **Roadmap & Maintenance:** [ROADMAP.md](ROADMAP.md)
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)
- **Security Policy:** [SECURITY.md](SECURITY.md)
- **Maintainer Guide:** [AGENTS.md](AGENTS.md)

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
