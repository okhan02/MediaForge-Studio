# Streaming and live media

## Protocol and packaging scope

RTMP/RTMPS, RTSP, RTP, UDP, TCP-based transport, HTTP-based delivery, HLS, MPEG-DASH, SRT, and other protocols only where supported by the installed build.

## Operations

Process/publish a media stream, live transcode/restream, convert formats, record incoming streams, generate HLS/DASH segments, tune bitrate/resolution/encoding, low latency, keyframe intervals, streaming audio, inspect live information, troubleshoot buffering/packet loss/synchronization/interruption, and multiple output variants where supported.

FFmpeg can act as a media processor or publisher; it is not automatically a dedicated streaming server and does not supply every server-side feature. Confirm protocol/build support, endpoint requirements, and the scope of any start/stop action. Do not start or stop a stream without explicit authorization.
