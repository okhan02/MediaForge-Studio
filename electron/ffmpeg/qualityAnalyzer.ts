import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  QualityAnalysisRequest,
  QualityAnalysisResult,
  QualityMetric,
} from '../../shared/types';
import { assertValidLocalInputFile } from '../security/pathSafety';

const execFileAsync = promisify(execFile);

/**
 * Checks whether the configured FFmpeg binary includes the `libvmaf` filter.
 */
export async function detectLibvmaf(ffmpegPath: string): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync(ffmpegPath, ['-hide_banner', '-filters'], {
      timeout: 8000,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
    });
    return /\blibvmaf\b/i.test(stdout ?? '');
  } catch {
    return false;
  }
}

/**
 * Builds a deterministic, enum-only `-lavfi` filtergraph for SSIM / PSNR / VMAF comparison.
 */
export function buildQualityFilterGraph(
  metrics: readonly QualityMetric[],
  libvmafAvailable: boolean
): {
  filterGraph: string;
  activeMetrics: QualityMetric[];
  warnings: string[];
} {
  const warnings: string[] = [];
  const activeMetrics: QualityMetric[] = [];
  const seen = new Set<QualityMetric>();

  for (const m of metrics) {
    if (seen.has(m)) continue;
    seen.add(m);
    if (m === 'vmaf' && !libvmafAvailable) {
      warnings.push('libvmaf filter is not available in this FFmpeg build; skipping VMAF.');
      continue;
    }
    activeMetrics.push(m);
  }

  if (activeMetrics.length === 0) {
    return { filterGraph: '', activeMetrics: [], warnings };
  }

  if (activeMetrics.length === 1) {
    const filterName = activeMetrics[0] === 'vmaf' ? 'libvmaf' : activeMetrics[0];
    return {
      filterGraph: `[0:v][1:v]${filterName}`,
      activeMetrics,
      warnings,
    };
  }

  const n = activeMetrics.length;
  const dOuts = activeMetrics.map((_, i) => `[d${i}]`).join('');
  const rOuts = activeMetrics.map((_, i) => `[r${i}]`).join('');
  const chains = activeMetrics.map((m, i) => {
    const filterName = m === 'vmaf' ? 'libvmaf' : m;
    return `[d${i}][r${i}]${filterName}`;
  });

  return {
    filterGraph: `[0:v]split=${n}${dOuts};[1:v]split=${n}${rOuts};${chains.join(';')}`,
    activeMetrics,
    warnings,
  };
}

/**
 * Parses `SSIM ... All:<val>` from FFmpeg stderr output.
 */
export function parseSsimOutput(stderr: string): number | undefined {
  const match = stderr.match(/SSIM\s+[^\r\n]*All:([0-9]+(?:\.[0-9]+)?)/i);
  if (!match) return undefined;
  const val = Number.parseFloat(match[1]);
  if (!Number.isFinite(val)) return undefined;
  return Math.round(val * 10000) / 10000;
}

/**
 * Parses `PSNR ... average:<val>` from FFmpeg stderr output.
 */
export function parsePsnrOutput(stderr: string): number | undefined {
  const match = stderr.match(/PSNR\s+[^\r\n]*average:([0-9]+(?:\.[0-9]+)?)/i);
  if (!match) return undefined;
  const val = Number.parseFloat(match[1]);
  if (!Number.isFinite(val)) return undefined;
  return Math.round(val * 100) / 100;
}

/**
 * Parses `VMAF score: <val>` (or JSON `"mean": <val>`) from FFmpeg output.
 */
export function parseVmafOutput(output: string): number | undefined {
  const textMatch = output.match(/VMAF\s+score:\s*([0-9]+(?:\.[0-9]+)?)/i);
  const jsonMatch = output.match(/"mean"\s*:\s*([0-9]+(?:\.[0-9]+)?)/i);
  const raw = textMatch?.[1] ?? jsonMatch?.[1];
  if (!raw) return undefined;
  const val = Number.parseFloat(raw);
  if (!Number.isFinite(val)) return undefined;
  return Math.round(val * 100) / 100;
}

/**
 * Runs SSIM / PSNR / VMAF quality comparison between `distortedPath` and `referencePath`.
 */
export async function analyzeQuality(
  ffmpegPath: string,
  request: QualityAnalysisRequest
): Promise<QualityAnalysisResult> {
  const refCheck = assertValidLocalInputFile(request.referencePath);
  const distCheck = assertValidLocalInputFile(request.distortedPath);

  if (refCheck.compareKey === distCheck.compareKey) {
    throw new Error('Reference and distorted media paths must point to different files.');
  }

  const libvmafAvailable = request.metrics.includes('vmaf')
    ? await detectLibvmaf(ffmpegPath)
    : false;

  const { filterGraph, activeMetrics, warnings } = buildQualityFilterGraph(
    request.metrics,
    libvmafAvailable
  );

  if (!filterGraph || activeMetrics.length === 0) {
    throw new Error(warnings[0] ?? 'No supported quality metrics available to run.');
  }

  const startMs = Date.now();
  const { stdout, stderr } = await execFileAsync(
    ffmpegPath,
    [
      '-v',
      'info',
      '-i',
      distCheck.resolvedPath,
      '-i',
      refCheck.resolvedPath,
      '-lavfi',
      filterGraph,
      '-f',
      'null',
      '-',
    ],
    {
      timeout: 60000,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
    }
  );
  const elapsedMs = Math.max(1, Date.now() - startMs);
  const combined = `${stderr ?? ''}\n${stdout ?? ''}`;

  return {
    referencePath: refCheck.resolvedPath,
    distortedPath: distCheck.resolvedPath,
    ssimAll: activeMetrics.includes('ssim') ? parseSsimOutput(combined) : undefined,
    psnrAvg: activeMetrics.includes('psnr') ? parsePsnrOutput(combined) : undefined,
    vmafMean: activeMetrics.includes('vmaf') ? parseVmafOutput(combined) : undefined,
    libvmafAvailable,
    elapsedMs,
    warnings,
  };
}
