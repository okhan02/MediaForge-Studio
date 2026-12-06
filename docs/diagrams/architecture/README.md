# MediaForge Studio — Architecture Diagrams (`v0.4.0`)

Editable Mermaid architecture diagrams grounded in the `v0.4.0` codebase.

---

## 1. Overall System Architecture & Electron Trust Boundaries

- **Represents:** Process isolation, preload bridge, `mediaforge-media:` local preview protocol, runtime IPC validation, and main-process service boundaries.
- **Source modules:** `src/App.tsx`, `src/components/*.tsx`, `electron/preload.ts`, `electron/security/ipcValidator.ts`, `electron/security/mediaProtocol.ts`, `electron/main.ts`, `electron/settings.ts`, `electron/presets.ts`, `electron/queueStore.ts`, `electron/historyStore.ts`, `electron/ffmpeg/*.ts`
- **Version:** `v0.4.0`
- **Status:** `Current`

```mermaid
flowchart TB
  subgraph Renderer["Sandboxed Renderer (contextIsolation: true, nodeIntegration: false, sandbox: true)"]
    UI["React UI (src/App.tsx, MediaPreviewPlayer, OperationBuilder, QualityModal)"]
    SharedUI["Shared Pure Logic (recipes, compatibility, compression, errorExplainer)"]
    UI --> SharedUI
  end

  subgraph Preload["Preload Bridge (electron/preload.ts)"]
    Bridge["contextBridge.exposeInMainWorld('mediaforge', api)"]
    Events["Typed Listeners: queue:updated, queue:job-progress, queue:job-log"]
  end

  subgraph Security["Main-Process Security Gate (electron/security/)"]
    IPCVal["ipcValidator.ts (registerSecureHandler + assertAuthorizedSender)"]
    PathSafe["pathSafety.ts (canonicalizePath, reserved-name & traversal checks)"]
    MediaProto["mediaProtocol.ts (MediaTokenRegistry + HTTP 206 Range streaming)"]
    NavGuard["main.ts (CSP + media-src mediaforge-media:, will-navigate, window.open deny)"]
  end

  subgraph MainServices["Main-Process Services & Persistence"]
    Settings["settings.ts (settings.json, maxConcurrency 1..4, maxHardwareConcurrency 1..2)"]
    Presets["presets.ts (presets.json, atomic write)"]
    QueueStore["queueStore.ts (queue.json, max 200 jobs)"]
    HistoryStore["history.ts (history.json, max 500 entries / 4 MiB)"]
    FFEngine["electron/ffmpeg/* (detector, prober, commandBuilder, qualityAnalyzer, runner, previewManager, previewAssets)"]
  end

  UI -->|window.mediaforge.*| Bridge
  Bridge -->|ipcRenderer.invoke| IPCVal
  IPCVal --> PathSafe
  PathSafe --> MainServices
  UI -->|mediaforge-media://local/token| MediaProto
  FFEngine -->|push events| Events
  Events --> UI
```

---

## 2. FFmpeg & FFprobe Integration, Explicit Execution & Path Safety

- **Represents:** Pure command construction (visual transform & audio filters), synthetic encoder benchmarking, quality analysis (`scale2ref`/`setsar=1`), `-n` overwrite protection, and `shell: false` multi-worker spawning.
- **Source modules:** `electron/ffmpeg/commandBuilder.ts`, `electron/ffmpeg/detector.ts`, `electron/ffmpeg/prober.ts`, `electron/ffmpeg/qualityAnalyzer.ts`, `electron/ffmpeg/runner.ts`, `electron/ffmpeg/previewManager.ts`, `electron/ffmpeg/previewAssets.ts`, `electron/security/pathSafety.ts`, `shared/errorExplainer.ts`
- **Version:** `v0.4.0`
- **Status:** `Current`

```mermaid
flowchart LR
  Config["OperationConfig (Trim, Crop/Rotate/Flip, Audio Volume/Fade)"] --> Validate["ipcValidator + pathSafety.canonicalizePath"]
  Validate --> OutputCheck["assertValidOutputTarget (-n default, _1/_2 suffixing)"]
  OutputCheck --> Builder["commandBuilder.ts (transpose/flip -> crop -> scale -> setpts -> subtitles; volume/afade)"]
  Builder -->|Preview only| Preview["CommandPreview (PowerShell / Bash + flag explanations)"]
  Builder -->|Explicit Start / Resume| Scheduler["runner.ts JobQueueManager (maxConcurrency 1..4, maxHardwareConcurrency 1..2)"]
  Scheduler -->|spawn(..., shell: false, windowsHide: true)| FFmpeg["Local ffmpeg (-progress pipe:1)"]
  FFmpeg -->|exit 0| ProbeVerify["prober.ts (ffprobe output & target size verification)"]
  FFmpeg -->|non-zero exit| Explainer["shared/errorExplainer.ts (offline diagnostics)"]
  Validate -->|Benchmark / Quality| Diag["detector.ts (testsrc2 -f null -) & qualityAnalyzer.ts (scale2ref/setsar=1 + ssim/psnr/libvmaf)"]
```

---

## 3. GitHub CI/CD, Release Artifacts & Website Deployment

- **Represents:** Automated CI checks, Windows packaging + SBOM/checksum generation, and GitHub Pages website deployment.
- **Source modules:** `.github/workflows/ci.yml`, `.github/workflows/website.yml`, `package.json`, `scripts/build-electron.mjs`, `scripts/check-docs.mjs`, `scripts/release-artifacts.mjs`, `website/scripts/*`
- **Version:** `v0.4.0`
- **Status:** `Current`

```mermaid
flowchart LR
  Push["Push / PR to main"] --> CI[".github/workflows/ci.yml (ubuntu-latest & windows-latest)"]
  CI --> Audit["npm audit --omit=dev"]
  Audit --> Checks["npm run typecheck & npm test & npm run build & npm run check:docs"]

  ReleasePrep["Local / Maintainer Release Build"] --> Pkg["npm run package:win (NSIS + Portable .exe)"]
  Pkg --> Artifacts["npm run release:artifacts"]
  Artifacts --> Out["SHA256SUMS.txt + sbom.cdx.json (includes electron)"]
  Out --> GHRelease["GitHub Release (e.g. v0.2.0)"]

  Push --> WebWF[".github/workflows/website.yml"]
  WebWF --> WebChecks["website: check:releases, check:docs, check:demos"]
  WebChecks --> AstroBuild["astro build (sync-releases + sync-docs) -> check:a11y"]
  AstroBuild --> Pages["GitHub Pages (okhan02.github.io/MediaForge-Studio/)"]
```
