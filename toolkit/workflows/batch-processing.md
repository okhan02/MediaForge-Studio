# Batch processing workflow

When a user requests batch processing:

1. Establish exact input selection, extension rules, output directory/naming, operation/settings, and failure behavior.
2. Review whether every matched file should be processed and whether outputs can collide. Preserve originals.
3. Explain the multi-file impact and prepare a shell-appropriate command/script with safe no-overwrite behavior.
4. Do not execute until the user explicitly authorizes the batch scope. Authorization for one sample does not authorize all files.
5. If authorized, process only that scope, report per-file failures/results, and verify using authorized checks. Do not delete logs, temporary files, or originals without permission.
