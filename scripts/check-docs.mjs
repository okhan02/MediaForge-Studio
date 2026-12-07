import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const CORE_DOCS = [
  'README.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'CODE_OF_CONDUCT.md',
  'ROADMAP.md',
  'CHANGELOG.md',
  'AGENTS.md',
  'PROGRESS.md',
  'docs/RELEASE_CHECKLIST.md',
];

function stripCodeBlocksAndInlineCode(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/`[^`\n]+`/g, '');
}

function isExternalTarget(target) {
  return (
    target.startsWith('http://') ||
    target.startsWith('https://') ||
    target.startsWith('mailto:') ||
    target.startsWith('#')
  );
}

function normalizeLinkTarget(rawTarget) {
  const trimmed = rawTarget.trim();
  const unwrapped =
    trimmed.startsWith('<') && trimmed.endsWith('>')
      ? trimmed.slice(1, -1).trim()
      : trimmed;
  // Strip optional markdown title: path "title"
  const spaceIdx = unwrapped.search(/\s+["']/);
  const withoutTitle = spaceIdx === -1 ? unwrapped : unwrapped.slice(0, spaceIdx);
  const hashIdx = withoutTitle.indexOf('#');
  return hashIdx === -1 ? withoutTitle : withoutTitle.slice(0, hashIdx);
}

function checkMarkdownLinksAndImages(rootDir) {
  const errors = [];
  let checkedLinks = 0;

  for (const relDoc of CORE_DOCS) {
    const docPath = path.join(rootDir, relDoc);
    if (!fs.existsSync(docPath)) {
      errors.push(`Missing core documentation file: ${relDoc}`);
      continue;
    }

    const content = stripCodeBlocksAndInlineCode(fs.readFileSync(docPath, 'utf8'));
    const docDir = path.dirname(docPath);

    // Match ![alt](target) and [label](target)
    const linkPattern = /!?\[[^\]]*\]\(([^)\n]+)\)/g;
    for (const match of content.matchAll(linkPattern)) {
      const rawTarget = match[1];
      if (!rawTarget || isExternalTarget(rawTarget.trim())) {
        continue;
      }

      const targetPathRel = normalizeLinkTarget(rawTarget);
      if (!targetPathRel) {
        continue;
      }

      const resolved = path.resolve(docDir, targetPathRel);
      checkedLinks += 1;
      if (!fs.existsSync(resolved)) {
        errors.push(`${relDoc}: broken internal link or image path "${rawTarget}"`);
      }
    }
  }

  return { errors, checkedLinks };
}

function checkVersionConsistency(rootDir) {
  const errors = [];
  const pkgPath = path.join(rootDir, 'package.json');
  const lockPath = path.join(rootDir, 'package-lock.json');
  const changelogPath = path.join(rootDir, 'CHANGELOG.md');
  const roadmapPath = path.join(rootDir, 'ROADMAP.md');
  const readmePath = path.join(rootDir, 'README.md');

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const version = pkg.version;
  if (!version || typeof version !== 'string') {
    errors.push('package.json is missing a valid "version" string.');
    return errors;
  }

  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    if (lock.version !== version) {
      errors.push(
        `package-lock.json version (${lock.version}) does not match package.json (${version}).`,
      );
    }
    if (lock.packages?.['']?.version && lock.packages[''].version !== version) {
      errors.push(
        `package-lock.json root package version (${lock.packages[''].version}) does not match package.json (${version}).`,
      );
    }
  }

  const changelog = fs.readFileSync(changelogPath, 'utf8');
  if (!changelog.includes(`## [${version}]`)) {
    errors.push(`CHANGELOG.md does not contain a "## [${version}]" section.`);
  }

  const roadmap = fs.readFileSync(roadmapPath, 'utf8');
  if (!roadmap.includes(`v${version}`)) {
    errors.push(`ROADMAP.md does not reference "v${version}".`);
  }

  const readme = fs.readFileSync(readmePath, 'utf8');
  if (!readme.includes(`v${version}`)) {
    errors.push(`README.md does not reference "v${version}".`);
  }

  errors.push(...checkReadmeReleaseLinks(readme, version));

  return errors;
}

