import assert from 'node:assert/strict';
import { calculateTargetSizeCompression } from '../../shared/compression.ts';
import { calculateDemoBitrate } from '../src/demos/bitrateCalculatorSim.ts';
import { buildDemoCommand, quoteArg } from '../src/demos/commandPreviewSim.ts';

// 1. Parity test: bitrateCalculatorSim.ts vs shared/compression.ts
const parityCases = [
  { durationSec: 120, targetSizeValue: 25, targetSizeUnit: 'MB', container: 'mp4', videoCodec: 'libx264', audioBitrateKbps: 128, twoPass: true },
  { durationSec: 3600, targetSizeValue: 1.5, targetSizeUnit: 'GB', container: 'mkv', videoCodec: 'libx265', audioBitrateKbps: 192, twoPass: true },
  { durationSec: 300, targetSizeValue: 50, targetSizeUnit: 'MB', container: 'webm', videoCodec: 'libvpx-vp9', audioBitrateKbps: 96, twoPass: false },
  { durationSec: 180, targetSizeValue: 40, targetSizeUnit: 'MB', container: 'mov', videoCodec: 'h264_nvenc', audioBitrateKbps: 128, twoPass: true },
  { durationSec: 600, targetSizeValue: 2, targetSizeUnit: 'MB', container: 'mp4', videoCodec: 'libx264', audioBitrateKbps: 192, twoPass: true }, // impossible target
];

for (const c of parityCases) {
  const expected = calculateTargetSizeCompression({
    durationSec: c.durationSec,
    targetSizeValue: c.targetSizeValue,
    targetSizeUnit: c.targetSizeUnit,
    container: c.container,
    videoCodec: c.videoCodec,
    audioMode: c.audioBitrateKbps === 0 ? 'none' : 'encode',
    audioCodec: c.audioBitrateKbps === 0 ? 'none' : 'aac',
    audioBitrateKbps: c.audioBitrateKbps,
    twoPass: c.twoPass,
  });

  const actual = calculateDemoBitrate(c);

  assert.equal(actual.valid, expected.valid, `valid mismatch for ${JSON.stringify(c)}`);
  assert.equal(actual.targetSizeBytes, expected.targetSizeBytes);
  assert.equal(actual.containerOverheadBytes, expected.containerOverheadBytes);
  assert.equal(actual.audioBytesBudget, expected.audioBytesBudget);
  assert.equal(actual.videoBitrateKbps, expected.videoBitrateKbps);
  assert.equal(actual.videoBytesBudget, expected.videoBytesBudget);
  assert.equal(actual.estimatedOutputBytes, expected.estimatedOutputBytes);
  assert.equal(actual.twoPassSupported, expected.twoPassSupported);
  assert.equal(actual.twoPassEnabled, expected.twoPassEnabled);
}

// 2. Command Preview Playground tests: quoting (spaces, Unicode, quotes) + -n/-y safety
const spaceUnicodeWinPath = 'C:\\Videos\\Vacation (2026) — Café.mkv';
assert.equal(quoteArg(spaceUnicodeWinPath, 'powershell'), "'C:\\Videos\\Vacation (2026) — Café.mkv'");
assert.equal(quoteArg(spaceUnicodeWinPath, 'bash'), "'C:\\Videos\\Vacation (2026) — Café.mkv'");

const spaceUnicodePosixPath = '/media/Vacation (2026) — Café.mkv';
assert.equal(quoteArg(spaceUnicodePosixPath, 'bash'), '"/media/Vacation (2026) — Café.mkv"');

const singleQuotePath = "my 'clip' test.mp4";
assert.equal(quoteArg(singleQuotePath, 'powershell'), "'my ''clip'' test.mp4'");
assert.equal(quoteArg(singleQuotePath, 'bash'), "'my '\\''clip'\\'' test.mp4'");

// Default -n overwrite protection & collision suffixing
const safeCmd = buildDemoCommand({
  operation: 'remux-mp4',
  inputFile: spaceUnicodeWinPath,
  shellSyntax: 'powershell',
  overwrite: false,
  simulateCollision: true,
});
assert.equal(safeCmd.overwriteFlag, '-n');
assert.ok(safeCmd.command.includes(' -n '), 'Default command must include -n');
assert.ok(!safeCmd.command.includes(' -y '), 'Default command must not include -y');
assert.ok(safeCmd.outputPath.endsWith('_remuxed_1.mp4'));
assert.equal(safeCmd.warning, undefined);

// Explicit overwrite (-y)
const overwriteCmd = buildDemoCommand({
  operation: 'convert-h264',
  inputFile: 'clip.mkv',
  shellSyntax: 'bash',
  overwrite: true,
});
assert.equal(overwriteCmd.overwriteFlag, '-y');
assert.ok(overwriteCmd.command.includes(' -y '));
assert.ok(overwriteCmd.warning && overwriteCmd.warning.includes('-y'));

console.log('check:demos PASS — verified bitrate parity with shared/compression.ts, quoting, and -n/-y safety.');
