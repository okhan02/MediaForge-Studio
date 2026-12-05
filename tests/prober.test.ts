import { describe, expect, it } from 'vitest';
import { analyzeHdrMetadata, parseFfprobeJson } from '../electron/ffmpeg/prober';
import { formatMediaProbeJsonReport, formatMediaProbeTextReport } from '../shared/mediaReport';

describe('prober — R10.1 Advanced Media Inspector', () => {
  it('parses complete multi-stream FFprobe metadata including color, HDR, dispositions, chapters, and tags', () => {
    const raw = JSON.stringify({
      format: {
        filename: 'C:\\Media\\sample_hdr.mkv',
        format_name: 'matroska,webm',
        format_long_name: 'Matroska / WebM',
        duration: '125.500',
        size: '52428800',
        bit_rate: '3342000',
        nb_streams: 4,
        tags: {
          title: 'Sample HDR Movie',
          encoder: 'Lavf60.3.100',
        },
      },
      streams: [
        {
          index: 0,
          codec_type: 'video',
          codec_name: 'hevc',
          codec_long_name: 'H.265 / HEVC',
          profile: 'Main 10',
          width: 3840,
          height: 2160,
          display_aspect_ratio: '16:9',
          sample_aspect_ratio: '1:1',
          pix_fmt: 'yuv420p10le',
          bits_per_raw_sample: '10',
          color_primaries: 'bt2020',
          color_transfer: 'smpte2084',
          color_space: 'bt2020nc',
          color_range: 'tv',
          r_frame_rate: '24000/1001',
          avg_frame_rate: '24000/1001',
          bit_rate: '3000000',
          disposition: { default: 1, forced: 0 },
          side_data_list: [
            { side_data_type: 'Mastering display metadata' },
            { side_data_type: 'Content light level metadata' },
          ],
          tags: { language: 'und', title: '4K HDR10 Video' },
        },
        {
          index: 1,
          codec_type: 'audio',
          codec_name: 'aac',
          codec_long_name: 'AAC (Advanced Audio Coding)',
          profile: 'LC',
          sample_rate: '48000',
          channels: 6,
          channel_layout: '5.1',
          bit_rate: '384000',
          disposition: { default: 1 },
          tags: { language: 'eng', title: 'English 5.1' },
        },
        {
          index: 2,
          codec_type: 'audio',
          codec_name: 'opus',
          sample_rate: '48000',
          channels: 2,
          channel_layout: 'stereo',
          bit_rate: '128000',
          disposition: { default: 0, comment: 1 },
          tags: { language: 'jpn', title: 'Commentary' },
        },
        {
          index: 3,
          codec_type: 'subtitle',
          codec_name: 'subrip',
          disposition: { default: 1, forced: 1, hearing_impaired: 1 },
          tags: { language: 'eng', title: 'English SDH' },
        },
      ],
      chapters: [
        { id: 0, start_time: '0.000', end_time: '60.000', tags: { title: 'Opening' } },
        { id: 1, start_time: '60.000', end_time: '125.500', tags: { title: 'Main Scene' } },
      ],
    });

    const result = parseFfprobeJson(raw, 'C:\\Media\\sample_hdr.mkv', 52428800, 'ffprobe ...');

    expect(result.format.formatName).toBe('matroska,webm');
    expect(result.format.durationSec).toBe(125.5);
    expect(result.format.durationSource).toBe('reported');
    expect(result.format.bitRate).toBe(3342000);
    expect(result.format.bitRateSource).toBe('reported');
    expect(result.format.tags?.title).toBe('Sample HDR Movie');

    expect(result.videoStreams).toHaveLength(1);
    const v = result.videoStreams[0];
    expect(v.displayAspectRatio).toBe('16:9');
    expect(v.sampleAspectRatio).toBe('1:1');
    expect(v.bitDepth).toBe(10);
    expect(v.bitDepthSource).toBe('reported');
    expect(v.colorPrimaries).toBe('bt2020');
    expect(v.colorTransfer).toBe('smpte2084');
    expect(v.colorSpace).toBe('bt2020nc');
    expect(v.colorRange).toBe('tv');
    expect(v.hdr?.status).toBe('confirmed');
    expect(v.hdr?.format).toBe('HDR10');
    expect(v.dispositions?.default).toBe(true);

    expect(result.audioStreams).toHaveLength(2);
    expect(result.audioStreams[0].channelLayout).toBe('5.1');
    expect(result.audioStreams[1].dispositions?.comment).toBe(true);

    expect(result.subtitleStreams).toHaveLength(1);
    expect(result.subtitleStreams[0].language).toBe('eng');
    expect(result.subtitleStreams[0].dispositions?.forced).toBe(true);
    expect(result.subtitleStreams[0].dispositions?.hearingImpaired).toBe(true);

    expect(result.chapters).toHaveLength(2);
    expect(result.chapters[0].title).toBe('Opening');
    expect(result.summary?.hasHdr).toBe(true);
    expect(result.summary?.hdrStatus).toBe('confirmed');
    expect(result.summary?.totalChapters).toBe(2);
  });

  it('handles missing/invalid duration and numeric values without inventing data and distinguishes estimated vs unavailable', () => {
    const raw = JSON.stringify({
      format: {
        format_name: 'mp4',
        duration: 'N/A',
        bit_rate: 'NaN',
      },
      streams: [
        {
          index: 0,
          codec_type: 'video',
          codec_name: 'h264',
          width: '1920',
          height: '-5',
          pix_fmt: 'yuv420p',
          r_frame_rate: '0/0',
          avg_frame_rate: 'invalid',
          bit_rate: 'Infinity',
          duration: '10.0',
        },
      ],
    });

    const result = parseFfprobeJson(raw, 'C:\\Media\\partial.mp4', 2_000_000, 'ffprobe ...');

    // Duration falls back to stream max -> marked estimated
    expect(result.format.durationSec).toBe(10);
    expect(result.format.durationSource).toBe('estimated');
    // Overall bitrate missing -> estimated from fileSizeBytes * 8 / 10s
    expect(result.format.bitRate).toBeUndefined();
    expect(result.format.bitRateSource).toBe('estimated');
    expect(result.format.estimatedBitRate).toBe(1_600_000);

    const v = result.videoStreams[0];
    expect(v.width).toBe(1920);
    expect(v.height).toBeUndefined(); // -5 rejected
    expect(v.fps).toBeUndefined(); // 0/0 and invalid rejected
    expect(v.bitRate).toBeUndefined(); // Infinity rejected
    expect(v.bitDepth).toBe(8);
    expect(v.bitDepthSource).toBe('inferred'); // inferred from yuv420p

    // Completely missing duration -> unavailable
    const noDurRaw = JSON.stringify({
      format: { format_name: 'rawvideo' },
      streams: [{ index: 0, codec_type: 'video', codec_name: 'rawvideo' }],
    });
    const noDur = parseFfprobeJson(noDurRaw, 'C:\\Media\\nodur.raw', 1000, 'ffprobe ...');
    expect(noDur.format.durationSec).toBe(0);
    expect(noDur.format.durationSource).toBe('unavailable');
    expect(noDur.format.bitRateSource).toBe('unavailable');
    expect(noDur.videoStreams[0].bitDepth).toBeUndefined();
    expect(noDur.videoStreams[0].bitDepthSource).toBe('unavailable');
  });

  it('distinguishes confirmed HDR, inferred HDR, SDR, and unknown color metadata', () => {
    expect(
      analyzeHdrMetadata({
        sideDataTypes: ['DOVI configuration record'],
      }).status
    ).toBe('confirmed');

    expect(
      analyzeHdrMetadata({
        colorTransfer: 'arib-std-b67',
        colorPrimaries: 'bt2020',
      })
    ).toMatchObject({ status: 'confirmed', format: 'HLG' });

    expect(
      analyzeHdrMetadata({
        colorTransfer: 'smpte2084',
      })
    ).toMatchObject({ status: 'inferred', format: 'PQ' });

    expect(
      analyzeHdrMetadata({
        colorPrimaries: 'bt2020',
        bitDepth: 10,
      }).status
    ).toBe('inferred');

    expect(
      analyzeHdrMetadata({
        colorTransfer: 'bt709',
        colorPrimaries: 'bt709',
      }).status
    ).toBe('sdr');

    expect(analyzeHdrMetadata({}).status).toBe('unknown');
  });

  it('sanitizes untrusted metadata tags and rejects prototype pollution keys', () => {
    const raw = JSON.stringify({
      format: {
        format_name: 'mp4\x00\x07',
        tags: {
          __proto__: 'evil',
          constructor: 'evil',
          prototype: 'evil',
          comment: 'Line1\r\nLine2\x00\x1f<script>alert(1)</script>',
        },
      },
      streams: [],
      chapters: [
        { id: 0, start_time: '10', end_time: '5', tags: { title: 'Invalid backward chapter' } },
        { id: 1, start_time: '0', end_time: '5', tags: { title: 'Valid\x07Chapter' } },
      ],
    });

    const result = parseFfprobeJson(raw, 'C:\\Media\\untrusted.mp4', 1024, 'ffprobe ...');
    expect(result.format.formatName).toBe('mp4');
    expect(Object.prototype.hasOwnProperty.call(result.format.tags ?? {}, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(result.format.tags ?? {}, 'constructor')).toBe(false);
    expect(result.format.tags?.comment).toBe('Line1 Line2<script>alert(1)</script>');
    expect(result.chapters).toHaveLength(1);
    expect(result.chapters[0].title).toBe('ValidChapter');
  });

  it('exports JSON and human-readable text reports with explicit unavailable/estimated labels', () => {
    const raw = JSON.stringify({
      format: { format_name: 'mp4', duration: '10' },
      streams: [
        {
          index: 0,
          codec_type: 'video',
          codec_name: 'h264',
          width: 1280,
          height: 720,
          pix_fmt: 'yuv420p',
        },
      ],
    });
    const probe = parseFfprobeJson(raw, 'C:\\Media\\clip.mp4', 1_000_000, 'ffprobe ...');

    const jsonStr = formatMediaProbeJsonReport(probe);
    const parsedJson = JSON.parse(jsonStr);
    expect(parsedJson.reportVersion).toBe(1);
    expect(parsedJson.fileName).toBe('clip.mp4');
    expect(parsedJson.videoStreams).toHaveLength(1);

    const textStr = formatMediaProbeTextReport(probe);
    expect(textStr).toContain('MEDIAFORGE STUDIO - MEDIA INSPECTION REPORT');
    expect(textStr).toContain('Overall Bitrate: 800 kbps (estimated)');
    expect(textStr).toContain('Bit Depth: 8-bit (inferred)');
    expect(textStr).toContain('Profile: Unavailable');
  });
});
