export interface ReleaseChecksumEntry {
  name: string;
  sizeBytes: number;
  sha256: string;
}

export interface CycloneDxComponent {
  type: string;
  name: string;
  version: string;
  purl: string;
  licenses?: Array<{ license: { id: string } }>;
  hashes?: Array<{ alg: string; content: string }>;
}

export interface CycloneDxSbom {
  bomFormat: string;
  specVersion: string;
  serialNumber: string;
  version: number;
  metadata: {
    timestamp: string;
    component: {
      type: string;
      name: string;
      version: string;
      licenses?: Array<{ license: { id: string } }>;
    };
  };
  components: CycloneDxComponent[];
}

export const BUNDLED_RUNTIME_PACKAGES: Set<string>;

export function sha256File(filePath: string): string;

export function generateChecksums(releaseDir?: string): ReleaseChecksumEntry[];

export function buildCycloneDxSbom(
  pkg: { name: string; version: string; license?: string },
  lock: {
    packages?: Record<
      string,
      { version?: string; dev?: boolean; license?: string; integrity?: string }
    >;
  },
  options?: { includeDev?: boolean; bundledRuntimePackages?: Set<string> }
): CycloneDxSbom;

export function generateCycloneDxSbom(
  includeDev?: boolean,
  paths?: {
    releaseDir: string;
    packageJsonPath: string;
    lockfilePath: string;
  }
): { outPath: string; componentCount: number };
