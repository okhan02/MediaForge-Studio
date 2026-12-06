# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **MediaForge Studio** (for example, command injection, unsafe path handling, or Electron sandbox bypasses), please **do not** open a public GitHub issue.

Instead, report it privately using GitHub's **Security Advisories**:
1. Go to `https://github.com/okhan02/MediaForge-Studio/security/advisories/new`
2. Provide a clear description of the issue, steps to reproduce, and potential impact.

We will acknowledge your report as soon as possible and work with you on a fix before public disclosure.

## Windows SmartScreen & Unsigned Executables

Official Windows release binaries (`MediaForge.Studio.Setup.<version>.exe` and `MediaForge.Studio.<version>.exe`) are currently **not Authenticode-signed**. As a result, Windows Defender SmartScreen may display an *"Unknown publisher"* warning on first launch.

Before running a downloaded release binary:
1. Download the executable and `SHA256SUMS.txt` from the official [GitHub Releases](https://github.com/okhan02/MediaForge-Studio/releases) page.
2. Verify the file's SHA-256 digest locally (for example, `Get-FileHash .\MediaForge.Studio.Setup.<version>.exe -Algorithm SHA256` in PowerShell) and confirm it matches `SHA256SUMS.txt`.
3. Inspect `sbom.cdx.json` attached to each release for a CycloneDX 1.5 inventory of shipped runtime dependencies (including `electron`).

### Code-Signing Roadmap

Future releases may adopt Authenticode signing via an open-source signing program (such as SignPath or Azure Trusted Signing) or a dedicated code-signing certificate once project release automation is in place.
