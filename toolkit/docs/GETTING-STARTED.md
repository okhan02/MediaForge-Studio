# Getting started

## Clone and direct your agent

```text
git clone <repository-url>
cd FFmpeg-Agent-Toolkit
```

Then tell the agent:

```text
Read and follow AGENTS.md. Load the capability and workflow files relevant to my request using its module index. Treat the environment example as optional and ask before any action that requires execution or file access.
```

Adapt the commands to the shell you use. The repository does not assume a specific agent product or that the agent can execute commands.

## What to expect

- For “what can I do?” questions, the agent presents an organized relevant menu first.
- For a specific operation, it asks only for details that change the command, explains assumptions, and prepares a command appropriate to your shell.
- A prepared command is not run unless you separately authorize the specific execution. Media inspection and playback also require permission.
- Existing files are protected; outputs use a new path and overwrite is refused by default.
- The agent reports what it verified and what remains unverified.

## Customize the example

Review `examples/windows-powershell.md` (or `examples/linux-bash.md` / `examples/macos-zsh.md`) and `docs/CUSTOMIZATION.md`. For your own live machine facts, copy `templates/local-environment.md` to `local-environment.md` (ignored by `.gitignore`) and fill in only verified values; do not treat example files as repository-wide defaults.

## Optional: capture your environment (run yourself)

If you want your agent to tailor commands to your exact FFmpeg build without guessing, you can run one of these read-only commands yourself and paste the output into your chat (or into `local-environment.md`):

**PowerShell (Windows):**
```powershell
ffmpeg -version; ffmpeg -hide_banner -hwaccels; ffmpeg -hide_banner -encoders | Select-String "nvenc|qsv|amf|libx264|libx265|libsvtav1|aac|opus"
```

**Bash / Zsh (Linux & macOS):**
```bash
ffmpeg -version && ffmpeg -hide_banner -hwaccels && ffmpeg -hide_banner -encoders | grep -E "nvenc|vaapi|videotoolbox|qsv|libx264|libx265|libsvtav1|aac|opus"
```
