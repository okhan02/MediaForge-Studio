import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Sparkles,
  AlertTriangle,
  Cpu,
  CheckCircle2,
  XCircle,
  Subtitles,
  Bookmark,
  Download,
  Upload,
  Pencil,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import type {
  CustomPreset,
  FfmpegEnvironment,
  MediaProbeResult,
  PresetExportResult,
  PresetImportResult,
  RecipeCategory,
  RecipeDefinition,
  SavePresetInput,
} from '../../shared/types';
import {
  RECIPE_CATEGORIES,
  STARTER_RECIPES,
  checkRecipeCompatibility,
} from '../../shared/recipes';

export interface RecipeLibraryProps {
  environment: FfmpegEnvironment | null;
  probeResult?: MediaProbeResult | null;
  activeRecipeId?: string;
  customPresets: CustomPreset[];
  activePresetId?: string;
  onApplyRecipe: (recipe: RecipeDefinition) => void;
  onApplyPreset: (preset: CustomPreset) => void;
  onSavePreset: (input: SavePresetInput) => Promise<CustomPreset>;
  onDeletePreset: (presetId: string) => Promise<void>;
  onExportPresets: (presetIds?: string[]) => Promise<PresetExportResult>;
  onImportPresets: () => Promise<PresetImportResult>;
}

const CATEGORY_TABS: Array<{ id: 'all' | RecipeCategory; label: string }> = [
  { id: 'all', label: 'All' },
  ...RECIPE_CATEGORIES,
];

function summarizePresetConfig(preset: CustomPreset): string[] {
  const parts: string[] = [];
  const cfg = preset.configPatch;
  if (cfg.outputContainer) parts.push(cfg.outputContainer.toUpperCase());
  if (cfg.video?.codec) parts.push(`V:${cfg.video.codec}`);
  if (cfg.audio?.codec) parts.push(`A:${cfg.audio.codec}`);
  if (cfg.trim?.enabled) parts.push('Trim');
  if (cfg.subtitles?.mode && cfg.subtitles.mode !== 'keep') {
    parts.push(`Sub:${cfg.subtitles.mode}`);
  }
  return parts;
}

