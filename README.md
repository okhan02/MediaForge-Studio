![MediaForge Studio Banner](.github/assets/banner.jpg)

# MediaForge Studio

[![CI](https://github.com/okhan02/MediaForge-Studio/actions/workflows/ci.yml/badge.svg)](https://github.com/okhan02/MediaForge-Studio/actions/workflows/ci.yml)
[![Deploy Website](https://github.com/okhan02/MediaForge-Studio/actions/workflows/website.yml/badge.svg)](https://github.com/okhan02/MediaForge-Studio/actions/workflows/website.yml)
[![Latest release](https://img.shields.io/github/v/release/okhan02/MediaForge-Studio?label=release)](https://github.com/okhan02/MediaForge-Studio/releases/latest)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)

An open-source desktop workbench for **FFmpeg**, **FFprobe**, and **FFplay** built with Electron, React, TypeScript, and Vite. MediaForge Studio helps you inspect media streams, configure transcoding and target-size compression visually, review exact PowerShell or Bash commands before execution, and run batch jobs with default `-n` overwrite protection in both Night and Day themes.

- **Latest Release:** [Download for Windows x64](https://github.com/okhan02/MediaForge-Studio/releases/latest) (installer or portable `.exe`)
- **Project Website:** [okhan02.github.io/MediaForge-Studio](https://okhan02.github.io/MediaForge-Studio/)
- **Documentation & Guides:** [Getting Started & User Guides](https://okhan02.github.io/MediaForge-Studio/docs/)
- **Architecture & Workflow Diagrams:** [Architecture](docs/diagrams/architecture/README.md) · [Workflows](docs/diagrams/workflows/README.md)

## Quick Demo

![MediaForge Studio v0.5.1 Night and Day pixel workbench walkthrough](docs/demos/v0.5.1/mediaforge-v0.5.1-demo.gif)

---

## v0.6.0 Offline Toolkit Knowledge Center Highlights

- **Offline Toolkit Reference (`R16-A`):** Indexes **26** allowlisted read-only `toolkit/` Markdown guides across 5 categories (`Capabilities`, `Workflows`, `Recipes`, `Examples`, `Docs`) with canonical `pathSafety.ts` root confinement, traversal/symlink-escape rejection, deterministic offline search, and zero network traffic.
- **Safe Markdown Reader & Workspace Tab (`R16-B`):** Browse guides in the new **Knowledge** tab (`Ctrl+6`, `/` quick-search, `Escape` clear) rendered via pure React JSX (`SafeMarkdownView.tsx`, zero `dangerouslySetInnerHTML`) with copyable code blocks, heading jump pills, and Night/Day Minecraft pixel bevel styling.
- **Contextual Deep-Links:** Jump directly to relevant FFmpeg guides from **Batch Queue / History** error cards (`Open Troubleshooting Guide`), **Operation Builder** (`FFmpeg Guide`), and **Media Inspector** (`Inspection Guide`).
- **Scope Note:** Optional AI backend & UI (`R16-C` + `R16-D`) are deferred together to a future pre-`v1.0.0` release; `v0.6.0` remains 100% offline.

## v0.5.1 Pixel UI, Dual Night/Day Themes & Timeline Polish

- **Minecraft-Inspired Night & Day Themes (`[data-theme="dark"]` / `[data-theme="light"]`):** Crisp `0px` blocky geometry, `2px` raised/recessed pixel bevels, hard-offset pixel shadows, and an accessible **Night / Day** header toggle (`localStorage` persisted, CSP-safe).
- **2-Lane Visual Timeline & Edit Tool Hotbar (`MediaPreviewPlayer.tsx`):** Slim horizontal `Trim` / `Crop` / `Rotate` / `Flip` / `FFplay` hotbar directly above a unified 2-lane filmstrip + amber SVG waveform timeline with In/Out range bounding box and `#FF5C00` playhead needle.
- **Tabbed Operation Builder (`OperationBuilder.tsx`):** Accessible ARIA `tablist`/`tabpanel` (`Basic` / `Codec` / `Command`), paired CRF/Volume/Fade range sliders with compact numeric steppers, and a pinned full-width `Add to Queue` / `Run Now` footer.
- **Node Workflow Polish (`WorkflowEditor.tsx`):** Category-colored node headers, collapse-to-titlebar toggle, wire hover validation, inline `+` edge-insert popover, and per-node `Bypass` toggle for filter nodes.
- **Compact Batch Queue & 3-Column Quick-Start (`BatchQueue.tsx` & `MediaInspector.tsx`):** Compact 16:9 thumbnail queue cards with semantic status pills and `tabular-nums` telemetry, plus a 3-step Quick-Start empty-state strip.

### Screenshots (`v0.5.1`)

| Night Quick-Start (`dark`) | Day Theme Toggle (`light`) |
|---|---|
| ![MediaForge Studio v0.5.1 Night theme with 3-column Quick-Start strip](docs/screenshots/v0.5.1/01-night-quickstart.png) | ![MediaForge Studio v0.5.1 Day theme with header theme toggle](docs/screenshots/v0.5.1/02-day-theme-toggle.png) |

| 2-Lane Timeline & Tabbed Operation Builder | Visual Workflow Editor |
|---|---|
| ![MediaForge Studio v0.5.1 2-lane filmstrip and waveform timeline with tabbed Operation Builder](docs/screenshots/v0.5.1/03-timeline-builder.png) | ![MediaForge Studio v0.5.1 Visual Workflow Editor with category-colored nodes](docs/screenshots/v0.5.1/04-workflow-editor.png) |

| Compact Batch Queue Cards |
|---|
| ![MediaForge Studio v0.5.1 Compact Batch Queue cards with 16:9 thumbnails and status pills](docs/screenshots/v0.5.1/05-batch-queue.png) |

---

## v0.5.0 Visual Workflows & Watch Folders Highlights

- **Node-Based Visual Workflow Engine (`shared/workflows.ts` & `WorkflowEditor.tsx`):** Build reusable DAG pipelines (`input` -> `trim` -> `transform` -> `audio` -> `output`) on an interactive SVG canvas with cycle/self-loop/disconnected-graph detection, live compiled `-n` FFmpeg command preview, JSON import/export (`workflowStore.ts`), and batch enqueueing without auto-execution.
- **Loop-Safe Watch Folders (`WatchFolderManager`):** Monitor local folders with `validateWatchFolderPaths` loop prevention (refusing `outputDir` equal to or nested inside `watchDir`), dotfile/temp filtering, `stabilityMs` file-size debounce, processed-file deduplication, and `autoStart: false` default.

## v0.4.0 Performance & Quality Highlights

- **Synthetic Hardware Encoder Benchmarking:** Test runtime usability of detected encoders (`NVENC`, `QSV`, `AMF`, `VAAPI`, `VideoToolbox`, `libx264`, etc.) via in-memory `testsrc2` `lavfi` probes (`-f null -`, zero user-file I/O) from **Settings** to measure FPS, speed factor, and driver errors.
- **Media Quality Analysis (`Quality Check`):** Compare reference vs. encoded videos using built-in **SSIM** and **PSNR** (plus **VMAF** when `libvmaf` is detected), with automatic `scale2ref`/`setsar=1` resolution/SAR normalization and 10-minute bounded streaming execution.
- **Controlled Parallel Batch Encoding:** Run up to `1–4` batch jobs concurrently (`maxConcurrency`) with a dedicated `1–2` hardware GPU session cap (`maxHardwareConcurrency`), per-job isolated passlogs, targeted cancellation, and safe multi-worker shutdown.

## v0.3.0 Visual Media Editing Highlights

- **Integrated Media Preview (`mediaforge-media:`):** Preview compatible media directly inside Operation Builder via a session-scoped opaque token allowlist and HTTP `206 Partial Content` range streaming, with automatic **Preview in FFplay** fallback for unsupported containers/codecs.
- **Visual Timeline & Trimming:** Set **In / Out** markers on an interactive timeline, step by `±1f` / `±1s` / `±5s`, preview selections, and feed trimmed durations into Target-Size Compression.
- **Visual Crop & Transformation:** Drag and resize an interactive crop overlay (with aspect-ratio presets and even-dimension rounding), rotate (`0°` / `90° CW` / `180°` / `90° CCW`), and flip horizontally/vertically.
- **Audio & Editing Controls:** Select audio streams (`-map 0:a:<N>?`), adjust volume (`0.0x`–`5.0x`), add audio fade-in/fade-out (`afade`), and inspect clickable timeline thumbnails and SVG audio waveforms.

## v0.2.0 Release Highlights

- **Advanced Media Inspector (`ffprobe`) & Tracked `ffplay` Previews:** Inspect container metadata, selectable video/audio/subtitle streams, pixel format, bit depth, color primaries/transfer/space/range, confirmed vs. inferred HDR indicators, stream dispositions, chapters, sanitized tags, metadata provenance (`measured`, `reported`, `estimated`, `inferred`, `unavailable`), and exportable JSON/text reports. Launch `ffplay` previews tracked by `PreviewProcessManager` (capped at 2 concurrent previews and terminated cleanly on app quit).
- **Target-Size Compression Assistant:** Plan deterministic 1-pass or sequential 2-pass encodes to hit a target output size (MB/GB) across H.264, H.265, and AV1 (CPU and hardware encoders where detected), accounting for retained/copied audio bitrate and container overhead, with per-job temporary passlog cleanup and post-run `ffprobe` size verification.
- **Categorized Recipe Library (33 Recipes / 8 Categories):** Searchable recipes across `Remux & Trim`, `Convert`, `Compression`, `Editing`, `Audio`, `Subtitles`, `Social & Web`, and `Utilities`, with runtime encoder and media-stream compatibility badges (`Compatible`, `Warning`, `Incompatible`).
- **Custom Saved Presets:** Save Operation Builder configurations as named presets, apply/rename/delete them, and import or export schema-validated JSON preset bundles.
- **Persistent Batch Queue & Processing History:** Run single or multi-file batches sequentially with `-progress pipe:1` telemetry (`Pass 1/2`, `Pass 2/2`, speed, FPS, ETA), `SIGINT` + `SIGKILL` cancellation, live logs, and offline plain-language FFmpeg error explanations. Queued jobs persist across restarts without auto-executing FFmpeg—interrupted jobs recover as `interrupted` with explicit **Resume Queue**, **Retry**, and **Move Up / Move Down** controls. Completed/failed/cancelled/interrupted runs are recorded in **Processing History** with JSON, Text, and CSV export.
- **Live Command Preview & Environment Detection:** Inspect exact generated commands formatted for **PowerShell** or **Bash** with flag-by-flag explanations and compatibility warnings. Auto-detects `ffmpeg`, `ffprobe`, `ffplay`, and hardware encoders (`NVENC`, `QSV`, `AMF`) from configured paths, `PATH`, or `C:\ffmpeg\bin` (Windows).
- **Keyboard Shortcuts & Accessibility:** Switch workspaces with `Ctrl+1`–`Ctrl+4`, focus recipe search with `/`, navigate tabs with `ArrowLeft`/`ArrowRight`/`Home`/`End`, dismiss modals or clear search with `Escape`, and use full ARIA `tablist`/`tabpanel`/`dialog` semantics with `:focus-visible` focus rings.

### Screenshots (`v0.2.0`)

| Workspace & Command Preview | Advanced Media Inspector |
|---|---|
| ![MediaForge Studio main workspace showing Operation Builder and live PowerShell command preview](docs/screenshots/v0.2.0/01-workspace.png) | ![Advanced Media Inspector displaying FFprobe stream metadata, pixel format, and color details](docs/screenshots/v0.2.0/02-inspector.png) |

| Target-Size Compression Assistant | Categorized Recipe Library (33 Recipes) |
|---|---|
| ![Target-Size Compression Assistant planning 1-pass and 2-pass bitrate targets](docs/screenshots/v0.2.0/03-target-size.png) | ![Categorized Recipe Library with compatibility badges and search](docs/screenshots/v0.2.0/04-recipes.png) |

| Batch Queue Live Processing | Processing History & Verification |
|---|---|
| ![Batch Queue showing live FFmpeg encoding progress, speed, and ETA](docs/screenshots/v0.2.0/06-queue-processing.png) | ![Processing History tab displaying completed job verification and export options](docs/screenshots/v0.2.0/07-history.png) |

> Additional captures: [Custom Presets](docs/screenshots/v0.2.0/05-presets.png) · [Offline Error Explanation (`-n` No Overwrite)](docs/screenshots/v0.2.0/08-error-explanation.png) · [Settings & FFmpeg Detection](docs/screenshots/v0.2.0/09-settings.png)

---

## Processing & Safety Workflow

Every command is constructed from validated structured options in the main process—never by concatenating shell strings—and executes only after explicit user action:

```mermaid
flowchart LR
  UI["React UI (Sandboxed Renderer)"] -->|Typed IPC| Bridge["Preload contextBridge"]
  Bridge --> Validator["ipcValidator + pathSafety"]
  Validator --> Builder["Pure commandBuilder (-n default)"]
  Builder --> Preview["PowerShell / Bash Preview"]
  UI -->|Explicit Run / Start Queue| Runner["runner.ts (shell: false)"]
  Runner --> FFmpeg["Local ffmpeg / ffprobe / ffplay"]
  FFmpeg --> Verify["ffprobe Output Verification & History"]
```

See the full editable Mermaid diagram sets in [Architecture Diagrams](docs/diagrams/architecture/README.md) and [Workflow Diagrams](docs/diagrams/workflows/README.md).

---

## Quick Installation (Windows x64)

1. Ensure **FFmpeg**, **FFprobe**, and **FFplay** are installed on `PATH`, in `C:\ffmpeg\bin`, or configured in MediaForge Studio's **Settings** modal.
2. Open the [latest GitHub release](https://github.com/okhan02/MediaForge-Studio/releases/latest). Under **Assets**, choose:
   - **Installer:** The `.exe` with `.Setup.` in its name (`MediaForge.Studio.Setup.0.6.0.exe` in v0.6.0).
   - **Portable:** The `.exe` without `.Setup.` in its name (`MediaForge.Studio.0.6.0.exe` in v0.6.0).
3. Before running the file, calculate its SHA-256 hash in PowerShell and compare it with the entry for that exact filename in `SHA256SUMS.txt` from the same release. For example, if you downloaded the v0.6.0 installer:
   ```powershell
   Get-FileHash -LiteralPath '.\MediaForge.Studio.Setup.0.6.0.exe' -Algorithm SHA256
   ```
   A CycloneDX 1.5 SBOM (`sbom.cdx.json`) is also attached to the release.

> [!NOTE]
> Release executables are currently **unsigned** (no Authenticode certificate), so Windows Defender SmartScreen may show an *"Unknown publisher"* prompt on first launch. Verify the SHA-256 digest against `SHA256SUMS.txt` before proceeding. See [SECURITY.md](SECURITY.md) for details.

---

## Security & Privacy Principles

- **Overwrite Protection by Default (`-n`):** Generated commands include `-n` (refuse to overwrite) and derive distinct output paths with `_1`, `_2` collision suffixing unless overwrite (`-y`) is explicitly enabled.
- **Explicit Execution Gate:** Inspecting files, selecting recipes, or editing options never spawns `ffmpeg` or `ffplay` automatically; execution starts only when you click **Preview in FFplay**, **Run Now**, or **Start Queue**.
- **Sandboxed Electron Architecture:** `BrowserWindow` runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`, with runtime sender/payload validation across all IPC handlers, canonical path/symlink checks, and strict production CSP.
- **Local-Only Processing:** Media inspection, command generation, presets, queue persistence, and error explanations run locally with zero telemetry or cloud uploads.

---

## Supported Platforms & Requirements

| Platform | Release Status | Notes |
|---|---|---|
| **Windows (x64)** | Verified & Supported | Official NSIS installer and portable `.exe` releases; verified with FFmpeg `9.0.2`. |
| **macOS / Linux** | Unverified / Unsupported Builds | Source builds and CI unit tests run on `ubuntu-latest`, but packaged desktop installers and runtime behavior on macOS/Linux are not yet verified or distributed. |

**Build / Runtime Prerequisites (from source):**
- **Node.js** `20+` (verified with Node `v26.13.0` and CI Node `22`)
- **FFmpeg**, **FFprobe**, and **FFplay** installed on `PATH`, in `C:\ffmpeg\bin` (Windows), or configured in Settings

---

## Planned Roadmap (Future Pre-`v1.0.0` & `v1.0.0`)

Items below are **planned** and not yet implemented (see [ROADMAP.md](ROADMAP.md) for details):

- **Future Pre-`v1.0.0` Releases (Next Planned):** Deferred optional AI backend & UI (`R16-C` + `R16-D`, saved plan in `docs/design/r16c-v0.6.0-implementation-plan.md`) and additional pre-1.0 milestones
- **`v1.0.0`:** Mature production-ready release

---

## Developer Quick Start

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
| `npm run check:docs` | Validate internal markdown links, image paths, version consistency, and diff hygiene |
| `npm run package` | Build and package an unpacked desktop distribution (`release/`) |
| `npm run package:win` | Build Windows NSIS installer and portable `.exe` (`release/`) |
| `npm run release:artifacts` | Generate `release/SHA256SUMS.txt` and CycloneDX `release/sbom.cdx.json` |

### Project Structure

```text
MediaForge-Studio/
├── electron/          # Main process, preload bridge, security validators, FFmpeg engine
├── shared/            # Shared TypeScript contracts, 33 recipes, presets, error explainer
├── src/               # Dark-mode React desktop UI and stylesheets
├── scripts/           # esbuild Electron bundler, release artifacts, and doc checks
├── docs/              # Architecture/workflow Mermaid diagrams, v0.2.0 screenshots, and demo GIF
├── tests/             # Vitest unit/security suites and synthetic E2E verification
├── website/           # Isolated Astro + Starlight documentation & product website
└── toolkit/           # Read-only FFmpeg Agent Toolkit reference modules & recipes
```

---

## Contributing & Governance

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request.

- **Roadmap & Maintenance:** [ROADMAP.md](ROADMAP.md)
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)
- **Security Policy:** [SECURITY.md](SECURITY.md)
- **Maintainer Guide:** [AGENTS.md](AGENTS.md)
- **Release Checklist:** [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md)
- **Progress Log:** [PROGRESS.md](PROGRESS.md)

## License & Acknowledgments

Licensed under the [Apache License, Version 2.0](LICENSE). Built on top of **FFmpeg**, **Electron**, **React**, **Vite**, and the read-only workflows in [`toolkit/`](toolkit/README.md).
