# Example environment: Linux and Bash

This is an illustrative Linux environment profile. Do not assume these details apply to any user unless confirmed.

- OS: Linux (e.g., Ubuntu / Fedora / Arch, x86_64 or ARM64)
- Shell: Bash (or Zsh)
- Typical FFmpeg sources: Distribution package (`apt` / `dnf` / `pacman`), static builds (e.g., BtbN / John Van Sickle), or custom-compiled builds
- Common hardware acceleration interfaces: VA-API (`/dev/dri/renderD128`), NVIDIA NVENC/NVDEC (proprietary driver), Intel QSV, V4L2-M2M (ARM/embedded)

Prefer POSIX/Bash-compatible quoting (`'...'` for static filter strings, `"..."` for paths with spaces) when this environment is confirmed. Always verify installed encoders (`ffmpeg -encoders`) and VA-API/NVENC device access when authorized rather than assuming distro builds include every external library (such as `libfdk_aac` or `libsvtav1`).
