# MediaForge Studio — Workflow Diagrams (`v0.5.0`)

Editable Mermaid workflow diagrams grounded in the `v0.5.0` codebase.

---

## 1. Media Import, Inspection & Operation Configuration

- **Represents:** File selection/drop, `ffprobe` metadata extraction, `mediaforge-media:` local preview + waveform/thumbnail extraction, visual timeline/crop/audio editing, and live command preview without auto-execution.
- **Source modules:** `src/App.tsx`, `src/components/MediaInspector.tsx`, `src/components/MediaPreviewPlayer.tsx`, `src/components/RecipeLibrary.tsx`, `src/components/OperationBuilder.tsx`, `src/components/CommandPreview.tsx`, `electron/ffmpeg/prober.ts`, `electron/ffmpeg/previewAssets.ts`, `electron/security/mediaProtocol.ts`, `shared/recipeCompatibility.ts`
- **Version:** `v0.3.0`
- **Status:** `Current`

```mermaid
sequenceDiagram
  actor User
  participant UI as Renderer (Preview / Builder)
  participant IPC as Preload + ipcValidator
  participant Proto as mediaProtocol + previewAssets
  participant Probe as prober.ts (ffprobe)
  participant Build as commandBuilder.ts

  User->>UI: Drop or select media file
  UI->>IPC: ffmpeg:probe(filePath)
  IPC->>Probe: execFile(ffprobe, -show_format -show_streams -show_chapters)
  Probe-->>UI: MediaProbeResult (streams, fps, dimensions, HDR, provenance)
  UI->>IPC: preview:register-media + preview:thumbnails + preview:waveform
  IPC->>Proto: Issue opaque token + extract JPEG strip & PCM peaks
  Proto-->>UI: mediaforge-media://local/<token> (HTTP 206 Range) + visual assets
  User->>UI: Adjust Trim In/Out, Crop/Rotate/Flip, Audio Track/Volume/Fade
  UI->>IPC: ffmpeg:build-command(config, shellSyntax)
  IPC->>Build: buildFfmpegCommand(config)
  Build-->>UI: PowerShell / Bash args + explanations + warnings (no FFmpeg execution)
```

---

## 2. Target-Size Compression & Two-Pass Encoding Lifecycle

- **Represents:** Deterministic target-size bitrate budgeting, 1-pass vs. sequential 2-pass execution, temp passlog cleanup, and output verification.
- **Source modules:** `shared/compression.ts`, `electron/ffmpeg/commandBuilder.ts`, `electron/ffmpeg/runner.ts`, `electron/ffmpeg/prober.ts`, `src/components/OperationBuilder.tsx`
- **Version:** `v0.3.0`
- **Status:** `Current`

```mermaid
flowchart TD
  Input["Source duration + Target Size (MB/GB) + Codec (H.264 / H.265 / AV1)"] --> Calc["shared/compression.ts (audio budget + container overhead)"]
  Calc --> Feasible{"Bitrate feasible?"}
  Feasible -->|Warn / Clamp| UIWarn["Show feasibility warning in OperationBuilder"]
  Feasible -->|Yes| Mode{"1-Pass or 2-Pass?"}
  Mode -->|1-Pass| Pass1Only["runner.ts: spawn single ffmpeg pass (-n)"]
  Mode -->|2-Pass| PassLog["Create unique os.tmpdir() passlog directory"]
  PassLog --> P1["Pass 1/2: -pass 1 -passlogfile ... (null muxer)"]
  P1 -->|exit 0| P2["Pass 2/2: -pass 2 -passlogfile ... (-n output)"]
  P2 --> Cleanup["finally: rm passlog dir recursively"]
  Pass1Only --> Verify["ffprobe output verification (size vs. targetAchieved)"]
  Cleanup --> Verify
```

---

## 3. Persistent Queue State Transitions, Cancellation & Interrupted-Job Recovery

- **Represents:** Multi-worker job lifecycle (`queued`, `running`, `completed`, `failed`, `cancelled`, `interrupted`), GPU session caps, atomic persistence without auto-execution on startup, and `SIGINT`/`SIGKILL` cancellation.
- **Source modules:** `shared/types.ts`, `electron/ffmpeg/runner.ts`, `electron/queueStore.ts`, `electron/settings.ts`, `src/components/BatchQueue.tsx`
- **Version:** `v0.5.0`
- **Status:** `Current`

