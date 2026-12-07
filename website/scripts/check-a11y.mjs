import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEBSITE_ROOT = path.resolve(__dirname, '..');
const CSS_PATH = path.join(WEBSITE_ROOT, 'src', 'styles', 'custom.css');
const DAYLIGHT_CSS_PATH = path.join(WEBSITE_ROOT, 'src', 'styles', 'home-daylight.css');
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

function paletteTokens(stylesheet, selector) {
  const palette = stylesheet.split(selector)[1]?.split('}')[0];
  assert.ok(palette, `Missing palette for ${selector}`);
  return Object.fromEntries(
    [...palette.matchAll(/--mf-([a-z0-9-]+)\s*:\s*(#[0-9a-f]{3,6})\s*;/gi)]
      .map(([, token, color]) => [token, color])
  );
}

function assertContrast(tokens, pairs, context, minimum) {
  for (const [foreground, background] of pairs) {
    const label = `${context} ${foreground} on ${background}`;
    const fg = tokens[foreground];
    const bg = tokens[background];
    assert.ok(fg && bg, `Missing color token for pair: ${label}`);
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= minimum, `WCAG AA contrast failed for ${label} (${fg} on ${bg}): ${ratio.toFixed(2)}:1`);
  }
}

// 1. Parse theme tokens from custom.css and assert WCAG 2.1 AA >= 4.5:1
const css = fs.readFileSync(CSS_PATH, 'utf8');
const contrastPairs = [
  ['text-primary', 'bg-app'],
  ['text-primary', 'bg-surface'],
  ['text-secondary', 'bg-app'],
  ['text-secondary', 'bg-surface'],
  ['text-muted', 'bg-app'],
  ['text-muted', 'bg-surface'],
  ['accent-light', 'bg-app'],
  ['accent-light', 'bg-surface'],
  ['button-ink', 'accent'],
  ['button-ink', 'accent-hover'],
  ['success', 'bg-app'],
  ['success', 'bg-surface'],
  ['warning', 'bg-surface'],
  ['secondary', 'bg-elevated'],
  ['text-secondary', 'bg-elevated'],
  ['accent-light', 'bg-elevated'],
];

const themes = ['dark', 'light'];
for (const theme of themes) {
  assertContrast(paletteTokens(css, `:root[data-theme='${theme}'] {`), contrastPairs, theme, 4.5);
}

const daylightCss = fs.readFileSync(DAYLIGHT_CSS_PATH, 'utf8');
const daylightScope = ":root[data-theme='light'] .mf-body[data-page='home']";
const daylightPalette = {
  ...paletteTokens(css, ":root[data-theme='light'] {"),
  ...paletteTokens(daylightCss, `${daylightScope} {`),
};
const daylightTextPairs = [
  ['text-primary', 'bg-app'],
  ['text-secondary', 'bg-app'],
  ['day-body', 'bg-app'],
  ['accent-light', 'bg-app'],
  ['day-outline', 'bg-app'],
  ['day-badge-ink', 'day-badge-surface'],
  ['text-primary', 'day-content'],
  ['accent-light', 'day-content'],
  ['day-body', 'bg-surface'],
  ['warning', 'bg-surface'],
  ['accent-light', 'bg-surface'],
  ['day-outline', 'day-release'],
  ['text-secondary', 'day-release'],
  ['warning', 'day-release'],
  ['accent-light', 'day-release'],
  ['button-ink', 'accent'],
  ['button-ink', 'accent-hover'],
];
const daylightFocusPairs = [
  ['accent-light', 'bg-app'],
  ['accent-light', 'bg-surface'],
  ['accent-light', 'day-content'],
  ['accent-light', 'day-release'],
];
const daylightHeaderTextPairs = [
  ['text-primary', 'bg-app'],
  ['text-primary', 'bg-elevated'],
  ['text-secondary', 'bg-surface'],
  ['text-secondary', 'accent-subtle'],
  ['warning', 'bg-app'],
  ['accent-light', 'accent-subtle'],
  ['button-ink', 'accent'],
  ['button-ink', 'accent-hover'],
];
const daylightHeaderFocusPairs = [
  ['accent-light', 'bg-app'],
  ['accent-light', 'bg-elevated'],
  ['accent-light', 'accent-subtle'],
];
const daylightHeader = paletteTokens(daylightCss, '.mf-header-home {');
assertContrast(daylightPalette, daylightTextPairs, 'daylight homepage text', 4.5);
assertContrast(daylightPalette, daylightFocusPairs, 'daylight homepage focus', 3);
assertContrast(daylightHeader, daylightHeaderTextPairs, 'daylight navigation text', 4.5);
assertContrast(daylightHeader, daylightHeaderFocusPairs, 'daylight navigation focus', 3);

function verifyDeskArtwork(html) {
  const art = html.match(/<[^>]+\sclass=["'][^"']*\bmf-desk-art\b[^"']*["'][^>]*>/i)?.[0];
  assert.ok(art, 'Homepage: missing themed workstation artwork');
  assert.match(art, /\srole=["']img["']/i, 'Homepage: workstation artwork needs image semantics');
  assert.match(art, /\saria-label=["'][^"']+["']/i, 'Homepage: workstation artwork needs a description');
  const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1];
  assert.ok(canonical, 'Homepage: artwork links require a base URL');
  const base = new URL(canonical);
  const images = ['day', 'night'].map((mode) => {
    const source = html.match(new RegExp(`--mf-desk-${mode}\\s*:\\s*url\\((?:&quot;|&#39;|["'])?([^() "'&]+\\.webp)`))?.[1];
    assert.ok(source, `Homepage: missing ${mode} workstation asset`);
    const url = new URL(source, base);
    assert.ok(url.origin === base.origin && url.pathname.startsWith(base.pathname), `Homepage: ${mode} artwork must be local`);
    const relative = decodeURIComponent(url.pathname.slice(base.pathname.length));
    const asset = fs.readFileSync(path.join(DIST_DIR, relative));
    assert.equal(asset.toString('ascii', 0, 4), 'RIFF', `Homepage: invalid ${mode} workstation asset`);
    assert.equal(asset.toString('ascii', 8, 12), 'WEBP', `Homepage: expected a WebP for the ${mode} workstation`);
    return asset;
  });
  assert.ok(!images[0].equals(images[1]), 'Homepage: day and night need distinct workstation artwork');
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

  assert.match(html, /data-mf-header\b/, `${rel}: missing shared navigation`);
  assert.match(html, /data-mf-theme-toggle\b/, `${rel}: missing shared theme control`);
  const ambientCanvases = html.match(/data-mf-scene=/g) ?? [];
  if (rel === 'index.html') {
    const homeScenes = html.match(/\sdata-home-scene(?=[\s=>])/g) ?? [];
    assert.equal(homeScenes.length, 1, 'Homepage: expected one workstation scene');
    assert.equal(ambientCanvases.length, 0, 'Homepage: unexpected generic ambient canvas');
    verifyDeskArtwork(html);
    const scenePauseControls = [...html.matchAll(/<button\b([^>]*\sdata-home-scene-pause(?=[\s=>])[^>]*)>([\s\S]*?)<\/button>/gi)];
    assert.equal(scenePauseControls.length, 1, 'Homepage: expected one native scene pause button');
    const [, toggleAttributes, toggleContents] = scenePauseControls[0];
    assert.match(toggleAttributes, /\saria-pressed=["'](?:false|true)["']/i, 'Homepage: missing scene toggle state');
    assert.ok(
      /\saria-label=["'][^"']+["']/i.test(toggleAttributes) || toggleContents.replace(/<[^>]+>/g, '').trim(),
      'Homepage: missing scene toggle label'
    );
  } else {
    assert.equal(ambientCanvases.length, 1, `${rel}: expected one ambient scene`);
  }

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

const textPairCount = contrastPairs.length * themes.length + daylightTextPairs.length + daylightHeaderTextPairs.length;
const focusPairCount = daylightFocusPairs.length + daylightHeaderFocusPairs.length;
console.log(
  `check:a11y PASS — verified ${textPairCount} WCAG AA text pairs (>=4.5:1), ${focusPairCount} focus pairs (>=3:1), distinct day/night artwork, and ${htmlFiles.length} built HTML pages.`
);
