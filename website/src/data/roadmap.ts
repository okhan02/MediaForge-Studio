import fallbackRoadmap from './roadmap.fallback.json';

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
  if (generated && Array.isArray(generated.milestones) && generated.milestones.length > 0) {
    return generated;
  }
  return fallbackRoadmap as RoadmapCatalog;
}
