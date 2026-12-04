# Architecture

The repository has three instruction layers with different purposes:

1. **Global policy — `AGENTS.md`**: persistent safety, interaction, discovery, and verification rules. Its minimum contract is self-contained for agents that only read that file.
2. **Capabilities — `modules/capabilities/`**: what FFmpeg-family tools can do and caveats. These are technical references, not permissions or task procedures.
3. **Workflows — `workflows/`**: how to handle an intent, prepare a command, seek authorization, execute only an authorized scope, troubleshoot, and verify.

Templates in `templates/` support intake, batch planning, verification reporting, and local environment profiles. They do not authorize an action. Starter command patterns live in `recipes/`, shell-quoting guidance lives in `docs/SHELL-QUOTING.md`, and OS/shell profiles live separately under `examples/` as non-default references. Thin tool-discovery shims (`CLAUDE.md`, `SKILL.md`, `.github/copilot-instructions.md`, `.cursor/rules/ffmpeg.mdc`) point directly to `AGENTS.md`.

## Loading policy

Read `AGENTS.md` first, then load only the module(s) its index identifies as relevant. Always load command generation for a command request; load authorized execution and verification only if actual execution is requested and authorized. Missing files must be disclosed rather than guessed. This explicit routing avoids requiring a hidden orchestration runtime or agent-specific feature.
