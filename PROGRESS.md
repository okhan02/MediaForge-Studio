# MediaForge Studio — Progress and Handover

> Living project record. Update from current evidence. Historical entries are not current verification. Use `PASS`, `FAIL`, `NOT RUN`, `UNVERIFIED`, or `BLOCKED`; include dates, exact commands, and evidence where available.

## Current snapshot

| Field | Value |
|---|---|
| Last updated (local date/time and timezone) | 2027-01-02 04:17 (UTC+05:00) |
| Current version / release | Published baseline `v0.6.0` (PR #43 merged, tag `v0.6.0` -> `d66fb44`, `package.json` still `0.6.0`); next release target `v0.7.0` (`R17` Usability & Reliability) |
| Current branch and commit | `feat/r17b-beginner-friendly-terminology` at base `6955453` (`695545350005562eb4e54ff69d1b6f458545d58f`, PR #50 merged) |
| Working tree | Prepared for owner-authorized local commit of the exact 13 approved `R17-B` files (`PROGRESS.md`, `src/App.tsx`, `src/components/CommandPreview.tsx`, `src/components/KnowledgeCenter.tsx`, `src/components/MediaInspector.tsx`, `src/components/MediaPreviewPlayer.tsx`, `src/components/OperationBuilder.tsx`, `src/components/QualityModal.tsx`, `src/components/SettingsModal.tsx`, `src/styles/index.css`, `shared/glossary.ts`, `src/components/GlossaryHelp.tsx`, `tests/glossary.test.ts`); deliberate local `AGENTS.md` edit strictly excluded and preserved untouched |
| Upstream remote and sync state | `origin` (`https://github.com/okhan02/MediaForge-Studio.git`); local and remote `main` synchronized at `695545350005562eb4e54ff69d1b6f458545d58f` (PR #50 merged; tag `v0.6.0` remains latest published release) |
| Latest CI state | Post-merge `main` `CI` (`53203160345`: Ubuntu + Windows) and `Deploy Website` (`53203160454`, reported Node.js `v22.24.0`) both **SUCCESS** |
| Active milestone | `R17-B` — Beginner-Friendly Terminology, Offline Glossary & Progressive Disclosure (approved for local commit; remote integration not authorized) |
| Overall status | **OWNER APPROVALS GRANTED — AUTHORIZED FOR LOCAL COMMIT** — ChatGPT issued final independent `R17-B` technical `PASS` verifying `B-F01`–`B-F04`. Owner explicitly approved `META-01` standalone root `lint`: `N/A` exclusively for `R17-B`, accepted `125%`/`150%` Windows DPI verification as a documented limitation, and authorized one local commit of the 13 approved files excluding `AGENTS.md`. Push, PR, merge, tag, release, and `R17-C` remain prohibited |
| Next owner decision | Review the local commit handback and authorize remote integration (push / PR) when ready |

## Owner and agent responsibilities

- **Owner:** supplies ideas, chooses product direction, and approves public, destructive, security-sensitive, or account-level actions as described in [AGENTS.md](AGENTS.md).
- **Agent:** plans and implements approved scope; handles code, tests, Git/GitHub preparation, CI, documentation, packaging, release preparation, security upkeep, progress records, and beginner-friendly handover within available permissions.

## Milestones

| ID | Goal | Status | Evidence / date | Remaining work |
|---|---|---|---|---|
| Stage 0–1 | Toolkit copy verification & technical specification (`SPEC.md`) | HISTORICAL / UNVERIFIED | Prior log (2026-12-04 04:28) reported `40` files matched reference toolkit, toolchain verified, and 8 spec gaps resolved | Re-verify `toolkit/` integrity in R7 |
| R1 (M1) | Project initialization, Vite 6 + esbuild + Vitest + packaging scaffold | HISTORICAL / UNVERIFIED | Prior log (2026-12-04 05:01) reported `npm install`, `typecheck`, `build`, `package` exit `0` | Re-verify current checkout in R7 |
| R2 (M2) | Electron main process, preload IPC bridge & FFmpeg engine | HISTORICAL / UNVERIFIED | Prior log (2026-12-04 05:01) reported Gate 1 & Gate 2 PASS (`-n` overwrite refusal, collision protection, `contextIsolation`/`sandbox`) | Audit current code & re-verify in R7 |
| R3 (M3) | Dark-mode desktop React UI | HISTORICAL / UNVERIFIED | Prior log (2026-12-04 05:01) reported `npm run test:e2e` exit `0` (6 assertions, 6 DOM checks) and Gate 2 PASS | Re-verify E2E & UI in R7 |
| R4 (M4) | Open-source repo files, unit tests & walkthrough | HISTORICAL / UNVERIFIED | Prior log (2026-12-04 05:01) reported Gate 1 `7/7` PASS (`43/43` unit tests) and Gate 2 PASS | Re-verify tests & docs in R7 |
| R5 | GitHub repository creation, Windows `.exe` packaging & `v0.1.0` release | VERIFIED REMOTELY (artifacts unverified locally) | GitHub repo `okhan02/MediaForge-Studio` & Release `v0.1.0` verified via `gh` on 2026-12-05; prior log reported `npm run package:win` exit `0` | Verify local packaging & release checksums in R7 |
| R6 | Repository health improvements, community files & branding banner | VERIFIED COMMITTED; CI FAILING ON UBUNTU | Commits `a8a89a2`, `56b2794`, `f269e47` pushed to `origin/main`; CI run `47247755113` passed on Windows, failed on Ubuntu | Fix Ubuntu unit test failure in R7 |
| Governance | Permanent `AGENTS.md`, `PROGRESS.md` migration, `ROADMAP.md`, `CHANGELOG.md`, agent pointers | DONE (2026-12-05) | Committed (`62521e9`) and pushed to `origin/main` | Complete |
| R7 | Post-release verification and stabilization | DONE (2026-12-05) | `typecheck`, `test` (`46/46`), `build`, `test:e2e`, `npm audit --omit=dev`, FFmpeg scenarios, security audit, CI run `47417538486` (`ubuntu-latest` + `windows-latest`), and `main` branch protection all PASS | Complete |
| R8 | `v0.2.0` Phase A: Security hardening & regression testing | DONE (2026-12-05) | Merged via PR #1 (`cedfa02`), CI `47429082565` PASS on Ubuntu & Windows, `118/118` tests | Complete |
| R9 | `v0.2.0` Phase B: Dependency security, CI maintenance & release reliability | DONE (2026-12-05) | Merged via PR #2 (`a0ee3e1`); upgraded `electron` 45.6.1, `electron-builder` 26.18.0, `vitest` 5.1.2; added `.github/dependabot.yml`, CI `npm audit --omit=dev`, `scripts/release-artifacts.mjs` (`SHA256SUMS.txt` + `sbom.cdx.json`); `package:win`, `test:e2e`, and `118/118` tests PASS | Complete |
| R10-A | `v0.2.0` Phase C-A: Media intelligence (`R10.1` Advanced Media Inspector, `R10.2` Target-Size Compression Assistant) | DONE (2026-12-05) | Merged via PR #9 into `main` (`c7cf16c`); `135/135` tests, `test:e2e`, real-FFmpeg 1-pass/2-pass compression PASS | Complete |
| R10-B | `v0.2.0` Phase C-B: Reusable operations (`R10.3` 33 categorized recipes & capability checks, `R10.4` custom saved presets with validated import/export) | DONE (2026-12-06) | Merged via PR #10 into `main` (`564a45d`); `146/146` tests, `test:e2e` PASS | Complete |
| R10-C | `v0.2.0` Phase C-C: Workflow productivity (`R10.5` persistent batch queue, interrupted-job recovery, retry/reorder, explicit resume; `R10.6` processing history & export; `F-009` FFplay tracking & concurrency limits) | DONE (2026-12-06) | Merged via PR #11 into `main` (`6e3dd5f`); `155/155` tests, `test:e2e` PASS | Complete |
| R10-D | `v0.2.0` Phase C-D: Usability and polish (`R10.7` offline FFmpeg error explanations; `R10.8` searchable recipes, keyboard navigation & accessibility) | DONE (2026-12-06) | Merged via PR #13 into `main` (`bb0709e`); `164/164` tests, `test:e2e` PASS | Complete |
| R11 | `v0.2.0` Phase D: Integration, verification & release preparation | DONE (2026-12-05) | Merged via PR #14 (`16b88c5`); tag `v0.2.0` (`ab5f189`) and GitHub Release `v0.2.0` published (`2026-12-05T22:34:06Z`) | Complete |
| W1–W7 | Official Astro + Starlight website, interactive demos & GitHub Pages launch | DONE (2026-12-06) | Merged via PR #12 (`8a6f8cb`); `CI` & `Deploy Website` PASS; live at `https://okhan02.github.io/MediaForge-Studio/` (`HTTP 200`) | Sync website copy/data for `v0.2.0` in R12-D |
| R12-A | Post-`v0.2.0` release-artifact, SBOM (`electron`), & `SECURITY.md` stabilization | DONE LOCALLY (2026-12-06) | Committed on `fix/r12a-post-release-stabilization` (`c23978e`); `typecheck`, `167/167` tests, `build`, `test:e2e` PASS | Merge via PR with owner approval |
| R12-B | Repository & documentation overhaul (`README.md`, `AGENTS.md`, `ROADMAP.md`, `PROGRESS.md`, `scripts/check-docs.mjs`) | DONE LOCALLY (2026-12-06) | Committed on `docs/r12b-repository-overhaul` (`f9ab935`); verified by `@app-auditor` (`typecheck`, `167/167` tests, `build`, `check:docs` PASS) | Merge via PR with owner approval |
| R12-C | Visual documentation (`v0.2.0` screenshots, demo GIF, Mermaid architecture/workflow diagrams) & `OperationBuilder` `savePreset` fix | DONE LOCALLY (2026-12-06) | Committed on `docs/r12c-visual-documentation` (`5dad3f4`, `167cf8e`, `f5afefd`); `168/168` tests, `typecheck`, `build`, `test:e2e`, `check:docs` PASS | Merge via PR with owner approval |
| R12-D | Website `v0.2.0` synchronization, News & Updates page, visual assets, & `R13` (`v0.3.0`) design specification | DONE (2026-12-06) | Merged via PR #15 (`d7b36c7`); `CI` & `Deploy Website` PASS; live at `https://okhan02.github.io/MediaForge-Studio/` | Complete |
| R13-A | `v0.3.0` Integrated Media Preview Foundation (`mediaforge-media:` range protocol + `MediaPreviewPlayer`) | DONE LOCALLY (2026-12-06) | Committed on `feat/r13a-media-preview` (`79dbb1f`, `558155b`); `179/179` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r13e-release-prep` |
| R13-B | `v0.3.0` Visual Timeline & Trimming (In/Out markers, frame stepping, keyframe-copy warning, trim-aware compression) | DONE LOCALLY (2026-12-06) | Committed on `feat/r13b-visual-timeline` (`2436c30`); `185/185` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r13e-release-prep` |
| R13-C | `v0.3.0` Visual Crop & Transformation (crop overlay, rotate/flip, coordinate mapping, `vfFilters` ordering) | DONE LOCALLY (2026-12-06) | Committed on `feat/r13c-visual-crop` (`4bd4651`); `193/193` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r13e-release-prep` |
| R13-D | `v0.3.0` Audio & Editing Enhancements (`streamIndex`, `volume`, `afade`, `previewAssets.ts` waveform & thumbnails) | DONE LOCALLY (2026-12-06) | Committed on `feat/r13d-audio-enhancements` (`a07bb34`); `198/198` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r13e-release-prep` |
| R13-E | `v0.3.0` Docs, diagrams, website prep, version bump & release packaging | DONE (2026-12-06) | Merged via PR #16 (`2797038`); tag `v0.3.0` & GitHub Release published (`2026-12-06T04:57:05Z`); `Deploy Website` (`47610772974`) PASS; post-release sync merged via PR #17 (`32ba51a`) | Complete |
| R14-A | `v0.4.0` Hardware Probe & Synthetic Benchmarking (`detector.ts`, `SettingsModal.tsx`) | DONE LOCALLY (2026-12-06) | Committed on `feat/r14a-hardware-benchmark` (`f0d4bba`); `203/203` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r14d-release-prep` |
| R14-B | `v0.4.0` Media Quality Analysis (`qualityAnalyzer.ts` SSIM/PSNR/VMAF + `scale2ref`/`setsar=1` + `QualityModal`) | DONE LOCALLY (2026-12-06) | Committed on `feat/r14b-quality-analysis` (`25a840b`) + fix (`693543b`); `213/213` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r14d-release-prep` |
| R14-C | `v0.4.0` Controlled Parallel Encoding (`JobQueueManager` `1..4` CPU / `1..2` GPU, multi-worker shutdown) | DONE LOCALLY (2026-12-06) | Committed on `feat/r14c-parallel-encoding` (`be948da`); `211/211` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r14d-release-prep` |
| R14-D | `v0.4.0` Docs, diagrams, website prep, version bump & release packaging | DONE (2026-12-06) | Merged via PR #19 (`3cfe8c2`); tag `v0.4.0` & GitHub Release published (`2026-12-06T15:58:49Z`); `CI` (`47668841111`) & `Deploy Website` (`47670184693`) PASS; post-release sync merged via PR #20 (`c18d6d1`) | Complete |
| R15-A | `v0.5.0` Workflow Graph Model & Compiler (`shared/workflows.ts`, `ipcValidator.ts`) | DONE LOCALLY (2026-12-07) | Committed on `feat/r15a-workflow-engine` (`7f77f20`); `218/218` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r15e-release-prep` |
| R15-B/C | `v0.5.0` Visual Workflow Editor UI & Atomic Store (`WorkflowEditor.tsx`, `workflowStore.ts`) | DONE LOCALLY (2026-12-07) | Committed on `feat/r15b-workflow-editor` (`5da79b7`); `224/224` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r15e-release-prep` |
| R15-D | `v0.5.0` Watch Folders (`WatchFolderManager`, `validateWatchFolderPaths`, `watchStore.ts`, UI) | DONE LOCALLY (2026-12-07) | Committed on `feat/r15d-watch-folders` (`6181f30`); `228/228` tests, `typecheck`, `build`, `test:e2e` PASS | Included in `feat/r15e-release-prep` |
| R15-E | `v0.5.0` Docs, diagrams, website prep, version bump & release packaging | DONE (2026-12-07) | Merged via PR #29 (`c815948`); tag `v0.5.0` & GitHub Release published (`2026-12-07T11:55:51Z`); `CI` (`47812586095`) & `Deploy Website` (`47814922536`) PASS | Complete |
| U1–U5 | UI/UX Polish, Minecraft Night/Day pixel UI (`[data-theme="dark"]` & `[data-theme="light"]`), & Day/Night toggle | DONE LOCALLY (2026-12-08) | `U1–U5` visual editing workspace, `WorkflowEditor` bypass/collapse/inline `+` insert (`ipcValidator` + `compileWorkflowToConfig`), compact `BatchQueue` cards & 3-column `QuickStartStrip`, `0px` radius `2px` pixel bevels, CSP-safe typography, `mediaforge-theme` `localStorage` toggle (`aria-pressed`), `typecheck`, `234/234` unit tests, `build`, `test:e2e`, `check:docs`, and `git diff --check` all PASS | Included in `release/v0.5.1` |
| `v0.5.1` | `v0.5.1` version bump, `U1–U5`, Minecraft Night/Day UI, visual docs & GitHub Release | DONE (2026-12-08) | Merged via PR #32 (`e4ea8db`); tag `v0.5.1` & GitHub Release published with 4 verified assets (`SHA256SUMS.txt` + `sbom.cdx.json`); website synced & deployed via PR #33 (`1219898`), PR #34 (`a08dc0e`), and `Deploy Website` (`47954642665`) | Complete |
| R16-A/B (`v0.6.0`) | Offline Toolkit Knowledge Center (`shared/knowledge.ts`, `toolkitIndex.ts`, `SafeMarkdownView.tsx`, `KnowledgeCenter.tsx`, IPC, contextual help) | DONE (2026-12-30) | Merged via PR #43 (`d66fb44`); tag `v0.6.0` & GitHub Release published with 4 verified assets (`MediaForge.Studio.Setup.0.6.0.exe`, `MediaForge.Studio.0.6.0.exe`, `SHA256SUMS.txt`, `sbom.cdx.json`) | Complete |
| R16-C/D | Optional AI backend & credential security + Settings/Assistant UI | DEFERRED (2026-12-30) | Saved verbatim `R16-C` plan in `docs/design/r16c-v0.6.0-implementation-plan.md` | Retained together without release assignment |
| R17-A (`v0.7.0`) | Usability & Reliability — Functional reliability (`A1`–`A9`: control audit, shared clipboard utility, UI consistency, WCAG AA Day/Night contrast, responsive `1024x680`–`1920x1080` @ `100–150%`, Toolchain Status detected vs. benchmarked, infinite PSNR, Settings Cancel isolation, feedback/error states) | DONE / MERGED (2027-01-01) | Merged via PR `#49` (`52a5be21aff47cccded523454c0a0b7a76df091c`, `2027-01-01T18:21:38Z`); post-merge `CI` (`53179814923`: Ubuntu `29s` + Windows `1m7s`) and `Deploy Website` (`53179814971`) both **SUCCESS**. Feature branch retained. | Complete |
| Website Security Maintenance | Focused `website/` build dependency remediation (`@astrojs/starlight` `0.43.4`, `astro` `7.5.8`, `sharp` `0.35.6`; root deps untouched) | DONE / MERGED (2027-01-01) | Merged via PR `#50` (`695545350005562eb4e54ff69d1b6f458545d58f`, `2027-01-01T21:35:13Z`); post-merge `CI` (`53203160345`: Ubuntu + Windows) & `Deploy Website` (`53203160454`) both **SUCCESS**; live routes returned HTTP 200. AGY reported 19 website alerts fixed, 9 remaining (2 High, 7 Moderate; temporarily accepted for `R17-E` / pre-`v0.7.0` reassessment) | Reassess remaining transitive `domutils`/`css-what` advisories in `R17-E` before `v0.7.0` |
| R17-B (`v0.7.0`) | Beginner-friendly terminology (`B1`), offline glossary in Knowledge Center (`B2`), and lightweight progressive disclosure (`B3`) | APPROVED FOR LOCAL COMMIT (2027-01-02) | ChatGPT issued technical `PASS` verifying `B-F01`–`B-F04`; owner approved `META-01` standalone root `lint`: `N/A` exclusively for `R17-B`, retained `125%`/`150%` Windows DPI as a documented limitation, and authorized one local commit of the exact 13 approved files (excluding `AGENTS.md`) | Create single local commit and stop for remote-integration authorization |
| R17-C..E (`v0.7.0`) | Preview & Builder refinement (`R17-C`), Workflow & Watch Folder refinements (`R17-D`), 11-area audit & `v0.7.0` release (`R17-E`) | PLANNED (2027-01-01) | Approved in `docs/design/r17-v0.7.0-specification.md` & `ROADMAP.md` | Execute sequentially after `R17-B` |

## Historical milestones detail (preserved from prior `PROGRESS.md`)

<details>
<summary>Historical R1–R6 records (2026-12-04) — unverified against current runtime until R7 completes</summary>

- **Stage 0–1 (2026-12-04 04:28):** Copied 40 files into `toolkit/` with exact match (`0` diffs). Toolchain reported: Node `v26.13.0`, npm `12.2.2`, Git `2.55.0`, FFmpeg/FFprobe/FFplay `9.0.2`. Decided on `"type": "module"`, Vite 6, esbuild (`scripts/build-electron.mjs` -> `dist-electron/*.cjs`), Vitest, and dependency-free synthetic E2E verification (`tests/e2e-synthetic.mjs`).
- **R1 / M1 (2026-12-04 05:01):** Initialized `package.json`, TypeScript configs, Vite/Vitest configs, `scripts/build-electron.mjs`, `index.html`, `src/env.d.ts`. Reported `npm install`, `typecheck`, `build`, and `package` (`release/win-unpacked/MediaForge Studio.exe`) passing.
- **R2 / M2 (2026-12-04 05:01):** Implemented `shared/types.ts`, `shared/recipes.ts`, `electron/settings.ts`, `electron/main.ts`, `electron/preload.ts`, and `electron/ffmpeg/{detector,prober,commandBuilder,runner}.ts`. Reported Gate 1 & Gate 2 PASS for `-n` overwrite refusal (`OUTPUT_EXISTS_NO_OVERWRITE`), batch collision protection, `soft-subtitles` `mapAllStreams: true`, two-level `subtitles=` escaping, cancellation cleanup, and `contextIsolation: true` / `sandbox: true`.
- **R3 / M3 (2026-12-04 05:01):** Implemented dark-mode React UI (`src/main.tsx`, `src/App.tsx`, `src/styles/index.css`, and `src/components/{MediaInspector,RecipeLibrary,OperationBuilder,CommandPreview,BatchQueue,SettingsModal}.tsx`). Reported `npm run test:e2e` passing (6 assertions, 6 DOM checks) and `.global-drop-overlay` fix.
- **R4 / M4 (2026-12-04 05:01):** Added `README.md`, `CONTRIBUTING.md`, `LICENSE` (Apache 2.0), `.gitignore`, `.github/workflows/ci.yml`, issue templates, and tests (`commandBuilder.test.ts`, `runner.test.ts`, `recipes.test.ts`, `e2e-synthetic.mjs`). Reported Gate 1 `7/7` PASS (`43/43` unit tests).
- **R5 (2026-12-04 06:06):** Created public GitHub repo `okhan02/MediaForge-Studio`, added `package:win` (`nsis` + `portable`), committed `e65dd0d`, and published `v0.1.0` GitHub Release with Windows `.exe` binaries (excluded from Git via `.gitignore`).
- **R6 (2026-12-04 06:53):** Added `.github/PULL_REQUEST_TEMPLATE.md`, `windows-latest` to CI matrix, `repository`/`homepage`/`bugs` metadata in `package.json`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, and `.github/assets/banner.jpg` in `README.md`.

</details>

## Current baseline checks

| Area | Exact command / method | Result | Date | Evidence / limitations |
|---|---|---|---|---|
| Git working tree and branch | `git status -sb; git log -n 5 --oneline` | PASS | 2026-12-06 | `main` at `bb0709e` (PR #13 R10-D merged); working on `feat/r11-release-v0.2.0` (`1ce6d0d`); untracked `MediaForge-Studio-report.md` preserved |
| Remote, tags, commit synchronization | `git remote -v; git log -n 5 --oneline` | PASS | 2026-12-06 | `origin` is `https://github.com/okhan02/MediaForge-Studio.git`; `bb0709e` merged on `main` |
| Type checking | `npm run typecheck` | PASS | 2026-12-06 | Exit 0 (`tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.node.json --noEmit`) |
| Unit tests | `npm test` | PASS (164/164) | 2026-12-06 | Exit 0 (`13` files, `164/164` tests in `1.21s` on Vitest 5.1.2) |
| E2E / UI checks | `npm run test:e2e` | PASS | 2026-12-06 | Exit 0; all assertions & DOM checks true (`ffmpeg 9.0.2`, `encoders: 18`, `verified: true`, `outputSizeBytes: 71280`) |
| Production build | `npm run build` | PASS | 2026-12-06 | Exit 0 (`dist/` + `dist-electron/preload.cjs` 3.5kb + `dist-electron/main.cjs` 229.2kb) |
| Windows packaging and launch | `npm run package:win` + `npm run release:artifacts` | PASS (R11 RC) | 2026-12-06 | Exit 0 (`electron-builder` 26.18.0 + `electron` 45.6.1, x64, unsigned local build): `release/win-unpacked/MediaForge Studio.exe` (`250,807,296` B), `release/MediaForge Studio Setup 0.2.0.exe` (`124,211,138` B, `.blockmap` `131,254` B), `release/MediaForge Studio 0.2.0.exe` (`112,272,208` B), `release/sbom.cdx.json` (`3,263` B, `sbomComponents: 6`), `release/SHA256SUMS.txt` (`388` B; note: `release/` also held prior `0.1.0` `.exe`s) |
| CI and release status | `gh run list`, PR #1 (`cedfa02`), PR #2 (`a0ee3e1`), PR #9 (R10-A), PR #10 (R10-B), PR #11 (R10-C), PR #13 (R10-D), Dependabot PRs #3–#8 | PASS (`main`) | 2026-12-06 | Release `v0.1.0` published; R8 (`cedfa02`), R9 (`a0ee3e1`), R10-A (PR #9), R10-B (PR #10 `564a45d`), R10-C (PR #11 `6e3dd5f`), R10-D (PR #13 `bb0709e`), and Dependabot PRs #3, #4, #6, #7 merged into `main`; Dependabot PRs #5 (`typescript` 5.9.3->7.0.2) & #8 (`@vitejs/plugin-react` 4.7.0->6.3.0) FAIL |
| Electron boundary and typed IPC review | Code audit of `shared/errorExplainer.ts`, `src/{App,styles/index.css}`, `src/components/{BatchQueue,RecipeLibrary,OperationBuilder}.tsx` | PASS (R10-D) | 2026-12-06 | `sanitizeErrorSummary` strips stack traces (`at ... (` / `at file://`) & caps at 200 chars; no `dangerouslySetInnerHTML`/`innerHTML`/`eval(`/ `shell: true`; ARIA `tablist`/`tab`/`tabpanel`/`dialog` roles, keyboard shortcuts (`Ctrl+1..4`, `/`, `Escape`, `ArrowLeft`/`ArrowRight`), & `:focus-visible` outlines verified |
| FFmpeg behavior and overwrite protection | Code audit of `commandBuilder.ts`, `runner.ts`, `prober.ts`, `detector.ts`, `pathSafety.ts` | PASS (R10-A) | 2026-12-05 | `-n` default, `shell: false`, canonical path/collision checks, `os.tmpdir()` per-job passlog dir cleaned in `finally`, `SIGKILL` fallback |
| Real-media scenarios | Synthetic FFmpeg/FFprobe 9.0.2 scenarios | PASS (R10-A) | 2026-12-05 | 4s `640x360` H.264/AAC (`634443` B): 1-pass (`libx264`, 0.5 MB target -> `485052` B, `targetAchieved: true`), 2-pass (`libx264`, 0.4 MB target -> `392715` B, `targetAchieved: true`, `passLogClean: true`), `-n` overwrite refused & sentinel preserved |
| Dependency/security review | `npm audit` / `npm audit --omit=dev` | PASS (prod) / 12 dev | 2026-12-06 | `npm audit --omit=dev`: 0 vulnerabilities; `npm audit`: 12 dev-only advisories (11 moderate, 1 high: `glob`/`minimatch`/`tar` via `electron-builder` — unchanged from baseline) |

## Findings and decisions

| ID | Type / priority | Finding or decision | Evidence | Owner decision needed? | Status / next action |
|---|---|---|---|---|---|
| F-001 | Confirmed bug (High) | `tests/runner.test.ts:204:29` failed on `ubuntu-latest` CI because `prober.ts` used native `path.basename` instead of `selectPathImpl` | `gh run view 47247755113`; fixed in `prober.ts` & `runner.ts` | No | **FIXED LOCALLY** — push to verify on `ubuntu-latest` CI |
| F-002 | Repository security (High) | `main` branch has no branch protection rules or rulesets | `gh api .../branches/main/protection` -> 404; `.../rulesets` -> `[]` | Yes (approve enabling branch protection) | Enable after R7 CI is green |
| F-003 | Confirmed bug (High) | `SIGKILL` fallback in `runner.ts` (`cancelJob`, `shutdownAll`) checked `!child.killed`, which is always false after `child.kill('SIGINT')` | `electron/ffmpeg/runner.ts`; fixed with `hasChildExited(child)` + unit tests | No | **FIXED LOCALLY** — 46/46 unit tests pass |
| F-004 | CI maintenance (Low) | GitHub Actions logs warned about Node.js 20 deprecation in `actions/checkout@v4` and `actions/setup-node@v4` | `gh run view 47247755113` annotations; updated `.github/workflows/ci.yml` to `v5`/`v6` | No | **FIXED LOCALLY** — push to verify on GitHub Actions |
| F-005 | Security hardening (Medium) | Missing runtime IPC payload validation in `electron/main.ts` (`ffmpeg:detect`, `ffmpeg:build-command`, `queue:enqueue`, `open-path-in-folder`) and `webContents` navigation/popup guards | `electron/security/ipcValidator.ts`, `electron/main.ts`, `tests/ipcSecurity.test.ts` (15 tests) | No | **FIXED IN R8** — all 16 IPC handlers wrapped with sender + payload validation & sanitized errors; nav/popup/permission/CSP guards active |
| F-006 | FFmpeg hardening (Medium) | `commandBuilder.ts` lacked NVENC preset allowlist, `Number.isFinite`/range checks, `escapeFilterPath` `=`/newline escaping, `..` guard in `outputFileName`, and leading-dash/protocol/symlink checks | `electron/ffmpeg/commandBuilder.ts`, `electron/security/pathSafety.ts`, `runner.ts`, `prober.ts`, `detector.ts` | No | **FIXED IN R8** — 46 builder security tests + 11 runner/path security tests pass |
| F-007 | Dependencies (Medium) | `npm audit` reduced from 21 advisories (3 crit, 13 high, 5 mod) to 6 moderate dev-only advisories (`minimatch` inside `electron-builder` 26); `npm audit --omit=dev` has 0 | `npm audit` (2026-12-05) after `electron`/`electron-builder`/`vitest` upgrades + `npm audit fix` | No | **MITIGATED IN R9** — 0 critical, 0 high, 0 prod advisories; Dependabot enabled |
| F-008 | Local repo hygiene (Low) | Broken `desktop.ini` refs in `.git` (from cloud drive sync) and untracked `MediaForge-Studio-report.md` | `git status -sb` | No | Keep local work untouched; avoid committing unrelated files |
| F-009 | Process tracking (Low) | `ffplay` preview previously spawned detached without concurrency cap | `electron/ffmpeg/previewManager.ts`, `electron/main.ts` | No | **FIXED IN R10-C** — `PreviewProcessManager` tracks active `ffplay` (`detached: false`), enforces max 2 concurrent previews, cleans up on exit/error, and terminates on quit |

## Releases

| Version | Tag / commit | Published status | Artifacts | Verification evidence |
|---|---|---|---|---|
| `v0.1.0` | Tag `v0.1.0` | Published (`2026-12-04T01:05:53Z`) | `MediaForge.Studio.0.1.0.exe` (87,970,496 B), `MediaForge.Studio.Setup.0.1.0.exe` (88,136,913 B) | Verified present on GitHub via `gh release view v0.1.0` (2026-12-05); local runtime/checksum verification pending in R7 |
| `v0.2.0` | Tag `v0.2.0` (`16b88c5`, PR #14) | Published (`2026-12-05T22:34:06Z`) | `MediaForge.Studio.0.2.0.exe` (112,272,208 B, SHA-256 `debce43e7c1ddf4039c436d1576ca35ed8b4a68d1b276510d65c16ea77cc89d3`), `MediaForge.Studio.Setup.0.2.0.exe` (124,211,138 B, SHA-256 `bcd1d851438dd68d9851636a28121b7d290c5c0748ee9bdf030e982d13307f71`), `SHA256SUMS.txt` (194 B), `sbom.cdx.json` (3,263 B) | Published on GitHub Releases & verified (`SHA256` match confirmed); `SHA256SUMS.txt` space-naming & `electron` SBOM omission fixed in R12-A (`c23978e`) for future releases |
| `v0.3.0` | Tag `v0.3.0` (`2797038`, PR #16) | Published (`2026-12-06T04:57:05Z`) | `MediaForge.Studio.0.3.0.exe` (112,269,982 B, SHA-256 `839cd241cf9600ac4696bdb07e76abb8bd9c333d3d0b132b9bfdab7428c88401`), `MediaForge.Studio.Setup.0.3.0.exe` (124,229,692 B, SHA-256 `1504dfa88fefd3beab5b3007a0b1c97306afdfd910f6c864996f26a33c66a4ab`), `SHA256SUMS.txt` (194 B), `sbom.cdx.json` (3,729 B, 7 components incl. `electron@45.6.1`) | Published on GitHub Releases, dot-normalized `SHA256SUMS.txt` verified via `Get-FileHash`, live on website (`Deploy Website` run `47610772974`) |
| `v0.4.0` | Tag `v0.4.0` (`3cfe8c2`, PR #19) | Published (`2026-12-06T15:58:49Z`) | `MediaForge.Studio.0.4.0.exe` (112,279,442 B, SHA-256 `18b25d69a5b50d785a844151c41e06123dfe711b7b406440738263b8dcfca3b4`), `MediaForge.Studio.Setup.0.4.0.exe` (124,245,407 B, SHA-256 `4fed7bd5ad40e5302e813b2461794daa0d1a482cfba3c6664f54379af7a176b2`), `SHA256SUMS.txt` (194 B), `sbom.cdx.json` (3,729 B, 7 components incl. `electron@45.6.1`) | Published on GitHub Releases, dot-normalized `SHA256SUMS.txt` verified via `Get-FileHash`, live on website (`Deploy Website` run `47670184693`) |
| `v0.5.0` | Tag `v0.5.0` (`c815948`, PR #29) | Published (`2026-12-07T11:55:51Z`) | `MediaForge.Studio.0.5.0.exe` (112,310,681 B, SHA-256 `15120a65693a310bd5e20d076d9a934f3ea9c29ce74214960494029b0eb420a0`), `MediaForge.Studio.Setup.0.5.0.exe` (124,278,973 B, SHA-256 `eee1dee998cee37740bc2af8e94ad424f7824d1b074637331a280dce72f3593c`), `SHA256SUMS.txt` (194 B), `sbom.cdx.json` (3,729 B, 7 components incl. `electron@45.6.1`) | Published on GitHub Releases, dot-normalized `SHA256SUMS.txt` verified via `Get-FileHash`, live on website (`Deploy Website` run `47814922536`) |
| `v0.5.1` | Tag `v0.5.1` (`e4ea8db`, PR #32) | Published (`2026-12-08`) | `MediaForge.Studio.0.5.1.exe` (112,314,088 B, SHA-256 `7f7bb8ac1eb57ea6661895f72ac61e70a1470c1218ea73b5e1a7e7b8a771eba5`), `MediaForge.Studio.Setup.0.5.1.exe` (124,285,722 B, SHA-256 `459524671ab9ebb896f482362073f842a4b138ef5f562a5ec2898a2576df483d`), `SHA256SUMS.txt` (194 B), `sbom.cdx.json` (3,729 B, 7 components incl. `electron@45.6.1`) | Published on GitHub Releases, verified via `verify-release-assets.mjs` & `gh release view v0.5.1`, live on GitHub Pages (`Deploy Website` `47954642665`) |
| `v0.6.0` | Tag `v0.6.0` (`d66fb44`, PR #43) | Published (`2026-12-30`) | `MediaForge.Studio.0.6.0.exe` (112,325,390 B, SHA-256 `5d07f005eac7ac9d6953beffea9bd6d408801b40e8c40d1bd2d5c43ad4526c9d`), `MediaForge.Studio.Setup.0.6.0.exe` (124,299,357 B, SHA-256 `61e75a4b8aa839f0e62edbbc9c8965c8b083b6276b1779c62bbb255c05acf6f6`), `SHA256SUMS.txt` (194 B), `sbom.cdx.json` (3,729 B, 7 components incl. `electron@45.6.1`) | Historical release evidence (2026-12-30): PR #43 merged (`d66fb44`), tag `v0.6.0` published; prior Tier 3 checks reported `27` files / `242/242` tests, `build`, `test:e2e`, `check:docs`, `website check:docs`, `npm audit --omit=dev` 0 vulns, and `verify-release-assets.mjs` PASS |

## GitHub and community operations

| Item | Status | Evidence / next action |
|---|---|---|
| Repository visibility and license | VERIFIED | Public repo `okhan02/MediaForge-Studio`, `Apache-2.0`, `main` default branch, Issues & Wiki enabled |
| Branch protection / rulesets | ENABLED | `main` requires PR + passing `verify (ubuntu-latest)` & `verify (windows-latest)` (`strict: true`), blocks force-push & deletion |
| Required CI checks | PASSING | `.github/workflows/ci.yml` (`47417538486`) passed on `ubuntu-latest` (21s) & `windows-latest` (1m34s) |
| Issues / PR templates and contribution policy | PRESENT | `.github/ISSUE_TEMPLATE/{bug_report,feature_request}.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` |
| Security reporting route | PRESENT | `SECURITY.md` points to GitHub Security Advisories; `isSecurityPolicyEnabled: true` |
| Dependency update / vulnerability process | CONFIGURED | `.github/dependabot.yml` (weekly npm + GitHub Actions updates) and CI `npm audit --omit=dev` gate merged in R9 (`a0ee3e1`); open PRs #3, #4, #6, #7 passing, #5 & #8 failing |

## Risks, blockers, and limitations

| Item | Impact | What is needed | Owner action, if any |
|---|---|---|---|
| Cloud-drive sync artifacts in workspace (`.tmp.drive*`, `desktop.ini` git refs) | Git prints `ignoring broken ref .../desktop.ini` warnings | Be mindful when running Git operations | None required unless sync causes lock conflicts |
| Untracked `MediaForge-Studio-report.md` in workspace | Local-only report file must not be accidentally committed or discarded | Keep untracked and preserved across branches | None |
| Absent standalone `lint` script (`META-01`) | `package.json` has no ESLint/Biome/Prettier script | **Owner approved standalone root `lint` as `N/A` for `R17-A` (2027-01-01) and exclusively for `R17-B` (2027-01-02).** Does **not** extend to `R17-C`, subsequent milestones, or future releases; no placeholder lint script or linting dependencies added | Evaluate standalone linting infrastructure in a future milestone |
| Root Dependabot Alert `#65` (`js-yaml@4.3.2`) | Root `package-lock.json` open alerts rose `31 -> 32` (`18` High, `10` Medium, `4` Low). Alert `#65` (`GHSA-2xrw-5p2q-h55j` / `CVE-2026-162278`, High, CVSS `7.5`, CWE-400/CWE-407) affects `js-yaml >= 4.0.0, < 4.3.3` (patched `4.3.3`, `v4-legacy: 4.4.0`) | Transitive **dev-only** dependency via `electron-builder@26.18.1 -> {app-builder-lib,builder-util,dmg-builder}@26.18.1 -> js-yaml@4.3.2`. Zero references in `src/`, `shared/`, `electron/`, `scripts/`; `npm audit --omit=dev` = `0` vulnerabilities. Not remediated in `R17-B` (out of scope) | Remediate/reassess during `R17-E` / pre-`v0.7.0` maintenance |
| Absent standalone `website/` `lint` and `test` scripts (`META-01`) | `website/package.json` has no standalone `lint` or `test` scripts | **Owner approved standalone `website` `lint`: `N/A` and `test`: `N/A` exclusively for this focused website dependency security maintenance task (2027-01-02)**; does not extend to `R17-B`, `R17-E`, desktop app, future website changes, or future releases; no placeholder scripts added | Revisit in future milestones |
| Temporary acceptance of residual website transitive advisories (`HIGH-11`) | `domutils@3.2.2` (2 High: `GHSA-42h4-gpjh-8xhf` / `CVE-2026-145165`, `GHSA-67qx-9g9r-35qr` / `CVE-2026-145164`; plus 4 Moderate) and `css-what@7.0.0` (3 Moderate) via `astro@7.5.8 -> svgo@4.1.0 -> css-select@6.0.0` remain in `website/package-lock.json`; this is a temporary risk acceptance, not a declaration that the advisories are resolved, unexploitable, or harmless | Patched upstream versions exist (`domutils` > `4.0.2` / `4.2.0`, `css-what` `8.1.0`), but `svgo@4.1.0` and `css-select@6.0.0` constraints prevent a compatible upgrade without unsafe overrides or `npm audit fix --force` downgrading Astro. Tracked for `R17-E` remediation and mandatory reassessment before `v0.7.0`. Security alerts remain open (not dismissed) | Owner reassessment before `v0.7.0` |
| Remaining `R17-A` runtime/visual verification limitations | `125%` / `150%` Windows DPI scaling (host verified at `100%` / `scaleFactor: 1`), live GPU benchmarking (not auto-run), real missing-`libvmaf` binary testing (local FFmpeg includes `libvmaf`), and screenshot theme-label discrepancies remain unverified | Verify during future desktop/release testing (`R17-E` Tier 3) | None required for `R17-A` local commit |

## Next actions

1. Commit only `website/package.json`, `website/package-lock.json`, and `PROGRESS.md` on `fix/website-dependency-security` (strictly excluding `AGENTS.md`), push without force, and open a PR targeting `main`.
2. Monitor and verify PR CI results (`CI` and `Deploy Website`) including resolved Node.js engine compatibility (`>=22.23.4` for Astro `7.5.8`).
3. Stop at ChatGPT's independent review and owner merge authorization gate. Do not merge, publish a release, close Dependabot PRs `#44/#45/#47/#48`, dismiss security alerts, or begin `R17-B`.
4. Track remaining transitive `domutils`/`css-what` advisories for remediation during `R17-E` and mandatory reassessment before `v0.7.0`. Preserve the `R17-B` -> `R17-C` -> `R17-D` -> `R17-E` sequence toward `v0.7.0`, keeping deferred `R16-C` + `R16-D` unassigned until scheduled.

## Handover log

### 2027-01-02 04:17 (UTC+05:00) — `R17-B` Final Owner Approval & Authorized Local Commit Preparation

- **Independent technical verdict:** ChatGPT completed independent review of `R17-B` and verified all four correction groups (`B-F01`–`B-F04`), issuing a technical **`PASS`** verdict.
- **Explicit owner approvals (2027-01-02):**
  - **`META-01` Exception (Strictly Scoped):** Standalone root `lint` script approved as **`N/A` exclusively for `R17-B`**. Does **not** extend to `R17-C`, subsequent milestones, or future releases. No placeholder lint script or linting dependencies were added.
  - **Windows DPI limitation accepted:** Genuine Windows display scaling at `125%` and `150%` remains unverified (host display `scaleFactor: 1` / `100%` DPI) and is retained as a documented limitation for later testing — not represented as verified OS scaling.
  - **Local commit authorized:** One local commit on `feat/r17b-beginner-friendly-terminology` containing exactly the 13 approved `R17-B` files (`PROGRESS.md`, `src/App.tsx`, `src/components/CommandPreview.tsx`, `src/components/KnowledgeCenter.tsx`, `src/components/MediaInspector.tsx`, `src/components/MediaPreviewPlayer.tsx`, `src/components/OperationBuilder.tsx`, `src/components/QualityModal.tsx`, `src/components/SettingsModal.tsx`, `src/styles/index.css`, `shared/glossary.ts`, `src/components/GlossaryHelp.tsx`, `tests/glossary.test.ts`). Deliberate local `AGENTS.md` modification remains strictly excluded and untouched.
- **Prohibitions preserved:** No push, PR creation/update, merge, branch deletion, history rewrite, dependency change, alert dismissal, version bump, tag, release, binary upload, or `R17-C` work is authorized.
- **Retained follow-up items (unresolved / unverified):**
  1. Genuine `125%` and `150%` Windows DPI verification.
  2. Live GPU encoding benchmarking.
  3. FFmpeg testing without `libvmaf`.
  4. Remaining 9 website dependency advisories (`domutils`/`css-what`, temporarily accepted for `R17-E` / pre-`v0.7.0` reassessment).
  5. Root development dependency Alert `#65` (`js-yaml@4.3.2`, `GHSA-2xrw-5p2q-h55j`, dev-only, tracked for `R17-E`).
  6. Future linting infrastructure evaluation.

### 2027-01-02 04:05 (UTC+05:00) — `R17-B` Independent Review Corrections (`B-F01`–`B-F04`)

- **Trigger:** ChatGPT independent source review of `feat/r17b-beginner-friendly-terminology` (`6955453`) requested four scoped correction groups (`B-F01`–`B-F04`).
- **`B-F01` — Technical terminology accuracy:** Updated `shared/glossary.ts`, `QualityModal.tsx`, `MediaPreviewPlayer.tsx`, and `OperationBuilder.tsx` (wording only; zero FFmpeg/backend logic changes):
  - Expanded PSNR as **Peak Signal-to-Noise Ratio** (higher = less measured pixel error; `∞ dB` = zero measured error between compared samples); qualified SSIM (`0`–`1` typical in FFmpeg, mathematically `-1`–`1`).
  - Corrected stream-copy input seeking (`-ss` before `-i`) to "available seek point (typically a keyframe) at or before the requested time" and qualified frame-accurate trim timing (subject to frame boundaries, container timebase/timestamps, VFR, and audio packet framing).
  - Clarified **WAV is a container** commonly storing uncompressed **PCM** audio (not inherently a lossless codec); FLAC is a lossless audio codec.
  - Documented actual hardware quality mechanisms: NVENC `-cq` with `-rc vbr`, QSV `-global_quality`, AMF `-rc cqp` with `-qp_i`/`-qp_p`; qualified CRF/preset/two-pass target-size claims.
  - Clarified 10-bit `yuv420p10le` improves gradient precision where supported but **does not create HDR alone**.
- **`B-F02` — Glossary independence from Toolkit Guide IPC:** Gated `listKnowledgeArticles`, `searchKnowledge`, and `getKnowledgeArticle` effects in `KnowledgeCenter.tsx` to `viewMode === 'guides'`, reused loaded index/article across view switches, invalidated in-flight requests on query clear / view change via sequence counters + cleanup, and kept guide errors isolated to the Guides view.
- **`B-F03` — Contextual help & accessibility:** Converted `TermHelpButton` wrapper to `<div>`, handled `Escape` on the wrapper (both when focus is on toggle or inside panel) with predictable focus restoration, set `aria-controls={isOpen ? panelId : undefined}`, extracted all 11 `<TermHelpButton>` instances outside `<label>` in `OperationBuilder.tsx` (preserving `htmlFor`/`id` and `data-testid`s), replaced `<span>` parents in `MediaInspector.tsx`/`MediaPreviewPlayer.tsx` with `<div>`, and replaced `role="listitem"` buttons with semantic `<ul><li><button>` lists in `KnowledgeCenter.tsx`.
- **`B-F04` — Search empty-state & icon overlap:** Returned `null` from `activeGlossaryEntry` when `visibleGlossaryResults.length === 0` and rendered a `glossary-detail-empty-state` panel with `"Reset Glossary Filter"` button focusing the search input. Fixed magnifying-glass overlap via `.knowledge-search-box .knowledge-search-input` `padding-left: 32px !important; padding-right: 34px !important;`.
- **Focused verification (all defined checks `PASS`):**
  - `npx vitest run tests/glossary.test.ts tests/knowledge.test.ts`: **PASS** (`2/2` files, `17/17` tests, `1.19s`).
  - `npm run typecheck`: **PASS** (exit `0`).
  - `npm run build`: **PASS** (exit `0` — `dist/` + `dist-electron/preload.cjs` `5.3kb` + `dist-electron/main.cjs` `356.8kb`).
  - `npm run check:docs`: **PASS** (`9` docs, `55` internal links/images, version consistency, `git diff --check`).
  - Isolated Electron 45 verification (`verify-r17b-corrections.cjs`, `scaleFactor: 1`): **PASS** (`ipcAfterDirectGlossary: {list:0,search:0,getArticle:0}`, `ipcAfterGuides: {list:1,search:0,getArticle:1}`, `ipcAfterBackToGlossary: {list:1,search:0,getArticle:1}`, `ipcAfterBackToGuides: {list:1,search:0,getArticle:1}`, `countAfterStaleSearch: 3`, `buttonListitemCount: 0`, `glossaryListButtonCount: 14`, `searchMetricsNight1366: {paddingLeft:'32px',iconRightRelative:24,gapPx:8}`, `zeroResultState: {listEmpty:true,detailEmpty:true}`, `afterReset: {termCount:14,focusedIsSearch:true}`, `htmlChecks: {helpInsideLabel:0,panelInsideSpan:0,collapsedAriaControls:null,collapsedAriaExpanded:'false'}`, `expandedAria: {expanded:'true',targetExists:true}`, `escFromToggle: {expanded:'false',focusStillToggle:true}`, `escFromPanel: {expanded:'false',focusRestoredToToggle:true}`, `consoleErrors: []`, `enqueueCalls: 0`, `startQueueCalls: 0`).
- **Remaining gate:** `META-01` (absent standalone root `lint` script) remains **`BLOCKED`** pending explicit owner `N/A` approval for `R17-B`. `AGENTS.md` untouched/unstaged; no commit/push/PR/merge/release/`R17-C`.

### 2027-01-02 03:45 (UTC+05:00) — `R17-B` Local Implementation, Root Alert `#65` Triage & PR #50 Completion Record

#### Website Security Maintenance Completion (PR #50 Merged)
- **Public merge & sync (independently verified by ChatGPT):** PR `#50` (`fix/website-dependency-security`, `efb55aa`) merged into `main` at **`2027-01-01T21:35:13Z`**, merge commit **`695545350005562eb4e54ff69d1b6f458545d58f`**. Local and remote `main` synchronized. Published release remains **`v0.6.0`**.
- **CI & website availability (independently verified by ChatGPT):** Post-merge `CI` run **`53203160345`** (Ubuntu + Windows) **PASS**; `Deploy Website` workflow **`53203160454`** build & deployment **PASS** (reported website CI Node.js version: **`v22.24.0`**). Homepage, documentation, downloads, and changelog returned **HTTP 200** with working CSS assets.
- **Dependabot PRs & alert status (distinguished by verification source):**
  - Dependabot PRs **`#44`** and **`#48`** were automatically closed (reported by AGY).
  - PRs **`#45`** and **`#47`** were closed as fully superseded with explanatory comments (public PR closures verified by ChatGPT).
  - AGY reported **19** website Dependabot alerts automatically fixed and **9** remaining website advisories (**2 High, 7 Moderate**); residual risk remains temporarily accepted and tracked for `R17-E` and pre-`v0.7.0` reassessment.
  - Root `package-lock.json` Dependabot alerts reportedly increased from **31 to 32**.
  - **No security alerts were manually dismissed.** Authenticated Dependabot counts and AGY log details are not claimed as independently reverified by ChatGPT.

#### Root Dependency Alert Read-Only Triage (`#65`)
- **Live query verified:** `32` open alerts on root `package-lock.json` (`18` High, `10` Medium, `4` Low).
- **New alert identified:** **Alert `#65`** (created `2027-01-01T21:35:54Z`), package **`js-yaml@4.3.2`**, advisory **`GHSA-2xrw-5p2q-h55j` / `CVE-2026-162278`**, Severity **High** (CVSS 3.1 `7.5`, CWE-400 / CWE-407 — quadratic CPU/heap amplification / V8 OOM DoS via flat sequence-key alias fan-out in attacker-controlled YAML; availability-only, no RCE, no data exposure).
- **Dependency chain & runtime role:** `electron-builder@26.18.1` (devDependency) -> `{app-builder-lib,builder-util,dmg-builder}@26.18.1` -> `js-yaml@4.3.2` (`dev: true`, `scope: development`, `relationship: transitive`). Vulnerable range `>= 4.0.0, < 4.3.3`; patched `4.3.3` (`v4-legacy: 4.4.0`, `latest: 5.7.0`). `git grep -n "js-yaml" src shared electron scripts` returned exit `1` (0 references); `npm audit --omit=dev` returned `found 0 vulnerabilities`. Absent from shipped desktop runtime.
- **Disposition:** No immediate remediation performed during `R17-B` (manifests/lockfiles untouched, zero overrides, zero alert dismissals). Tracked for `R17-E` / pre-`v0.7.0` maintenance.

#### `R17-B` Implementation (`feat/r17b-beginner-friendly-terminology`, base `6955453`)
- **Branch isolation:** Created local branch `feat/r17b-beginner-friendly-terminology` from `main` (`695545350005562eb4e54ff69d1b6f458545d58f`). Deliberate local `AGENTS.md` edit preserved untouched and unstaged.
- **B1 — Beginner-friendly terminology:** Paired technical terms with concise plain-language labels/hints without altering underlying config values, enums, FFmpeg flags, or validation logic across `OperationBuilder.tsx`, `MediaInspector.tsx`, `QualityModal.tsx`, `MediaPreviewPlayer.tsx`, and `SettingsModal.tsx` (covering `Output Format (Container)`, `Video Compression Format (Codec)`, `Visual Quality (CRF)`, `Pixel Format (Color & Bit Depth)`, `Two-pass encoding`, `Frame-accurate trim (-ss after -i)`, `Sample Aspect Ratio (SAR)`, `Audio Format (Codec)`, `Audio Bitrate (kbps)`, `SSIM/PSNR/VMAF`, and subtitle options).
- **B2 — Offline glossary:** Added renderer-local typed data source `shared/glossary.ts` (14 entries incl. all 6 required concepts, zero IPC/fs/network, `KNOWLEDGE_ALLOWLIST` unchanged at 26 articles) and integrated an **Offline Glossary** tab inside `KnowledgeCenter.tsx` (with search, category filters, cross-links to related terms and Toolkit Guides, keyboard tab switching, and `/` search shortcut). Wired `openGlossaryTerm` in `src/App.tsx`.
- **B3 — Progressive disclosure:** Added reusable accessible `TermHelpButton` (inline `aria-expanded` / `aria-controls` / `Escape` close with focus return) and `DisclosureSection` (keeps DOM mounted with `hidden` to preserve state) in `src/components/GlossaryHelp.tsx`. Added `aria-expanded` and `aria-controls="command-explanations-panel"` to `CommandPreview.tsx`. No Simple/Advanced mode and no R17-C work introduced.
- **Files added (3):** `shared/glossary.ts`, `src/components/GlossaryHelp.tsx`, `tests/glossary.test.ts`.
- **Files modified (10 + `PROGRESS.md`):** `src/App.tsx`, `src/components/KnowledgeCenter.tsx`, `src/components/OperationBuilder.tsx`, `src/components/MediaPreviewPlayer.tsx`, `src/components/MediaInspector.tsx`, `src/components/QualityModal.tsx`, `src/components/CommandPreview.tsx`, `src/components/SettingsModal.tsx`, `src/styles/index.css`, `PROGRESS.md`.
- **Exact verification commands & results:**
  - `npx vitest run tests/glossary.test.ts tests/knowledge.test.ts tests/commandBuilder.test.ts tests/commandBuilderSecurity.test.ts tests/compression.test.ts tests/twoPassAndTargetSize.test.ts tests/clipboard.test.ts tests/workflows.test.ts`: **PASS** (`8/8` files, `124/124` tests, `1.13s`).
  - `npm run typecheck`: **PASS** (exit `0`).
  - `npm run build`: **PASS** (exit `0` — `dist/` + `dist-electron/preload.cjs` `5.3kb` + `dist-electron/main.cjs` `356.8kb`).
  - `npm run check:docs`: **PASS** (`9` docs, `55` internal links/images, version consistency, `git diff --check`).
  - `npm audit --omit=dev`: **PASS** (`found 0 vulnerabilities`).
  - `git diff --check`: **PASS** (exit `0`).
  - Real Electron 45 isolated runtime check (`verify-r17b.cjs`, `scaleFactor: 1`): **PASS** (`externalRequests: []`, `consoleErrors: []`, `enqueueCalls: 0`, `startQueueCalls: 0`, `requiredPresent: true`, `commandUnchangedAfterDisclosure: true`, `allNoOverflow: true` across `1024×680`, `1366×768`, `1440×900`, `1920×1080` in Day & Night themes). Representative screenshots visually inspected.
- **Independent auditor (`ai-code-reviewer-auditor`, clean-context read-only subagent):** Verdict **`BLOCKED`** — **0 Critical | 0 High | 0 Medium | 0 Low**. Sole blocker: **`META-01`** (absent standalone root `lint` script in `package.json`; prior `R17-A` / website maintenance `N/A` approvals do not extend to `R17-B`).
- **Remaining limitations:** `125%`/`150%` Windows DPI scaling remains unverified (host `scaleFactor: 1`), plus existing `R17-A` unverified hardware/`libvmaf` limitations and temporary accepted website residual advisories (`domutils`/`css-what`).
- **Final Git state:** Branch `feat/r17b-beginner-friendly-terminology` at base `6955453`, all changes uncommitted, `AGENTS.md` untouched/unstaged, no commit/push/PR/merge/tag/release/`R17-C`.
- **Next owner decision:** Approve `N/A` for absent root `lint` script on `R17-B` (or request linter setup) and authorize next Git step through ChatGPT's review gate.

### 2027-01-02 — Website Dependency Security Maintenance: Owner Approvals & PR Preparation

- **`R17-A` Baseline Confirmed:** PR `#49` merged into `main` at **`52a5be21aff47cccded523454c0a0b7a76df091c`** (`2027-01-01T18:21:38Z`); post-merge `CI` (`53179814923`: Ubuntu `29s` + Windows `1m7s`) and `Deploy Website` (`53179814971`) both **SUCCESS**. Latest published release remains `v0.6.0`.
- **Independent Review:** ChatGPT completed independent review of `fix/website-dependency-security` and found the focused website dependency changes technically acceptable, subject to explicit owner approvals.
- **Explicit Owner Approvals Granted (2027-01-02):**
  - **`META-01` Exception (Strictly Scoped):** Standalone `website/` `lint`: **`N/A`** and standalone `website/` `test`: **`N/A`**, applying exclusively to this focused website dependency security maintenance task. Does **not** extend to `R17-B`, `R17-E`, the desktop app, future website changes, or future releases. No placeholder scripts or lint/test tooling were added.
  - **Temporary Residual Risk Acceptance (Not Resolved / Not Dismissed):** Owner temporarily accepts the remaining transitive website dependency risks, including the two High-severity `domutils` advisories (`HIGH-11`), tracked for remediation during `R17-E` and mandatory reassessment before `v0.7.0`. This does **not** declare the vulnerabilities resolved, unexploitable, or harmless, nor claim the project is vulnerability-free. No security alerts are dismissed, suppressed, or closed.
  - **Git Authorization:** Authorized local commit of `website/package.json`, `website/package-lock.json`, and `PROGRESS.md`, non-force push of `fix/website-dependency-security` to `origin`, opening a PR targeting `main`, and monitoring CI. **Merging, release publication, version bumps, tags, binary uploads, manual deployment, Dependabot PR `#44/#45/#47/#48` closure/modification, alert dismissal, and `R17-B` remain strictly prohibited.**
- **Security Findings Distinction (Live Verified 2027-01-02):**
  - **`npm --prefix website audit --omit=dev` (package summary counts):** Reduced from **`13` (`1` critical, `6` high, `4` moderate, `2` low)** → **`7` (`0` critical, `2` high, `5` moderate, `0` low)** package nodes (`domutils`, `css-select`, `css-what`, `svgo`, `astro`, `@astrojs/mdx`, `@astrojs/starlight`).
  - **Individual GitHub security advisories remaining in branch `website/package-lock.json` (`9` advisories across 2 leaf packages):**
    - `domutils@3.2.2` (`6` advisories, affected `<=4.0.2`; upstream latest `4.2.0`):
      - High (2): `GHSA-42h4-gpjh-8xhf` / `CVE-2026-145165`, `GHSA-67qx-9g9r-35qr` / `CVE-2026-145164`.
      - Moderate (4): `GHSA-qx47-vpjg-465w` / `CVE-2026-145168`, `GHSA-f3vc-4w2g-4762` / `CVE-2026-145167`, `GHSA-5pwf-qwq7-cwxj` / `CVE-2026-145166`, `GHSA-pvqx-4ghw-x6gp` / `CVE-2026-145158`.
    - `css-what@7.0.0` (`3` Moderate advisories, affected `<8.1.0`; upstream latest `8.1.0`):
      - `GHSA-4x64-245j-54h4` / `CVE-2026-141401`, `GHSA-2xp8-p559-r942` / `CVE-2026-141400`, `GHSA-9j36-46c5-8qff` / `CVE-2026-141399`.
  - **GitHub Dependabot alert counts on `main` (untouched; none dismissed):** `28` open alerts for `website/package-lock.json` (`#37`–`#64`; `19` addressed `#37`–`#55`, `9` remaining `#56`–`#64`) and `31` out-of-scope open alerts for root `package-lock.json` (`tar`, `minimatch`).
- **Affected Chain & Upstream Constraint:** `astro@7.5.8 -> svgo@4.1.0 -> css-select@6.0.0 -> domutils@3.2.2` / `css-what@7.0.0`. Patched upstream `domutils` (`>4.0.2`, latest `4.2.0`), `css-what` (`8.1.0`), and `css-select` (`7.0.0`) exist, but `svgo@4.1.0` (`css-select: ^6.0.0`, `css-what: ^7.0.0`) and `css-select@6.0.0` (`domutils: ^3.2.2`, `css-what: ^7.0.0`) constraints prevent a straightforward compatible upgrade without unverified overrides or `npm audit fix --force` (which proposes downgrading to vulnerable `astro@5.15.9`).
- **Hygiene:** Deliberate local modification to `AGENTS.md` strictly excluded from staging/commit and preserved untouched. Root `package.json`/`package-lock.json` untouched. Post-commit PR and CI evidence will be reported in the handback without creating an unauthorized follow-up commit.

### 2027-01-01 — `R17-A` Merged (PR #49) & Focused Website Dependency Security Maintenance

- **Phase 1 — `R17-A` Integration (`PASS`):**
  - Merged PR `#49` (`feat/r17a-functional-reliability`, `a2f1936`) into `main` via standard merge commit **`52a5be21aff47cccded523454c0a0b7a76df091c`** (`2027-01-01T18:21:38Z`). Feature branch retained (not deleted).
  - Synced local `main` via `git pull --ff-only origin main`; `AGENTS.md` preserved untouched. Latest published release confirmed still `v0.6.0`.
  - Post-merge `CI` (`53179814923`): `verify (ubuntu-latest)` **PASS** (`29s`), `verify (windows-latest)` **PASS** (`1m7s`).
  - Post-merge `Deploy Website` (`53179814971`): **SUCCESS**.
- **Phase 2 — Website Dependency Security Maintenance (`fix/website-dependency-security`, uncommitted):**
  - **Existing Dependabot PRs inspected (none merged/closed/modified):**
    - `#44` (`i18next`, `@astrojs/starlight ^0.43.4` only): **FAIL** `Deploy Website / build` (peer conflict with `astro@5`).
    - `#45` (`esbuild`, `@astrojs/starlight ^0.43.4`, `astro ^7.5.5`): leaves `sharp ^0.34.2` vulnerable (fails `GHSA-26w7-cxv4-gfx2` `sharp >= 0.35.4` requirement + 3 High `sharp` alerts).
    - `#47` (`zod`, `@astrojs/starlight ^0.43.4`, `astro ^7.5.5`): same gap (leaves `sharp ^0.34.2`).
    - `#48` (`sharp ^0.35.6`, `@astrojs/starlight ^0.43.4`, `astro ^7.5.5`): coherent combination; passed `Deploy Website / build`.
  - **Strategy applied (no `--force`, no overrides, no root deps touched):** Updated `website/package.json` to `@astrojs/starlight: ^0.43.4`, `astro: ^7.5.8`, `sharp: ^0.35.6` and cleanly regenerated `website/package-lock.json`.
  - **Before → After versions (`website/package-lock.json`):** `astro` `5.18.2 → 7.5.8`, `@astrojs/starlight` `0.34.8 → 0.43.4`, `sharp` `0.34.5 → 0.35.6`, `zod` nested `3.25.76` removed (`4.6.7` top-level), `i18next` `23.16.8 → 27.2.17`, `esbuild` `0.27.7 → removed`, `js-yaml` `4.3.2 → removed`, `domutils` `3.2.2 → 3.2.2`, `css-what` `7.0.0 → 7.0.0`.
  - **Audit delta (`npm --prefix website audit --omit=dev`):** Dropped from **`13` (`1` critical, `6` high, `4` moderate, `2` low)** → **`7` (`0` critical, `2` high, `5` moderate)**.
    - **Resolved in branch lockfile:** Critical `GHSA-26w7-cxv4-gfx2` (Astro AVIF RCE), all `astro` (1 crit, 2 high, 7 mod, 3 low), `sharp` (3 high), `zod` (1 high), `js-yaml` (1 high), `esbuild` (1 low), `i18next` (1 mod). *(Note: GitHub Dependabot alerts remain open on `main` until a maintenance PR is merged.)*
    - **Remaining in branch lockfile (transitive via `astro → svgo → css-select`, static build-time only):** `domutils@3.2.2` (2 high) and `css-what@7.0.0` (5 moderate / 3 advisories). `npm audit fix --force` proposes downgrading to `astro@5.15.9` (which reintroduces the Critical RCE), so no `--force` was used.
  - **Verification Executed (all `PASS`):**
    - `npm --prefix website run build`: **PASS** (`20` pages in `4.74s`, Pagefind index, sitemap, `check:rendered-demos`).
    - `npm --prefix website run check:releases && check:docs && check:demos && check:scenes && check:a11y`: **PASS** (`57` WCAG AA text pairs, `7` focus pairs, distinct day/night artwork, `20` HTML pages).
    - Real Chromium/Electron runtime check (`website/dist` served at `/MediaForge-Studio/`): all 8 routes (`/`, `/features/`, `/downloads/`, `/docs/`, `/demos/`, `/changelog/`, `/roadmap/`, `/community/`) returned HTTP 200, `0` console errors, `overflowX: false` (`1366×768` and `390×844`), `pagefindPresent: true`, Night/Day toggle verified on `/` and `/docs/`. Screenshots inspected visually.
  - **Independent Reviews:**
    - `fresh-critique` (public website): **`READY TO SHIP`** (0 Must-Fix Blockers).
    - `ai-code-reviewer-auditor`: **`BLOCKED`** — supply-chain checks clean (`SUP-01`/`02`/`03`: 0 non-npm URLs, only standard `fsevents` `hasInstallScript`), `0` Critical, `HIGH-11` (2 remaining transitive `domutils` High advisories), `MED-08` (pre-existing `AGENTS.md` edit must stay excluded), `META-01` (absent standalone `lint`/`test` scripts in `website/package.json`; prior `R17-A` `N/A` does not extend to `website/`).
  - **Git state:** Uncommitted on `fix/website-dependency-security` (base `52a5be2`), `AGENTS.md` untouched, root `package.json`/`package-lock.json` untouched (`tar`/`minimatch` out of scope), no commit/push/PR/release/`R17-B`.

### 2027-01-01 — `R17-A` Final Approval & Local Commit Authorization

- **Approval:** Owner accepted `R17-A` and authorized a local commit on `feat/r17a-functional-reliability` containing only authorized `R17-A` changes, excluding the deliberate local `AGENTS.md` modification.
- **Independent Review:** ChatGPT independently verified `F-01` through `F-05`, including **`10/10` independent workflow integration checks**.
- **`META-01` Lint Approval:** Owner explicitly approved standalone `lint` verification as **`N/A` for `R17-A` only** because `package.json` currently has no lint script. No linter was added.
- **Remaining Limitations (not claimed as passed):** `125%`/`150%` Windows DPI scaling, live GPU benchmarking, real missing-`libvmaf` binary testing, and screenshot theme-label discrepancies.
- **Status:** `R17-A` approved for local commit. **`R17-B` remains pending implementation authorization.** No push, PR, tag, release, binary upload, or version bump is authorized.

### 2027-01-01 — `R17-A` Second Independent Review Correction (`F-05`) & Electron Runtime Verification

- **Trigger:** ChatGPT's second independent review confirmed `F-01` resolved and `F-02`/`F-03`/`F-04` in source, and reproduced `F-05` (disabled crop `width: 0, height: 0` failing `validateOperationConfig` IPC validation).
- **`F-05` Fix (`shared/workflows.ts`, `tests/workflows.test.ts`):**
  - Preserved `F-01` safety strictly (never fabricating source dimensions for enabled aspect crops).
  - Preserved `electron/security/ipcValidator.ts` untouched (requires crop `width`/`height` integers `2..16384`).
  - Normalized disabled-crop placeholder dimensions to schema-valid integers (`0, 0, 2, 2`, preserving any valid integer values present on `cropObj`), and validated enabled explicit crops against `0..16384` / `2..16384` integer bounds.
  - Added integration regression test passing compiled workflows through `validateOperationConfig` and `buildFfmpegCommand` for rotate 90°, hflip, vflip, disabled crops (empty/zero/valid), enabled square crop (`640×360` -> `crop=360:360:140:0`), unknown-dimension rejection, and invalid explicit crop rejection (`width: 1`, `100.5`).
- **Verification Executed:**
  - `npx vitest run tests/workflows.test.ts tests/watchManager.test.ts tests/ipcSecurity.test.ts tests/qualityAnalyzer.test.ts tests/settings.test.ts tests/clipboard.test.ts`: **PASS** (`6` files, `53/53` tests).
  - `npm run typecheck`: **PASS** (exit 0).
  - `npm run build`: **PASS** (exit 0 — `dist/` + `dist-electron/preload.cjs` `5.3kb` + `dist-electron/main.cjs` `356.8kb`).
  - **Real Electron 45 Isolated Runtime Verification** (scratch harness outside repo, isolated temp `userData`, host display `1920×1080` @ `scaleFactor: 1` / 100% DPI):
    - **`F-02` (`PASS`):** Benchmark completed while Settings open preserved `_unsaved_check` & concurrency `3`; Cancel made `0` `saveSettings` calls; reopen reverted to `_forge`; Save persisted `_saved_check`.
    - **`F-03` (`PASS`):** Clicking `builder-add-to-queue-btn` immediately disabled all 4 execution buttons (`bAdd`, `bRun`, `cAdd`, `cRun`); concurrent click on `add-to-queue-btn` blocked (`callsDuringInFlight: 1`); simulated rejection surfaced in both `builder-execution-error` and `command-execution-error` and re-enabled buttons; deliberate retry succeeded (`totalCallsAfterRetry: 2`) and cleared errors.
    - **`F-04` (`PASS`):** `∞ dB (Identical)` & `1.0000` rendered; changing reference path, distorted path, and toggling VMAF each immediately cleared `[data-testid="quality-results"]`.
    - **`.hw-pill` (`PASS`):** `::before: "none"`, clean single symbols (`NVENC ✓`, `QSV ✕`, `AMF · Listed`).
    - **Desktop Layouts (`PASS` at 100% DPI):** `1024×680`, `1366×768`, `1440×900`, `1920×1080` in both Night and Day themes reported `overflowX: false` and `0` renderer console errors. Screenshots inspected visually for `night/day-1024x680` and `night/day-1366x768`.
  - **Environment Limitations (explicitly `UNVERIFIED` / `NOT RUN`):** Windows DPI scaling at `125%` / `150%` (host is `100%` / `scaleFactor: 1`), live GPU encode benchmark (not auto-run), missing-`libvmaf` FFmpeg binary (local FFmpeg includes `libvmaf`).
  - **Lint (`META-01`):** Genuinely absent from `package.json`; `N/A` recommended by ChatGPT for `R17-A`, pending explicit owner approval.
- **Git/Publication State:** Branch `feat/r17a-functional-reliability` (base `d66fb44`), uncommitted locally; `AGENTS.md` preserved untouched. Zero commits, pushes, merges, tags, releases, or binary uploads. `R17-B` not started.

### 2027-01-01 — `R17-A` Independent Review Corrections (`F-01`–`F-04`)

- **Trigger:** ChatGPT independent review of `R17-A` identified four required corrections (`F-01`–`F-04`) before commit or advancement to `R17-B`.
- **Fixes Applied:**
  - **`F-01` (High) — Workflow cropping with unknown dimensions (`shared/workflows.ts`, `tests/workflows.test.ts`, `tests/watchManager.test.ts`):** Removed unsafe `1920x1080` and `640x360` fallback dimensions when compiling enabled crop nodes without verified source dimensions. Aspect crops now require finite positive `sourceMeta.width`/`height` (or explicit valid pixel crop rect) and return a clear compilation error otherwise. Watch Folder workflows with aspect crop and unknown dimensions now safely skip enqueueing and record `lastError`. Verified `640x360` `1:1` crop produces `crop=360:360:140:0`. Added 3 regression tests (`tests/workflows.test.ts` +2, `tests/watchManager.test.ts` +1).
  - **`F-02` (High) — Benchmark completion resets unsaved Settings (`src/components/SettingsModal.tsx`):** Separated draft initialization (now runs only when modal transitions closed -> open via `wasOpenRef`) from `externalBenchmarkResult` synchronization so completing a benchmark while open updates benchmark results without resetting unsaved draft settings, preview environment, or error banners.
  - **`F-03` (Medium) — Execution submission coordination (`src/App.tsx`, `src/components/CommandPreview.tsx`, `src/components/OperationBuilder.tsx`):** Added shared `isSubmittingJob`, synchronous `submittingJobRef`, and sanitized `executionError` state in `App.tsx`, passed to both `OperationBuilder` and `CommandPreview`. Prevented concurrent duplicate `Add to Queue` / `Run Now` submissions across both panels, added dismissible error banners (`data-testid="command-execution-error"` / `"builder-execution-error"`), ensured `finally` restores usable UI state after failure, and preserved standalone fallback error handling.
  - **`F-04` (Medium) — Outdated Quality Check results (`src/components/QualityModal.tsx`):** Added `clearOutdatedResults()` clearing `result`, `lastRequestedMetrics`, and `error` whenever the reference path, distorted path, or any metric checkbox changes (via typing, Browse, or default path hydration). Preserved `psnrInfinite` / `∞ dB (Identical)` rendering.
- **Verification Executed:**
  - `npx vitest run tests/workflows.test.ts tests/watchManager.test.ts tests/qualityAnalyzer.test.ts tests/settings.test.ts tests/clipboard.test.ts`: **PASS** (`5` files, `37/37` tests; `watchManager.test.ts` re-run after TypeScript import/description fix: `5/5` passed in `1.20s`).
  - `npm run typecheck`: **PASS** (`tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.node.json --noEmit`, exit 0).
  - `npm run build`: **PASS** (`vite build && node scripts/build-electron.mjs`, exit 0 — `dist/` + `dist-electron/preload.cjs` `5.3kb` + `dist-electron/main.cjs` `356.0kb`).
  - `npm run check:docs`: see latest run below.
  - **Runtime / Visual Verification Distinction:** Synthetic FFmpeg 9.0.2 runtime checks for `average:inf` PSNR and audio-only stream error passed earlier in `R17-A`; live interactive Electron UI clicking and multi-viewport/DPI visual verification (`1024x680`–`1920x1080` @ `100%`–`150%`, Night & Day) remain **NOT RUN** in this correction turn (manual/Playwright runtime UI checks still pending on desktop).
  - **Lint (`META-01`):** Standalone `lint` script genuinely absent from `package.json`; ChatGPT recommended `N/A` for `R17-A` only, pending explicit owner approval. No linter added.
- **Git/Publication State:** On `feat/r17a-functional-reliability` (base `d66fb44`), uncommitted locally; deliberate local `AGENTS.md` edit preserved untouched. Zero commits, pushes, merges, tags, releases, or binary uploads. `R17-B` not started.

### 2027-01-01 — `R17-A` Functional Reliability Implementation & Verification (`A1`–`A9`)

- **Baseline & Hygiene:** Local date/time `2027-01-01 07:13 (UTC+05:00)`, branch `feat/r17a-functional-reliability`, base HEAD `d66fb44` (published `v0.6.0`, PR #43, `package.json` still `0.6.0`). Pre-existing local `AGENTS.md` edit preserved untouched; nothing committed or pushed. Electron security invariants verified (`minWidth: 1024`, `minHeight: 680`, `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP, zero `dangerouslySetInnerHTML`/`innerHTML`/`shell: true`/`eval`).
- **Defects Reproduced & Fixed Across `A1`–`A9`:**
  - **`A1` Interactive Control Audit & Unowned Defects:**
    - `shared/workflows.ts` & `src/components/WorkflowEditor.tsx` (`tests/workflows.test.ts`): Fixed parameter-key mismatch where Trim (`startTime`/`endTime`/`precise`), Transform (`rotation`/`aspectCrop`/`source`/`1440p`/`360p`), Audio (`normalizeLoudness`/`volumeDb`/`mp3`), and Output (`videoCodec`/`crf`/`preset`) edits were silently dropped or emitted invalid values; preserved legacy saved-workflow compatibility and added 3 regression tests.
    - `src/App.tsx` & `src/components/WorkflowEditor.tsx`: Propagated `{ canceled }` from `onExportWorkflow` so canceling the Save dialog no longer shows a false `Exported "..."` banner.
    - `src/components/KnowledgeCenter.tsx`: Fixed unstyled `alert-error` -> `alert-danger`.
    - `src/components/BatchQueue.tsx`: Routed `Clear Finished`, `Cancel`, `Remove`, and `Open Folder` through `runBusy` with `try/catch` error banners and added two-step confirmation before destructive `Clear History`.
    - `src/components/WatchFoldersPanel.tsx`, `src/components/RecipeLibrary.tsx`, `src/components/MediaPreviewPlayer.tsx`: Added duplicate-submission / in-flight async guards, `try/catch` error handling on Browse / FFplay launch, and `Escape` cancel on inline preset edit.
  - **`A2` Shared Renderer Clipboard Utility:** Added `src/utils/clipboard.ts` (`copyTextToClipboard`) with truthful `{ ok, method, error }` result, verified `execCommand('copy')` fallback, DOM cleanup & focus restoration, and wired it across `CommandPreview.tsx`, `MediaInspector.tsx`, `OperationBuilder.tsx`, and `SafeMarkdownView.tsx` with an inline manual-copy fallback (`<textarea readOnly>` + Select All + `Ctrl+C` hint) and 8 unit tests in `tests/clipboard.test.ts`.
  - **`A3` & `A5` Interface Consistency & Responsive Desktop CSS (`src/styles/index.css`):** Added missing `.row` utility class, fixed `.sidebar` vertical clipping (`overflow-y: auto; min-height: 0` + compact `<=1180px` / `<=760px` rules), `.env-version` 2-line wrapping, `.workflow-layout` overflow (`1121–1245px`) & stacking breakpoint (`1240px`), `.knowledge-layout` breakpoint (`1080px`), disabled action tooltips, and `OperationBuilder` footer `isFooterSubmitting` pending guard.
  - **`A4` Night & Day Theme Contrast (`src/styles/index.css`):** Replaced hardcoded low-contrast colors on recipe compat notes, caveats, workflow banners, and active filter counts with semantic theme tokens achieving WCAG AA (`>= 4.5:1` normal text, `>= 3:1` UI indicators) while preserving pixel bevels; resolved cross-worker audit finding `MED-02`/`SWARM-03` by removing colliding `.hw-pill::before` pseudo-elements and adding 5-state `data-hw-state` border/contrast styles.
  - **`A6` FFmpeg Toolchain Status Panel (`src/App.tsx`):** Replaced misleading green-on-listed hardware pills with explicit 5-state indicators (`unknown`, `not-detected`, `detected-untested` as `· Listed`, `verified` as `✓` only after benchmark, `unavailable` as `✕`), truthful caption (`Listed ≠ verified · Benchmark in Settings`), `Ready`/`Fallback`/`Partial`/`Missing` binary states, full version tooltips, and stale-benchmark clearing when effective `ffmpeg.path` changes.
  - **`A7` Quality Check Reliability (`electron/ffmpeg/qualityAnalyzer.ts`, `shared/types.ts`, `src/components/QualityModal.tsx`):** Parsed `average:inf`/`Infinity` PSNR into IPC/JSON-safe `psnrInfinite: true` rendered as `∞ dB (Identical)`; improved audio-only, corrupted-file, missing-filter (`libvmaf`), and `ENOENT` error reasons; fixed `Not selected` vs `Unavailable (no libvmaf)` display; added `analyzingRef` guard, inline disabled explanation when FFmpeg is unavailable, and Escape/Tab focus trap + focus restoration.
  - **`A8` & `A9` Settings, Binary Paths & Feedback (`electron/main.ts`, `src/App.tsx`, `src/components/SettingsModal.tsx`):** Fixed two-layer Cancel state leak so draft binary paths and `handleRedetect` previews stay isolated inside `SettingsModal` without mutating `cachedEnv` or active `environment` on Cancel; blocked `Run Benchmark` with inline explanation when unsaved binary paths exist; added duplicate-submission guards, sanitized error banners, and focus trap + restoration (`tests/settings.test.ts`).
- **Verification Commands & Actual Results:**
  - `npx vitest run tests/clipboard.test.ts tests/qualityAnalyzer.test.ts tests/benchmark.test.ts tests/ipcSecurity.test.ts tests/settings.test.ts tests/workflows.test.ts tests/recipes.test.ts tests/knowledge.test.ts tests/historyAndPreview.test.ts tests/parallelRunner.test.ts` — **`PASS`** (exit 0; `10/10` files, `75/75` tests).
  - `npm run typecheck` — **`PASS`** (exit 0; `tsconfig.app.json` & `tsconfig.node.json`).
  - `npm run build` — **`PASS`** (exit 0; re-verified `PASS` after `#16` `src/styles/index.css` fix).
  - `npm run check:docs` — **`PASS`** (verified after finalizing `PROGRESS.md`).
  - Isolated synthetic FFmpeg runtime checks (`C:\ffmpeg\bin` `9.0.2-essentials_build-www.gyan.dev`, `libvmaf` compiled in, temp dir only, real user data untouched): identical 1s H.264 MP4s emitted `average:inf` PSNR -> `psnrInfinite: true`; audio-only M4A vs MP4 emitted `:v` stream mismatch -> clear error reason — **`PASS`**.
  - Live multi-viewport/DPI Playwright visual matrix (`1024x680`–`1920x1080` @ `100%`–`150%`, Night & Day): **`NOT RUN`** (Playwright not installed in `package.json`; responsive CSS rules verified statically; Tier 3 E2E deferred per `R17-A` boundary).
  - Standalone `lint` check: **`BLOCKED`** under `META-01` (absent from `package.json` `scripts`/`devDependencies`; awaits explicit owner `N/A` approval).
- **Remaining Limitations & Next Owner Decision:** Final post-edit check of `#16` (`src/styles/index.css`) + `git diff --check`/`git status`/`git diff --stat` pending from auditor; then hand off for independent ChatGPT review, explicit `META-01` `lint` `N/A` approval, and owner approval before any commit/push or starting `R17-B`.

### 2027-01-01 — `R17` (`v0.7.0`) Specification Approval, Roadmap Sync & `R17-A` Kickoff

- **Outcome:** Synchronized `ROADMAP.md` and `PROGRESS.md` to the published `v0.6.0` baseline (PR #43 merged, tag `v0.6.0`, HEAD `d66fb44`, 4 release assets), recorded the owner-approved `R17`–`R19` (`v0.7.0`–`v1.0.0`) roadmap while retaining deferred `R16-C` + `R16-D` unassigned, and authored the formal approved `R17` (`v0.7.0`) specification in `docs/design/r17-v0.7.0-specification.md`.
- **Owner-approved design decisions (Osama Khan, 2027-01-01):**
  1. Clipboard: shared renderer utility first.
  2. Operation Builder: grouped, collapsible settings.
  3. Command visibility: expandable FFmpeg commands & explanations.
  4. Configuration panel: hide/restore without losing state.
  5. Workflow Editor: incrementally refine existing editor.
  6. Visual identity: correct existing themes while retaining pixel-inspired design.
- **Active objective:** `R17-A` (`A1`–`A9`) on branch `feat/r17a-functional-reliability` (base `d66fb44`). Pre-existing local `AGENTS.md` edit preserved untouched.
- **Verification (Phase 1 docs sync):** `npm run check:docs` — `PASS` (`verified 9 docs, 55 internal links/images, version consistency, and git diff --check`); prior `v0.6.0` test/build results remain historical evidence and are not claimed as newly run for `R17-A`.

### 2026-12-30 — `v0.6.0` Release Preparation (`R16-A` + `R16-B` Offline Toolkit Knowledge Center)

- **Outcome:** Committed `R16-A` (`a73fe92`) and `R16-B` (`83445ad`) cleanly (keeping `AGENTS.md` separate), saved the verbatim `R16-C` plan to `docs/design/r16c-v0.6.0-implementation-plan.md` as deferred, bumped `package.json` & `package-lock.json` to `0.6.0`, and updated `CHANGELOG.md`, `ROADMAP.md`, `README.md`, `PROGRESS.md`, and `docs/design/r16-v0.6.0-specification.md`.
- **Scope note:** `v0.6.0` ships `R16-A` + `R16-B` only; `R16-C` + `R16-D` (optional AI backend & UI) are deferred together to a future pre-`v1.0.0` release.
- **Verification:** `typecheck` PASS, `npm test` (`27` files, `242/242` tests) PASS, `build` PASS, `test:e2e` PASS, `check:docs` PASS, `website check:docs` PASS, `npm audit --omit=dev` (`0` vulns) PASS, `package:win` + `release:artifacts` + `verify-release-assets.mjs` PASS (`Setup`: `124,299,357` B SHA-256 `61e75a4b8aa839f0e62edbbc9c8965c8b083b6276b1779c62bbb255c05acf6f6`; Portable: `112,325,390` B SHA-256 `5d07f005eac7ac9d6953beffea9bd6d408801b40e8c40d1bd2d5c43ad4526c9d`).

### 2026-12-30 — Post-`v0.5.1` Sync & `R16` (`v0.6.0`) Design Specification

- **Outcome:** Synced `ROADMAP.md` and `PROGRESS.md` to reflect published `v0.5.1` (`e4ea8db`, PR #32, GitHub Release + 4 verified assets, and website PRs #33/#34 `a08dc0e` deployed via `Deploy Website` `47954642665`), and drafted the phased `R16` (`v0.6.0`) design specification in `docs/design/r16-v0.6.0-specification.md` covering `R16-A`..`R16-E` (Toolkit Knowledge Center, safe React Markdown renderer, `safeStorage`-encrypted opt-in AI credentials, SSRF-guarded endpoints, sanitized prompt context, and planned IPC/tests).
- **Files changed:** `docs/design/r16-v0.6.0-specification.md`, `ROADMAP.md`, `PROGRESS.md` (pre-existing local `AGENTS.md` edit and untracked `MediaForge-Studio-report.md` / `MediaForge-Studio/` preserved untouched).
- **Git/publication state:** Local working tree only — nothing committed or pushed.

### 2026-12-06 — R12-A Post-`v0.2.0` Stabilization (`fix/r12a-post-release-stabilization`)

- **Outcome:** Fixed two confirmed post-release gaps from `v0.2.0` verification: configured dot-separated `artifactName` templates in `package.json` (`build.nsis` and `build.portable`) so local/checksum filenames match GitHub Release asset names (`MediaForge.Studio.Setup.<version>.exe`, `MediaForge.Studio.<version>.exe`), updated `scripts/release-artifacts.mjs` (+ `.d.mts`) to include bundled `node_modules/electron` in `sbom.cdx.json` while excluding build-only devDependencies, added `tests/releaseArtifacts.test.ts` (3 tests), and added a `Windows SmartScreen & Unsigned Executables` section to `SECURITY.md`.
- **Files changed:** `package.json`, `scripts/release-artifacts.mjs`, `scripts/release-artifacts.d.mts`, `tests/releaseArtifacts.test.ts`, `SECURITY.md`.
- **Checks run and results:** `npm run typecheck` PASS, `npm test` (`14` files, `167/167` tests) PASS, `npm run build` PASS, `npm run test:e2e` PASS, `git diff --check` PASS.
- **Git/publication state:** Committed on local branch `fix/r12a-post-release-stabilization` (`c23978e`, from `main` `8a6f8cb`); nothing pushed.

### 2026-12-06 — R11 `v0.2.0` Integration, Verification & Release Preparation

- **Outcome:** Prepared and verified the `v0.2.0` release candidate on `feat/r11-release-v0.2.0` (branched from `main` after PR #13 R10-D merged at `bb0709e`). Bumped `package.json` and `package-lock.json` to `0.2.0`, ran the full verification suite (`typecheck`, `164/164` unit tests, `build`, `test:e2e`, `npm audit --omit=dev` 0 vulns), built Windows NSIS and portable executables (`npm run package:win`), generated `release/SHA256SUMS.txt` and CycloneDX `release/sbom.cdx.json` (`npm run release:artifacts`), and promoted `[Unreleased]` entries into `## [0.2.0] - 2026-12-06` in `CHANGELOG.md` alongside updated `ROADMAP.md`, `PROGRESS.md`, and `README.md`.
- **Files changed:** `package.json`, `package-lock.json`, `CHANGELOG.md`, `ROADMAP.md`, `PROGRESS.md`, `README.md`.
- **Checks run and results:**
  - `npm run typecheck`: PASS (exit 0)
  - `npm test`: PASS (`13` files, `164/164` tests passed in `1.21s`)
  - `npm run build`: PASS (`dist/` + `dist-electron/preload.cjs` 3.5kb + `dist-electron/main.cjs` 229.2kb)
  - `npm run test:e2e`: PASS (`ffmpeg 9.0.2`, `encoders: 18`, `verified: true`, `outputSizeBytes: 71280`)
  - `npm audit --omit=dev`: PASS (`0` vulnerabilities); `npm audit`: 12 dev-only advisories (11 mod, 1 high in `electron-builder` chain — unchanged from baseline)
  - `npm run package:win`: PASS (unsigned local build, `electron-builder` 26.18.0 + `electron` 45.6.1, x64) — `release/win-unpacked/MediaForge Studio.exe` (`250,807,296` B), `release/MediaForge Studio Setup 0.2.0.exe` (`124,211,138` B, `.blockmap` `131,254` B), `release/MediaForge Studio 0.2.0.exe` (`112,272,208` B)
  - `npm run release:artifacts`: PASS — `release/sbom.cdx.json` (`3,263` B, `sbomComponents: 6`, `includeDev: false`), `release/SHA256SUMS.txt` (`388` B):
    - `debce43e7c1ddf4039c436d1576ca35ed8b4a68d1b276510d65c16ea77cc89d3  MediaForge Studio 0.2.0.exe`
    - `bcd1d851438dd68d9851636a28121b7d290c5c0748ee9bdf030e982d13307f71  MediaForge Studio Setup 0.2.0.exe`
    - Note: `release/` also contained prior `0.1.0` `.exe` files, so `SHA256SUMS.txt` currently lists `0.1.0` entries too; clean `release/` of `0.1.0` binaries and re-run `npm run release:artifacts` before uploading `v0.2.0` GitHub Release assets.
  - `git diff --check`: PASS (exit 0)
- **Git/publication state:** On branch `feat/r11-release-v0.2.0` (from `main` `bb0709e`, base commit `1ce6d0d`), local only; untracked `MediaForge-Studio-report.md` preserved.
- **Blockers or owner decision:** Approve pushing `feat/r11-release-v0.2.0`, merging PR to `main`, tagging `v0.2.0`, and publishing the `v0.2.0` GitHub Release.
- **Next step:** With owner approval, push/merge `feat/r11-release-v0.2.0`, tag `v0.2.0`, clean prior `0.1.0` files from `release/`, and publish the `v0.2.0` GitHub Release.

### 2026-12-06 — R10-D Usability and Polish (`v0.2.0` Phase C-D)

- **Outcome:** Implemented and verified **R10.7 Offline FFmpeg Error Explanations** (added pure offline diagnostic module `explainFfmpegError(errorMessage?, stderrTail?)` in `shared/errorExplainer.ts` with `FfmpegErrorSeverity` and `FfmpegErrorExplanation` exported in `shared/types.ts` and re-exported from `shared/errorExplainer.ts`, covering `OUTPUT_EXISTS_NO_OVERWRITE`, `BINARY_NOT_FOUND`, `ENCODER_UNAVAILABLE`, `INVALID_INPUT_MEDIA`, `CONTAINER_CODEC_MISMATCH`, `PERMISSION_DENIED`, `INVALID_PROCESSING_RANGE`, `JOB_INTERRUPTED`, `JOB_CANCELLED`, and stack-trace-sanitized `FFMPEG_GENERIC_ERROR` fallback, integrated into `BatchQueue.tsx` Queue and Processing History views via collapsible `ErrorExplanationCard` without `dangerouslySetInnerHTML`) and **R10.8 Searchable Recipes, Keyboard Navigation & Accessibility** (enhanced `RecipeLibrary.tsx` search input `data-testid="recipe-search-input"` across built-in recipes and custom presets with clear button `data-testid="recipe-search-clear"`, `Escape` clear, `/` focus shortcut, and empty-state reset `data-testid="recipe-reset-filters-btn"`; added `Ctrl+1`..`Ctrl+4` tab switching in `App.tsx`, `Escape` closing Save Preset modal in `OperationBuilder.tsx` matching `SettingsModal.tsx`, full `role="tablist"`/`role="tab"`/`aria-selected`/`aria-controls`/`role="tabpanel"` + `ArrowLeft`/`ArrowRight`/`Home`/`End` navigation on sidebar, Queue/History, and category tabs, `aria-label` on icon-only buttons, and high-contrast `:focus-visible` focus rings in `src/styles/index.css`).
- **Files changed:** `shared/{types.ts,errorExplainer.ts}`, `src/App.tsx`, `src/components/{BatchQueue,RecipeLibrary,OperationBuilder}.tsx`, `src/styles/index.css`, `tests/errorExplainer.test.ts`, `PROGRESS.md`, `ROADMAP.md`, `CHANGELOG.md`, `README.md`.
- **Checks run and results:**
  - `npm run typecheck`: PASS (exit 0)
  - `npm test`: PASS (`13` files, `164/164` tests passed in `646ms`, including `tests/errorExplainer.test.ts`)
  - `npm run build`: PASS (`dist/` + `dist-electron/preload.cjs` 3.5kb + `dist-electron/main.cjs` 229.2kb)
  - `npm run test:e2e`: PASS (`ffmpeg 9.0.2`, `encoders: 18`, `verified: true`, `outputSizeBytes: 71280`)
  - `npm audit --omit=dev`: PASS (`0` vulnerabilities); `npm audit`: 12 dev-only advisories (11 mod, 1 high in `electron-builder` chain — unchanged from baseline)
  - `git diff --check`: PASS (exit 0)
  - Security & a11y audit (`git diff 6e3dd5f..HEAD`, 8 files): `toolkit/` and `package.json` (`0.1.0`) unmodified; `sanitizeErrorSummary` strips stack traces & caps at 200 chars; no `dangerouslySetInnerHTML`/`innerHTML`/`eval(`/ `shell: true`; searchable recipes, keyboard shortcuts (`Ctrl+1..4`, `/`, `Escape`, `ArrowLeft`/`ArrowRight`), ARIA `tablist`/`tab`/`tabpanel`/`dialog` roles, and `:focus-visible` outlines verified.
- **Git/publication state:** On branch `feat/r10d-usability-polish` (from `main` `6e3dd5f`), local only; untracked `MediaForge-Studio-report.md` preserved.
- **Blockers or owner decision:** Approve pushing `feat/r10d-usability-polish` and opening/merging PR to `main`.
- **Next step:** Merge R10-D PR after green CI, then begin **R11** (`v0.2.0` Integration, Verification & Release Preparation).

### 2026-12-06 — R10-C Workflow Productivity (`v0.2.0` Phase C-C)

- **Outcome:** Implemented and verified **R10.5 Persistent Batch Queue, Safe Interrupted-Job Recovery, Retry & Reorder** (added `'interrupted'` to `JobStatus` in `shared/types.ts`, atomic JSON persistence in `electron/queueStore.ts` bounded to `MAX_QUEUE_JOBS_STORED = 200` with prototype-pollution stripping & schema validation, `loadPersistedJobs` hydrating on startup without auto-executing FFmpeg, `running` jobs recovered as `interrupted` with `"Interrupted when app closed; ready to retry"`, `resumeQueue`, `retryJob` preserving `-n` overwrite safety, `reorderQueue` reordering `queued` jobs only, `shutdownAll` preserving `queued` jobs and marking active `running` job `interrupted`, plus `BatchQueue.tsx` / `App.tsx` recovery banner, **Resume Queue**, per-job **Retry**, and **Move Up / Move Down** controls), **R10.6 Processing History & Report Export** (added `ProcessingHistoryEntry`, `HistoryExportFormat`, `HistoryExportResult` in `shared/types.ts`, pure JSON/TXT/CSV formatters in `shared/historyReport.ts`, bounded atomic `history.json` persistence in `electron/historyStore.ts` up to `500` entries / `4 MiB`, typed IPC `history:{list,remove,clear,export}` via `dialog.showSaveDialog`, and `Processing History` sub-tab in `BatchQueue.tsx` with export JSON/Text, remove, and clear controls), and **F-009 FFplay Process Tracking & Concurrency Limits** (`PreviewProcessManager` in `electron/ffmpeg/previewManager.ts` replacing detached `ffplay` spawn, enforcing `MAX_CONCURRENT_FFPLAY_PREVIEWS = 2`, cleaning up on `exit`/`close`/`error`, and terminating on `before-quit`/`will-quit`).
- **Files changed:** `shared/{types.ts,historyReport.ts}`, `electron/{queueStore.ts,historyStore.ts,main.ts,preload.ts}`, `electron/ffmpeg/{runner.ts,previewManager.ts}`, `electron/security/ipcValidator.ts`, `src/App.tsx`, `src/components/BatchQueue.tsx`, `src/styles/index.css`, `tests/{queuePersistence.test.ts,historyAndPreview.test.ts}`, `PROGRESS.md`, `ROADMAP.md`, `CHANGELOG.md`, `README.md`.
- **Checks run and results:**
  - `npm run typecheck`: PASS (exit 0)
  - `npm test`: PASS (`12` files, `155/155` tests passed in `768ms`, including `tests/queuePersistence.test.ts` and `tests/historyAndPreview.test.ts`)
  - `npm run build`: PASS (`dist/` + `dist-electron/preload.cjs` 3.5kb + `dist-electron/main.cjs` 229.2kb)
  - `npm run test:e2e`: PASS (`ffmpeg 9.0.2`, `encoders: 18`, `verified: true`, `outputSizeBytes: 71280`)
  - `npm audit --omit=dev`: PASS (`0` vulnerabilities); `npm audit`: 12 dev-only advisories (11 mod, 1 high in `electron-builder` chain — unchanged from baseline)
  - `git diff --check`: PASS (exit 0)
  - Security & diff audit (`git diff 564a45d..HEAD`): `toolkit/` unmodified; startup `loadPersistedJobs` hydrates without calling `startQueue()`; `retryJob` re-validates output & preserves `-n`; `reorderQueue` never moves `running`/terminal jobs; `historyStore.ts` bounded (`500` entries, `4 MiB`), prototype-pollution stripped, atomic temp-file writes; `PreviewProcessManager` enforces max `2` concurrent `ffplay` processes & terminates on quit; IPC channels validated in `ipcValidator.ts`; no `dangerouslySetInnerHTML`/`innerHTML`/`eval(`/ `shell: true` and no R10-D scope creep.
- **Git/publication state:** On branch `feat/r10c-workflow-productivity` (from `main` `564a45d`), local only; untracked `MediaForge-Studio-report.md` preserved.
- **Blockers or owner decision:** Approve pushing `feat/r10c-workflow-productivity` and opening/merging PR to `main`.
- **Next step:** Merge R10-C PR after green CI, then begin **R10-D** (Usability and Polish).

### 2026-12-06 — R10-B Reusable Operations (`v0.2.0` Phase C-B)

- **Outcome:** Implemented and verified **R10.3 Expanded Recipe Library & Capability Checks** (expanded `shared/recipes.ts` from `12` to `33` validated recipes across `8` workflow categories: `remux-trim`, `convert`, `compression`, `editing`, `audio`, `subtitles`, `social-web`, `utilities` with `RECIPE_CATEGORIES`; added pure `checkRecipeCompatibility` in `shared/recipeCompatibility.ts` checking missing encoders, hardware availability, missing video/audio streams in `probeResult`, and container/codec incompatibilities; added category filter tabs with counts, compatibility badges, tooltips/inline reasons, and Apply gating in `RecipeLibrary.tsx`) and **R10.4 Custom Saved Presets** (added `CustomPreset`, `PresetBundle`, `SavePresetInput`, `PresetImportResult`, `PresetExportResult` in `shared/types.ts`; strict validator/sanitizer `shared/presets.ts` with prototype-pollution stripping, allowlisted `OperationConfig` fields/ranges, and `applyPresetToConfig`; atomic temp-file-and-rename persistence and bounded import/export in `electron/presets.ts`; narrow typed IPC channels `presets:list`, `presets:save`, `presets:delete`, `presets:export`, `presets:import` in `electron/main.ts`, `electron/preload.ts`, and `electron/security/ipcValidator.ts`; Save as Preset modal in `OperationBuilder.tsx` and preset apply/rename/delete/import/export UI with validation summary in `RecipeLibrary.tsx`).
- **Files changed:** `shared/{types.ts,recipes.ts,recipeCompatibility.ts,presets.ts}`, `electron/{presets.ts,main.ts,preload.ts}`, `electron/security/ipcValidator.ts`, `src/App.tsx`, `src/styles/index.css`, `src/components/{RecipeLibrary,OperationBuilder}.tsx`, `tests/{recipes.test.ts,presets.test.ts}`, `PROGRESS.md`, `ROADMAP.md`, `CHANGELOG.md`, `README.md`.
- **Checks run and results:**
  - `npm run typecheck`: PASS (exit 0)
  - `npm test`: PASS (`10` files, `146/146` tests passed in `1.69s`, including `tests/recipes.test.ts` and `tests/presets.test.ts`)
  - `npm run build`: PASS (`dist/` + `dist-electron/preload.cjs` 3.0kb + `dist-electron/main.cjs` 197.5kb)
  - `npm run test:e2e`: PASS (`ffmpeg 9.0.2`, `encoders: 18`, `verified: true`, `outputSizeBytes: 71280`)
  - `npm audit --omit=dev`: PASS (`0` vulnerabilities); `npm audit`: 12 dev-only advisories (11 mod, 1 high in `electron-builder` chain — unchanged from baseline)
  - `git diff --check`: PASS (exit 0)
  - Security & diff audit (`git diff c7cf16c..HEAD`): `toolkit/` unmodified; prototype-pollution keys (`__proto__`, `constructor`, `prototype`) stripped, `MAX_PRESET_BUNDLE_BYTES = 1 MiB`, `MAX_PRESETS_PER_BUNDLE = 200`, `MAX_PRESETS_STORED = 500`, `registerSecureHandler` payload/ID validation, atomic persistence, and no `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`shell: true`.
- **Git/publication state:** On branch `feat/r10b-reusable-operations` (from `main` `c7cf16c`), local only; untracked `MediaForge-Studio-report.md` preserved.
- **Blockers or owner decision:** Approve pushing `feat/r10b-reusable-operations` and opening/merging PR to `main`.
- **Next step:** Merge R10-B PR after green CI, then begin **R10-C** (Workflow Productivity).

### 2026-12-05 — R10-A Media Intelligence (`v0.2.0` Phase C-A)

- **Outcome:** Implemented and verified **R10.1 Advanced Media Inspector** (extended `ffprobe` extraction for color primaries/transfer/space/range, pixel format, bit depth, confirmed vs inferred HDR status, stream dispositions, chapters, sanitized container/stream tags, metadata provenance `measured`/`reported`/`estimated`/`inferred`/`unavailable`, JSON & human-readable text report export via `shared/mediaReport.ts`, and interactive stream selection in `MediaInspector.tsx`) and **R10.2 Target-Size Compression Assistant** (deterministic target-size MB/GB bitrate calculator in `shared/compression.ts`, `compress-target-size` recipe, H.264/H.265/AV1 codec selection gated by detected encoders including `av1_nvenc`/`av1_qsv`/`av1_amf`, optional resolution reduction, PowerShell & Bash 1-pass/2-pass previews, sequential 2-pass execution with unique per-job temp passlog dirs cleaned in `finally`, `-n` overwrite protection, and FFprobe target-achieved verification).
- **Files changed:** `shared/{types.ts,recipes.ts,compression.ts,mediaReport.ts}`, `electron/ffmpeg/{prober.ts,commandBuilder.ts,runner.ts}`, `electron/security/ipcValidator.ts`, `src/App.tsx`, `src/styles/index.css`, `src/components/{MediaInspector,OperationBuilder,RecipeLibrary,CommandPreview,BatchQueue}.tsx`, `tests/{prober.test.ts,compression.test.ts,twoPassAndTargetSize.test.ts,recipes.test.ts}`, `PROGRESS.md`, `ROADMAP.md`, `CHANGELOG.md`, `README.md`.
- **Checks run and results:**
  - `npm run typecheck`: PASS (exit 0)
  - `npm test`: PASS (`9` files, `135/135` tests passed in `722ms`)
  - `npm run build`: PASS (`dist/` + `dist-electron/preload.cjs` 2.5kb + `dist-electron/main.cjs` 155.7kb)
  - `npm run test:e2e`: PASS (`ffmpeg 9.0.2`, `encoders: 18`, `verified: true`, `outputSizeBytes: 71280`)
  - `npm audit --omit=dev`: PASS (`0` vulnerabilities); `npm audit`: 12 dev-only advisories (11 mod, 1 high in `electron-builder` chain)
  - `git diff --check`: PASS (exit 0)
  - Real-FFmpeg scenarios (4s `640x360` H.264/AAC `634443` B): 1-pass `libx264` 0.5 MB target -> `485052` B (`targetAchieved: true`); 2-pass `libx264` 0.4 MB target -> `392715` B (`targetAchieved: true`, `sawPass1: true`, `sawPass2: true`, `passLogClean: true`); `-n` overwrite refused & sentinel preserved.
  - Security & diff audit (`git diff a0ee3e1..HEAD`): `toolkit/` unmodified; `ipcValidator.ts` validates all new fields; `shell: false`, `-n` default, and no `dangerouslySetInnerHTML`/`eval`.
- **Git/publication state:** On branch `feat/r10a-media-intelligence` (from `main` `a0ee3e1`), local only; untracked `MediaForge-Studio-report.md` preserved.
- **Blockers or owner decision:** Approve pushing `feat/r10a-media-intelligence`, opening/merging PR to `main`, and optionally merging passing Dependabot PRs (#3, #4, #6, #7).
- **Next step:** Merge R10-A PR after green CI, then begin **R10-B** (Reusable Operations).

### 2026-12-05 — R9 Dependency Security, CI Maintenance & Release Reliability (`v0.2.0` Phase B)

- **Outcome:** Upgraded `electron` (`35.7.5` -> `45.6.1`), `electron-builder` (`25.1.8` -> `26.18.0`), and `vitest` (`3.2.7` -> `5.1.2`), and ran `npm audit fix` (`tar` high resolved; remaining 6 moderate are dev-only `minimatch` in `electron-builder`). Added `.github/dependabot.yml`, CI `npm audit --omit=dev` gate, and `scripts/release-artifacts.mjs` (`SHA256SUMS.txt` + CycloneDX 1.5 `sbom.cdx.json`). Rebuilt and verified Windows NSIS + portable `.exe` artifacts (`package:win`) and evaluated code-signing feasibility (unsigned by default; Windows Authenticode / Azure Trusted Signing documented for future owner decision).
- **Files changed:** `package.json`, `package-lock.json`, `.github/dependabot.yml` (new), `.github/workflows/ci.yml`, `scripts/release-artifacts.mjs` (new), `PROGRESS.md`, `CHANGELOG.md`.
- **Checks run and results:**
  - `npm run typecheck`: PASS
  - `npm test`: PASS (`6` files, `118/118` tests on Vitest 5.1.2)
  - `npm run build`: PASS
  - `npm run test:e2e`: PASS (`6/6` assertions, `6/6` DOM checks on Electron 45.6.1)
  - `npm run package:win`: PASS (`MediaForge Studio Setup 0.1.0.exe` + `MediaForge Studio 0.1.0.exe`)
  - `npm run release:artifacts`: PASS (`release/SHA256SUMS.txt` + `release/sbom.cdx.json`)
  - `npm audit --omit=dev`: PASS (`0` vulnerabilities)
- **Git/publication state:** On branch `feat/r9-dependencies-release` (from `main` `cedfa02`), uncommitted locally.
- **Blockers or owner decision:** Approve committing, pushing, and opening/merging PR for R9, and share product priorities for **R10** (`v0.2.0` Phase C).
- **Next step:** Merge R9 PR after green CI, then begin **R10**.

### 2026-12-05 — R8 Security Hardening (`v0.2.0` Phase A)

- **Outcome:** Completed R8 threat model, runtime IPC/sender validation, Electron navigation/popup/permission/CSP hardening, canonical filesystem/media path protection (`pathSafety.ts`), pure FFmpeg `commandBuilder.ts` allowlists/range checks/filter escaping, bounded runner log/progress buffers, and security regression test suites (`+72` new tests, `118/118` total). Updated [ROADMAP.md](ROADMAP.md) to align with R8–R11 and `v0.3.0`–`v1.0.0`.
- **Files changed:** `electron/security/ipcValidator.ts` (new), `electron/security/pathSafety.ts` (new), `electron/main.ts`, `electron/settings.ts`, `index.html`, `electron/ffmpeg/commandBuilder.ts`, `electron/ffmpeg/runner.ts`, `electron/ffmpeg/prober.ts`, `electron/ffmpeg/detector.ts`, `tests/ipcSecurity.test.ts` (new), `tests/commandBuilderSecurity.test.ts` (new), `tests/runnerSecurity.test.ts` (new), `ROADMAP.md`, `CHANGELOG.md`, `PROGRESS.md`.
- **Checks run and results:**
  - `npm run typecheck`, `npm test` (`118/118`), `npm run build`, `npm run test:e2e`, `npm audit --omit=dev` (`0` vulnerabilities), `git diff --check`: PASS.
  - `npm audit`: 21 devDependency advisories (deferred to R9).
- **Git/publication state:** On branch `feat/r8-security-hardening` (from `main` `a5ce996`), uncommitted locally; remote CI pending push/PR.
- **Blockers or owner decision:** Owner approval required to commit, push `feat/r8-security-hardening`, and open a PR to `main`.
- **Next step:** Commit/push R8 PR with owner approval, verify green CI, merge PR, and begin **R9** (dependency advisories & release reliability).

### 2026-12-05 — R7 Verification, Security Audit & Critical Fixes

- **Outcome:** Completed R7 local verification, Electron/FFmpeg security audit, and realistic FFmpeg safety checks. Fixed two High-severity bugs (`prober.ts`/`runner.ts` cross-platform basename handling causing Ubuntu CI failure, and `runner.ts` `SIGKILL` fallback never firing after `SIGINT`) and updated `.github/workflows/ci.yml` (`checkout@v5`, `setup-node@v6`).
- **Files changed:** `electron/ffmpeg/prober.ts`, `electron/ffmpeg/runner.ts`, `tests/runner.test.ts`, `.github/workflows/ci.yml`, `PROGRESS.md`, `CHANGELOG.md`, `ROADMAP.md`.
- **Checks run and results:**
  - `npm run typecheck`: PASS (exit 0).
  - `npm test`: PASS (`3` files, `46/46` tests passed).
  - `npm run build`: PASS (`dist/` + `dist-electron/`).
  - `npm run test:e2e`: PASS (`6/6` assertions, `6/6` DOM checks against Electron 35 + FFmpeg 9.0.2).
  - `npm audit --omit=dev`: PASS (`0` vulnerabilities); `npm audit`: `21` devDependency advisories.
  - `toolkit/` file count: `40` files.
  - Local FFmpeg 9.0.2 scenarios: spaced + Unicode paths PASS, `-n` overwrite protection PASS (`sentinelPreserved: true`), corrupt input fails cleanly with no output.
- **Git/publication state:** R7 fixes are ready locally on `main` (ahead of `62521e9`), awaiting owner approval to commit, push, and enable branch protection.
- **Blockers or owner decision:** Owner approval needed to push R7 fixes to `origin/main` and enable branch protection on `main` once CI turns green.
- **Next step:** Commit & push R7 fixes with owner approval, confirm green CI on `ubuntu-latest` and `windows-latest`, then plan `v0.2.0` hardening + features.

### 2026-12-05 — Permanent Governance & Progress Tracking Setup

- **Outcome:** Installed permanent maintainer instructions (`AGENTS.md`), lightweight agent pointers (`CLAUDE.md`, `.github/copilot-instructions.md`), migrated `PROGRESS.md` to the structured tracking template while preserving all R1–R6 history, created `ROADMAP.md` and `CHANGELOG.md`, and inspected remote GitHub settings, CI, and `v0.1.0` release.
- **Files changed:** `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `PROGRESS.md`, `ROADMAP.md`, `CHANGELOG.md`, `README.md`, `CONTRIBUTING.md`.
- **Checks run and results:**
  - `git status -sb`, `git log -n 10 --oneline`: PASS (`main` at `f269e47`, untracked `MediaForge-Studio-report.md` preserved).
  - `gh repo view`, `gh release view v0.1.0`, `gh run view 47247755113`, `gh api .../protection`: PASS (discovered `v0.1.0` release exists, `main` is unprotected, and `ubuntu-latest` CI fails at `tests/runner.test.ts:204:29`).
  - Application test/build scripts (`typecheck`, `test`, `build`, `test:e2e`, `package`): NOT RUN (governance-only phase; scheduled for R7).
- **Git/publication state:** Committed governance/documentation files only and pushed to `origin/main` as authorized.
- **Blockers or owner decision:** `main` branch protection is not yet enabled, and `ubuntu-latest` CI is failing. Owner approval will be requested before changing GitHub branch protection or starting R7 code fixes.
- **Next step:** Start **R7** to run all local verification checks, fix the Ubuntu unit test failure, and complete the security/architecture baseline audit.
