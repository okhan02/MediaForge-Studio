# MediaForge Studio — master pixel website brief

**Owner reference:** the attached 1487 × 1058 homepage concept image. Share that image with this file. The image is the authority for visual composition, proportions, mood, and artwork. This document explains how to build it as a usable website and extend its language across the other pages. Do not substitute a generic pixel theme for the scene in the image.

**Scope:** redesign the Astro/Starlight website in `website/`, including the homepage, Features, Downloads, Documentation, Guides, Demos, Changelog, Roadmap, News, and Community. Keep existing routes and genuine product information. Prepare a local, reviewable result; do not push or publish.

## 1. What the current preview gets wrong

The local preview at `http://127.0.0.1:4357/MediaForge-Studio/` was inspected on 2026-12-07. It uses pixel lettering and cyan/yellow accents, but the composition still differs from the reference:

| Reference image | Current local preview | Required correction |
|---|---|---|
| A wide, edge-to-edge navy header with a large icon/wordmark | A narrow bordered navigation bar inside margins; small logo | Rebuild the header proportions, brand scale, navigation spacing, divider, and full-width lower rule |
| Huge two-line headline occupying most of the left hero | Much smaller headline and a restrained text block | Restore reference scale and vertical spacing; preserve the two-color line treatment |
| A complete pixel-art night workstation, including monitor UI, keyboard, desk, mug, window, city, plants, terminal poster, and side equipment | A separate framed illustration of a simpler CRT | Create or use a scene that matches the full composition; integrate it into the hero without a conspicuous rectangular image frame |
| Monitor screen visibly contains workbench navigation, waveform, media details, command preview, and status | Monitor shows decorative waveform and bars | Make those screen regions legible in the desktop artwork; do not promise that tiny image text is interactive |
| Three broad, tall feature panels and a single-line release strip visible below | Dense cards with more copy; release strip appears farther down | Match card width, whitespace, borders, icons, heading scale, and compact release strip; place longer descriptions below or behind meaningful links |
| Mostly calm scene with purposeful small pixel motion | Reused ambient background, sweep, and generic reveal behavior | Replace repetitive effects with the interaction and scene-specific choreography below |

At roughly 1487 px desktop width, the first screen should read as **header → split hero → three feature panels → release strip**. The proportions matter more than matching every word or pixel exactly. Use the supplied image for side-by-side review. It is a visual target, not a screenshot to embed as the whole page: text, links, buttons, and status must remain real accessible HTML.

## 2. Design tokens and fonts

These colors are **approximate visual matches** to the supplied raster image, not measured source artwork values. Centralize them as CSS variables and tune against the reference during visual review. Keep the dark theme as the primary art direction; if a light theme is retained, design a deliberate pixel daylight palette rather than inverting the dark image.

| Role | Starting value | Application |
|---|---|---|
| Canvas | `#080F29` | Site background |
| Deep night | `#090D22` | Hero and scene shadows |
| Section navy | `#0B1533` | Section transitions |
| Panel navy | `#101D3C` | Cards and monitor UI |
| Inner screen | `#071430` | Terminal and inset content |
| Main text | `#F2F3FA` | Heading/body foreground |
| Secondary text | `#C0C7DA` | Supporting content |
| Electric cyan | `#20E7E5` | Main CTA, waveform, active UI |
| Border blue | `#31B9F0` | Outlines and focus |
| Pixel blue | `#174A9B` | Grid, city, shadows |
| Warm gold | `#F7C94B` | Labels, highlighted headings |
| Ready green | `#55DC83` | Genuine success/ready status |
| Blue-violet shade | `#455884` | CRT, monitor, pixel depth |
| Warm desk/wood | `#7A5267` | Workstation illustration only |
| Leaf green | `#74B764` | Workstation illustration only |

**Fonts:** choose one locally licensed pixel display family and use its actual bundled files with `@font-face`; the current font folder contains only `PixelifySans-OFL.txt`, so do not assume font binaries exist. `Pixelify Sans` or `Silkscreen` can approximate the headline and label feel. Use `Inter` or `Atkinson Hyperlegible` for paragraphs/navigation, and `JetBrains Mono` or a system monospace for commands. Check font licenses before bundling. Avoid a network font dependency if practical. Use the pixel face for wordmark, hero, short card headings, and tiny section labels; use a legible sans face for body text and longer nav labels. Preserve normal text rendering for zoom and screen readers.

