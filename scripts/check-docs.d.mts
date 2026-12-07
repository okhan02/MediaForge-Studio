export function checkReadmeReleaseLinks(readme: string, version: string): string[];

export function runDocChecks(rootDir?: string): {
  ok: boolean;
  checkedLinks: number;
  errors: string[];
};
