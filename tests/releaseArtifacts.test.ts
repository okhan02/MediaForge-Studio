import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildCycloneDxSbom,
  generateChecksums,
} from '../scripts/release-artifacts.mjs';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('release-artifacts SBOM & checksum generation', () => {
  it('includes bundled electron runtime in release SBOM while excluding build-only devDependencies', () => {
    const pkg = {
      name: 'mediaforge-studio',
      version: '0.2.0',
      license: 'Apache-2.0',
    };
    const lock = {
      packages: {
        '': { name: 'mediaforge-studio', version: '0.2.0' },
        'node_modules/react': {
          version: '19.0.0',
          license: 'MIT',
          integrity: `sha512-${Buffer.from('react-hash').toString('base64')}`,
        },
        'node_modules/electron': {
          version: '45.6.1',
          dev: true,
          license: 'MIT',
          integrity: `sha512-${Buffer.from('electron-hash').toString('base64')}`,
        },
        'node_modules/typescript': {
          version: '5.9.3',
          dev: true,
          license: 'Apache-2.0',
        },
        'node_modules/electron-builder': {
          version: '26.18.1',
          dev: true,
          license: 'MIT',
        },
      },
    };

    const releaseSbom = buildCycloneDxSbom(pkg, lock, { includeDev: false });
    const releaseNames = releaseSbom.components.map((c) => c.name);

    expect(releaseSbom.bomFormat).toBe('CycloneDX');
    expect(releaseSbom.specVersion).toBe('1.5');
    expect(releaseSbom.metadata.component.name).toBe('mediaforge-studio');
    expect(releaseNames).toEqual(['electron', 'react']);
    expect(releaseSbom.components[0]?.hashes?.[0]?.alg).toBe('SHA-512');

    const fullSbom = buildCycloneDxSbom(pkg, lock, { includeDev: true });
    expect(fullSbom.components.map((c) => c.name)).toEqual([
      'electron-builder',
      'electron',
      'react',
      'typescript',
    ]);
  });

  it('writes SHA256SUMS.txt with dot-normalized artifact filenames and ignores non-release files', () => {
    const dir = makeTempDir('mf-checksums-');
    const setupName = 'MediaForge.Studio.Setup.0.2.0.exe';
    const portableName = 'MediaForge.Studio.0.2.0.exe';
    const setupBytes = Buffer.from('setup-binary-payload');
    const portableBytes = Buffer.from('portable-binary-payload');

    fs.writeFileSync(path.join(dir, setupName), setupBytes);
    fs.writeFileSync(path.join(dir, portableName), portableBytes);
    fs.writeFileSync(path.join(dir, 'latest.yml'), 'version: 0.2.0\n');
    fs.writeFileSync(path.join(dir, 'sbom.cdx.json'), '{}');

    const entries = generateChecksums(dir);
    expect(entries.map((e) => e.name)).toEqual([portableName, setupName]);

    const expectedPortableHash = crypto.createHash('sha256').update(portableBytes).digest('hex');
    const expectedSetupHash = crypto.createHash('sha256').update(setupBytes).digest('hex');

    const sumsText = fs.readFileSync(path.join(dir, 'SHA256SUMS.txt'), 'utf8');
    expect(sumsText).toBe(
      `${expectedPortableHash}  ${portableName}\n${expectedSetupHash}  ${setupName}\n`
    );
  });

  it('validates package.json artifactName templates use dots instead of spaces', () => {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    expect(pkg.build?.nsis?.artifactName).toBe('MediaForge.Studio.Setup.${version}.${ext}');
    expect(pkg.build?.portable?.artifactName).toBe('MediaForge.Studio.${version}.${ext}');
  });
});
