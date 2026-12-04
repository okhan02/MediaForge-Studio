# Common FFmpeg & FFprobe Recipes

> [!NOTE]
> All commands below are **documented / proposed** patterns. Adapt paths and quoting to your active shell (see `docs/SHELL-QUOTING.md`), and verify encoder/filter availability against your installed FFmpeg build before running. Every write command below uses `-n` (refuse overwrite) and a distinct output filename.

---

## 1. Inspect Media (`ffprobe`)

### Compact stream & format summary (JSON)
```bash
ffprobe -v error -show_format -show_streams -of json "input.mp4"
```
- **Use when:** You need exact codecs, resolution, frame rate, pixel format, sample rate, or stream indices before building a command.

### Quick one-line stream overview
```bash
ffprobe -hide_banner -v error -show_entries stream=index,codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels -of compact "input.mp4"
```

---

## 2. Remux & Lossless Trim (Stream Copy)

### Remux MKV to MP4 without re-encoding
```bash
ffmpeg -n -i "input.mkv" -map 0 -c copy -movflags +faststart "output_remuxed.mp4"
```
- **Caveat:** Only succeeds if the source streams (e.g., H.264/HEVC + AAC) are supported in the MP4 container. Subtitle formats like ASS/PGS may require `-c:s mov_text` or omitting incompatible streams.

### Fast trim by timestamp (stream copy)
```bash
ffmpeg -n -ss 00:01:30 -to 00:03:00 -i "input.mp4" -c copy "output_trimmed.mp4"
```
- **Note:** Placing `-ss` before `-i` seeks quickly to the nearest keyframe. Cuts are keyframe-aligned when using `-c copy`; frame-accurate cutting requires re-encoding.

---

## 3. Video Compression & Compatibility

### High-compatibility H.264 + AAC MP4 (CPU, `libx264`)
```bash
ffmpeg -n -i "input.mov" -c:v libx264 -crf 20 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "output_h264.mp4"
```
- **Notes:** Lower `-crf` = higher quality / larger file (typically `18`–`23` for `libx264`). `-pix_fmt yuv420p` maximizes playback compatibility across browsers and mobile devices.

### Smaller H.265/HEVC MP4 (CPU, `libx265`)
```bash
ffmpeg -n -i "input.mp4" -c:v libx265 -crf 24 -preset medium -tag:v hvc1 -c:a aac -b:a 160k -movflags +faststart "output_h265.mp4"
```
- **Notes:** `-tag:v hvc1` improves compatibility with Apple/QuickTime players.

### NVIDIA NVENC H.264 hardware encode (when `h264_nvenc` is verified)
```bash
ffmpeg -n -i "input.mp4" -c:v h264_nvenc -preset p5 -cq 23 -rc vbr -c:a copy "output_nvenc.mp4"
```
- **Caveat:** Requires an NVIDIA GPU, supported driver, and an FFmpeg build with `h264_nvenc`. Faster than CPU `libx264`, though `libx264` often achieves better compression efficiency at the same file size.

---

## 4. Video Editing & Scaling

### Scale to 1080p height preserving aspect ratio
```bash
ffmpeg -n -i "input.mp4" -vf "scale=-2:1080" -c:v libx264 -crf 20 -preset medium -c:a copy "output_1080p.mp4"
```
- **Note:** `-2` ensures the computed width is divisible by 2 (required by `yuv420p` and most H.264/H.265 encoders).

---

## 5. Audio Extraction & Loudness Normalization

### Extract audio without re-encoding (stream copy)
```bash
ffmpeg -n -i "input.mp4" -vn -c:a copy "output_audio.m4a"
```
- **Note:** Match the output extension to the source audio codec (e.g., `.m4a` for AAC, `.opus` for Opus, `.mp3` for MP3).

### Convert audio to normalized stereo AAC (`loudnorm`, single-pass)
```bash
ffmpeg -n -i "input.wav" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 192k "output_normalized.m4a"
```
- **Note:** For broadcast/mastering precision, use two-pass `loudnorm` (measure first, then apply measured values).

---

## 6. Subtitles

### Add soft subtitles (mux without re-encoding video/audio)
```bash
ffmpeg -n -i "input.mp4" -i "subtitles.srt" -c:v copy -c:a copy -c:s mov_text -metadata:s:s:0 language=eng "output_subbed.mp4"
```

### Burn in (hardcode) SRT subtitles into video
```bash
ffmpeg -n -i "input.mp4" -vf "subtitles=subtitles.srt" -c:v libx264 -crf 20 -c:a copy "output_burned.mp4"
```
- **Caveat:** Burning in subtitles requires re-encoding the video stream. On Windows/PowerShell, paths with colons or backslashes inside `-vf "subtitles=..."` need careful escaping (see `docs/SHELL-QUOTING.md`).
