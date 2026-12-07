# MediaForge Studio pixel logo brief

Generate several logo concepts for MediaForge Studio, a desktop workbench for inspecting and processing media with FFmpeg. I will choose one symbol to use in both the website and the desktop app.

## Reference and style

Attach the reference image with this brief. It shows a cyan pixel film frame, small sprocket holes, and a gold play triangle against deep navy. Use it as the benchmark for clarity and include one close interpretation. The other concepts should have distinct silhouettes.

- Use a square pixel grid, crisp stepped edges, and flat fills. Start on a 32 × 32 grid with roughly three pixels of clear space around the mark. Keep thin details at least two grid pixels wide where practical.
- Use electric cyan `#20E7E5` for the main shape, warm gold `#F7C94B` for one focal accent, and deep navy `#080F29` for the optional app tile. Use off-white `#F2F3FA` for a wordmark when needed.
- Favor bold shapes, open negative space, and a clear media cue. Skip gradients, glow, drop shadows, texture, and tiny lettering inside the icon.
- For the optional horizontal lockup, pair the icon with the exact text **MediaForge Studio**. Try Pixelify Sans Bold, with off-white “MediaForge” and gold “Studio” on navy. Keep the icon independently recognizable.

## Concepts to explore

| Concept | What to draw |
|---|---|
| Film frame + play | Cyan film frame with a few square sprocket holes and a centered gold play symbol. Match the attached reference closely. |
| Film frame + forge | Cyan film frame around a simplified gold pixel anvil. Use one silhouette with a clear base and horn. |
| Media workbench | A cyan pixel monitor with a gold stepped waveform or play symbol. Use a short, sturdy stand. |
| Frame transformation | Two overlapping cyan media frames with a gold rightward arrow. Keep the overlap clear at small sizes. |
| M + play | A blocky cyan M with a gold play triangle in its central opening. Keep the triangle and letter readable on their own. |

## Prompt to paste into an image generator

> Create a pixel logo concept sheet for MediaForge Studio, an FFmpeg desktop media workbench. Use the attached cyan film-frame and gold play icon as the reference. Draw five distinct icon designs based on the concept table. Place each in an equally sized square on a flat #080F29 navy background, with consistent spacing and visual weight. Use a crisp 32 × 32 pixel-grid aesthetic, flat #20E7E5 cyan and #F7C94B gold, simple silhouettes, and generous negative space. Keep the marks free of text and render the sheet straight on, without device mockups or perspective. Give each concept its own tile and place any labels below the tiles.

Generate the sheet first. Regenerate the strongest two concepts individually, with a transparent background and no labels. Judge the icons at their actual display sizes as well as enlarged.

## Selection and final handoff

1. Compare the finalists at 16, 24, 32, and 48 px. At 16 px, the silhouette and primary symbol should still read. Simplify holes or other detail in a dedicated small version if needed.
2. Preview the same mark in the website header, a browser tab, the Windows taskbar, and an app launcher tile. Check it on dark and light backgrounds and in one color.
3. Choose one winner before integrating it. Rebuild it as an editable SVG on the pixel grid, then export a transparent PNG master (512 × 512), small favicon variants, and a Windows ICO with 16, 24, 32, 48, and 256 px sizes. Check the repo's app packaging configuration before replacing any icon paths.
4. Keep the standalone mark, optional navy app tile, small favicon version, and horizontal wordmark lockup together as one logo set.
