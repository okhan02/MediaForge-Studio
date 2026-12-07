import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkReadmeReleaseLinks, runDocChecks } from '../scripts/check-docs.mjs';
import { generateChecksums } from '../scripts/release-artifacts.mjs';
import { verifyReleaseArtifactsDir } from '../scripts/verify-release-assets.mjs';

describe('check:docs release link and drift validation', () => {
  it('passes on the current repository state', () => {
    const result = runDocChecks();
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('fails when README contains a stale v0.2.0 download link even if current version appears elsewhere', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'),
    );
    const version = pkg.version;

    const staleReadme = [
      `[![Release v0.2.0](https://img.shields.io/github/v/release/okhan02/MediaForge-Studio?label=release)](https://github.com/okhan02/MediaForge-Studio/releases/tag/v0.2.0)`,
      `- **Latest Release:** [v0.2.0 on GitHub Releases](https://github.com/okhan02/MediaForge-Studio/releases/tag/v0.2.0)`,
      `## v${version} Performance & Quality Highlights`,
      `Download MediaForge.Studio.Setup.0.2.0.exe or MediaForge.Studio.0.2.0.exe`,
    ].join('\n');

    const errors = checkReadmeReleaseLinks(staleReadme, version);
    expect(errors.length).toBeGreaterThanOrEqual(4);
    expect(errors.some((e: string) => e.includes('/releases/tag/v0.2.0'))).toBe(true);
    expect(errors.some((e: string) => e.includes('MediaForge.Studio.Setup.0.2.0.exe'))).toBe(true);
  });
});

describe('verifyReleaseArtifactsDir', () => {
  it('passes when both versioned EXEs, SHA256SUMS.txt, and sbom.cdx.json are valid', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mfs-verify-pass-'));
    try {
      const version = '0.4.0';
      fs.writeFileSync(path.join(tmpDir, `MediaForge.Studio.Setup.${version}.exe`), 'setup-bin');
      fs.writeFileSync(path.join(tmpDir, `MediaForge.Studio.${version}.exe`), 'portable-bin');
      generateChecksums(tmpDir);
      fs.writeFileSync(
        path.join(tmpDir, 'sbom.cdx.json'),
        JSON.stringify({
          bomFormat: 'CycloneDX',
          specVersion: '1.5',
          metadata: { component: { name: 'mediaforge-studio', version } },
          components: [{ name: 'electron', version: '45.6.1' }],
        }),
      );

      const res = verifyReleaseArtifactsDir(tmpDir, version);
      expect(res.ok).toBe(true);
      expect(res.verifiedFiles).toHaveLength(2);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('fails when an expected EXE is missing or SHA-256 does not match', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mfs-verify-fail-'));
    try {
      const version = '0.4.0';
      const setupPath = path.join(tmpDir, `MediaForge.Studio.Setup.${version}.exe`);
      fs.writeFileSync(setupPath, 'setup-bin');
      generateChecksums(tmpDir);
      // Corrupt setup binary after checksum generation and omit portable binary
      fs.writeFileSync(setupPath, 'tampered-bin');
      fs.writeFileSync(
        path.join(tmpDir, 'sbom.cdx.json'),
        JSON.stringify({
          bomFormat: 'CycloneDX',
          metadata: { component: { version } },
          components: [{ name: 'electron', version: '45.6.1' }],
        }),
      );

      const res = verifyReleaseArtifactsDir(tmpDir, version);
      expect(res.ok).toBe(false);
      expect(res.errors.some((e: string) => e.includes('SHA-256 mismatch'))).toBe(true);
      expect(
        res.errors.some((e: string) =>
          e.includes(`Missing expected Windows release binary: MediaForge.Studio.${version}.exe`),
        ),
      ).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
