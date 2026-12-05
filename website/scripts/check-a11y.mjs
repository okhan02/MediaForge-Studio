import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEBSITE_ROOT = path.resolve(__dirname, '..');
const CSS_PATH = path.join(WEBSITE_ROOT, 'src', 'styles', 'custom.css');
const DIST_DIR = path.join(WEBSITE_ROOT, 'dist');

function hexToRgb(hex) {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(hex1, hex2) {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// 1. Parse theme tokens from custom.css and assert WCAG 2.1 AA >= 4.5:1
const css = fs.readFileSync(CSS_PATH, 'utf8');
const tokens = {};
const tokenRe = /(--mf-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;/g;
let m;
while ((m = tokenRe.exec(css)) !== null) {
  tokens[m[1]] = m[2];
}

const contrastPairs = [
  ['text-primary on bg-app', tokens['--mf-text-primary'], tokens['--mf-bg-app'], 4.5],
  ['text-primary on bg-surface', tokens['--mf-text-primary'], tokens['--mf-bg-surface'], 4.5],
  ['text-secondary on bg-app', tokens['--mf-text-secondary'], tokens['--mf-bg-app'], 4.5],
  ['text-secondary on bg-surface', tokens['--mf-text-secondary'], tokens['--mf-bg-surface'], 4.5],
  ['text-muted on bg-app', tokens['--mf-text-muted'], tokens['--mf-bg-app'], 4.5],
  ['text-muted on bg-surface', tokens['--mf-text-muted'], tokens['--mf-bg-surface'], 4.5],
  ['accent-light on bg-app', tokens['--mf-accent-light'], tokens['--mf-bg-app'], 4.5],
  ['accent-light on bg-surface', tokens['--mf-accent-light'], tokens['--mf-bg-surface'], 4.5],
  ['button #ffffff on accent', '#ffffff', tokens['--mf-accent'], 4.5],
  ['button #ffffff on accent-hover', '#ffffff', tokens['--mf-accent-hover'], 4.5],
];

for (const [label, fg, bg, minRatio] of contrastPairs) {
  assert.ok(fg && bg, `Missing color token for pair: ${label}`);
  const ratio = contrastRatio(fg, bg);
  assert.ok(
    ratio >= minRatio,
    `WCAG AA contrast failed for ${label} (${fg} on ${bg}): ${ratio.toFixed(2)}:1 < ${minRatio}:1`
  );
}

// 2. Static HTML accessibility & SEO checks on built website/dist/
function walkHtml(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkHtml(full));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      results.push(full);
    }
  }
  return results;
}

assert.ok(fs.existsSync(DIST_DIR), 'website/dist/ must exist; run npm run build first.');
const htmlFiles = walkHtml(DIST_DIR);
assert.ok(htmlFiles.length > 0, 'Expected built HTML files in website/dist/');

for (const file of htmlFiles) {
  const rel = path.relative(DIST_DIR, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');

  assert.ok(/<html[^>]*\blang=["'][a-z-]+["']/i.test(html), `${rel}: missing <html lang>`);
  assert.ok(/<title>[^<]+<\/title>/i.test(html), `${rel}: missing <title>`);
  assert.ok(
    /<meta[^>]+name=["']description["'][^>]+content=["'][^"']+["']/i.test(html),
    `${rel}: missing meta description`
  );
  assert.ok(/<link[^>]+rel=["']canonical["'][^>]+href=["']https:\/\//i.test(html), `${rel}: missing canonical link`);
  assert.ok(/<meta[^>]+property=["']og:title["']/i.test(html), `${rel}: missing og:title`);
  assert.ok(/<meta[^>]+name=["']twitter:card["']/i.test(html), `${rel}: missing twitter:card`);

  const h1Count = (html.match(/<h1\b/gi) || []).length;
  assert.equal(h1Count, 1, `${rel}: expected exactly 1 <h1>, found ${h1Count}`);

  // All <img> tags must have non-empty alt
  const imgRe = /<img\b([^>]*)>/gi;
  let imgMatch;
  while ((imgMatch = imgRe.exec(html)) !== null) {
    assert.ok(/\balt=["'][^"']+["']/i.test(imgMatch[1]), `${rel}: <img> missing non-empty alt`);
  }

  // No duplicate id attributes
  const idRe = /\bid=["']([^"']+)["']/gi;
  const seenIds = new Set();
  let idMatch;
  while ((idMatch = idRe.exec(html)) !== null) {
    const id = idMatch[1];
    assert.ok(!seenIds.has(id), `${rel}: duplicate id="${id}"`);
    seenIds.add(id);
  }
}

console.log(
  `check:a11y PASS — verified ${contrastPairs.length} WCAG AA contrast pairs (>=4.5:1) and ${htmlFiles.length} built HTML pages.`
);
