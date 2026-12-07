# MediaForge Studio Release Checklist

This checklist applies to every release of MediaForge Studio. Read the current version from `package.json` rather than hardcoding a version number.

## 1. Version, Tag & Documentation Consistency

1. Confirm clean `main` branch (`git status -sb`) and passing CI (`ubuntu-latest` + `windows-latest`).
2. Bump `package.json` and `package-lock.json` to `<version>` (`MAJOR.MINOR.PATCH`).
3. Move `[Unreleased]` entries into `## [<version>] - YYYY-MM-DD` in [CHANGELOG.md](../CHANGELOG.md).
4. Update [ROADMAP.md](../ROADMAP.md) and [PROGRESS.md](../PROGRESS.md) for the target release.
5. Verify [README.md](../README.md):
   - Release badge and Windows download links point to `https://github.com/okhan02/MediaForge-Studio/releases/latest`.
   - Quick Installation lists `MediaForge.Studio.Setup.<version>.exe`, `MediaForge.Studio.<version>.exe`, `SHA256SUMS.txt`, and `sbom.cdx.json`.
   - No stale `Upcoming Release Candidate` / `Release Candidate Prepared` label remains on `<version>`.
   - Historical demo/screenshot captions remain accurately labeled with their original version.
6. Run `npm run check:docs` (validates internal links, version consistency, release badge/download links, and `git diff --check`).
7. Run website checks (`npm --prefix website run check:releases`, `check:docs`, `check:demos`).

## 2. Windows Pre-Release Gate & Artifact Verification

1. Run local or manually triggered **Windows Preflight** (`.github/workflows/windows-preflight.yml`, `workflow_dispatch`):
   - `npm audit --omit=dev` (must report `0` production vulnerabilities).
   - `npm run typecheck`, `npm test`, `npm run build`, `npm run check:docs`.
   - `npm run test:e2e` on Windows with FFmpeg/FFprobe/FFplay available.
2. Clean `release/` and build Windows packages:
   - `npm run package:win`
   - `npm run release:artifacts`
3. Verify artifacts with `node scripts/verify-release-assets.mjs`:
   - Both `MediaForge.Studio.Setup.<version>.exe` and `MediaForge.Studio.<version>.exe` exist.
   - `SHA256SUMS.txt` exists and every `.exe` SHA-256 digest matches.
   - `sbom.cdx.json` is valid CycloneDX 1.5 for `mediaforge-studio@<version>` and includes `electron`.

## 3. Manual Owner Approval & Publication

1. Obtain explicit owner approval before pushing, merging, tagging `v<version>`, or publishing the GitHub Release.
2. Merge the release PR into `main`, create annotated tag `v<version>` on `main`, and push the tag.
3. Publish GitHub Release `v<version>` with all 4 verified assets (`MediaForge.Studio.Setup.<version>.exe`, `MediaForge.Studio.<version>.exe`, `SHA256SUMS.txt`, `sbom.cdx.json`) and SmartScreen unsigned-binary notes.

## 4. Post-Publish Verification

1. Verify `gh release view v<version>` shows `isDraft: false` and all 4 assets.
2. Verify `https://github.com/okhan02/MediaForge-Studio/releases/latest` resolves to `v<version>`.
3. Sync `website/src/data/releases.fallback.json` (and `PROGRESS.md` / `ROADMAP.md` / `website/` pages) to published `v<version>`, trigger `Deploy Website` on `main`, and verify `https://okhan02.github.io/MediaForge-Studio/downloads/` serves the `v<version>` links.
