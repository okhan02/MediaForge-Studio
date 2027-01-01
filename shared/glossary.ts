export type GlossaryCategory =
  | 'formats'
  | 'quality'
  | 'encoding'
  | 'editing'
  | 'video'
  | 'audio'
  | 'analysis';

export interface GlossaryEntry {
  id: string;
  term: string;
  abbreviation?: string;
  technicalNames: readonly string[];
  aliases: readonly string[];
  category: GlossaryCategory;
  shortSummary: string;
  details: string;
  tradeOffs?: string;
  ffmpegFlags?: readonly string[];
  relatedTermIds?: readonly string[];
  relatedArticleId?: string;
}

export interface GlossarySearchResult {
  entry: GlossaryEntry;
  score: number;
}

export const GLOSSARY_CATEGORIES: ReadonlyArray<{ id: 'all' | GlossaryCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'formats', label: 'Formats' },
  { id: 'quality', label: 'Quality' },
  { id: 'encoding', label: 'Encoding' },
  { id: 'editing', label: 'Editing' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
  { id: 'analysis', label: 'Analysis' },
];

export const REQUIRED_GLOSSARY_TERM_IDS = [
  'crf',
  'container-vs-codec',
  'keyframe-stream-copy-trimming',
  'pixel-format',
  'sar',
  'two-pass-encoding',
] as const;

