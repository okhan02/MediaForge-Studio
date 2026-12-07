import fallbackRoadmap from './roadmap.fallback.json';
import { formatReleaseDate, getReleasesCatalog } from './releases';

export interface RoadmapMilestone {
  milestone: string;
  focus: string;
  statusBadge: 'published' | 'in-development' | 'planned' | string;
  statusLabel: string;
}

export interface RoadmapCatalog {
  source: 'repo' | 'fallback' | string;
  baseline: string[];
  milestones: RoadmapMilestone[];
}

const generatedModules = import.meta.glob('./roadmap.generated.json', {
  eager: true,
  import: 'default',
}) as Record<string, RoadmapCatalog>;

export function getRoadmapCatalog(): RoadmapCatalog {
  const generated = generatedModules['./roadmap.generated.json'];
  const catalog: RoadmapCatalog = generated?.milestones?.length ? generated : fallbackRoadmap;
  const stableReleases = getReleasesCatalog().releases.filter((release) => !release.prerelease);

  return {
    ...catalog,
    milestones: catalog.milestones.map((milestone) => {
      const tag = milestone.milestone.replaceAll('`', '').trim();
      const release = stableReleases.find((release) => release.tagName === tag);
      return release ? {
        ...milestone,
        statusBadge: 'published',
        statusLabel: `Published (${formatReleaseDate(release.publishedAt)})`,
      } : milestone;
    }),
  };
}
