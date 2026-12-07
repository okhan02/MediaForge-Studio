import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../dist/demos/index.html', import.meta.url), 'utf8');
const input = html.match(/<input\b[^>]*\sid="demo-input-file"[^>]*>/i);
assert.ok(input, 'Built demos page must contain the command preview input');

const value = input[0].match(/\svalue="([^"]*)"/i)?.[1];
assert.equal(
  value,
  String.raw`C:\Videos\My Vacation (2026) — clip.mkv`,
  'Built command preview input must retain the backslashes in the Windows sample path',
);

console.log('check:rendered-demos PASS — verified the Windows sample path in the built demos page.');
