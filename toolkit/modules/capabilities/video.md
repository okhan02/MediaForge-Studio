# Video capabilities

When asked what FFmpeg can do with video, present relevant options as **feature — what it does — when useful** before offering commands. Do not imply every option exists in every build.

## Format and codec conversion

Change containers (MP4, MKV, MOV, AVI, WebM, MPEG-TS and others) or codecs (H.264, H.265/HEVC, AV1, VP9, MPEG-4 and others); remux without re-encoding; prepare device/web/social outputs; adjust profiles, levels, pixel formats, and variable/constant frame rate where supported.

## Quality and compression

Reduce size; perceptual-quality, constant-quality, bitrate, CBR/VBR, CRF, two-pass, lossless, visually lossless, and stream-copy approaches where supported; resize/upscale/downscale; adjust frame rate; compare outputs; trade quality, size, compatibility, and speed. More bitrate or pixels cannot recreate detail absent from the source.

## Editing

Trim, cut, split, merge, concatenate, crop, resize, rotate, flip, pad, change speed, reverse, loop, freeze frames, transitions, fades, remove/replace audio, watermark, image/text overlay, picture-in-picture, side-by-side, combine streams, extract frames, thumbnails, and image-sequence video. Stream copy is possible only for compatible operations; filtering generally requires re-encoding.

## Enhancement and restoration

Brightness, contrast, saturation, gamma, color/white balance, sharpening, denoising, deblocking, deinterlacing, stabilization where supported, aspect-ratio correction, HDR/tone mapping where supported, color space/range and pixel format, and basic artifact reduction. Do not promise perfect restoration, blur removal, or recovery from severe damage.

## Effects and filters

Blur, fade, overlay, drawtext/drawbox, color effects, grayscale, chroma key, alpha compositing, interpolation, timestamp overlays, vignette, edge detection, motion-related filters, transitions, and filter graphs, subject to build support.

## Analysis and inspection

Codec, resolution, frame rate, bitrate, duration, pixel/color metadata, frame/keyframe types, mapping, timestamps, frame extraction, scene changes, black/freeze detection, PSNR/SSIM/VMAF where available, and decoding errors/corruption. Use FFprobe where appropriate; do not invent properties.

## Delivery and compatibility

Social, WhatsApp, YouTube, mobile, browser, fast-start MP4, streaming/web optimized, container/codec/subtitle compatibility, and A/V sync. Never claim universal compatibility; confirm the target requirements.
