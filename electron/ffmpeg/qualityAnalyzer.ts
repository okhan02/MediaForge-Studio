import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  QualityAnalysisRequest,
  QualityAnalysisResult,
  QualityMetric,
} from '../../shared/types';
import { assertValidLocalInputFile } from '../security/pathSafety';

const execFileAsync = promisify(execFile);

const MAX_STDERR_BYTES = 512 * 1024;
const QUALITY_TIMEOUT_MS = 10 * 60 * 1000;

function appendBoundedTail(current: string, chunk: string, maxBytes = MAX_STDERR_BYTES): string {
  const combined = current + chunk;
  if (Buffer.byteLength(combined, 'utf8') <= maxBytes) {
    return combined;
  }
  const buf = Buffer.from(combined, 'utf8');
  return buf.subarray(buf.length - maxBytes).toString('utf8');
}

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
 * Builds a deterministic, enum-only `-lavfi` filtergraph for SSIM / PSNR / VMAF comparison,
 * normalizing the distorted stream's resolution and SAR to the reference stream.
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
    if (seen.has('vmaf') && !libvmafAvailable && seen.size === 1) {
      return {
        filterGraph: '',
        activeMetrics: [],
        warnings: [
          'VMAF analysis requires an FFmpeg build with libvmaf support, which is not available in this FFmpeg binary. Select SSIM or PSNR instead.',
        ],
      };
    }
    return { filterGraph: '', activeMetrics: [], warnings };
  }

  warnings.push(
    'Normalized distorted stream resolution and SAR to match reference (scale2ref=flags=bicubic, setsar=1).'
  );

  const normPrefix =
    '[0:v][1:v]scale2ref=flags=bicubic[d_scaled][r_ref];[d_scaled]setsar=1[d_norm];[r_ref]setsar=1[r_norm];';

  if (activeMetrics.length === 1) {
    const filterName = activeMetrics[0] === 'vmaf' ? 'libvmaf' : activeMetrics[0];
    return {
      filterGraph: `${normPrefix}[d_norm][r_norm]${filterName}`,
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
    filterGraph: `${normPrefix}[d_norm]split=${n}${dOuts};[r_norm]split=${n}${rOuts};${chains.join(';')}`,
    activeMetrics,
    warnings,
  };
}

/**
 * Extracts a concise, actionable error message from FFmpeg quality stderr output.
 */