```mermaid
stateDiagram-v2
  [*] --> queued: queue:enqueue
  queued --> running: Explicit Start / Resume (up to maxConcurrency 1..4, GPU cap 1..2)
  queued --> queued: queue:reorder (queued jobs only)
  running --> completed: Exit 0 + ffprobe verify (re-drain scheduler)
  running --> failed: Non-zero exit / validation error
  running --> cancelled: cancelJob(jobId) (SIGINT + SIGKILL fallback + partial cleanup)
  running --> interrupted: shutdownAll() concurrent termination / startup recovery
  failed --> queued: queue:retry (re-validates output & -n)
  cancelled --> queued: queue:retry
  interrupted --> queued: queue:retry
```

---

## 4. Preset Import/Export, Processing History & Output Verification

- **Represents:** Custom preset JSON bundle validation/persistence and terminal job recording into exportable Processing History.
- **Source modules:** `shared/presets.ts`, `electron/presets.ts`, `shared/historyReport.ts`, `electron/historyStore.ts`, `src/components/RecipeLibrary.tsx`, `src/components/BatchQueue.tsx`
- **Version:** `v0.3.0`
- **Status:** `Current`

```mermaid
flowchart LR
  subgraph Presets["Custom Presets (presets.json)"]
    Save["OperationBuilder Save Preset"] --> ValPreset["shared/presets.ts (strip __proto__, allowlist fields)"]
    ValPreset --> StorePreset["electron/presets.ts (atomic temp-file rename, max 500)"]
    ImportBundle["presets:import JSON"] --> ValPreset
    StorePreset --> ExportBundle["presets:export JSON bundle"]
  end

  subgraph History["Processing History (history.json)"]
    Terminal["Job reaches completed / failed / cancelled / interrupted"] --> Record["historyStore.ts (atomic write, max 500 / 4 MiB)"]
    Record --> View["BatchQueue Processing History tab + ErrorExplanationCard"]
    View --> ExportHist["history:export (JSON / TXT / CSV via shared/historyReport.ts)"]
  end
```

---

## 5. Hardware Benchmarking & Media Quality Analysis (`v0.4.0`)

- **Represents:** Synthetic `lavfi` encoder benchmarking and reference-vs-distorted SSIM/PSNR/VMAF quality comparison with resolution/SAR normalization.
- **Source modules:** `electron/ffmpeg/detector.ts`, `electron/ffmpeg/qualityAnalyzer.ts`, `electron/security/ipcValidator.ts`, `src/components/SettingsModal.tsx`, `src/components/QualityModal.tsx`
- **Version:** `v0.5.0`
- **Status:** `Current`

```mermaid
flowchart LR
  BenchUI["SettingsModal: Run Benchmark"] -->|ffmpeg:benchmark-encoders| BenchVal["ipcValidator (BENCHMARKABLE_VIDEO_ENCODERS)"]
  BenchVal --> Synth["detector.ts: execFile(ffmpeg, -f lavfi testsrc2 -f null -)"]
  Synth --> BenchOut["EncoderBenchmarkResult { usable, fps, speedFactor, errorReason }"]

  QualUI["QualityModal: Analyze Quality"] -->|ffmpeg:analyze-quality| QualVal["ipcValidator (validateLocalInputFile on both paths)"]
  QualVal --> Norm["qualityAnalyzer.ts: scale2ref=flags=bicubic + setsar=1 + ssim/psnr/libvmaf"]
  Norm -->|spawn(..., -nostats, 10m timeout)| QualOut["QualityAnalysisResult { ssimAll, psnrAvg, vmafMean, warnings }"]
```

---

## 6. Node-Based Visual Workflows & Watch Folders (`v0.5.0`)

- **Represents:** DAG workflow validation/compilation and loop-safe, stability-debounced watch-folder job enqueueing.
- **Source modules:** `shared/workflows.ts`, `electron/store/workflowStore.ts`, `electron/store/watchStore.ts`, `electron/ffmpeg/watchManager.ts`, `electron/security/pathSafety.ts`, `src/components/WorkflowEditor.tsx`, `src/components/WatchFoldersPanel.tsx`
- **Version:** `v0.5.0`
- **Status:** `Current`

```mermaid
flowchart LR
  Editor["WorkflowEditor (SVG DAG)"] -->|validateWorkflowGraph + compileWorkflowToConfig| Builder["commandBuilder.ts (-n default)"]
  WatchUI["WatchFoldersPanel"] -->|validateWatchFolderPaths (refuse outputDir inside watchDir)| WatchMgr["WatchFolderManager (fs.watch + stabilityMs debounce)"]
  WatchMgr -->|compileWorkflowToConfig + dedup ledger| Queue["JobQueueManager (autoStart: false default)"]
```
