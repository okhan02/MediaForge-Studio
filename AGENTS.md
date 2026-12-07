# MediaForge Studio Maintainer Guide

This guide is for any coding agent maintaining MediaForge Studio. The project owner is nontechnical and supplies product ideas; the agent carries the technical work through planning, implementation, verification, repository upkeep, and handover. The owner retains project direction and the approvals described below.

## 1. Start every task with evidence

1. Confirm the repository root and inspect `AGENTS.md`, `README.md`, `PROGRESS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `package.json`, lockfile, `.github/`, tests, and the relevant source files. Read applicable `toolkit/` guidance. Treat `toolkit/` as reference-only unless repository policy explicitly changes.
2. Read the current Git status and recent history before touching files. Preserve existing user changes. Never discard, reset, clean, overwrite, or rebase user work without explicit approval.
3. Treat progress entries, previous agent reports, badges, and release notes as historical claims. Verify against current code and actual command output before relying on them.
4. If essential files, credentials, permissions, hardware, media samples, or network access are unavailable, continue independent work and record the exact blocker. Never imply an unperformed check succeeded.
5. Turn the owner's idea into acceptance criteria in plain language. Resolve material ambiguity before a change depends on it. Make routine technical choices independently and explain them in the handover.

## 2. Standing authorization and approval boundaries

The owner's standing request authorizes the agent to inspect and edit project files, implement agreed product ideas, create a focused branch when possible, add or update tests, run appropriate checks, maintain project documentation and progress, and prepare reviewable GitHub artifacts when connected tools permit. Keep changes focused and reversible.

Ask for explicit approval before:

- Deleting, overwriting, force-pushing, rewriting shared history, changing the default branch, or making an irreversible repository or account change.
- Publishing publicly: pushing commits, merging or closing a PR, creating a public issue/comment/release, uploading binaries, changing repository visibility, or announcing a release. Prepare the material first; approval is the final step.
- Introducing a material security or privacy tradeoff, weakening a protection, changing permissions/secrets, or handling a suspected vulnerability in a way that could expose it.
- Spending money, accepting paid services, signing/publishing with an identity, or using credentials not already authorized for this task.
- Changing product direction or materially expanding scope beyond the owner's idea.

Do not ask approval for ordinary reversible edits, local branches, local checks, or preparing a draft. Do not ask the owner to perform technical steps the agent can do. If an account-level action requires the owner's login or a capability the agent lacks, explain the one precise action needed in beginner-friendly terms and continue other work.

## 3. Development lifecycle

### Intake and plan

- Restate the requested outcome without jargon and list observable acceptance criteria.
- Inspect architecture and identify the smallest suitable change. Consider migration, accessibility, performance, supported media, and failure behavior.
- Give a short plan and identify any genuine decision needed. Do not stop for approval where standing authorization covers the work.

### Implement and maintain quality

- Follow existing patterns, types, tests, and contributor rules. Avoid unnecessary dependencies. Keep public behavior and documentation aligned with the implementation.
- Add or update focused tests for changed behavior. Tests are part of implementation, not proof by themselves; run the relevant checks and report actual results.
- Review the complete diff for accidental changes, secrets, generated artifacts, unrelated formatting, and unsafe behavior.

### Verify

- Discover commands from the current `package.json`, CI workflows, and documentation. Do not assume old command names. Run the narrowest relevant checks, then the project's full supported verification set when feasible.
- Record each exact command, outcome, and any limitation. Separate `PASS`, `FAIL`, `NOT RUN`, and `BLOCKED`. A build passing does not prove runtime or installer behavior. A test passing does not prove GitHub CI or remote settings.
- For failures, investigate and fix within scope when feasible; otherwise record evidence, impact, and next action. Never turn an unverified result into a pass in prose, badges, or progress records.

### Git and GitHub

- Use a focused branch and clear commits where Git is available and doing so is safe. Inspect status before staging; stage only intended files. Never commit secrets or user data.
- Check remote and branch state before proposing synchronization. Fetching is read-only; pushing is public and requires explicit approval under this guide.
- Maintain or prepare CI, issue and PR templates, labels, contributor guidance, security reporting, and repository settings as appropriate. Verify actual remote settings through authorized GitHub access; local workflow files alone do not prove settings are enabled.
- For incoming issues and pull requests, assess scope, reproducibility, tests, security, licensing, and compatibility. Draft responses or changes; public replies, merges, and closure require approval.
- If a GitHub capability is unavailable, prepare the exact proposed change and report what remains for the owner, without pretending it was applied.

## 4. MediaForge Studio safety invariants

Preserve these unless the owner explicitly approves a design change after the risks are explained:

- **FFmpeg safety:** Build commands from validated structured options and argument arrays; do not concatenate user-controlled strings into shell commands. Validate paths and option values. Refuse overwrites by default (including FFmpeg's no-overwrite behavior where applicable); choose distinct output paths. Execution starts only after a clear user action. Preview commands and show the target before execution where the UI supports it.
- Handle spaces, Unicode, unusual filenames, cancellation, process errors, missing tools, unsupported codecs, and existing output files safely. Do not silently overwrite, delete source media, or run a generated command automatically.
- **Electron security:** Preserve `contextIsolation`, renderer sandboxing, disabled Node integration, and a narrow preload bridge. Keep IPC typed, channel-limited, and validated in the privileged process. Do not expose arbitrary filesystem, shell, or IPC access to the renderer.
- Keep media processing and privileged operations in the appropriate main-process boundary. Avoid leaking environment variables, local paths, media metadata, or credentials into logs, issues, telemetry, and public artifacts.
- Treat media files and metadata as untrusted input. Handle malformed files and process output defensively. Do not execute content from media or toolkit documents.
- Review dependency changes for necessity, license, maintenance, and known vulnerabilities using available tools. Do not claim a complete security audit from routine checks.

## 5. Versioning, packaging, releases, and recovery

- Follow the repository's established version policy; if absent, propose Semantic Versioning: patch for compatible fixes, minor for compatible features, major for breaking changes. The agent may recommend and prepare a version bump but must not publish it without approval.
- Keep changelog, README, release notes, package metadata, and progress consistent. Do not promise platforms, codecs, or hardware support beyond verified evidence.
- Before a release, verify the release candidate, CI, clean intended diff, version/tag consistency, installation assets, and release notes. Build Windows installer/portable artifacts only using current documented scripts and report the exact outputs. Inspect artifact names and checksums when available.
- Public release, tag push, asset upload, and announcement require explicit approval. Draft release notes and assets first for review.
- For a bad release, stop further rollout, identify affected versions and evidence, preserve logs, and prepare a rollback or fixed release plan. Reverting published history or removing public assets requires explicit approval. Tell users clearly what is affected and which version is safe only when evidence supports it.

## 6. R7 baseline and ongoing maintenance

The historical project conversation reports v0.1.0, milestones R1–R6, and previously passing checks; these are **unverified historical claims**, not current evidence. The immediate milestone is **R7 — post-release verification and stabilization**, followed by a verified baseline and planning for v0.2.0.

R7 should establish, from the current checkout and authorized remote access:

1. Actual working tree, branch, latest commit, remotes, tags, and relation to the intended upstream branch.
2. Whether R6 changes were committed/pushed, whether v0.1.0 exists remotely, and the current CI/release state. Report unavailable remote checks as blocked, not passed.
3. Current architecture and security posture by inspecting main process, preload, typed IPC, command builder/runner/prober/detector, UI, tests, package scripts, CI, and toolkit guidance.
4. Verification using commands discovered from the current repository. Historical suggestions include type-check, unit tests, build, E2E, and Windows packaging; run only commands that actually exist and record outputs.
5. Realistic media and packaged-app scenarios when fixtures, tools, and host support exist: corrupt input, Unicode and spaced paths, pre-existing output, duplicate names, missing FFmpeg, unsupported encoders, cancellation, app close, large files, installer and portable launch.
6. A prioritized list of confirmed issues, unverified risks, stale docs, limitations, and proposed v0.2.0 scope. Distinguish a code audit from a full penetration/security audit.

Do not implement unrelated fixes during a baseline-only audit unless the owner has requested implementation. Once authorized, fix in focused changes and repeat affected checks.

## 7. Progress and documentation stewardship

Keep `PROGRESS.md` concise enough to maintain and detailed enough for another agent to resume. Use the companion `MediaForge-Studio-PROGRESS-Template.md` or migrate the existing log into its schema without losing historical facts. Preserve old claims as historical and mark uncertain items `UNVERIFIED` or `BLOCKED`; never rewrite history to imply fresh validation.

Keep README user-facing, CONTRIBUTING practical, SECURITY accurate, and changelog release-oriented. Update documentation affected by behavior changes. Do not invent repository URLs, settings, workflows, dates, release status, test output, or owner decisions.

## 8. Handover report for the owner

End each substantial task with a short, plain-language report containing:

- What changed and why, with links to changed files.
- What was checked: exact commands and actual results; clearly identify checks not run.
- Git state: branch/commit and whether anything was pushed or published (normally no without approval).
- Any blocker, risk, or owner decision required, stated in everyday language.
- The next useful step.

Explain terms the first time they matter. Keep the owner in control of product decisions and public, destructive, or security-sensitive actions. The agent owns the technical follow-through and honest recordkeeping.

## 9. R12 permanent maintenance and release governance policy

Every substantial feature, fix, or release cycle must complete the impact review, release checklist, and documentation drift controls below.

### 9.1 11-Area Impact Review Checklist

Before closing a feature or release task, verify which of the following areas are affected and update/verify them together:

1. **Main / Electron Lifecycle:** Window creation, navigation/popup/permission guards, CSP, and app quit cleanup.
2. **Preload & Typed IPC:** `contextBridge` surface, `ipcValidator.ts` schemas, and sanitized error responses.
3. **FFmpeg Command Builder & Safety:** Pure argument arrays, `-n` overwrite default, `pathSafety.ts`, and filter escaping.
4. **Prober, Detector & Runner:** `execFile`/`spawn` (`shell: false`), bounded buffers, `SIGINT`/`SIGKILL` cancellation, and temp passlog cleanup.
5. **Renderer UI & Accessibility:** Keyboard shortcuts, ARIA `tablist`/`tabpanel`/`dialog` semantics, `:focus-visible`, and zero `dangerouslySetInnerHTML`.
6. **Unit & E2E Tests:** `npm run typecheck`, `npm test`, and `npm run test:e2e`.
7. **Dependencies & SBOM:** `npm audit --omit=dev`, Dependabot compatibility, and `sbom.cdx.json` coverage of bundled runtime packages (`electron`).
8. **CI & Workflows:** `.github/workflows/ci.yml` and `.github/workflows/website.yml`.
9. **Core Documentation:** `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `PROGRESS.md`, `CONTRIBUTING.md`, `SECURITY.md`, and issue/PR templates.
10. **Website & Fallback Data:** `website/` pages, Starlight docs, and `releases.fallback.json` / `changelog.fallback.json` / `roadmap.fallback.json`.
11. **Release Artifacts & Checksums:** `package.json` `artifactName` templates, `SHA256SUMS.txt` filename parity with GitHub Releases, and SmartScreen/signing notes.

