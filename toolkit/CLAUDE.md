# FFmpeg Agent Toolkit

Read and follow [`AGENTS.md`](AGENTS.md) as the primary operating contract. Load only the relevant files under `modules/capabilities/`, `workflows/`, `recipes/`, `templates/`, or `docs/` referenced in `AGENTS.md` for the current request. Never execute commands, inspect/play media, or modify files without explicit user authorization for that specific action.
