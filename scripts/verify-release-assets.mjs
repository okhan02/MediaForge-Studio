import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256File } from './release-artifacts.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export function parseChecksumsFile(content) {
  const map = new Map();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
    if (!match) {
      throw new Error(`Invalid SHA256SUMS.txt line: "${line}"`);
    }
    map.set(match[2].trim(), match[1].toLowerCase());
  }
  return map;
}

export function verifyReleaseArtifactsDir(releaseDir, expectedVersion) {
  const errors = [];
  if (!expectedVersion || typeof expectedVersion !== 'string') {
    return { ok: false, verifiedFiles: [], errors: ['Missing expectedVersion.'] };
  }

  if (!fs.existsSync(releaseDir)) {
    return {
      ok: false,
      verifiedFiles: [],
      errors: [`Release directory does not exist: ${releaseDir}`],
    };
  }

  const expectedExes = [
    `MediaForge.Studio.Setup.${expectedVersion}.exe`,
    `MediaForge.Studio.${expectedVersion}.exe`,
  ];

  const checksumsPath = path.join(releaseDir, 'SHA256SUMS.txt');
  let checksumMap = new Map();
  if (!fs.existsSync(checksumsPath)) {
    errors.push('Missing SHA256SUMS.txt in release directory.');
  } else {
    try {
      checksumMap = parseChecksumsFile(fs.readFileSync(checksumsPath, 'utf8'));
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  const verifiedFiles = [];
  for (const fileName of expectedExes) {
    const filePath = path.join(releaseDir, fileName);
    if (!fs.existsSync(filePath)) {
      errors.push(`Missing expected Windows release binary: ${fileName}`);
      continue;
    }

    const expectedHash = checksumMap.get(fileName);
    if (!expectedHash) {
      errors.push(`SHA256SUMS.txt is missing an entry for ${fileName}`);
      continue;
    }

    const actualHash = sha256File(filePath).toLowerCase();
    if (actualHash !== expectedHash) {
      errors.push(
        `SHA-256 mismatch for ${fileName}: expected ${expectedHash}, got ${actualHash}`,
      );
      continue;
    }

    verifiedFiles.push({ name: fileName, sha256: actualHash });
  }

  const sbomPath = path.join(releaseDir, 'sbom.cdx.json');
  if (!fs.existsSync(sbomPath)) {
    errors.push('Missing sbom.cdx.json in release directory.');
  } else {
    try {
      const sbom = JSON.parse(fs.readFileSync(sbomPath, 'utf8'));
      if (sbom.bomFormat !== 'CycloneDX') {
        errors.push(`Unexpected SBOM bomFormat: ${sbom.bomFormat}`);
      }
      if (sbom.metadata?.component?.version !== expectedVersion) {
        errors.push(
          `SBOM component version (${sbom.metadata?.component?.version}) does not match expected version (${expectedVersion}).`,
        );
      }
      const hasElectron =
        Array.isArray(sbom.components) &&
        sbom.components.some((c) => c && c.name === 'electron');
      if (!hasElectron) {
        errors.push('sbom.cdx.json does not include bundled "electron" component.');
      }
    } catch (err) {
      errors.push(`Invalid sbom.cdx.json: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { ok: errors.length === 0, verifiedFiles, errors };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  const dirArgIdx = process.argv.indexOf('--dir');
  const releaseDir =
    dirArgIdx !== -1 && process.argv[dirArgIdx + 1]
      ? path.resolve(ROOT_DIR, process.argv[dirArgIdx + 1])
      : path.join(ROOT_DIR, 'release');

  const result = verifyReleaseArtifactsDir(releaseDir, pkg.version);
  if (!result.ok) {
    console.error('verify-release-assets FAIL:');
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `verify-release-assets PASS — verified ${result.verifiedFiles.length} Windows binaries, SHA256SUMS.txt, and sbom.cdx.json for v${pkg.version}.`,
  );
}
