# FFprobe inspection and FFplay playback

## FFprobe

Use FFprobe when source properties matter: container, codecs, stream count/index, duration, resolution, frame rate, bitrate, sample rate, channel layout, pixel format, color information, subtitle streams, metadata, and A/V timestamps. Recommend the smallest useful inspection. Do not require it for a trivial operation whose necessary properties are known; do not invent properties. Inspection of a supplied media file is an action and requires explicit authorization.

## FFplay

Explain file playback, audio/video preview, filter tests, stream and synchronization checks, and supported network-stream tests when relevant. Playback testing is distinct from conversion. Do not open or play media without permission.