export const RecipeLibrary: React.FC<RecipeLibraryProps> = ({
  environment,
  probeResult,
  activeRecipeId,
  customPresets,
  activePresetId,
  onApplyRecipe,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  onExportPresets,
  onImportPresets,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | RecipeCategory>('all');

  // Custom preset editing & confirmation state
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<RecipeCategory>('utilities');
  const [editSuffix, setEditSuffix] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingPresetId, setDeletingPresetId] = useState<string | null>(null);
  const deletingPresetRef = useRef(false);
  const [presetActionError, setPresetActionError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<PresetExportResult | null>(null);
  const [importResult, setImportResult] = useState<PresetImportResult | null>(null);
  const [isTransferring, setIsTransferring] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const categoryTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // '/' focuses recipe search when on the Recipes tab and not typing in an input or modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCategoryTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    currentIdx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (currentIdx + 1) % CATEGORY_TABS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (currentIdx - 1 + CATEGORY_TABS.length) % CATEGORY_TABS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = CATEGORY_TABS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const nextCat = CATEGORY_TABS[nextIdx].id;
      setSelectedCategory(nextCat);
      categoryTabRefs.current[nextCat]?.focus();
    }
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: STARTER_RECIPES.length };
    for (const recipe of STARTER_RECIPES) {
      counts[recipe.category] = (counts[recipe.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredCustomPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customPresets.filter((preset) => {
      if (selectedCategory !== 'all' && preset.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const categoryLabel =
        RECIPE_CATEGORIES.find((c) => c.id === preset.category)?.label.toLowerCase() ?? '';
      return (
        preset.name.toLowerCase().includes(q) ||
        preset.description.toLowerCase().includes(q) ||
        preset.category.toLowerCase().includes(q) ||
        categoryLabel.includes(q) ||
        preset.defaultSuffix.toLowerCase().includes(q) ||
        (preset.configPatch.outputContainer?.toLowerCase().includes(q) ?? false) ||
        (preset.configPatch.video?.codec?.toLowerCase().includes(q) ?? false) ||
        (preset.configPatch.audio?.codec?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [customPresets, searchQuery, selectedCategory]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STARTER_RECIPES.filter((recipe) => {
      if (selectedCategory !== 'all' && recipe.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const categoryLabel =
        RECIPE_CATEGORIES.find((c) => c.id === recipe.category)?.label.toLowerCase() ?? '';
      return (
        recipe.title.toLowerCase().includes(q) ||
        recipe.summary.toLowerCase().includes(q) ||
        recipe.badge.toLowerCase().includes(q) ||
        recipe.id.toLowerCase().includes(q) ||
        recipe.category.toLowerCase().includes(q) ||
        categoryLabel.includes(q) ||
        recipe.defaultSuffix.toLowerCase().includes(q) ||
        (recipe.configPatch.outputContainer?.toLowerCase().includes(q) ?? false) ||
        (recipe.configPatch.video?.codec?.toLowerCase().includes(q) ?? false) ||
        (recipe.configPatch.audio?.codec?.toLowerCase().includes(q) ?? false) ||
        (recipe.caveat && recipe.caveat.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedCategory]);

  const startEditPreset = (preset: CustomPreset) => {
    setEditingPresetId(preset.id);
    setEditName(preset.name);
    setEditDescription(preset.description);
    setEditCategory(preset.category);
    setEditSuffix(preset.defaultSuffix);
    setEditError(null);
    setConfirmDeleteId(null);
  };

  const cancelEditPreset = () => {
    setEditingPresetId(null);
    setEditError(null);
  };

  const handleSaveEditPreset = async (preset: CustomPreset) => {
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setEditError('Preset name is required.');
      return;
    }
    setIsSavingEdit(true);
    setEditError(null);
    try {
      await onSavePreset({
        id: preset.id,
        name: trimmedName,
        description: editDescription.trim(),
        category: editCategory,
        defaultSuffix: editSuffix.trim() || '_custom',
        configPatch: preset.configPatch,
      });
      setEditingPresetId(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update preset.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async (presetId: string) => {
    if (deletingPresetRef.current) return;
    deletingPresetRef.current = true;
    setDeletingPresetId(presetId);
    setPresetActionError(null);
    try {
      await onDeletePreset(presetId);
      setConfirmDeleteId(null);
    } catch (err) {
      setPresetActionError(err instanceof Error ? err.message : 'Failed to delete preset.');
    } finally {
      deletingPresetRef.current = false;
      setDeletingPresetId(null);
    }
  };

  const handleExport = async () => {
    setPresetActionError(null);
    setExportResult(null);
    setIsTransferring(true);
    try {
      const res = await onExportPresets();
      if (!res.canceled) {
        setExportResult(res);
      }
    } catch (err) {
      setPresetActionError(err instanceof Error ? err.message : 'Failed to export presets.');
    } finally {
      setIsTransferring(false);
    }
  };

  const handleImport = async () => {
    setPresetActionError(null);
    setImportResult(null);
    setIsTransferring(true);
    try {
      const res = await onImportPresets();
      if (!res.canceled) {
        setImportResult(res);
      }
    } catch (err) {
      setPresetActionError(err instanceof Error ? err.message : 'Failed to import presets.');
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Recipe Library</h1>
          <p className="workspace-subtitle">
            Curated FFmpeg workflows and your saved custom presets. Applying any item loads safe
            defaults into the Operation Builder without running anything automatically.
          </p>
        </div>
        <div className="workspace-actions">
          <span className="badge badge-accent">{STARTER_RECIPES.length} Starter Recipes</span>
          <span className="badge">{customPresets.length} Custom Presets</span>
        </div>
      </div>

      <div className="stack-md">
        <div className="input-row">
          <div className="search-input-wrap">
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
              ref={searchInputRef}
              type="text"
              className="input"
              style={{ paddingLeft: 34, paddingRight: searchQuery ? 36 : 10 }}
              placeholder="Search recipes and custom presets (press / to focus, Esc to clear)…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && searchQuery) {
                  e.preventDefault();
                  e.stopPropagation();
                  setSearchQuery('');
                }
              }}
              data-testid="recipe-search-input"
              aria-label="Search recipes and custom presets"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear recipe search"
                title="Clear search (Esc)"
                data-testid="recipe-search-clear"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="filter-tabs" role="tablist" aria-label="Recipe categories">
          {CATEGORY_TABS.map((cat, idx) => {
            const count = categoryCounts[cat.id] ?? 0;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                ref={(el) => {
                  categoryTabRefs.current[cat.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                className={`filter-tab ${isSelected ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
                onKeyDown={(e) => handleCategoryTabKeyDown(e, idx)}
                data-testid={`recipe-category-${cat.id}`}
              >
                {cat.label}
                <span className="filter-tab-count">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Presets Section (R10.4) */}
      <section className="stack-md" aria-label="Custom Presets">
        <div className="section-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bookmark size={16} style={{ color: 'var(--accent)' }} />
            <h2 className="section-heading">Custom Presets</h2>
            <span className="badge">{customPresets.length}</span>
          </div>
          <div className="workspace-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void handleImport()}
              disabled={isTransferring}
              data-testid="import-presets-btn"
            >
              <Upload size={13} />
              Import JSON
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void handleExport()}
              disabled={isTransferring || customPresets.length === 0}
              title={
                customPresets.length === 0
                  ? 'Save or import at least one custom preset to export'
                  : 'Export custom presets to a JSON bundle'
              }
              data-testid="export-presets-btn"
            >
              <Download size={13} />
              Export JSON
            </button>
          </div>
        </div>

        {presetActionError && (
          <div className="alert alert-danger" role="alert">
            <div className="alert-content">
              <XCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{presetActionError}</span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPresetActionError(null)}
              aria-label="Dismiss error"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {exportResult && !exportResult.canceled && (
          <div className="alert alert-success" data-testid="preset-export-summary">
            <div className="alert-content">
              <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Exported <strong>{exportResult.exportedCount}</strong> custom preset
                {exportResult.exportedCount === 1 ? '' : 's'}
                {exportResult.filePath ? (
                  <>
                    {' '}
                    to <code className="mono">{exportResult.filePath}</code>
                  </>
                ) : null}
                .
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setExportResult(null)}
              aria-label="Dismiss export summary"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {importResult && !importResult.canceled && (
          <div
            className={`alert ${
              importResult.skipped.length > 0
                ? importResult.imported.length > 0
                  ? 'alert-warning'
                  : 'alert-danger'
                : 'alert-success'
            }`}
            data-testid="preset-import-summary"
          >
            <div className="alert-content" style={{ flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {importResult.skipped.length > 0 ? (
                  <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                ) : (
                  <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                )}
                <span>
                  Imported <strong>{importResult.imported.length}</strong> of{' '}
                  <strong>{importResult.totalPresets}</strong> preset
                  {importResult.totalPresets === 1 ? '' : 's'}
                  {importResult.filePath ? (
                    <>
                      {' '}
                      from <code className="mono">{importResult.filePath}</code>
                    </>
                  ) : null}
                  .
                </span>
              </div>

              {importResult.skipped.length > 0 && (
                <ul className="import-skipped-list" data-testid="preset-import-errors">
                  {importResult.skipped.map((entry) => (
                    <li key={`${entry.index}-${entry.name ?? 'unnamed'}`}>
                      <strong>
                        Entry #{entry.index + 1}
                        {entry.name ? ` (${entry.name})` : ''}:
                      </strong>{' '}
                      {entry.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setImportResult(null)}
              aria-label="Dismiss import summary"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {customPresets.length === 0 ? (
          <div className="card preset-empty-card" data-testid="custom-presets-empty">
            No custom presets saved yet. Configure any workflow in the{' '}
            <strong>Operation Builder</strong> and click <strong>Save as Preset</strong>, or import
            a JSON preset bundle.
          </div>
        ) : filteredCustomPresets.length === 0 ? (
          <div className="card preset-empty-card">
            No custom presets matched the current search or category filter.
          </div>
        ) : (
          <div className="recipe-grid" data-testid="custom-preset-grid">
            {filteredCustomPresets.map((preset) => {
              const isSelected = activePresetId === preset.id;
              const isEditing = editingPresetId === preset.id;
              const isConfirmingDelete = confirmDeleteId === preset.id;
              const summaryPills = summarizePresetConfig(preset);

              return (
                <div
                  key={preset.id}
                  className={`recipe-card ${isSelected ? 'selected' : ''}`}
                  data-testid={`custom-preset-card-${preset.id}`}
                >
                  {isEditing ? (
                    <div
                      className="stack-sm"
                      onKeyDown={(e) => {
                        if (e.key === 'Escape' && !isSavingEdit) {
                          e.preventDefault();
                          e.stopPropagation();
                          cancelEditPreset();
                        }
                      }}
                    >
                      <div className="field">
                        <label className="field-label" htmlFor={`edit-name-${preset.id}`}>
                          Preset Name
                        </label>
                        <input
                          id={`edit-name-${preset.id}`}
                          type="text"
                          className="input"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          maxLength={80}
                          data-testid={`edit-preset-name-${preset.id}`}
                        />
                      </div>
                      <div className="field">
                        <label className="field-label" htmlFor={`edit-desc-${preset.id}`}>
                          Description
                        </label>
                        <input
                          id={`edit-desc-${preset.id}`}
                          type="text"
                          className="input"
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          maxLength={240}
                          placeholder="Optional description…"
                          data-testid={`edit-preset-desc-${preset.id}`}
                        />
                      </div>
                      <div className="grid-2">
                        <div className="field">
                          <label className="field-label" htmlFor={`edit-cat-${preset.id}`}>
                            Category
                          </label>
                          <select
                            id={`edit-cat-${preset.id}`}
                            className="select"
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as RecipeCategory)}
                          >
                            {RECIPE_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label className="field-label" htmlFor={`edit-suffix-${preset.id}`}>
                            Output Suffix
                          </label>
                          <input
                            id={`edit-suffix-${preset.id}`}
                            type="text"
                            className="input mono"
                            value={editSuffix}
                            onChange={(e) => setEditSuffix(e.target.value)}
                            maxLength={40}
                          />
                        </div>
                      </div>
                      {editError && (
                        <div style={{ fontSize: 12, color: 'var(--danger)' }}>{editError}</div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 4 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={cancelEditPreset}
                          disabled={isSavingEdit}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => void handleSaveEditPreset(preset)}
                          disabled={isSavingEdit}
                          data-testid={`save-edit-preset-${preset.id}`}
                        >
                          <Check size={13} />
                          {isSavingEdit ? 'Saving…' : 'Save'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <h3 className="recipe-title">{preset.name}</h3>
                        <span className="badge badge-accent">Custom</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className="badge mono">{preset.defaultSuffix}</span>
                        <span className="badge">
                          {RECIPE_CATEGORIES.find((c) => c.id === preset.category)?.label ??
                            preset.category}
                        </span>
                        {summaryPills.map((pill) => (
                          <span key={pill} className="badge mono">
                            {pill}
                          </span>
                        ))}
                      </div>

                      <p className="recipe-summary">
                        {preset.description || (
                          <span style={{ color: 'var(--text-muted)' }}>No description provided.</span>
                        )}
                      </p>

                      <div className="preset-card-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${isSelected ? 'btn-success' : 'btn-primary'}`}
                          style={{ flex: 1 }}
                          onClick={() => onApplyPreset(preset)}
                          data-testid={`apply-preset-${preset.id}`}
                        >
                          <Sparkles size={13} />
                          {isSelected ? 'Applied (Re-apply)' : 'Apply Preset'}
                        </button>

                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              disabled={deletingPresetId === preset.id}
                              onClick={() => void handleConfirmDelete(preset.id)}
                              data-testid={`confirm-delete-preset-${preset.id}`}
                            >
                              {deletingPresetId === preset.id ? 'Deleting…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              disabled={deletingPresetId === preset.id}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm"
                              title="Rename or edit preset"
                              onClick={() => startEditPreset(preset)}
                              data-testid={`edit-preset-${preset.id}`}
                              aria-label={`Edit ${preset.name}`}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              title="Delete preset"
                              onClick={() => setConfirmDeleteId(preset.id)}
                              data-testid={`delete-preset-${preset.id}`}
                              aria-label={`Delete ${preset.name}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Starter Recipes Section (R10.3) */}
      <section className="stack-md" aria-label="Starter Recipes">
        <div className="section-bar">
          <h2 className="section-heading">Starter Recipes</h2>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Showing {filteredRecipes.length} of {STARTER_RECIPES.length}
          </span>
        </div>

        {filteredRecipes.length === 0 ? (
          <div
            className="card stack-sm"
            style={{ textAlign: 'center', padding: 32, color: 'var(--text-secondary)', alignItems: 'center' }}
            data-testid="recipe-empty-state"
          >
            <div>
              {searchQuery
                ? `No recipes matched "${searchQuery}". Try clearing the search filter or switching category.`
                : 'No recipes found in this category.'}
            </div>
            {(searchQuery || selectedCategory !== 'all') && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  searchInputRef.current?.focus();
                }}
                data-testid="recipe-reset-filters-btn"
              >
                Reset Search &amp; Category
              </button>
            )}
          </div>
        ) : (
          <div className="recipe-grid" data-testid="recipe-grid">
            {filteredRecipes.map((recipe) => {
              const hwVendor = recipe.requiresHardware;
              const hwKnown = environment !== null;
              const hwAvailable = hwVendor
                ? Boolean(environment?.hardwareEncoders[hwVendor])
                : true;
              const compat = checkRecipeCompatibility(recipe, environment, probeResult);
              const isIncompatible = compat.status === 'incompatible';
              const isWarning = compat.status === 'warning';
              const isSelected = activeRecipeId === recipe.id && !activePresetId;
              const compatTooltip =
                compat.reasons.length > 0
                  ? compat.reasons.join(' • ')
                  : environment
                  ? 'All required encoders and streams are compatible.'
                  : 'Waiting for FFmpeg environment detection.';

              return (
                <div
                  key={recipe.id}
                  className={`recipe-card ${isSelected ? 'selected' : ''} ${
                    isIncompatible ? 'incompatible' : ''
                  }`}
                  data-testid={`recipe-card-${recipe.id}`}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <h3 className="recipe-title">{recipe.title}</h3>
                    <span className="badge badge-accent">{recipe.badge}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="badge mono">{recipe.defaultSuffix}</span>

                    <span
                      className={`badge ${
                        !environment && hwVendor
                          ? ''
                          : isIncompatible
                          ? 'badge-danger'
                          : isWarning
                          ? 'badge-warning'
                          : 'badge-success'
                      }`}
                      title={compatTooltip}
                      data-testid={`recipe-compat-${recipe.id}`}
                    >
                      {!environment && hwVendor ? (
                        <Cpu size={11} />
                      ) : isIncompatible ? (
                        <XCircle size={11} />
                      ) : isWarning ? (
                        <AlertTriangle size={11} />
                      ) : (
                        <CheckCircle2 size={11} />
                      )}
                      {!environment && hwVendor
                        ? 'Checking…'
                        : isIncompatible
                        ? 'Incompatible'
                        : isWarning
                        ? 'Warning'
                        : 'Compatible'}
                    </span>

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

                  {compat.reasons.length > 0 && (
                    <div
                      className={`recipe-compat-note ${isIncompatible ? 'danger' : 'warning'}`}
                      data-testid={`recipe-compat-reason-${recipe.id}`}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                        {isIncompatible ? (
                          <XCircle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                        ) : (
                          <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                        )}
                        <span>{compat.reasons.join(' ')}</span>
                      </div>
                    </div>
                  )}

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
                      disabled={isIncompatible}
                      title={
                        isIncompatible
                          ? compat.errors.join(' ') || compat.reasons.join(' ')
                          : `Apply ${recipe.title}`
                      }
                      onClick={() => onApplyRecipe(recipe)}
                      data-testid={`apply-recipe-${recipe.id}`}
                    >
                      <Sparkles size={14} />
                      {isIncompatible
                        ? compat.missingEncoders.length > 0
                          ? `${compat.missingEncoders[0]} Unavailable`
                          : 'Incompatible'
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
      </section>
    </div>
  );
};
