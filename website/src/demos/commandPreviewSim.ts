export type DemoShellSyntax = 'powershell' | 'bash';

export type DemoOperationId =
  | 'remux-mp4'
  | 'fast-trim'
  | 'convert-h264'
  | 'compress-target'
  | 'extract-audio';

export interface DemoFlagExplanation {
  flag: string;
  explanation: string;
}

export interface DemoCommandRequest {
  operation: DemoOperationId;
  inputFile: string;
  outputFile?: string;
  shellSyntax: DemoShellSyntax;
  overwrite: boolean;
  simulateCollision?: boolean;
}

export interface DemoCommandResult {
  command: string;
  twoPassCommand?: string;
  outputPath: string;
  overwriteFlag: '-n' | '-y';
  warning?: string;
  explanations: DemoFlagExplanation[];
}

export interface DemoOperationMeta {
  id: DemoOperationId;
  label: string;
  summary: string;
}

export const DEMO_OPERATIONS: DemoOperationMeta[] = [
  {
    id: 'remux-mp4',
    label: 'Remux to MP4 (Stream Copy)',
    summary: 'Losslessly repackages compatible video/audio streams into MP4 with faststart.',
  },
  {
    id: 'fast-trim',
    label: 'Fast Trim (Stream Copy)',
    summary: 'Cuts 00:00:05–00:00:25 without re-encoding by placing -ss/-to before -i.',
  },
  {
    id: 'convert-h264',
    label: 'Convert to H.264 + AAC',
    summary: 'Re-encodes video with libx264 (CRF 20, medium) and audio with AAC 192k.',
  },
  {
    id: 'compress-target',
    label: 'Target-Size Compress (1500 kbps)',
    summary: 'Encodes with a target video bitrate (-b:v 1500k) and MP4 faststart.',
  },
  {
    id: 'extract-audio',
    label: 'Extract Audio (MP3 320k)',
    summary: 'Strips video (-vn) and encodes audio using libmp3lame at 320 kbps.',
  },
];

/**
 * Exact replica of quoteArg from electron/ffmpeg/commandBuilder.ts
 */
