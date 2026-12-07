# MediaForge Studio Pixel-Art Website Design Specification

Use this document together with the supplied homepage reference image. The image defines the visual direction; each page should adapt that direction to its own content rather than reuse the homepage layout everywhere.

## Overall direction

Transform the website into a polished retro pixel-art / 16-bit computer interface for MediaForge Studio. The result should feel like a focused media workbench from a classic computer era, updated for a modern product website.

Use crisp blocky shapes, square-corner panels, pixel-grid details, small decorative pixels, terminal-like status indicators, and restrained scanline or grid textures. Keep layouts spacious and body copy easy to read. Pixel styling should support the product identity without making every element difficult to scan.

## Shared color palette

These values are approximate samples from the reference image. Treat them as design tokens and adjust only when needed for readable text contrast and consistent states.

| Token / use | Suggested color | Notes |
|---|---|---|
| Main background | `#080F29` | Deep midnight navy page background |
| Secondary background | `#0B1533` | Alternate section and large surface |
| Raised panel | `#101D3C` | Cards, menus, code panels |
| Main cyan | `#20E7E5` | Primary actions and key highlights |
| Cyan border/accent | `#31B9F0` | Panel borders, focus details, separators |
| Deep blue | `#174A9B` | Pixel art, subtle gradients, decorative blocks |
| Main text | `#F2F3FA` | Headings and primary copy |
| Muted text | `#C0C7DA` | Supporting copy and descriptions |
| Warm yellow | `#F7C94B` | Labels, emphasis, secondary highlights |
| Success green | `#55DC83` | Ready/completed/safe status |
| Pixel shadow/highlight | `#455884` | Beveled pixel edges and depth |

Use cyan for primary actions and interface outlines. Reserve yellow for emphasis, labels, and secondary highlights. Use green only for success or ready states. Maintain accessible contrast for text, controls, focus indicators, and status messages.

## Typography

- **Display headings and short labels:** Use a pixel-inspired font such as `Press Start 2P` or `Silkscreen`. Apply it selectively to prominent headings, small section labels, and short card titles. Avoid long paragraphs in pixel fonts.
- **Body text and navigation:** Use a clean, readable sans-serif such as `Inter` or `Atkinson Hyperlegible`.
- **Commands and technical details:** Use a monospace font such as `JetBrains Mono`.
- Prefer locally bundled fonts when practical. Otherwise provide reliable fallbacks and avoid making the design depend on a remote font service.
- Keep text sizes comfortable on desktop and mobile. Do not sacrifice readability for the retro effect.

## Shared components and interaction style

- Square-corner buttons and cards, thin cyan outlines, and subtle stepped or pixel-corner details.
- Pixel-inspired icons and small pixel decorations used consistently across pages.
- Terminal-like status indicators and restrained scanline or grid textures.
- Clear hover, focus, selected, success, warning, error, and disabled states.
- Strong keyboard focus visibility and semantic HTML. Do not use color alone to communicate status.
- Respect reduced-motion settings; keep any movement subtle and optional.
- Keep responsive layouts usable on phone, tablet, and desktop sizes.

## Page-by-page visual concepts

### Home

Follow the supplied reference image as the primary composition: product headline and actions beside a pixel-art workstation illustration; below it, Inspect / Build / Process feature cards and a release banner. Keep the product explanation, primary download action, and feature navigation clear.

### Features

Create a pixel-art “workbench map” or control-room dashboard. Give each verified product feature its own clearly labeled panel and small illustration. Keep the descriptions grounded in implemented features and link to relevant documentation or guides.

### Downloads

Style this as a retro software download station. Make the current published release, installer and portable downloads, system requirements, checksums, and verification steps easy to locate. Clearly label what is available and distinguish released downloads from planned or unreleased work.

### Documentation

Preserve Starlight’s documentation structure, navigation, and search behavior. Apply the theme to navigation, headings, code blocks, tables, alerts, and links. Prioritize readability and task completion over decoration; documentation must remain easy to scan and use.

### Guides

Present each guide as a step-by-step mission or workflow card, with pixel icons and clear ordering or progress cues. Keep instructions complete, readable, and linked to related docs where useful.

### Demos

Style the existing browser demos as a safe pixel “simulation lab.” Preserve current demo functionality and clearly explain that demos preview commands or calculations and do not process local media or run FFmpeg.

### Changelog

Show versions in a retro system-log or release-history timeline. Make version numbers, dates, and notable changes easy to scan. Keep historical and current release information accurate.

### Roadmap

Create a pixel-art progress board with clear release stages and statuses. Distinguish shipped work from in-progress and planned work; do not imply planned features are already available.

### News

Use a retro bulletin board or update feed with readable article cards, dates, and clear links. Keep the layout focused on the actual news content.

### Community

Create a pixel-art welcome hub with clear links for contributing, support, code of conduct, and private vulnerability reporting. Make security-reporting guidance especially clear and do not route vulnerability reports to public issue links.

## Implementation requirements

- Use the supplied reference image as the homepage art-direction reference and this file as the shared visual system and page concept guide.
- Completely transform the site’s visual design; do not merely add pixel effects to the existing design.
- Build page-specific layouts and visual concepts for Features, Downloads, Docs, Guides, Demos, Changelog, Roadmap, News, and Community using the shared palette, typography, borders, icons, and interaction states above.
- Inspect the current shared working changes before editing and preserve unrelated work.
- Preserve verified content, existing routes, release information, download behavior, documentation search, demo functionality, accessibility, and responsive behavior.
- Do not invent product capabilities, download assets, release dates, or release claims.
- Keep body text readable and use pixel fonts mainly for headings and short labels.
- Run the website checks available in `website/package.json` and report exact results. Do not claim checks passed if they were not run.
- Do not push, merge, or publish. Prepare a local preview for owner review.