**Geometry:** squared outlines, 2–3 px crisp cyan borders, intentional stepped corners, small block shadows, consistent 8 px spacing rhythm. Pixel decoration is sparse and clustered at edges. Avoid glass surfaces, rounded pills, blur, gradient-heavy glow, and a site-wide animated grid. Use `image-rendering: pixelated` only for genuinely pixel-based art or sprites, not for normal photos, text, or interface screenshots.

## 3. Shared site chrome and responsive rules

- Header: large film-frame/play pixel icon, “MediaForge” white and “Studio” gold, a thin cyan divider, primary links, and an obvious cyan Download button. Keep a bottom cyan rule. On smaller screens, use a labeled menu button, visible active page, and a keyboard-operable panel. Keep secondary routes discoverable in the menu/footer; do not squeeze all ten links into one row.
- Footer: continuation of the same pixel frame, subdued links, real license/community destinations, and no invented status telemetry.
- Buttons: substantial cyan primary rectangle with dark ink, outlined secondary rectangle, pressed state that shifts by 2–3 pixels, visible focus outline, and 44 px comfortable touch targets. Links must still look like links.
- Cards: dark navy interiors, bright but restrained cyan frame with stepped corners and a modest 2–4 px block shadow. Icon, vertical separator, heading, then concise descriptive copy.
- Status chips: distinguish current release, archived demonstration, simulation, planned feature, and actual completed process with both text and color.
- At 1280–1600 px, match the image's split hero and three-across cards. At tablet widths, let the hero scene occupy its own row without cropping the monitor. At narrow widths, headline and CTAs precede a scaled or adapted scene; cards stack. Do not put crucial information only inside artwork.
- Preserve Starlight search, skip link, semantic headings, accessible focus, page navigation, table scrolling, contrast, and GitHub Pages base paths under `/MediaForge-Studio/`.

## 4. Homepage composition — high priority

### Header and hero

1. Give the header approximately the same visual height, logo prominence, and edge-to-edge treatment as the reference. Keep navigation comfortably spaced and the Download action at far right on wide screens.
2. Start hero immediately below the cyan rule. Left column: a small gold outlined `MEDIA WORKBENCH // {verified version}` label, very large two-line pixel headline “Your media.” (white) / “Your workflow.” (cyan), readable 2–3 line description, then two prominent action buttons. If wording changes, preserve line lengths and visual density.
3. Right column: a **full night desk scene**, not an isolated monitor image. Essential landmarks are pixel night-window/city/moon, main monitor with MediaForge workbench screen, desk surface, keyboard, mouse, mug/steam, greenery, side device, and FFmpeg/terminal wall sign. Use original or properly licensed art. It may be one optimized pixel-art asset layered with a small number of HTML/SVG overlays. Provide descriptive alternative text. Keep the scene sharp at normal and high-density displays; optimize and size it for the page.
4. Make the monitor screen credible to the product: sidebar (Inspect / Convert / Compress / Queue), media waveform/details, safe FFmpeg command preview with `-n`, and a Ready indicator. Any exact command must be a truthful example, clearly labeled sample data if represented as interactive content. Do not make the artwork falsely look like a live app session.
5. The desk illustration flows to the right and bottom edges of the hero. Avoid the current one-pixel rectangular image frame that makes it look like a card separate from the hero. Maintain enough dark space behind the headline.

### Immediately below the hero

6. Three substantial cards across: **INSPECT**, **BUILD**, **PROCESS**. Each has a distinct pixel icon, cyan divider, gold heading, concise description and link to real content. Match the reference's airy card height and thin border.
7. Put the narrow, cyan-framed release strip directly below the cards: megaphone pixel icon, gold RELEASE label, verified current release text and a link to actual release details. Resolve version dynamically from published release data; do not hard-code v0.5.0 as future-proof marketing copy.
8. Place retained workflow, safe simulator, real screenshot/video, comparison, and later product sections **after** the matched first screen. Recompose them in the new language, with clear archived-version and simulation labels. Do not discard useful interactive functionality simply to achieve the hero image.

