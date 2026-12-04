import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const releaseDir = path.join(rootDir, 'release');
const packageJsonPath = path.join(rootDir, 'package.json');
const lockfilePath = path.join(rootDir, 'package-lock.json');

const ARTIFACT_EXTENSIONS = new Set(['.exe', '.msi', '.zip', '.dmg', '.appimage', '.deb', '.rpm']);

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest('hex');
}

function generateChecksums() {
  if (!fs.existsSync(releaseDir)) {
    return [];
  }

  const entries = fs
    .readdirSync(releaseDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .filter((entry) => ARTIFACT_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const lines = entries.map((entry) => {
    const fullPath = path.join(releaseDir, entry.name);
    const digest = sha256File(fullPath);
    return `${digest}  ${entry.name}`;
  });

  if (lines.length > 0) {
    fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`, 'utf8');
  }

  return entries.map((entry, idx) => ({
    name: entry.name,
    sizeBytes: fs.statSync(path.join(releaseDir, entry.name)).size,
    sha256: lines[idx].split('  ')[0],
  }));
}

function generateCycloneDxSbom(includeDev = false) {
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const lock = JSON.parse(fs.readFileSync(lockfilePath, 'utf8'));
  const packages = lock.packages || {};

  const components = [];
  for (const [pkgPath, meta] of Object.entries(packages)) {
    if (!pkgPath || !meta || !meta.version) continue;
    if (!includeDev && meta.dev) continue;

    const match = pkgPath.match(/(?:^|\/)node_modules\/(.+)$/);
    if (!match) continue;
    const name = match[1];
    const purlName = name.startsWith('@') ? `%40${name.slice(1)}` : name;

    const component = {
      type: 'library',
      name,
      version: meta.version,
      purl: `pkg:npm/${purlName}@${meta.version}`,
    };

    if (typeof meta.license === 'string' && meta.license.trim()) {
      component.licenses = [{ license: { id: meta.license.trim() } }];
    }
    if (typeof meta.integrity === 'string' && meta.integrity.startsWith('sha512-')) {
      const hex = Buffer.from(meta.integrity.slice('sha512-'.length), 'base64').toString('hex');
      component.hashes = [{ alg: 'SHA-512', content: hex }];
    }

    components.push(component);
  }

  components.sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`));

  const sbom = {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    serialNumber: `urn:uuid:${crypto.randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      component: {
        type: 'application',
        name: pkg.name,
        version: pkg.version,
        licenses: pkg.license ? [{ license: { id: pkg.license } }] : undefined,
      },
    },
    components,
  };

  fs.mkdirSync(releaseDir, { recursive: true });
  const outPath = path.join(releaseDir, 'sbom.cdx.json');
  fs.writeFileSync(outPath, `${JSON.stringify(sbom, null, 2)}\n`, 'utf8');
  return { outPath, componentCount: components.length };
}

const includeDev = process.argv.includes('--include-dev');
const checksums = generateChecksums();
const sbom = generateCycloneDxSbom(includeDev);

console.log(
  JSON.stringify(
    {
      checksumCount: checksums.length,
      checksums,
      sbomPath: path.relative(rootDir, sbom.outPath),
      sbomComponents: sbom.componentCount,
      includeDev,
    },
    null,
    2
  )
);
