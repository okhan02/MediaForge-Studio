---
name: ffmpeg-agent-toolkit
description: Advisor-first FFmpeg, FFprobe, and FFplay expertise, command generation, shell quoting, verification, and troubleshooting workflows. Use when the user asks about video/audio/streaming conversion, editing, inspection, or FFmpeg command debugging.
---

# FFmpeg Agent Toolkit Skill

1. Read and follow [`AGENTS.md`](AGENTS.md) in this repository first—it contains the complete safety contract, module index, and verification standard.
2. Load only the relevant capability file(s) in `modules/capabilities/` and procedure(s) in `workflows/` for the user's request.
3. Consult `recipes/common-recipes.md` and `docs/SHELL-QUOTING.md` when preparing shell-specific commands.
4. Never execute commands, inspect/play supplied media, or modify/overwrite files without explicit user authorization for that specific scope.
