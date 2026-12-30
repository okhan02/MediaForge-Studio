# Changelog

All notable changes to **MediaForge Studio** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] - 2026-12-30

### Added
- **R16-A Offline Toolkit Knowledge Center Engine:**
  - Added pure `shared/knowledge.ts` (zero `fs`/`electron` imports) with `KNOWLEDGE_ALLOWLIST` covering all 26 verified read-only `toolkit/` Markdown guides across 5 categories (`capabilities`, `workflows`, `recipes`, `examples`, `docs`), `parseMarkdownToBlocks` (headings, paragraphs, code, lists, tables, blockquotes), pure `parseInlineMarkdown` tokenizer (bold and inline code only; raw HTML and `javascript:` links remain inert text), deterministic offline `searchKnowledgeIndex`, and contextual deep-link maps (`getKnowledgeArticleIdForError`, `getKnowledgeArticleIdForSection`).
  - Added confined read-only loader `electron/knowledge/toolkitIndex.ts` using `canonicalizePath` / `toCompareKey` (`electron/security/pathSafety.ts`), strict root-prefix containment, `..` traversal and symlink-escape rejection, and a `512 KiB` per-article cap.
  - Added `validateKnowledgeArticleId` and `validateKnowledgeSearchQuery` in `electron/security/ipcValidator.ts`, wired `knowledge:list`, `knowledge:get-article`, and `knowledge:search` via `registerSecureHandler` and `contextBridge`, and added 8 unit tests in `tests/knowledge.test.ts`.