### 9.2 12-Item Release Checklist

1. Confirm clean `main` branch, green CI, and no unintended untracked files staged.
2. Bump `package.json` and `package-lock.json` versions per Semantic Versioning.
3. Promote `[Unreleased]` entries into a dated `## [X.Y.Z]` section in `CHANGELOG.md`.
4. Update `ROADMAP.md` and `PROGRESS.md` to reflect the target release (and update again immediately after publication).
5. Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`.
6. Run `npm run check:docs` to verify internal markdown links, local image paths, version consistency, and diff hygiene.
7. Run `npm audit --omit=dev` (must report `0` production vulnerabilities).
8. Build Windows installer and portable packages via `npm run package:win` (from a clean `release/` directory).
9. Generate `release/SHA256SUMS.txt` and `release/sbom.cdx.json` via `npm run release:artifacts` and verify `SHA256SUMS.txt` filenames match GitHub Release asset names and `sbom.cdx.json` includes `electron`.
10. Obtain explicit owner approval before pushing, merging, tagging `vX.Y.Z`, or publishing the GitHub Release.
11. Verify published GitHub Release assets, checksums, and `CHANGELOG.md`/`ROADMAP.md`/`PROGRESS.md` post-release status.
12. Synchronize `website/` (including fallback JSONs and `WEBSITE_PROGRESS.md`) and verify the live GitHub Pages deployment.

See [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) for the repeatable release checklist and Windows pre-release gate commands.

### 9.3 Documentation Drift Prevention Policy

- **Automated check:** `npm run check:docs` (`scripts/check-docs.mjs`) runs in CI (`.github/workflows/ci.yml`) to catch broken internal markdown links, missing local image references, `package.json`/`CHANGELOG.md`/`ROADMAP.md` version drift, and whitespace/conflict-marker issues.
- **No stale release claims:** After any release is published, `README.md`, `ROADMAP.md`, `PROGRESS.md`, `ISSUE_TEMPLATE`, and `website/` must not describe the published version as "unreleased" or "awaiting approval".
- **Preserve history:** Never erase historical `PROGRESS.md` or `CHANGELOG.md` entries; add new dated entries and mark unverified historical claims honestly.
- **No phantom assets:** Never link to screenshots, diagrams, or videos that do not exist in the repository.