## 5. Unique motion language

The widely recommended principles here are **purposeful feedback, restrained attention, performance, and user control**. Motion should make the workstation feel alive and explain state changes. Use distinct motifs for each page rather than the same reveal, parallax, sweeping line, and floating dots everywhere. Official guidance favors composited `transform`/`opacity`, reduced-motion support, and pause controls for moving content. See the sources at the end.

| Element/page | Proposed motion | Trigger and behavior | Reduced-motion / pause state |
|---|---|---|---|
| Shared header | Pixel cursor briefly travels across the active link underline; button presses step down by 2 px | Focus/hover/press only, ~120–180 ms | Instant visible state change |
| Home night scene | A few city windows blink at different long intervals; a 2–3 frame mug steam sprite loops; moon remains still | Idle only while visible; keep center of hero calm | Static night scene |
| Home monitor | Waveform follows a short authored 8–12 frame sprite cycle; tiny Ready LED gently switches frames | Idle while scene visible; never imply actual media processing | Static waveform and Ready label |
| Home CTA | A tiny pixel download icon drops into the button on hover/focus | Direct interaction, one short cycle | Static icon shift/state |
| Home feature cards | Icon builds in 2–3 discrete pixel steps and border corners illuminate | Hover/focus, one cycle, no automatic card drift | Immediate border/focus change |
| Features | Workbench-map route lights up from input to output on selection; each panel gets a unique 2-frame icon response | User selects a feature | Static selected route plus text |
| Downloads | Download tray opens one step and an arrow lands when button is activated; checksum instruction highlights its current step | Explicit click/focus, never auto-download | Static pressed/step state |
| Docs | Small bookmark/tab indicator snaps to current section; code Copy gives a brief tick/check response | In-page navigation/copy | Instant state and accessible live feedback |
| Guides | Step cursor advances along a compact rail as reader chooses a step; icons update for each task | User navigation | Static selected step and heading |
| Demos | Command tokens appear in discrete groups when inputs change; calculator bars update to the actual computed values | Explicit input/action | Immediate values; never fake processing |
| Changelog | A log cursor advances one row when a version filter or entry is opened | Explicit interaction | Static selected row |
| Roadmap | A small token moves between **actual** release states when a stage is selected | Explicit selection | Static stage marker; statuses remain truthful |
| News | Bulletin pin/button depresses and date stamp highlights on open/focus | Interaction only | Static focus/active state |
| Community | Small pixel signal connects a selected destination to its corresponding card | Focus/hover | Static selected frame |

Use CSS `steps()` or discrete sprite frames for tiny pixel objects. Keep 2–4 frame loops at low frequency; avoid flashing, rapid high-contrast blinking, autoplay sound, auto-scrolling, and perpetual full-screen motion. Animate only what is visible, stop timers/observers when hidden or detached, and expose a site-level Pause motion control if any decorative motion loops. Keep content and links available without JavaScript. Do not use a giant canvas loop when a static asset plus small sprite overlays will suffice. The existing `AmbientScene`, `homeMotion`, and `siteMotion` are candidates to simplify or replace after reviewing their dependencies; do not merely recolor and reuse their choreography.

## 6. Page-specific art direction and structure

Keep a shared shell, but make each page recognizable by subject. The first screen of every page needs a distinct illustration or composed CSS/SVG scene and a content-first layout; do not reuse the home desk scene as the hero everywhere.

