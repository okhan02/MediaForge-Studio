# Contributing to FFmpeg Agent Toolkit

Contributions are welcome under the [Apache License, Version 2.0](LICENSE). Please keep the repository's core safety and verification guarantees intact:

1. **Preserve the safety contract:** Do not weaken the explicit authorization gate, no-overwrite defaults (`-n`, distinct outputs), or evidence-based verification rules in `AGENTS.md` and `workflows/authorized-execution.md`.
2. **Keep modules focused:** Follow the three-layer architecture in `docs/ARCHITECTURE.md` and the guidelines in `docs/CUSTOMIZATION.md`:
   - `modules/capabilities/` — scope, options, and caveats (no execution permissions).
   - `workflows/` — step-by-step procedures with entry conditions and safety gates.
   - `recipes/` — documented starter patterns using `-n` and distinct output filenames.
   - `examples/` — clearly labeled environment profiles, never universal defaults.
3. **Update the index:** Any new capability module, workflow, recipe, template, or doc should be indexed in `AGENTS.md` and summarized in `README.md` and `CHANGELOG.md`.
4. **Verify technical claims:** Check version-sensitive flags, codecs, and filters against official FFmpeg documentation (`https://ffmpeg.org/documentation.html`) and clearly mark proposed commands as unexecuted unless tested.
5. **Do not commit media files:** `.gitignore` excludes common video, audio, subtitle, and log extensions—keep test media out of commits.
