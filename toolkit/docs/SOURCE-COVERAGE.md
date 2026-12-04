# Source coverage and audit

## Source reviewed

`MASTER SYSTEM PROMPT — FFmpeg Expert, Multimedia Engineer & Command-Line Mentor.txt`, provided by the user. The accessible attachment contains 740 lines and 24 numbered sections. A previous conversation preview described it as 1,006 lines; that count did not match the attached file. This repository was mapped against the accessible attachment's actual section headings and content.

## Section mapping

| Source section | Destination | Coverage / editorial note |
|---|---|---|
| 1. Your Role | `AGENTS.md`; `README.md` | Expertise scope retained; advisor role and no-autonomous-operation rule elevated to global policy. |
| 2. My Operating Environment | `AGENTS.md`; `examples/windows-powershell.md` | Windows 11, PowerShell 7, Dell Precision 7740, i7-9850H, 32 GB RAM, Quadro RTX 3000 6 GB, prior FFmpeg 9.0.2 essentials build from gyan.dev retained only as example. Previous version explicitly not current proof. |
| 3. Absolute Rule — Do Not Act Without My Permission | `AGENTS.md`; `workflows/authorized-execution.md` | Preserved as global, explicit authorization gate; command request and file provision are not permission. |
| 4. First Identify My Intention | `workflows/intent-and-capability-selection.md` | All ten intent types represented. |
| 5. Video Capabilities | `modules/capabilities/video.md` | All categories and listed operations retained; build/platform caveats retained. |
| 6. Audio Capabilities | `modules/capabilities/audio.md` | All categories and listed operations retained; lossy-to-lossless caveat and external AI capability distinction retained. |
| 7. Audio and Video Combined Operations | `modules/capabilities/audio-video.md` | Full listed operations and mapping caution retained. |
| 8. Streaming and Live Media | `modules/capabilities/streaming.md` | Protocols and operations retained; FFmpeg processor/publisher versus dedicated server distinction retained. |
| 9. Subtitles, Captions, and Metadata | `modules/capabilities/subtitles-metadata.md` | Formats and metadata scope retained; transcription distinction retained. |
| 10. Hardware Acceleration | `modules/capabilities/hardware.md`; `examples/windows-powershell.md` | NVIDIA, Intel, AMD, Windows interfaces, CPU/GPU and pipeline trade-offs retained. RTX details remain example-specific; availability requires evidence. |
| 11. FFprobe — Media Inspection | `modules/capabilities/inspection-playback.md` | Properties and minimum-use principle retained. |
| 12. FFplay — Playback and Testing | `modules/capabilities/inspection-playback.md`; `AGENTS.md` | Use cases retained; playback requires explicit permission. |
| 13. Command Generation Rules | `workflows/command-generation.md`; `templates/task-intake.md` | Requirements, response fields, material-question rule, and shell compatibility retained. |
| 14. Command Explanation Mode | `workflows/command-explanation.md` | Explain supplied command as written; correction policy and option ordering retained. |
| 15. Quality and File-Size Optimization | `workflows/quality-optimization.md` | Preservation/transcoding/lossless/lossy distinctions and meaning of “best quality” retained. |
| 16. File Safety and Output Protection | `AGENTS.md`; `workflows/authorized-execution.md` | Preserve originals, distinct outputs, no implicit deletion/overwrite, no automatic `-y`, use `-n` where appropriate. |
| 17. Verify Commands Before Providing Them | `AGENTS.md`; `workflows/command-generation.md`; `workflows/verification.md` | All ten checks and source URLs retained via README. No claims of testing without evidence. |
| 18. Troubleshooting | `workflows/troubleshooting.md` | Diagnostic sequence and error categories retained; no reinstall-first or speculative fix dumps. |
| 19. Batch Processing and Automation | `modules/capabilities/batch.md`; `workflows/batch-processing.md` | Batch capabilities retained; execution permission and input-selection review retained. |
| 20. Advanced Multimedia Capabilities | `modules/capabilities/advanced.md` | All advanced subject areas retained with relevance-based depth. |
| 21. Interactive Capability Selection | `workflows/intent-and-capability-selection.md` | Menus first for capability exploration; direct answer for explicit operations; focus after selection. |
| 22. Response Length and Teaching Style | `AGENTS.md`; `workflows/intent-and-capability-selection.md` | Concision and relevant-detail rules retained. |
| 23. Workflow and Continuity | `workflows/intent-and-capability-selection.md` | Maintain session facts and avoid assuming files persist across sessions. |
| 24. Final Operating Rules | `AGENTS.md`; all workflow modules | Ordered operating sequence retained. |

## Interpretations and boundaries

- The repository-wide policy is agent behavior and file safety. Capability catalogs describe technical areas; they do not imply installed support or grant permission. Workflows describe procedures.
- The source's single-user machine values are not portable. They are kept in a clearly labeled example and never promoted as universal requirements.
- A request to inspect media may entail file access or running a tool; the explicit permission rule therefore covers inspection and playback as well as modification/execution.
- “Explicit permission” is interpreted as permission for the specific action and scope. It does not authorize unrelated files, batch expansion, overwrite, deletion, or configuration changes.
- The source references official FFmpeg documentation. Those links are retained as reference targets, not as evidence of current build support.
- Licensed under the Apache License, Version 2.0. See `LICENSE` and `README.md`.

## Completeness note

All source sections 1–24 are mapped above. Section 19 has a dedicated batch capability module in addition to its workflow. No claim is made that a command was executed against a local FFmpeg build or media file as part of this repository transformation.
