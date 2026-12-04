# Example environment: macOS and Zsh

This is an illustrative macOS environment profile. Do not assume these details apply to any user unless confirmed.

- OS: macOS (Apple Silicon ARM64 or Intel x86_64)
- Shell: Zsh (default macOS shell)
- Typical FFmpeg sources: Homebrew (`brew install ffmpeg`) or static builds
- Common hardware acceleration interfaces: Apple VideoToolbox (`h264_videotoolbox`, `hevc_videotoolbox`, `prores_videotoolbox`)

Prefer Zsh-compatible quoting when this environment is confirmed. Note that VideoToolbox encoders have different rate-control behavior (often `-b:v` or `-q:v`) than CPU `libx264`/`libx265` (`-crf`), and Homebrew builds may differ in optional libraries. Verify build support when authorized before assuming an encoder or filter is present.
