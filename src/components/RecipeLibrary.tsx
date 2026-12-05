import React, { useMemo, useState } from 'react';
import {
  Search,
  Sparkles,
  AlertTriangle,
  Cpu,
  CheckCircle2,
  XCircle,
  Subtitles,
} from 'lucide-react';
import type {
  FfmpegEnvironment,
  RecipeCategory,
  RecipeDefinition,
} from '../../shared/types';
import { STARTER_RECIPES } from '../../shared/recipes';

export interface RecipeLibraryProps {
  environment: FfmpegEnvironment | null;
  activeRecipeId?: string;
  onApplyRecipe: (recipe: RecipeDefinition) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | RecipeCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'remux-trim', label: 'Remux & Trim' },
  { id: 'compression', label: 'Compression' },
  { id: 'editing', label: 'Editing' },
  { id: 'audio', label: 'Audio' },
  { id: 'subtitles', label: 'Subtitles' },
];

export const RecipeLibrary: React.FC<RecipeLibraryProps> = ({
  environment,
  activeRecipeId,
  onApplyRecipe,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | RecipeCategory>('all');

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STARTER_RECIPES.filter((recipe) => {
      if (selectedCategory !== 'all' && recipe.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        recipe.title.toLowerCase().includes(q) ||
        recipe.summary.toLowerCase().includes(q) ||
        recipe.badge.toLowerCase().includes(q) ||
        recipe.id.toLowerCase().includes(q) ||
        (recipe.caveat && recipe.caveat.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="stack-lg">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Recipe Library</h1>
          <p className="workspace-subtitle">
            Curated FFmpeg presets ported from the toolkit. Applying a recipe loads safe defaults
            into the Operation Builder without running anything automatically.
          </p>
        </div>
        <span className="badge badge-accent">{STARTER_RECIPES.length} Starter Recipes</span>
      </div>

      <div className="stack-md">
        <div className="input-row">
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search recipes (e.g. h264, nvenc, remux, loudnorm, subtitles)…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="recipe-search-input"
              aria-label="Search recipes"
            />
          </div>
        </div>

        <div className="filter-tabs" role="tablist" aria-label="Recipe categories">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat.id}
              className={`filter-tab ${selectedCategory === cat.id ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat.id)}
              data-testid={`recipe-category-${cat.id}`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {filteredRecipes.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 32, color: 'var(--text-secondary)' }}>
          No recipes matched "{searchQuery}". Try clearing the search filter.
        </div>
      ) : (
        <div className="recipe-grid" data-testid="recipe-grid">
          {filteredRecipes.map((recipe) => {
            const hwVendor = recipe.requiresHardware;
            const hwKnown = environment !== null;
            const hwAvailable = hwVendor
              ? Boolean(environment?.hardwareEncoders[hwVendor])
              : true;
            const hardwareBlocked = Boolean(hwVendor && hwKnown && !hwAvailable);
            const isSelected = activeRecipeId === recipe.id;

            return (
              <div
                key={recipe.id}
                className={`recipe-card ${isSelected ? 'selected' : ''}`}
                data-testid={`recipe-card-${recipe.id}`}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                  <h2 className="recipe-title">{recipe.title}</h2>
                  <span className="badge badge-accent">{recipe.badge}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="badge mono">{recipe.defaultSuffix}</span>
                  {hwVendor && (
                    <span
                      className={`badge ${
                        !hwKnown
                          ? ''
                          : hwAvailable
                          ? 'badge-success'
                          : 'badge-danger'
                      }`}
                      data-testid={`recipe-hw-${recipe.id}`}
                    >
                      {!hwKnown ? (
                        <Cpu size={11} />
                      ) : hwAvailable ? (
                        <CheckCircle2 size={11} />
                      ) : (
                        <XCircle size={11} />
                      )}
                      {hwVendor.toUpperCase()}{' '}
                      {!hwKnown ? 'Checking…' : hwAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  )}
                  {recipe.requiresSubtitleFile && (
                    <span className="badge badge-warning">
                      <Subtitles size={11} />
                      Subtitle File Required
                    </span>
                  )}
                </div>

                <p className="recipe-summary">{recipe.summary}</p>

                {recipe.caveat && (
                  <div className="recipe-caveat">
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{recipe.caveat}</span>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                  <button
                    type="button"
                    className={`btn btn-full ${isSelected ? 'btn-success' : 'btn-primary'}`}
                    disabled={hardwareBlocked}
                    title={
                      hardwareBlocked
                        ? `${hwVendor?.toUpperCase()} encoder is not available in the detected FFmpeg build`
                        : `Apply ${recipe.title}`
                    }
                    onClick={() => onApplyRecipe(recipe)}
                    data-testid={`apply-recipe-${recipe.id}`}
                  >
                    <Sparkles size={14} />
                    {hardwareBlocked
                      ? `${hwVendor?.toUpperCase()} Unavailable`
                      : isSelected
                      ? 'Applied (Re-apply)'
                      : recipe.id === 'compress-target-size'
                      ? 'Open Target-Size Assistant'
                      : 'Apply Recipe'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