| Page | Concept and composition | Content priority | Signature motion |
|---|---|---|---|
| **Features** | Pixel control-room wall with labeled stations for Inspector, Recipes, Builder, Queue, History, Workflows | Real capabilities, screenshots/examples, links to guides; label examples | Selected signal route and station indicators |
| **Downloads** | Retro distribution counter: two large installer/portable cartridges beside release panel; checksum console beneath | Current release and Windows support, download assets, SHA-256 verification, unsigned executable note | Tray/button response on direct action |
| **Docs (`/docs/`)** | Quiet developer terminal/manual, with pixel tabs, readable articles, persistent search/sidebar | Search, table of contents, code, safety notes; maintain Starlight behavior | Current-section bookmark and copy feedback |
| **Guides** | Mission selection board with a clear entry for each task and a small progress rail | Ordered instructions and links to complete guides | Cursor steps on selected guide/section |
| **Demos** | Simulation lab with two instrument benches for command preview and bitrate calculation | Inputs, true outputs, `-n` safety, clear “browser simulation” explanation | Token update and computed meter transitions |
| **Changelog** | Pixel release archive with dated log entries and version markers | Accurate releases and historical changes | Selected-row log cursor |
| **Roadmap** | Pixel transit/map board of shipped, in-progress, and planned stages | Honest statuses and milestone details | Selected stage token, no misleading progress fill |
| **News** | Night-city bulletin board with dated issue/post cards | Readable updates, dates, source links | Pin press / selected card cue |
| **Community** | Open-source hub with distinct doorways for contribute, discuss/issue, conduct, and private security reporting | Correct destinations and private vulnerability route | Selection cable/indicator |

Adapt dense pages to editorial width and comfortable line length. Use the strongest illustration in the hero and smaller pixel accents lower down. Documentation remains a practical reference first.

## 7. Implementation sequence for Codex

1. Inspect `AGENTS.md`, current Git status/diff, website scripts and content, image asset provenance, fonts, and current preview. Preserve all user edits. Resolve concurrent edits in the shared folder before editing the same files.
2. Treat this file and the supplied reference as the **new owner-approved visual direction**. Record a short plan with acceptance criteria and identify reusable shell versus page-specific components. If the reference artwork itself is available as a file, use it as comparison material; do not use it as a flat full-page background.
3. Build the tokens, font loading, header/footer, buttons, cards, breakpoints, and focus states. Then finish the homepage first and review it side by side with the image at approximately 1487 × 1058. Iterate until the layout and scene landmarks match.
4. Compose the remaining pages in the order Downloads, Features, Docs/Guides, Demos, Changelog/Roadmap/News, Community. Use the page table, retain existing data pipelines, and avoid fabricated release details or unsupported claims.
5. Add a small shared motion controller with page-specific behaviors only where useful. Make timers/observers disposable; respect `prefers-reduced-motion`, the Pause control, hidden tabs, and offscreen sections.
6. Review desktop, tablet, and 360–390 px mobile widths. Compare first-screen proportions, cropping, font loading, link destinations, keyboard navigation, light/dark modes if both are supported, and runtime console. Check the Docs search and the demos as functioning interactions.
7. Run scripts actually present in `website/package.json` (`check:releases`, `check:docs`, `check:demos`, `check:scenes` when applicable, `build`, `check:a11y`) plus `git diff --check`. Report exact results and any blockers. Check the README/website progress notes for stale descriptions. Leave the implementation local for owner visual review.

## 8. Acceptance checklist

- [ ] A side-by-side desktop comparison shows the reference's header, massive split headline, complete night desk scene, three cards, and release strip in the same first-screen hierarchy.
- [ ] The illustration contains the key desk/window/monitor landmarks; any in-scene text is readable enough to support the impression while actual content remains HTML.
- [ ] Every listed route has a distinct matching pixel concept and accurate content.
- [ ] No page is simply the previous layout with a pixel font and outlined cards.
- [ ] Motion motifs are different by page and tied to real interaction or subtle scene life; reused generic sweeps and reveals are removed.
- [ ] Keyboard, contrast, responsive behavior, reduced motion, pause, docs search, demos, release/download data, and GitHub Pages base paths work.
- [ ] Verification results, Git state, unresolved limitations, and local preview are handed back clearly; no push or publication occurs.

## 9. Source notes for motion and accessibility

- [MDN: `prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion)
- [web.dev: animations and performance](https://web.dev/articles/animations-and-performance)
- [web.dev: motion accessibility](https://web.dev/learn/accessibility/motion)
- [Motion: `inView`](https://motion.dev/docs/inview) and [scroll](https://motion.dev/docs/scroll) when those patterns serve a specific interaction

These are implementation references, not a mandate to introduce another animation library. The current project already includes Motion; use it only if needed for the chosen interactions.