export function quoteArg(arg: string, shellSyntax: DemoShellSyntax): string {
  if (arg.length === 0) {
    return shellSyntax === 'powershell' ? '""' : "''";
  }

  if (shellSyntax === 'powershell') {
    if (/^[A-Za-z0-9_./:\\+-]+$/.test(arg)) {
      return arg;
    }
    if (!/[$`;,'=()&[\]{}|<>"]/.test(arg)) {
      return `"${arg}"`;
    }
    return `'${arg.replace(/'/g, "''")}'`;
  }

  // Bash quoting
  if (/^[A-Za-z0-9_./:=+-]+$/.test(arg)) {
    return arg;
  }
  if (!/[$`!\\"']/.test(arg)) {
    return `"${arg}"`;
  }
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

export function formatCommandLine(
  executable: string,
  args: string[],
  shellSyntax: DemoShellSyntax
): string {
  return [quoteArg(executable, shellSyntax), ...args.map((a) => quoteArg(a, shellSyntax))].join(
    ' '
  );
}

function splitPathParts(rawPath: string): { dir: string; stem: string; ext: string; sep: string } {
  const trimmed = rawPath.trim() || 'sample_video.mkv';
  const sep = trimmed.includes('\\') && !trimmed.includes('/') ? '\\' : '/';
  const lastSep = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  const dir = lastSep >= 0 ? trimmed.slice(0, lastSep + 1) : '';
  const base = lastSep >= 0 ? trimmed.slice(lastSep + 1) : trimmed;
  const dotIdx = base.lastIndexOf('.');
  const stem = dotIdx > 0 ? base.slice(0, dotIdx) : base || 'output';
  const ext = dotIdx > 0 ? base.slice(dotIdx + 1) : '';
  return { dir, stem, ext, sep };
}

function deriveDemoOutputPath(
  inputFile: string,
  customOutput: string | undefined,
  suffix: string,
  targetExt: string,
  overwrite: boolean,
  simulateCollision: boolean
): string {
  const { dir, stem } = splitPathParts(inputFile);
  const cleanCustom = customOutput?.trim();
  if (cleanCustom) {
    const hasExt = /\.[A-Za-z0-9]{1,8}$/.test(cleanCustom);
    return `${dir}${hasExt ? cleanCustom : `${cleanCustom}.${targetExt}`}`;
  }
  const collisionSuffix = !overwrite && simulateCollision ? '_1' : '';
  return `${dir}${stem}${suffix}${collisionSuffix}.${targetExt}`;
}

export function buildDemoCommand(req: DemoCommandRequest): DemoCommandResult {
  const inputPath = req.inputFile.trim() || 'sample_video.mkv';
  const overwriteFlag: '-n' | '-y' = req.overwrite ? '-y' : '-n';

  let targetExt = 'mp4';
  let suffix = '_remuxed';
  const args: string[] = [overwriteFlag];
  const explanations: DemoFlagExplanation[] = [
    {
      flag: overwriteFlag,
      explanation: req.overwrite
        ? 'Explicit overwrite enabled (-y): overwrites existing destination files.'
        : 'Default overwrite protection (-n): refuses to overwrite an existing output file.',
    },
  ];

  if (req.operation === 'fast-trim') {
    args.push('-ss', '00:00:05', '-to', '00:00:25');
    explanations.push({
      flag: '-ss 00:00:05 -to 00:00:25',
      explanation: 'Fast input-side keyframe seek before -i for lossless trimming.',
    });
  }

  args.push('-i', inputPath);
  explanations.push({
    flag: '-i <input>',
    explanation: 'Specifies the local input media file.',
  });

  if (req.operation === 'remux-mp4') {
    targetExt = 'mp4';
    suffix = '_remuxed';
    args.push('-map', '0', '-c', 'copy', '-movflags', '+faststart');
    explanations.push(
      { flag: '-map 0', explanation: 'Includes all compatible streams from the source.' },
      { flag: '-c copy', explanation: 'Copies video and audio bitstreams without re-encoding.' },
      {
        flag: '-movflags +faststart',
        explanation: 'Moves MP4 moov atom to the front for faster web playback.',
      }
    );
  } else if (req.operation === 'fast-trim') {
    targetExt = splitPathParts(inputPath).ext || 'mp4';
    suffix = '_trimmed';
    args.push('-c', 'copy');
    explanations.push({
      flag: '-c copy',
      explanation: 'Copies streams losslessly between nearest keyframes.',
    });
  } else if (req.operation === 'convert-h264') {
    targetExt = 'mp4';
    suffix = '_h264';
    args.push(
      '-c:v',
      'libx264',
      '-crf',
      '20',
      '-preset',
      'medium',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k'
    );
    explanations.push(
      { flag: '-c:v libx264', explanation: 'Encodes video with H.264 (software).' },
      { flag: '-crf 20 -preset medium', explanation: 'Constant Rate Factor quality 20 at medium speed.' },
      { flag: '-pix_fmt yuv420p', explanation: 'Ensures broad player compatibility.' },
      { flag: '-c:a aac -b:a 192k', explanation: 'Encodes audio to 192 kbps AAC.' }
    );
  } else if (req.operation === 'compress-target') {
    targetExt = 'mp4';
    suffix = '_compressed';
    args.push(
      '-c:v',
      'libx264',
      '-b:v',
      '1500k',
      '-preset',
      'medium',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart'
    );
    explanations.push(
      { flag: '-b:v 1500k', explanation: 'Targets 1500 kbps average video bitrate.' },
      { flag: '-c:a aac -b:a 128k', explanation: 'Budgets 128 kbps for AAC audio.' },
      { flag: '-movflags +faststart', explanation: 'Optimizes MP4 container for streaming.' }
    );
  } else if (req.operation === 'extract-audio') {
    targetExt = 'mp3';
    suffix = '_audio';
    args.push('-vn', '-c:a', 'libmp3lame', '-b:a', '320k');
    explanations.push(
      { flag: '-vn', explanation: 'Drops video streams.' },
      { flag: '-c:a libmp3lame -b:a 320k', explanation: 'Encodes 320 kbps MP3 audio.' }
    );
  }

  const outputPath = deriveDemoOutputPath(
    inputPath,
    req.outputFile,
    suffix,
    targetExt,
    req.overwrite,
    Boolean(req.simulateCollision)
  );
  args.push(outputPath);

  return {
    command: formatCommandLine('ffmpeg', args, req.shellSyntax),
    outputPath,
    overwriteFlag,
    warning: req.overwrite
      ? 'Overwrite (-y) is enabled: FFmpeg will replace an existing file at the destination path without prompting.'
      : undefined,
    explanations,
  };
}
