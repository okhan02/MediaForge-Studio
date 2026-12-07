export function parseChecksumsFile(content: string): Map<string, string>;

export function verifyReleaseArtifactsDir(
  releaseDir: string,
  expectedVersion: string,
): {
  ok: boolean;
  verifiedFiles: Array<{ name: string; sha256: string }>;
  errors: string[];
};
