# Shell Quoting & Filter Escaping Guide

FFmpeg commands often fail not because of FFmpeg syntax, but because the host shell interprets quotes, `$` variables, backslashes, or commas before FFmpeg receives them.

---

## 1. File Paths & Spaces

| Shell | Recommended quoting | Example |
|---|---|---|
| **PowerShell 7 / Windows PowerShell** | Double quotes `"..."` (or `'...'` if no variables) | `-i "C:\Media\my video.mp4"` |
| **Windows CMD** | Double quotes `"..."` only (single quotes are literal) | `-i "C:\Media\my video.mp4"` |
| **Bash / Zsh (Linux & macOS)** | Double quotes `"..."` or single quotes `'...'` | `-i "/home/user/my video.mp4"` |

---

## 2. Filter Graphs (`-vf`, `-af`, `-filter_complex`)

Filter arguments use `:`, `,`, `;`, and `=` as delimiters. Always wrap the entire filter string in outer quotes so the shell passes it as one argument.

### Avoid `$` expansion in Bash/Zsh and PowerShell
- **Bash / Zsh:** Use **single quotes** around filter expressions that contain `$` or special characters, or escape `\$`.
- **PowerShell:** PowerShell expands `$var` inside double quotes (`"..."`), so prefer **single quotes** `'...'` around static filter strings or escape with a backtick `` `$ ``.

### Windows paths inside filters (e.g., `subtitles=` or `drawtext=fontfile=`)
Inside FFmpeg's filtergraph parser, `\` and `:` are special characters:
- Prefer **forward slashes** `/` and escape the drive colon `\:`:
  - PowerShell: `-vf 'subtitles=C\:/Media/subs.srt'`
  - Or run from the directory containing the file and use a relative path: `-vf 'subtitles=subs.srt'`

### Commas inside expressions (e.g., `if(gt(iw,1920),1920,iw)`)
FFmpeg splits filter chains on `,`. Escape commas inside math expressions with `\,` (or wrap the expression in single quotes inside the double-quoted filter string):
- Bash / PowerShell: `-vf "scale='min(1920,iw)':-2"`

---

## 3. Common Shell Pitfalls

1. **PowerShell & `-filter_complex` semicolons (`;`):**
   In PowerShell, an unquoted `;` ends the command. Always quote `-filter_complex "[0:v][1:v]overlay=10:10"`.
2. **PowerShell & `ffprobe` format strings:**
   Wrap `-show_entries` and `-of` values in quotes if they contain `=` or `,`, e.g., `-show_entries "stream=index,codec_name"`.
3. **Windows CMD & `%` in image sequences:**
   In `.bat` / `.cmd` scripts, `%` must be doubled (`frame_%%04d.png`); in interactive CMD, Bash, Zsh, and PowerShell, use single `%` (`frame_%04d.png`).
