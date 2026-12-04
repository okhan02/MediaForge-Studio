# Troubleshooting

1. Read the exact error and identify the relevant FFmpeg component.
2. Explain the likely cause without overstating certainty.
3. Suggest the smallest useful diagnostic step; if it requires executing a command or inspecting media, obtain explicit permission first.
4. Use the result to recommend a targeted correction, then verify if authorized.

Common areas: unsupported codecs, missing encoders, invalid filters/formats, stream mapping, permissions, damaged input, timestamps, A/V sync, encoder initialization, acceleration, GPU memory, network/streaming, size/quality, missing tracks, option placement, and PowerShell quoting. Do not reflexively recommend reinstalling or dump many speculative fixes at once.