export const GLOSSARY_ENTRIES: readonly GlossaryEntry[] = [
  {
    id: 'crf',
    term: 'Constant Rate Factor (CRF)',
    abbreviation: 'CRF',
    technicalNames: [
      'Constant Rate Factor',
      'NVENC -cq / -rc vbr',
      'QSV -global_quality',
      'AMF -rc cqp (-qp_i / -qp_p)',
      'libx264',
      'libx265',
      'libvpx-vp9',
      'libaom-av1',
    ],
    aliases: ['quality factor', 'rate control', 'constant quality', 'cq', 'qp', 'global_quality', 'cqp', 'visual quality'],
    category: 'quality',
    shortSummary:
      'Quality-targeting rate control for software encoders: lower values generally preserve more detail with larger files, depending on encoder, source, and rate-control mode.',
    details:
      'With CRF, the encoder varies bitrate scene by scene rather than targeting a fixed file size. In MediaForge Studio, libx264/libx265 use -crf (0–51) and libvpx-vp9/libaom-av1 use -crf (0–63) with -b:v 0. Hardware encoders use distinct mechanisms: NVENC uses -cq with -rc vbr, QSV uses -global_quality, and AMF uses -rc cqp with -qp_i and -qp_p. The same number does not produce identical quality or size across codecs.',
    tradeOffs:
      'CRF and quality-target modes do not guarantee a specific output file size. Use Target-Size Mode with two-pass encoding when aiming for an approximate MB or GB budget.',
    ffmpegFlags: ['-crf', '-b:v 0', '-cq', '-rc vbr', '-global_quality', '-rc cqp', '-qp_i', '-qp_p'],
    relatedTermIds: ['bitrate', 'two-pass-encoding', 'encoder-preset'],
    relatedArticleId: 'workflows/quality-optimization',
  },
  {
    id: 'container-vs-codec',
    term: 'Container vs. Codec',
    technicalNames: ['MP4', 'MKV', 'MOV', 'WebM', 'WAV', 'H.264', 'HEVC', 'AV1', 'AAC', 'Opus', 'FLAC', 'PCM'],
    aliases: ['format', 'container', 'codec', 'wrapper', 'mux', 'remux', 'mp4', 'mkv', 'webm', 'wav', 'pcm'],
    category: 'formats',
    shortSummary:
      'A container (MP4, MKV, MOV, WebM, WAV) is the wrapper file; a codec (H.264, HEVC, AAC, Opus, FLAC, PCM) encodes the video or audio inside it.',
    details:
      'WAV is a container that commonly stores uncompressed PCM audio, not a lossless codec by itself. Changing only the container (remuxing with stream copy) rearranges tracks without re-encoding, avoiding generation loss. Not every container accepts every codec or subtitle format; MP4 is widely compatible, while MKV supports a broader mix of streams.',
    tradeOffs:
      'Selecting an incompatible codec/container pair can fail or require re-encoding. Review warnings in Command Preview before running a job.',
    ffmpegFlags: ['-f', '-c:v', '-c:a'],
    relatedTermIds: ['encoding-vs-stream-copy', 'faststart-and-stream-mapping', 'lossy-vs-lossless'],
    relatedArticleId: 'capabilities/audio-video',
  },
  {
    id: 'keyframe-stream-copy-trimming',
    term: 'Keyframe-Based Stream-Copy Trimming',
    technicalNames: ['I-frame', 'GOP', 'Stream Copy Trim', 'Input Seeking', 'Frame-Accurate Trim'],
    aliases: ['keyframe', 'stream copy', 'trim', 'cut', 'ss', 'frame-accurate', 'seeking'],
    category: 'editing',
    shortSummary:
      'Stream-copy input seeking generally starts from an available seek point (typically a keyframe) at or before the requested time, so cut points can shift.',
    details:
      'Compressed video stores full reference frames (keyframes) periodically and differential frames between them. When using -c:v copy with -ss before -i, FFmpeg avoids re-encoding and generally seeks to an available seek point at or before the requested position. Placing -ss after -i (frame-accurate trim) with re-encoding decodes up to the target time for much tighter cuts, though actual cut timing still depends on frame boundaries, container timebase/timestamps, variable frame rate (VFR), and audio packet framing.',
    tradeOffs:
      'Stream-copy trimming is fast and avoids re-encoding, but cut points may land earlier than your marker. Frame-accurate trimming improves precision at the cost of re-encoding time and potential generation loss.',
    ffmpegFlags: ['-ss', '-to', '-c:v copy'],
    relatedTermIds: ['encoding-vs-stream-copy', 'lossy-vs-lossless'],
    relatedArticleId: 'capabilities/video',
  },
  {
    id: 'pixel-format',
    term: 'Pixel Format',
    abbreviation: 'pix_fmt',
    technicalNames: ['yuv420p', 'yuv420p10le', 'Chroma Subsampling', '8-bit', '10-bit'],
    aliases: ['pix_fmt', 'color depth', 'bit depth', 'yuv420p', 'yuv420p10le', 'color representation', 'hdr'],
    category: 'video',
    shortSummary:
      'Describes how color information and bit depth are stored for each pixel. yuv420p (8-bit) offers broad playback compatibility.',
    details:
      'yuv420p stores 8-bit color with 4:2:0 chroma subsampling and is supported by most phones, browsers, and older players. yuv420p10le stores 10-bit color, which can improve gradient precision and reduce banding where supported — but selecting 10-bit alone does not create HDR. True HDR also requires appropriate color primaries, transfer characteristics, color space, and HDR metadata.',
    tradeOffs:
      '10-bit pixel formats can help smooth gradients where supported, but older players or hardware decoders may reject them or display unexpected colors.',
    ffmpegFlags: ['-pix_fmt'],
    relatedTermIds: ['resolution-and-framerate', 'container-vs-codec'],
    relatedArticleId: 'capabilities/video',
  },
  {
    id: 'sar',
    term: 'Sample Aspect Ratio (SAR)',
    abbreviation: 'SAR',
    technicalNames: ['Sample Aspect Ratio', 'Display Aspect Ratio (DAR)', 'setsar=1', 'scale2ref'],
    aliases: ['dar', 'aspect ratio', 'square pixels', 'anamorphic', 'setsar', 'scale2ref'],
    category: 'video',
    shortSummary:
      'The width-to-height shape of an individual stored pixel. Most modern video uses square pixels (SAR 1:1).',
    details:
      'Display Aspect Ratio (DAR) is the final picture shape shown on screen. If a video uses non-square pixels (anamorphic SAR), the player stretches pixels during playback. During Quality Check, MediaForge applies scale2ref and setsar=1 so reference and encoded frames align consistently.',
    tradeOffs:
      'Mismatched SAR values between two otherwise similar videos can cause distorted framing or misleading SSIM/PSNR/VMAF comparison results.',
    ffmpegFlags: ['setsar=1', 'scale2ref'],
    relatedTermIds: ['resolution-and-framerate', 'quality-metrics'],
    relatedArticleId: 'capabilities/inspection-playback',
  },
  {
    id: 'two-pass-encoding',
    term: 'Two-Pass Encoding & Bitrate',
    abbreviation: '2-Pass',
    technicalNames: ['Two-Pass VBR', 'passlog', 'Target-Size Bitrate'],
    aliases: ['2-pass', 'two pass', 'target size', 'vbr', 'pass 1', 'pass 2'],
    category: 'encoding',
    shortSummary:
      'Analyzes the video in Pass 1 and allocates the target average bitrate in Pass 2 to aim for an approximate MB/GB budget.',
    details:
      'When aiming for a target file size, MediaForge computes an average video bitrate from duration, target size, audio budget, and container overhead. Pass 1 gathers scene-complexity statistics into a temporary passlog (cleaned up automatically when the job ends), and Pass 2 uses those stats to encode the output.',
    tradeOffs:
      'Two-pass encoding takes longer than a single pass and is not supported by every encoder. Output file size remains an approximate estimate that can land above or below target due to container overhead, audio streams, keyframes, and rate-control behavior.',
    ffmpegFlags: ['-pass 1', '-pass 2', '-passlogfile', '-b:v'],
    relatedTermIds: ['bitrate', 'crf'],
    relatedArticleId: 'workflows/quality-optimization',
  },
  {
    id: 'bitrate',
    term: 'Video & Audio Bitrate',
    technicalNames: ['kbps', 'Mbps', 'bits per second', 'Average Bitrate'],
    aliases: ['bitrate', 'kbps', 'mbps', 'bandwidth', 'file size', 'b:v', 'b:a'],
    category: 'quality',
    shortSummary:
      'The amount of data used per second of media, measured in kbps or Mbps. Higher bitrate generally allows more detail and makes files larger.',
    details:
      'Video bitrate typically dominates total file size (thousands of kbps), while audio bitrate is usually smaller (for example, 96–320 kbps). Media Inspector shows whether a reported bitrate came from container metadata or was estimated from file size and duration.',
    tradeOffs:
      'Very low bitrates can cause blocky video or muffled audio, while very high bitrates may waste space without visible improvement depending on the source and codec.',
    ffmpegFlags: ['-b:v', '-b:a'],
    relatedTermIds: ['crf', 'two-pass-encoding', 'lossy-vs-lossless'],
    relatedArticleId: 'workflows/quality-optimization',
  },
  {
    id: 'resolution-and-framerate',
    term: 'Resolution & Frame Rate (FPS)',
    abbreviation: 'FPS',
    technicalNames: ['Frame Size', 'Frames Per Second', 'scale=-2:1080', 'r_frame_rate'],
    aliases: ['resolution', 'fps', 'frame rate', '1080p', '720p', '4k', 'scale'],
    category: 'video',
    shortSummary:
      'Resolution is the pixel dimensions (e.g., 1920×1080); FPS is how many frames are displayed each second.',
    details:
      'Higher resolutions and frame rates carry more visual data and often require higher bitrate or more encoding time. Using scale=-2:1080 resizes height to 1080 pixels while keeping the aspect ratio and ensuring an even width required by many codecs.',
    tradeOffs:
      'Downscaling reduces file size and encoding time, but permanently discards spatial detail. Upscaling does not recover detail that was not present in the source.',
    ffmpegFlags: ['-vf scale=-2:1080', '-r'],
    relatedTermIds: ['pixel-format', 'sar', 'bitrate'],
    relatedArticleId: 'capabilities/video',
  },
  {
    id: 'encoding-vs-stream-copy',
    term: 'Re-Encoding vs. Stream Copy',
    technicalNames: ['Transcoding', 'Remuxing', 'copy', '-c:v copy', '-c:a copy'],
    aliases: ['encode', 're-encode', 'transcode', 'stream copy', 'copy', 'remux'],
    category: 'encoding',
    shortSummary:
      'Stream copy moves existing tracks without re-encoding (fast, avoids generation loss). Re-encoding decodes and re-compresses media so filters, crops, or new codecs can apply.',
    details:
      'Because stream copy does not decode video frames or audio samples, you cannot combine it with scaling, cropping, rotation, speed changes, subtitle burn-in, or loudness normalization. MediaForge warns if you select a filter alongside stream copy.',
    tradeOffs:
      'Stream copy is fast and avoids re-encoding generation loss, while re-encoding enables editing, compression, and format conversion at the cost of time and potential lossy quality loss.',
    ffmpegFlags: ['-c:v copy', '-c:a copy', '-c copy'],
    relatedTermIds: ['container-vs-codec', 'keyframe-stream-copy-trimming', 'lossy-vs-lossless'],
    relatedArticleId: 'capabilities/audio-video',
  },
  {
    id: 'lossy-vs-lossless',
    term: 'Lossy vs. Lossless Compression',
    technicalNames: ['Lossy', 'Lossless', 'FLAC', 'PCM', 'WAV (Container)', 'AAC', 'Opus', 'H.264'],
    aliases: ['lossy', 'lossless', 'flac', 'wav', 'pcm', 'aac', 'opus', 'mp3', 'quality loss'],
    category: 'audio',
    shortSummary:
      'Lossy codecs (H.264, AAC, Opus, MP3) discard subtle data for smaller files. Lossless codecs (such as FLAC) preserve decoded audio samples exactly; WAV is a container that commonly stores uncompressed PCM.',
    details:
      'Most video delivery uses lossy compression because uncompressed or lossless video is very large. For audio archiving or editing, the FLAC codec compresses audio without discarding samples, while the WAV container commonly holds uncompressed PCM audio (WAV itself is a container, not inherently a lossless codec).',
    tradeOffs:
      'Re-encoding a lossy file into another lossy codec can gradually degrade quality. Keep original source files when you plan to edit or re-export later.',
    ffmpegFlags: ['-c:a flac', '-c:a aac', '-c:a libopus'],
    relatedTermIds: ['encoding-vs-stream-copy', 'bitrate', 'container-vs-codec'],
    relatedArticleId: 'capabilities/audio',
  },
  {
    id: 'hardware-vs-software-encoding',
    term: 'Hardware vs. Software Encoding',
    technicalNames: ['NVENC', 'QSV', 'AMF', 'libx264', 'libx265', 'CPU', 'GPU'],
    aliases: ['hardware', 'software', 'gpu', 'cpu', 'nvenc', 'qsv', 'amf', 'benchmark'],
    category: 'encoding',
    shortSummary:
      'Software encoding runs on the CPU (often higher efficiency per bit). Hardware encoding uses dedicated GPU silicon (NVENC, QSV, AMF) and is often faster.',
    details:
      'An encoder listed in FFmpeg is only compiled into the binary — it does not guarantee your GPU or driver can actually run it. Run the synthetic Encoder Benchmark in Settings to test real hardware usability without touching your media files.',
    tradeOffs:
      'Hardware encoders are often faster with lower CPU load, while CPU encoders (libx264, libx265) often achieve smaller files at similar visual quality depending on source content, preset, and rate-control mode.',
    ffmpegFlags: ['h264_nvenc', 'hevc_nvenc', 'h264_qsv', 'h264_amf', 'libx264', 'libx265'],
    relatedTermIds: ['encoder-preset', 'crf'],
    relatedArticleId: 'capabilities/hardware',
  },
  {
    id: 'encoder-preset',
    term: 'Encoder Preset',
    technicalNames: ['ultrafast', 'veryfast', 'medium', 'slow', 'veryslow', 'p1–p7', 'speed/balanced/quality'],
    aliases: ['preset', 'speed preset', 'compression speed', 'p1', 'p5', 'p7', 'slow', 'fast'],
    category: 'encoding',
    shortSummary:
      'Generally trades encoding time for compression efficiency: faster presets typically finish sooner, while slower presets spend more effort compressing.',
    details:
      'CPU encoders (libx264/libx265) use named presets from ultrafast to veryslow (medium is a common balance). NVIDIA NVENC uses p1 (fastest) through p7 (highest effort), Intel QSV uses veryfast through veryslow, and AMD AMF uses -quality speed, balanced, quality, and high_quality. Actual speed, file size, and quality depend on the encoder, source content, and rate-control mode.',
    tradeOffs:
      'Slower presets do not guarantee smaller files or visibly better quality for every clip, and diminishing returns often grow at the slowest settings.',
    ffmpegFlags: ['-preset', '-quality'],
    relatedTermIds: ['crf', 'hardware-vs-software-encoding'],
    relatedArticleId: 'capabilities/video',
  },
  {
    id: 'faststart-and-stream-mapping',
    term: 'Web Faststart, Stream Mapping & Subtitles',
    technicalNames: ['-movflags +faststart', '-map 0', 'soft_mux', 'burn_in', '-tag:v hvc1'],
    aliases: ['faststart', 'movflags', 'map 0', 'subtitles', 'soft mux', 'burn in', 'hvc1', 'tag:v'],
    category: 'formats',
    shortSummary:
      'Controls track selection (-map 0), MP4/MOV web playback start (-movflags +faststart), Apple HEVC tagging (-tag:v hvc1), and soft vs. burned-in subtitles.',
    details:
      'Faststart moves index metadata (moov atom) to the front of MP4/MOV-family files so browsers can begin playback before downloading the entire file. Mapping all streams (-map 0) keeps extra audio and subtitle tracks instead of only FFmpeg’s default selection. Soft mux attaches toggleable subtitles; burn-in renders them into the video image.',
    tradeOffs:
      'Burn-in subtitles require re-encoding and cannot be turned off later. Soft subtitles remain toggleable but depend on player and container support.',
    ffmpegFlags: ['-movflags +faststart', '-map 0', '-tag:v hvc1', '-sn'],
    relatedTermIds: ['container-vs-codec', 'encoding-vs-stream-copy'],
    relatedArticleId: 'capabilities/subtitles-metadata',
  },
  {
    id: 'quality-metrics',
    term: 'Quality Metrics (SSIM, PSNR & VMAF)',
    abbreviation: 'SSIM / PSNR / VMAF',
    technicalNames: ['SSIM', 'PSNR (Peak Signal-to-Noise Ratio)', 'VMAF', 'libvmaf', '∞ dB (Identical)'],
    aliases: ['ssim', 'psnr', 'peak signal-to-noise ratio', 'vmaf', 'libvmaf', 'quality check', 'comparison', 'identical'],
    category: 'analysis',
    shortSummary:
      'Objective scores comparing an encoded video against its original reference: SSIM (typically 0–1 in FFmpeg), PSNR (Peak Signal-to-Noise Ratio in dB), and VMAF (0–100).',
    details:
      'SSIM (Structural Similarity Index) is typically reported from 0 to 1 in FFmpeg (mathematically -1 to 1); values closer to 1.0 indicate greater structural similarity between compared frames. PSNR (Peak Signal-to-Noise Ratio) measures pixel error in decibels — higher scores indicate less measured pixel error, and infinite PSNR (∞ dB) indicates zero measured error between the compared samples. VMAF estimates perceptual quality from 0 to 100 and requires an FFmpeg build compiled with libvmaf.',
    tradeOffs:
      'Objective metric scores are helpful comparison guides, not a guarantee of subjective visual preference. Keep resolution, frame alignment, and SAR matched (MediaForge normalizes with scale2ref and setsar=1).',
    ffmpegFlags: ['ssim', 'psnr', 'libvmaf'],
    relatedTermIds: ['sar', 'crf', 'bitrate'],
    relatedArticleId: 'workflows/verification',
  },
];