export function checkReadmeReleaseLinks(readme, version) {
  const errors = [];
  const latestReleaseUrl = 'https://github.com/okhan02/MediaForge-Studio/releases/latest';

  const hasReleaseBadge =
    /\[!\[[^\]]*release[^\]]*\]\(https:\/\/img\.shields\.io\/github\/v\/release\/okhan02\/MediaForge-Studio[^)]*\)\]\(https:\/\/github\.com\/okhan02\/MediaForge-Studio\/releases\/latest\)/i.test(
      readme,
    );
  if (!hasReleaseBadge) {
    errors.push(
      `README.md release badge must link to ${latestReleaseUrl} (found missing or non-/releases/latest badge target).`,
    );
  }

  const hasDownloadLink =
    /\[[^\]]*(?:Download|Latest|GitHub release)[^\]]*\]\(https:\/\/github\.com\/okhan02\/MediaForge-Studio\/releases\/latest\)/i.test(
      readme,
    );
  if (!hasDownloadLink) {
    errors.push(`README.md Windows download link must point to ${latestReleaseUrl}.`);
  }

  const staleTagLinks = readme.match(
    /https:\/\/github\.com\/okhan02\/MediaForge-Studio\/releases\/tag\/v\d+\.\d+\.\d+/g,
  );
  if (staleTagLinks && staleTagLinks.length > 0) {
    errors.push(
      `README.md contains hardcoded release tag link(s) (${[...new Set(staleTagLinks)].join(', ')}); use ${latestReleaseUrl} instead.`,
    );
  }

  const expectedSetupExe = `MediaForge.Studio.Setup.${version}.exe`;
  const expectedPortableExe = `MediaForge.Studio.${version}.exe`;
  if (!readme.includes(expectedSetupExe)) {
    errors.push(`README.md does not reference current installer "${expectedSetupExe}".`);
  }
  if (!readme.includes(expectedPortableExe)) {
    errors.push(`README.md does not reference current portable binary "${expectedPortableExe}".`);
  }

  const exeMatches = readme.match(/MediaForge\.Studio(?:\.Setup)?\.(\d+\.\d+\.\d+)\.exe/g) ?? [];
  const staleExes = [...new Set(exeMatches)].filter(
    (name) => name !== expectedSetupExe && name !== expectedPortableExe,
  );
  if (staleExes.length > 0) {
    errors.push(
      `README.md references stale release binary name(s) (${staleExes.join(', ')}) instead of v${version}.`,
    );
  }

  if (
    new RegExp(`v${version.replace(/\./g, '\\.')}[^\\n]*(?:Upcoming Release Candidate|Release Candidate Prepared)`, 'i').test(
      readme,
    )
  ) {
    errors.push(`README.md still labels v${version} as an unreleased/upcoming release candidate.`);
  }

  return errors;
}

function checkGitDiffWhitespace(rootDir) {
  if (!fs.existsSync(path.join(rootDir, '.git'))) {
    return [];
  }
  try {
    execFileSync('git', ['diff', '--check'], { cwd: rootDir, stdio: 'pipe' });
    return [];
  } catch (err) {
    const stdout = err?.stdout ? String(err.stdout).trim() : '';
    const stderr = err?.stderr ? String(err.stderr).trim() : '';
    return [`git diff --check failed: ${stdout || stderr || err.message}`];
  }
}

export function runDocChecks(rootDir = ROOT_DIR) {
  const { errors: linkErrors, checkedLinks } = checkMarkdownLinksAndImages(rootDir);
  const versionErrors = checkVersionConsistency(rootDir);
  const diffErrors = checkGitDiffWhitespace(rootDir);
  const errors = [...linkErrors, ...versionErrors, ...diffErrors];
  return { ok: errors.length === 0, checkedLinks, errors };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  const result = runDocChecks(ROOT_DIR);
  if (!result.ok) {
    console.error('check:docs FAIL:');
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `check:docs PASS — verified ${CORE_DOCS.length} docs, ${result.checkedLinks} internal links/images, version consistency, and git diff --check.`,
  );
}
