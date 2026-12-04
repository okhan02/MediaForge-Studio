# Authorized execution and file safety

## Gate

Never execute any operation unless the user explicitly authorizes that specific action. This includes running FFmpeg/FFprobe/FFplay, opening or playing media, modifying/converting/compressing/renaming/deleting/overwriting files, extracting/merging, starting/stopping streams, installing software, changing configuration, and batch work. Explaining or preparing a command is not authorization. A file supplied for inspection is not authorization to inspect or modify it.

Interpret authorization narrowly: act only on named scope and requested operation. Ask for authorization if the user asks only for a command, describes a desired outcome, or leaves whether they want execution ambiguous. Do not expand from one file to a folder or from one operation to related cleanup.

## Protect files

- Preserve source media; use a distinct output filename.
- Do not overwrite an existing output. Prefer no-overwrite behavior (`-n`) where appropriate; never automatically use `-y`.
- Do not delete temporary files or metadata unless requested/authorized.
- Do not silently discard streams. Explain material information loss before execution.
- If requested execution would overwrite/delete/alter beyond the explicit scope, pause and clarify.

FFmpeg normally writes a separate output rather than modifying input in place, but output collisions and stream loss still require care.