export const GLOSSARY_ENTRY_MAP: ReadonlyMap<string, GlossaryEntry> = new Map(
  GLOSSARY_ENTRIES.map((entry) => [entry.id, entry])
);

export function getGlossaryEntry(id: string): GlossaryEntry | undefined {
  if (!id || typeof id !== 'string') return undefined;
  return GLOSSARY_ENTRY_MAP.get(id);
}

/**
 * Deterministic offline glossary search across term names, abbreviations,
 * aliases, FFmpeg flags, summaries, details, and trade-offs.
 */
export function searchGlossaryEntries(
  rawQuery: string,
  category: 'all' | GlossaryCategory = 'all'
): GlossarySearchResult[] {
  const pool =
    category === 'all'
      ? GLOSSARY_ENTRIES
      : GLOSSARY_ENTRIES.filter((entry) => entry.category === category);

  const query = typeof rawQuery === 'string' ? rawQuery.trim().toLowerCase() : '';
  if (!query) {
    return pool.map((entry) => ({ entry, score: 0 }));
  }

  const tokens = query.split(/\s+/).filter(Boolean);
  const results: GlossarySearchResult[] = [];

  for (const entry of pool) {
    const idLower = entry.id.toLowerCase();
    const termLower = entry.term.toLowerCase();
    const abbrLower = (entry.abbreviation ?? '').toLowerCase();
    const technicalLower = entry.technicalNames.join(' ').toLowerCase();
    const aliasesLower = entry.aliases.join(' ').toLowerCase();
    const flagsLower = (entry.ffmpegFlags ?? []).join(' ').toLowerCase();
    const summaryLower = entry.shortSummary.toLowerCase();
    const detailsLower = entry.details.toLowerCase();
    const tradeOffsLower = (entry.tradeOffs ?? '').toLowerCase();

    let score = 0;
    let allMatched = true;

    for (const token of tokens) {
      let tokenScore = 0;
      if (abbrLower === token) tokenScore += 14;
      else if (abbrLower.includes(token)) tokenScore += 8;

      if (termLower.includes(token)) tokenScore += 10;
      if (idLower.includes(token)) tokenScore += 6;
      if (aliasesLower.includes(token)) tokenScore += 6;
      if (technicalLower.includes(token)) tokenScore += 5;
      if (flagsLower.includes(token)) tokenScore += 5;
      if (summaryLower.includes(token)) tokenScore += 3;
      if (detailsLower.includes(token)) tokenScore += 2;
      if (tradeOffsLower.includes(token)) tokenScore += 1;

      if (tokenScore === 0) {
        allMatched = false;
        break;
      }
      score += tokenScore;
    }

    if (allMatched && score > 0) {
      if (termLower === query || abbrLower === query) score += 15;
      else if (termLower.startsWith(query)) score += 6;
      results.push({ entry, score });
    }
  }

  results.sort((a, b) => b.score - a.score || a.entry.term.localeCompare(b.entry.term));
  return results;
}
