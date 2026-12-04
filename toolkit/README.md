# FFmpeg Agent Toolkit

An agent-agnostic, modular expertise and workflow repository for FFmpeg, FFprobe, and FFplay. It separates persistent operating rules from technical capability references and task workflows so users can clone it and direct an AI agent to `AGENTS.md`.

## Use with an agent

Clone the repository and point your agent at its folder. Ask it to read and follow `AGENTS.md`. The entrypoint includes complete baseline safety rules plus explicit discovery/loading instructions and a module index; agents that only consume `AGENTS.md` still receive the essential operating contract.

```text
Read and follow this repository's AGENTS.md. For this request, load only the relevant modules it points to.
```

No particular agent framework, operating system, shell, FFmpeg build, or hardware is required. A customizable Windows/PowerShell example is in `examples/windows-powershell.md`.

## Contents

- `AGENTS.md` — always-on policy and explicit module-loading instructions (also discovered via `CLAUDE.md`, `SKILL.md`, `.github/copilot-instructions.md`, and `.cursor/rules/ffmpeg.mdc`).
- `modules/capabilities/` — technical scope and limitations, organized by domain.
- `workflows/` — repeatable intent, command, authorization, verification, and troubleshooting procedures.
- `recipes/` — documented starter command patterns (`recipes/common-recipes.md`).
- `templates/` — optional intake, batch plan, verification report, and local environment templates.
- `docs/` — getting started, architecture, shell quoting, customization, and source coverage audit.
- `examples/` — clearly labeled OS/shell environment profiles (`windows-powershell.md`, `linux-bash.md`, `macos-zsh.md`).
- `CONTRIBUTING.md` — contributor guidelines.
- `CHANGELOG.md` — repository release notes.

## Safety in brief

The user controls all actions. No command execution, media access/playback, file changes, installation, configuration changes, batch processing, or streaming action without explicit authorization for that action. Preserve inputs, use distinct outputs, and refuse overwrite by default. Full rules are in `AGENTS.md` and `workflows/authorized-execution.md`.

## Technical sources

For version-sensitive claims, consult the official [FFmpeg documentation index](https://ffmpeg.org/documentation.html), [ffmpeg](https://ffmpeg.org/ffmpeg.html), [ffprobe](https://ffmpeg.org/ffprobe.html), [ffplay](https://ffmpeg.org/ffplay.html), [filters](https://ffmpeg.org/ffmpeg-filters.html), [codecs](https://ffmpeg.org/ffmpeg-codecs.html), [formats](https://ffmpeg.org/ffmpeg-formats.html), and [protocols](https://ffmpeg.org/ffmpeg-protocols.html). Installed builds may differ; documentation alone does not prove local availability.

## License

Licensed under the [Apache License, Version 2.0](LICENSE).

## Audit

See [`docs/SOURCE-COVERAGE.md`](docs/SOURCE-COVERAGE.md) for the complete section mapping and noted editorial interpretations.