- **R16-B Knowledge Center UI & Safe Markdown Renderer:**
  - Added `src/components/SafeMarkdownView.tsx` rendering typed `KnowledgeBlock[]` as pure React JSX (zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval`) with copyable code blocks and heading anchors.
  - Added `src/components/KnowledgeCenter.tsx` with category filter pills, offline search with match snippets (`/` shortcut and `Escape` clear), heading jump pills, read-only source badge, quick workspace cross-links, and Night/Day Minecraft pixel bevel styling in `src/styles/index.css`.
  - Added `Knowledge` sidebar tab (`Ctrl+6`) in `src/App.tsx` and contextual help links in `BatchQueue.tsx` (`ErrorExplanationCard`), `OperationBuilder.tsx`, and `MediaInspector.tsx`.
- **R16 Scope & Deferred AI Plan:** Added `docs/design/r16-v0.6.0-specification.md` and saved the verbatim `R16-C` implementation plan in `docs/design/r16c-v0.6.0-implementation-plan.md`. `R16-C` and `R16-D` (optional AI backend & UI) are deferred together to a future pre-`v1.0.0` release.

## [0.5.1] - 2026-12-08

### Added
- **U1–U5 UI/UX Polish & Visual Editing Workspace:**
  - **U1 & U2 (Preview & Builder):** Added slim horizontal Edit Tool Strip (`Trim`, `Crop`, `Rotate`, `Flip`, `FFplay`), 2-lane filmstrip + SVG audio waveform timeline with In/Out bounding box and playhead needle in `MediaPreviewPlayer.tsx`, and accessible ARIA `tablist`/`tabpanel` segmented tabs (`Basic` / `Codec` / `Command`), paired range sliders with numeric steppers, and a pinned `Add to Queue` / `Run Now` footer in `OperationBuilder.tsx`.
  - **U3 (Node Workflow Canvas Polish & Bypass):** Added optional `bypass?: boolean` and `collapsed?: boolean` to `WorkflowNode` (`shared/types.ts`), boolean validation in `validateWorkflowDefinition` (`electron/security/ipcValidator.ts`), filter-node skipping in `compileWorkflowToConfig` (`shared/workflows.ts`, never bypassing `input`/`output`), and category-colored headers/pills, collapse-to-titlebar toggle, wire hover compatibility validation, inline `+` edge-insert badge, and per-node `Bypass` toggles in `WorkflowEditor.tsx` with unit tests in `tests/workflows.test.ts`.
  - **U4 & U5 (Compact Queue Cards & Quick-Start):** Redesigned `BatchQueue.tsx` items as compact 16:9 cards with semantic status pills and `tabular-nums`, added the 3-column `QuickStartStrip` empty state in `MediaInspector.tsx` and `BatchQueue.tsx`, and synchronized `ROADMAP.md`.
- **Minecraft-Inspired Night/Day Pixel UI & Header Toggle:**
  - Applied blocky `0px`-radius geometry, `2px` raised/recessed pixel bevels, hard-offset pixel shadows, and CSP-safe typography across `src/styles/index.css`, `MediaPreviewPlayer.tsx`, `OperationBuilder.tsx`, `CommandPreview.tsx`, `WorkflowEditor.tsx`, `BatchQueue.tsx`, and `MediaInspector.tsx`.
  - Added dual **Night** (`:root`, `[data-theme="dark"]` Obsidian & Deepslate) and **Day** (`[data-theme="light"]` Overworld Birch & Stone) themes plus an accessible Day/Night toggle (`data-testid="theme-toggle-btn"`, `aria-pressed`, `localStorage` `mediaforge-theme`, zero inline `<script>`) in `src/App.tsx`.
- **Visual Documentation (`v0.5.1`):** Added `v0.5.1` desktop screenshots (`docs/screenshots/v0.5.1/`) and animated demo (`docs/demos/v0.5.1/mediaforge-v0.5.1-demo.gif`) in `README.md`.

## [0.5.0] - 2026-12-07

### Added
- **R15-A Workflow Graph Model & Compiler:** Added pure `shared/workflows.ts` (`WorkflowNodeType`, `validateWorkflowGraph`, `compileWorkflowToConfig`, `createStarterWorkflows`) with strict node-type allowlist (`input`, `trim`, `transform`, `audio`, `output`), bounded graph sizes, cycle/self-loop/disconnected-graph detection, topological sort, default `overwrite: false` (`-n`), and `validateWorkflowDefinition` in `ipcValidator.ts`.
- **R15-B/C Node-Based Visual Workflow Editor & Store:** Added atomic `electron/store/workflowStore.ts` (`workflows.json`, max 100 workflows), `workflows:{list,save,delete,export,import}` IPC handlers, `WorkflowEditor.tsx` (starter/saved sidebar, SVG DAG canvas, keyboard-accessible/draggable nodes, connect/disconnect, node inspector, live validation & `-n` command preview, batch enqueue without auto-start), and `Workflows` tab (`Ctrl+4`).
- **R15-D Watch Folders:** Added `validateWatchFolderPaths` in `electron/security/pathSafety.ts` (refusing `outputDir` equal to or nested inside `watchDir`), `validateWatchFolderRuleInput`/`validateWatchFolderId` in `ipcValidator.ts`, atomic `electron/store/watchStore.ts` (`watch-folders.json`, max 20 rules + processed-file ledger), `WatchFolderManager` (`electron/ffmpeg/watchManager.ts` with `fs.watch`, dotfile/temp/ext filtering, `stabilityMs` debounce, `autoStart: false` default, `scanRuleNow`, `closeAll` on `before-quit`), `watch:*` IPC, and `WatchFoldersPanel.tsx`.
- **R15 (`v0.5.0`) Design Specification:** Added `docs/design/r15-v0.5.0-specification.md`.

## [0.4.0] - 2026-12-06

### Added
- **R14-A Hardware Probe & Synthetic Benchmarking:** Extended `electron/ffmpeg/detector.ts` with `vaapi`/`videotoolbox` detection and `benchmarkEncoders` (in-memory `testsrc2` `lavfi` -> `-f null -` via `execFile`, zero user-file I/O), `BENCHMARKABLE_VIDEO_ENCODERS` + `validateBenchmarkEncodersInput` in `ipcValidator.ts`, `ffmpeg:benchmark-encoders` IPC, and an **Encoder Benchmark** section in `SettingsModal.tsx`.
- **R14-B Media Quality Analysis:** Added `electron/ffmpeg/qualityAnalyzer.ts` (`detectLibvmaf`, `buildQualityFilterGraph`, `parseSsimOutput`, `parsePsnrOutput`, `parseVmafOutput`, `analyzeQuality`) supporting built-in `ssim`/`psnr` and optional `libvmaf`, `validateQualityAnalysisInput` in `ipcValidator.ts`, `ffmpeg:analyze-quality` IPC, and `QualityModal.tsx` (`Quality Check` sidebar button).
- **R14-C Controlled Parallel Encoding:** Upgraded `JobQueueManager` in `electron/ffmpeg/runner.ts` from single-worker to bounded multi-worker scheduling (`activeJobs: Map<string, ActiveJobRuntime>`, `maxConcurrency` `1..4`, `maxHardwareConcurrency` `1..2` for NVENC/QSV/AMF/VAAPI/VideoToolbox, per-job temp passlogs, targeted `cancelJob(jobId)`, concurrent `shutdownAll()`), plus Settings controls and active worker count badge in `BatchQueue.tsx`.
- **R14 (`v0.4.0`) Design Specification:** Added `docs/design/r14-v0.4.0-specification.md`.

### Fixed
- **R14-B Quality Analyzer Stream Normalization & Streaming:** Updated `buildQualityFilterGraph` in `electron/ffmpeg/qualityAnalyzer.ts` to normalize distorted stream resolution and SAR to the reference stream (`scale2ref=flags=bicubic` + `setsar=1`), replaced `execFileAsync` (60s / `maxBuffer`) with `spawn(..., shell: false)` using `-nostats`, 512 KB bounded tail buffers, and a 10-minute timeout, added `extractQualityErrorReason`, and cleaned Electron IPC error wrappers in `src/components/QualityModal.tsx`.

## [0.3.0] - 2026-12-06

### Added
- **R13-A Integrated Media Preview Foundation:** Registered `mediaforge-media:` privileged custom protocol in `electron/main.ts` with opaque session-scoped token allowlist (`MediaTokenRegistry` in `electron/security/mediaProtocol.ts`), HTTP `206 Partial Content` `Range` streaming, `media-src 'self' mediaforge-media:` CSP, `preview:register-media` IPC, and `MediaPreviewPlayer.tsx` (`<video>`/`<audio>` with custom accessible Play/Pause, Seek, Mute/Volume, and FFplay fallback on decode/unsupported error).
- **R13-B Visual Timeline & Trimming:** Added interactive timeline scrubber with In/Out range markers, `±1f`/`±1s`/`±5s` stepping, **Set In / Set Out / Play Selection / Clear Trim** controls, keyframe-copy warning banner, and trim-aware duration calculation for Target-Size Compression (`src/utils/previewUtils.ts`).
- **R13-C Visual Crop & Transformation:** Added `VideoTransformConfig` (`rotate` `0/90/180/270`, `flipHorizontal`, `flipVertical`, `crop` with aspect presets), deterministic `vfFilters` ordering (`transpose`/`flip` -> `crop` -> `scale` -> `setpts` -> `subtitles`) and bounds validation in `commandBuilder.ts`, `src/utils/cropUtils.ts` letterbox/even-rounding coordinate mapping, and draggable/resizable crop overlay in `MediaPreviewPlayer.tsx`.
- **R13-D Audio & Editing Enhancements:** Extended `OperationConfig['audio']` with `streamIndex` (`-map 0:a:<N>?`), `volume` (`0.0`–`5.0`), `fadeInSec`, and `fadeOutSec` (`afade`), added `electron/ffmpeg/previewAssets.ts` (`extractAudioWaveformPeaks`, `extractTimelineThumbnails`, `preview:waveform`, `preview:thumbnails`), and rendered clickable thumbnail strip + SVG waveform in `MediaPreviewPlayer.tsx`.
- **R13 (`v0.3.0`) Design Specification:** Added `docs/design/r13-v0.3.0-specification.md`.
- **R12-D Website `v0.2.0` Synchronization:** Updated `website/` pages, Starlight docs, and fallback JSONs (`releases`, `changelog`, `roadmap`) for `v0.2.0`, added `website/src/pages/news.astro` (`News & Updates`), embedded `v0.2.0` screenshots and demo GIF in `website/public/assets/v0.2.0/`, and added `release: [published]` trigger to `.github/workflows/website.yml`.
- **R12-C Visual Documentation:** Added `9` `v0.2.0` desktop screenshots (`docs/screenshots/v0.2.0/`), an optimized demo GIF (`docs/demos/v0.2.0/mediaforge-v0.2.0-demo.gif`), editable Mermaid architecture and workflow diagrams (`docs/diagrams/{architecture,workflows}/README.md`), and embedded them in `README.md`.
- **R12-B Repository & Documentation Governance:** Overhauled `README.md`, added `scripts/check-docs.mjs` (`npm run check:docs`) to `.github/workflows/ci.yml`, and updated `AGENTS.md`, `ROADMAP.md`, `PROGRESS.md`, `CONTRIBUTING.md`, and `.github/ISSUE_TEMPLATE/bug_report.md`.
- **R12-A Release Artifact & Security Documentation Stabilization:** Added `tests/releaseArtifacts.test.ts` and documented Windows SmartScreen / SHA-256 verification in `SECURITY.md`.

### Fixed
- **R12-C Preset Save Bug:** Added `buildPresetConfigPatch` in `shared/presets.ts` and updated `src/components/OperationBuilder.tsx` (`handleSavePresetSubmit`) to strip file/session fields (`outputDir`, `outputFileName`, `recipeId`) before calling `presets:save`, with a regression test in `tests/presets.test.ts`.
- **R12-A Release Artifacts & SBOM Coverage:** Configured dot-separated `artifactName` templates in `package.json` (`build.nsis` / `build.portable`) so local filenames and `SHA256SUMS.txt` match GitHub Release asset names, and updated `scripts/release-artifacts.mjs` to include bundled `electron` in `sbom.cdx.json`.

## [0.2.0] - 2026-12-06

### Added
- **R10-D Usability and Polish (`R10.7` Offline FFmpeg Error Explanations & `R10.8` Searchable Recipes, Keyboard Navigation & Accessibility):**
  - **Offline FFmpeg Error Explanations (`R10.7`):** Added pure diagnostic module `explainFfmpegError(errorMessage?, stderrTail?)` in `shared/errorExplainer.ts` with `FfmpegErrorSeverity` and `FfmpegErrorExplanation` exported from `shared/types.ts` (and re-exported from `shared/errorExplainer.ts`). Recognizes `-n` overwrite refusal (`OUTPUT_EXISTS_NO_OVERWRITE`), missing binaries (`BINARY_NOT_FOUND`), missing/unavailable encoders (`ENCODER_UNAVAILABLE`), corrupt/invalid input (`INVALID_INPUT_MEDIA`), container/codec mismatches (`CONTAINER_CODEC_MISMATCH`), permission errors (`PERMISSION_DENIED`), invalid trim/target ranges (`INVALID_PROCESSING_RANGE`), interrupted/cancelled jobs (`JOB_INTERRUPTED`, `JOB_CANCELLED`), and stack-trace-sanitized `FFMPEG_GENERIC_ERROR` fallback.
  - Integrated collapsible `ErrorExplanationCard` ("Why this failed & suggested fixes") into failed and interrupted items in both Queue and Processing History views in `src/components/BatchQueue.tsx` (rendered safely without `dangerouslySetInnerHTML`).
  - **Searchable Recipes (`R10.8`):** Enhanced `src/components/RecipeLibrary.tsx` search (`data-testid="recipe-search-input"`) to filter across built-in recipes and custom presets (title/name, summary/description, category/label, badge, suffix, codec/container) with a clear button (`data-testid="recipe-search-clear"`), `Escape` to clear when focused, `/` shortcut to focus search on the Recipes tab, and empty-state reset (`data-testid="recipe-reset-filters-btn"`).
  - **Keyboard Navigation & Accessibility (`R10.8`):** Added `Ctrl+1`..`Ctrl+4` workspace tab switching in `src/App.tsx`, `Escape` closing the Save Preset modal in `src/components/OperationBuilder.tsx` (matching `SettingsModal.tsx`), full `role="tablist"` / `role="tab"` / `aria-selected` / `aria-controls` / `role="tabpanel"` and `ArrowLeft` / `ArrowRight` / `Home` / `End` navigation on main, Queue/History, and category tabs, `aria-label` on icon-only buttons, and high-contrast `:focus-visible` focus rings in `src/styles/index.css`.
  - Added unit tests in `tests/errorExplainer.test.ts` (`164/164` tests passing).
- **R10-C Workflow Productivity (`R10.5` Persistent Batch Queue & Recovery, `R10.6` Processing History & Export, and `F-009` FFplay Process Tracking):**
  - **Persistent Batch Queue & Safe Recovery (`R10.5`):** Added `'interrupted'` to `JobStatus` in `shared/types.ts` and atomic JSON queue persistence (`electron/queueStore.ts`, bounded to `200` entries with prototype-pollution stripping and schema validation). On startup, `JobQueueManager.loadPersistedJobs` hydrates jobs without auto-starting FFmpeg, recovering previously `running` jobs as `interrupted` (`"Interrupted when app closed; ready to retry"`).
  - Added `queue:resume`, `queue:retry` (re-queues `failed` / `cancelled` / `interrupted` jobs while preserving `-n` overwrite safety), and `queue:reorder` (reorders `queued` jobs without moving `running` or terminal jobs) across `electron/ffmpeg/runner.ts`, `electron/main.ts`, `electron/preload.ts`, and `electron/security/ipcValidator.ts`.
  - Updated `src/components/BatchQueue.tsx` and `src/App.tsx` with a recovered-session banner, explicit **Resume Queue** button, per-job **Retry** button, and **Move Up / Move Down** controls on `queued` jobs.
  - **Processing History & Report Export (`R10.6`):** Added `ProcessingHistoryEntry`, `HistoryExportFormat`, `HistoryExportResult`, and pure JSON/TXT/CSV formatters (`shared/historyReport.ts`), plus bounded atomic persistence (`electron/historyStore.ts`, up to `500` entries / `4 MiB`) and validated IPC (`history:list`, `history:remove`, `history:clear`, `history:export` via `dialog.showSaveDialog`).
  - Added a **Processing History** sub-tab in `src/components/BatchQueue.tsx` displaying terminal job outcomes, timestamps, codecs, duration, output size, target achieved status, error messages, **Export JSON / Export Text**, per-entry **Remove**, and **Clear History**.
  - **FFplay Process Tracking & Concurrency Limits (`F-009`):** Replaced detached `ffplay` spawning with `PreviewProcessManager` (`electron/ffmpeg/previewManager.ts`) enforcing a maximum of `2` concurrent previews, cleaning up on `exit`/`close`/`error`, and terminating tracked previews on `before-quit` and `will-quit`.
  - Added unit and integration test suites in `tests/queuePersistence.test.ts` and `tests/historyAndPreview.test.ts` (`155/155` tests passing).
- **R10-B Reusable Operations (`R10.3` Expanded Recipe Library & Capability Checks & `R10.4` Custom Saved Presets):**
  - **Expanded Recipe Library & Capability Checks:** Expanded `shared/recipes.ts` to `33` validated recipes across `8` workflow categories (`remux-trim`, `convert`, `compression`, `editing`, `audio`, `subtitles`, `social-web`, `utilities`) with `RECIPE_CATEGORIES`.
  - Added pure `checkRecipeCompatibility` in `shared/recipeCompatibility.ts` (re-exported from `shared/recipes.ts`) to detect missing encoders, hardware encoder availability, missing video/audio streams in `probeResult`, and container/codec incompatibilities, surfaced in `src/components/RecipeLibrary.tsx` with category filter tabs, compatibility badges (`Compatible`, `Warning`, `Incompatible`), tooltips/inline reasons, and Apply gating.
  - **Custom Saved Presets:** Added `CustomPreset`, `PresetBundle`, `SavePresetInput`, `PresetImportResult`, and `PresetExportResult` contracts in `shared/types.ts`, plus strict schema validation/sanitization (`shared/presets.ts`) stripping prototype-pollution keys and enforcing `OperationConfig` allowlists, numeric ranges, and payload/count bounds.
  - Added atomic temp-file-and-rename JSON persistence and bounded import/export in `electron/presets.ts`, exposed via narrow typed IPC channels (`presets:list`, `presets:save`, `presets:delete`, `presets:export`, `presets:import`) through `electron/main.ts`, `electron/preload.ts`, and `electron/security/ipcValidator.ts`.
  - Added Save as Preset modal in `src/components/OperationBuilder.tsx` and Custom Presets management (apply, inline rename/update, delete with confirmation, export JSON, and import JSON with validation summary) in `src/components/RecipeLibrary.tsx` and `src/App.tsx`.
  - Added unit and security regression tests in `tests/recipes.test.ts` and `tests/presets.test.ts` (`146/146` tests passing).
- **R10-A Media Intelligence (`R10.1` Advanced Media Inspector & `R10.2` Target-Size Compression Assistant):**
  - **Advanced Media Inspector:** Extended `electron/ffmpeg/prober.ts` and `shared/types.ts` with pixel format, bit depth, color primaries/transfer/space/range, confirmed vs. inferred HDR indicators, stream dispositions, chapters, sanitized container/stream tags, and provenance tracking (`measured` / `reported` / `estimated` / `inferred` / `unavailable`).
  - Added `shared/mediaReport.ts` (`formatMediaProbeJsonReport`, `formatMediaProbeTextReport`) and upgraded `src/components/MediaInspector.tsx` with stream selection, HDR badges, chapters/tags views, copyable info, and JSON/text report export.
  - **Target-Size Compression Assistant:** Added pure deterministic target-size bitrate calculation and feasibility checks in `shared/compression.ts` (MB/GB targets, retained/copied audio stream budgeting, container overhead allowance, and excessive compression warnings).
  - Added the `compress-target-size` recipe (`12` total starter recipes) in `shared/recipes.ts`, plus `av1_nvenc`, `av1_qsv`, and `av1_amf` encoder support.
  - Extended `electron/ffmpeg/commandBuilder.ts`, `electron/ffmpeg/runner.ts`, `electron/security/ipcValidator.ts`, `OperationBuilder.tsx`, `CommandPreview.tsx`, and `BatchQueue.tsx` for validated 1-pass and sequential 2-pass encoding (unique per-job temp passlog directory cleaned in `finally`), PowerShell/Bash 2-pass command previews, `-n` overwrite protection, and FFprobe target-achieved output verification.
  - Added unit and integration test suites in `tests/prober.test.ts`, `tests/compression.test.ts`, and `tests/twoPassAndTargetSize.test.ts` (`135/135` tests passing).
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
