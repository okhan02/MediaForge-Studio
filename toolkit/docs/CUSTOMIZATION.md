# Customization

- Keep the non-negotiable safety and verification rules in `AGENTS.md`.
- Replace the values in `examples/windows-powershell.md` with verified user facts, or leave them unset. Never apply those example values to another user by default.
- Add narrowly scoped capability notes under `modules/capabilities/` and reference them in the entrypoint index.
- Add procedural instructions under `workflows/`; state their entry conditions, required inputs, safety gate, and evidence for completion.
- Use official FFmpeg references for version-sensitive claims. Mark unverified information as such; do not imply a filter, encoder, protocol, or hardware path exists in a particular build without evidence.
- Keep each module focused and update `docs/SOURCE-COVERAGE.md` and `CHANGELOG.md` for material changes.
- This repository does not configure an agent platform, grant filesystem access, or enforce runtime permissions. The agent must honor the written policy; host permissions remain controlled by the platform and user.
