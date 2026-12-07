import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function resolveFfmpegExecutable() {
  const candidates =
    process.platform === 'win32'
      ? ['ffmpeg.exe', 'C:\\ffmpeg\\bin\\ffmpeg.exe']
      : ['ffmpeg'];

  for (const candidate of candidates) {
    const check = spawnSync(candidate, ['-version'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    if (check.status === 0) {
      return candidate;
    }
  }
  throw new Error(
    'Unable to locate ffmpeg executable on PATH or at C:\\ffmpeg\\bin\\ffmpeg.exe.'
  );
}

function resolveElectronExecutable() {
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(repoRoot, 'node_modules', 'electron', 'dist', 'electron.exe'),
          path.join(repoRoot, 'node_modules', '.bin', 'electron.cmd'),
        ]
      : [
          path.join(repoRoot, 'node_modules', '.bin', 'electron'),
          path.join(repoRoot, 'node_modules', 'electron', 'dist', 'electron'),
        ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    'Unable to locate built Electron binary under node_modules. Run npm install first.'
  );
}

function ensureAppBuilt() {
  const indexHtml = path.join(repoRoot, 'dist', 'index.html');
  const mainCjs = path.join(repoRoot, 'dist-electron', 'main.cjs');
  const preloadCjs = path.join(repoRoot, 'dist-electron', 'preload.cjs');
  if (!fs.existsSync(indexHtml) || !fs.existsSync(mainCjs) || !fs.existsSync(preloadCjs)) {
    throw new Error(
      'Production build artifacts (dist/index.html, dist-electron/main.cjs, dist-electron/preload.cjs) are missing. Run `npm run build` before `npm run test:e2e`.'
    );
  }
}

function main() {
  ensureAppBuilt();
  const ffmpegPath = resolveFfmpegExecutable();
  const electronPath = resolveElectronExecutable();

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mediaforge-e2e-'));
  const sampleMp4 = path.join(tempDir, 'sample.mp4');
  const sampleMkv = path.join(tempDir, 'sample.mkv');
  const srtPath = path.join(tempDir, "mf's test, [1].srt");
  const reportJsonPath = path.join(tempDir, 'e2e-report.json');

  try {
    console.log(`[e2e] Using ffmpeg: ${ffmpegPath}`);
    console.log(`[e2e] Using electron: ${electronPath}`);
    console.log(`[e2e] Generating synthetic fixtures in ${tempDir}`);

    execFileSync(
      ffmpegPath,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'testsrc=duration=3:size=640x360:rate=30',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:duration=3',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-shortest',
        sampleMp4,
      ],
      { stdio: 'pipe', windowsHide: true }
    );

    execFileSync(
      ffmpegPath,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'testsrc=duration=2:size=640x360:rate=30',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=880:duration=2',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-shortest',
        sampleMkv,
      ],
      { stdio: 'pipe', windowsHide: true }
    );

    fs.writeFileSync(
      srtPath,
      [
        '1',
        '00:00:00,200 --> 00:00:01,500',
        'MediaForge Studio Synthetic Subtitle',
        '',
        '2',
        '00:00:01,600 --> 00:00:02,800',
        "Escaping check: C:\\, [1], & 'quotes'",
        '',
      ].join('\r\n'),
      'utf8'
    );

    const electronArgs = [
      '.',
      `--e2e-verify=${reportJsonPath}`,
      `--e2e-media=${sampleMp4}`,
      `--e2e-srt=${srtPath}`,
    ];

    const run = spawnSync(electronPath, electronArgs, {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: 90000,
      windowsHide: true,
      shell: electronPath.endsWith('.cmd'),
    });

    if (run.error) {
      throw new Error(`Electron launch error: ${run.error.message}`);
    }

    if (!fs.existsSync(reportJsonPath)) {
      throw new Error(
        `E2E report JSON was not written (exit=${run.status}).\nstdout:\n${run.stdout}\nstderr:\n${run.stderr}`
      );
    }

    const report = JSON.parse(fs.readFileSync(reportJsonPath, 'utf8'));
    const assertions = report.assertions ?? {};
    const domChecks = report.result?.domChecks ?? {};
    const completedJob = report.result?.completedJob;
    const verification = completedJob?.verification;

    console.log('[e2e] Assertions:', JSON.stringify(assertions));
    console.log('[e2e] DOM checks:', JSON.stringify(domChecks));
    console.log(
      '[e2e] Binaries:',
      JSON.stringify({
        ffmpeg: report.result?.env?.ffmpeg?.version,
        ffprobe: report.result?.env?.ffprobe?.version,
        ffplay: report.result?.env?.ffplay?.version,
        encoders: report.result?.env?.encoders?.length ?? 0,
      })
    );
    if (verification) {
      console.log(
        '[e2e] Batch verification:',
        JSON.stringify({
          outputPath: completedJob.outputPath,
          verified: verification.verified,
          outputSizeBytes: verification.outputSizeBytes,
          outputDurationSec: verification.outputDurationSec,
          videoCodec: verification.videoCodec,
          audioCodec: verification.audioCodec,
          resolution: verification.resolution,
        })
      );
    }

    const requiredAssertions = [
      'appLaunchedCleanly',
      'binariesDetected',
      'probeSucceeded',
      'safeNoOverwriteCommand',
      'subtitleCommandValid',
      'batchEncodeVerified',
      'transformEncodeVerified',
      'audioEnhancementsVerified',
      'benchmarkVerified',
      'qualityVerified',
      'parallelQueueVerified',
      'workflowEditorVerified',
      'watchFolderVerified',
    ];

    for (const key of requiredAssertions) {
      if (assertions[key] !== true) {
        throw new Error(
          `E2E assertion "${key}" failed. Report errors: main=${JSON.stringify(report.mainErrors)} console=${JSON.stringify(report.rendererConsoleErrors)} renderer=${JSON.stringify(report.result?.rendererErrors)}`
        );
      }
    }

    const requiredDomChecks = [
      'envDomOk',
      'inspectorDomOk',
      'recipeAppliedDomOk',
      'commandPreviewDomOk',
      'previewMediaDomOk',
      'queueCompletedDomOk',
      'verificationDomOk',
      'workflowEditorDomOk',
    ];

    for (const key of requiredDomChecks) {
      if (domChecks[key] !== true) {
        throw new Error(
          `E2E DOM check "${key}" failed (domChecks=${JSON.stringify(domChecks)}).`
        );
      }
    }

    if (report.passed !== true) {
      throw new Error(`E2E report.passed was ${String(report.passed)}`);
    }

    const encodedOutputPath = completedJob?.outputPath;
    if (!encodedOutputPath || !fs.existsSync(encodedOutputPath)) {
      throw new Error(`Encoded output file missing on disk: ${String(encodedOutputPath)}`);
    }
    const stat = fs.statSync(encodedOutputPath);
    if (!stat.isFile() || stat.size <= 0) {
      throw new Error(`Encoded output file is empty or invalid: ${encodedOutputPath}`);
    }

    if (run.status !== 0) {
      throw new Error(`Electron process exited with non-zero status ${String(run.status)}`);
    }

    console.log('[e2e] PASS: All synthetic MediaForge Studio E2E assertions verified.');
  } finally {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors on Windows handle release
    }
  }
}

try {
  main();
} catch (err) {
  console.error('[e2e] FAIL:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