export function extractQualityErrorReason(stderr: string, timedOut: boolean): string {
  if (timedOut) {
    return 'Quality analysis timed out after 10 minutes.';
  }
  const lines = stderr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) {
    return 'Quality analysis failed.';
  }

  const combined = lines.join('\n');
  if (
    /matches no streams|does not contain any (?:video )?stream|cannot find a matching stream|stream specifier ':v'[^\r\n]*matches no/i.test(
      combined
    )
  ) {
    return 'Quality analysis requires video streams in both files. One or both selected files appear to be audio-only or contain no decodable video stream.';
  }

  if (
    /invalid data found when processing input|moov atom not found|could not find codec parameters|end of file/i.test(
      combined
    )
  ) {
    return 'One or both input files could not be decoded (corrupted, incomplete, or unsupported media format).';
  }

  const missingFilterMatch = combined.match(/no such filter:\s*['"]?([a-z0-9_]+)['"]?/i);
  if (missingFilterMatch) {
    return `Required FFmpeg filter "${missingFilterMatch[1]}" is not available in this FFmpeg build.`;
  }

  if (/\bENOENT\b/i.test(combined)) {
    return 'FFmpeg executable not found (ENOENT). Check the FFmpeg path in Settings.';
  }

  const preferred =
    [...lines]
      .reverse()
      .find((l) =>
        /(?:error|invalid|failed|cannot|must be|not found|no such|mismatch|unable|does not contain)/i.test(
          l
        )
      ) ?? lines[lines.length - 1];
  return preferred.length > 240 ? `${preferred.slice(0, 237)}...` : preferred;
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
 * Returns `Infinity` when FFmpeg reports `average:inf` / `average:Infinity` (identical frames).
 */
export function parsePsnrOutput(stderr: string): number | undefined {
  const match = stderr.match(
    /PSNR\s+[^\r\n]*average:(inf(?:inity)?|[0-9]+(?:\.[0-9]+)?)(?![a-z0-9_.])/i
  );
  if (!match) return undefined;
  if (/^inf(?:inity)?$/i.test(match[1])) {
    return Number.POSITIVE_INFINITY;
  }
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

export interface QualityAnalysisOptions {
  timeoutMs?: number;
}

/**
 * Runs SSIM / PSNR / VMAF quality comparison between `distortedPath` and `referencePath`.
 */
export async function analyzeQuality(
  ffmpegPath: string,
  request: QualityAnalysisRequest,
  options?: QualityAnalysisOptions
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

  const timeoutMs =
    typeof options?.timeoutMs === 'number' &&
    Number.isFinite(options.timeoutMs) &&
    options.timeoutMs > 0
      ? options.timeoutMs
      : QUALITY_TIMEOUT_MS;

  const startMs = Date.now();
  const { stdoutTail, stderrTail } = await new Promise<{
    stdoutTail: string;
    stderrTail: string;
  }>((resolve, reject) => {
    const child = spawn(
      ffmpegPath,
      [
        '-v',
        'info',
        '-nostats',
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
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        shell: false,
      }
    );

    let stdoutBuf = '';
    let stderrBuf = '';
    let settled = false;
    let timedOut = false;
    let killTimer: NodeJS.Timeout | null = null;

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGTERM');
      } catch {
        // Ignore
      }
      killTimer = setTimeout(() => {
        try {
          if (child.exitCode === null && child.signalCode === null) {
            child.kill('SIGKILL');
          }
        } catch {
          // Ignore
        }
      }, 2000);
      killTimer.unref();
    }, timeoutMs);
    timer.unref();

    const cleanup = () => {
      clearTimeout(timer);
      if (killTimer) {
        clearTimeout(killTimer);
        killTimer = null;
      }
    };

    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => {
      stdoutBuf = appendBoundedTail(stdoutBuf, chunk);
    });

    child.stderr?.setEncoding('utf8');
    child.stderr?.on('data', (chunk: string) => {
      stderrBuf = appendBoundedTail(stderrBuf, chunk);
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(extractQualityErrorReason(err.message, false)));
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (timedOut || code !== 0) {
        reject(new Error(extractQualityErrorReason(stderrBuf, timedOut)));
        return;
      }
      resolve({ stdoutTail: stdoutBuf, stderrTail: stderrBuf });
    });
  });

  const elapsedMs = Math.max(1, Date.now() - startMs);
  const combined = `${stderrTail}\n${stdoutTail}`;

  const ssimAll = activeMetrics.includes('ssim') ? parseSsimOutput(combined) : undefined;
  const parsedPsnr = activeMetrics.includes('psnr') ? parsePsnrOutput(combined) : undefined;
  const psnrInfinite = parsedPsnr === Number.POSITIVE_INFINITY;
  const psnrAvg = psnrInfinite ? undefined : parsedPsnr;
  const vmafMean = activeMetrics.includes('vmaf') ? parseVmafOutput(combined) : undefined;

  const missingScore =
    (activeMetrics.includes('ssim') && ssimAll === undefined) ||
    (activeMetrics.includes('psnr') && psnrAvg === undefined && !psnrInfinite) ||
    (activeMetrics.includes('vmaf') && vmafMean === undefined);
  if (missingScore) {
    warnings.push('One or more requested metrics did not report a score in FFmpeg output.');
  }

  return {
    referencePath: refCheck.resolvedPath,
    distortedPath: distCheck.resolvedPath,
    ssimAll,
    psnrAvg,
    ...(psnrInfinite ? { psnrInfinite: true } : {}),
    vmafMean,
    libvmafAvailable,
    elapsedMs,
    warnings,
  };
}
