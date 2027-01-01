import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Search,
  Settings,
  Sliders,
  X,
} from 'lucide-react';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_ENTRIES,
  getGlossaryEntry,
  searchGlossaryEntries,
  type GlossaryCategory,
} from '../../shared/glossary';
import { searchKnowledgeIndex } from '../../shared/knowledge';
import type {
  KnowledgeArticle,
  KnowledgeArticleSummary,
  KnowledgeCategory,
  KnowledgeSearchResult,
} from '../../shared/types';
import { SafeMarkdownView, slugifyHeading } from './SafeMarkdownView';

export type KnowledgeViewMode = 'guides' | 'glossary';

export interface KnowledgeCenterProps {
  initialArticleId?: string | null;
  initialView?: KnowledgeViewMode;
  initialGlossaryTermId?: string | null;
  navigationToken?: number;
  onOpenRecipes?: () => void;
  onOpenBuilder?: () => void;
  onOpenSettings?: () => void;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ id: 'all' | KnowledgeCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'capabilities', label: 'Capabilities' },
  { id: 'workflows', label: 'Workflows' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'examples', label: 'Examples' },
  { id: 'docs', label: 'Docs' },
];

export const KnowledgeCenter: React.FC<KnowledgeCenterProps> = ({
  initialArticleId,
  initialView = 'guides',
  initialGlossaryTermId = null,
  navigationToken,
  onOpenRecipes,
  onOpenBuilder,
  onOpenSettings,
}) => {
  const [viewMode, setViewMode] = useState<KnowledgeViewMode>(initialView);
  const [summaries, setSummaries] = useState<KnowledgeArticleSummary[]>([]);
  const [searchResults, setSearchResults] = useState<KnowledgeSearchResult[] | null>(null);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | KnowledgeCategory>('all');
  const [activeArticleId, setActiveArticleId] = useState<string>(
    initialArticleId || 'docs/getting-started'
  );
  const [article, setArticle] = useState<KnowledgeArticle | null>(null);
  const [isLoadingIndex, setIsLoadingIndex] = useState(false);
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryCategory, setGlossaryCategory] = useState<'all' | GlossaryCategory>('all');
  const [activeGlossaryTermId, setActiveGlossaryTermId] = useState<string>(
    initialGlossaryTermId || GLOSSARY_ENTRIES[0].id
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const glossarySearchInputRef = useRef<HTMLInputElement | null>(null);
  const glossaryHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const modeTabRefs = useRef<Record<KnowledgeViewMode, HTMLButtonElement | null>>({
    guides: null,
    glossary: null,
  });
  const readerRef = useRef<HTMLElement | null>(null);
  const glossaryReaderRef = useRef<HTMLElement | null>(null);
  const hasLoadedGuidesIndexRef = useRef(false);
  const loadedArticleIdRef = useRef<string | null>(null);
  const indexSeqRef = useRef(0);
  const articleSeqRef = useRef(0);
  const searchSeqRef = useRef(0);
  const pendingFocusTargetRef = useRef<'glossary-heading' | 'guide-reader' | null>(null);

  // Sync deep-link mode/article/glossary selection from other tabs
  useEffect(() => {
    setViewMode(initialView);
    if (initialView === 'glossary' && initialGlossaryTermId && getGlossaryEntry(initialGlossaryTermId)) {
      setGlossaryQuery('');
      setGlossaryCategory('all');
      setActiveGlossaryTermId(initialGlossaryTermId);
      if (navigationToken && navigationToken > 0) {
        pendingFocusTargetRef.current = 'glossary-heading';
      }
      if (glossaryReaderRef.current) {
        glossaryReaderRef.current.scrollTop = 0;
      }
    } else if (initialView === 'guides' && initialArticleId) {
      setActiveArticleId(initialArticleId);
      setSelectedCategory('all');
      if (navigationToken && navigationToken > 0) {
        pendingFocusTargetRef.current = 'guide-reader';
      }
      if (readerRef.current) {
        readerRef.current.scrollTop = 0;
      }
    }
  }, [initialView, initialArticleId, initialGlossaryTermId, navigationToken]);

  // '/' focuses the active Knowledge search input when not typing in an input or inside a modal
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
      const inputEl =
        viewMode === 'glossary' ? glossarySearchInputRef.current : searchInputRef.current;
      inputEl?.focus();
      inputEl?.select();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode]);

  // Load offline guide index ONLY when Toolkit Guides view is active (never blocks or runs for Glossary)
  useEffect(() => {
    if (viewMode !== 'guides' || hasLoadedGuidesIndexRef.current) {
      setIsLoadingIndex(false);
      return;
    }
    let cancelled = false;
    const seq = ++indexSeqRef.current;
    setIsLoadingIndex(true);
    setError(null);
    window.mediaforge
      .listKnowledgeArticles()
      .then((list) => {
        if (cancelled || indexSeqRef.current !== seq) return;
        hasLoadedGuidesIndexRef.current = true;
        setSummaries(list);
        if (list.length > 0) {
          setActiveArticleId((prev) => {
            if (initialArticleId && list.some((item) => item.id === initialArticleId)) {
              return initialArticleId;
            }
            if (list.some((item) => item.id === prev)) return prev;
            return list[0].id;
          });
        }
      })
      .catch((err) => {
        if (cancelled || indexSeqRef.current !== seq) return;
        setError(err instanceof Error ? err.message : 'Unable to load Toolkit Knowledge Center.');
      })
      .finally(() => {
        if (!cancelled && indexSeqRef.current === seq) {
          setIsLoadingIndex(false);
        }
      });
    return () => {
      cancelled = true;
      indexSeqRef.current += 1;
      setIsLoadingIndex(false);
    };
  }, [viewMode, initialArticleId]);

  // Offline search via main-process index ONLY when Toolkit Guides view is active
  useEffect(() => {
    const seq = ++searchSeqRef.current;
    if (viewMode !== 'guides') {
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }
    let cancelled = false;
    window.mediaforge
      .searchKnowledge(trimmed)
      .then((results) => {
        if (cancelled || searchSeqRef.current !== seq) return;
        setSearchResults(results);
      })
      .catch(() => {
        if (cancelled || searchSeqRef.current !== seq) return;
        setSearchResults(searchKnowledgeIndex(summaries, trimmed));
      });
    return () => {
      cancelled = true;
      searchSeqRef.current += 1;
    };
  }, [viewMode, query, summaries]);

  // Load selected article ONLY when Toolkit Guides view is active; reuse loaded article on view switch
  useEffect(() => {
    if (viewMode !== 'guides' || !activeArticleId) {
      setIsLoadingArticle(false);
      return;
    }
    if (loadedArticleIdRef.current === activeArticleId) {
      setIsLoadingArticle(false);
      return;
    }
    let cancelled = false;
    const seq = ++articleSeqRef.current;
    setIsLoadingArticle(true);
    setError(null);
    window.mediaforge
      .getKnowledgeArticle(activeArticleId)
      .then((loaded) => {
        if (cancelled || articleSeqRef.current !== seq) return;
        loadedArticleIdRef.current = loaded.id;
        setArticle(loaded);
      })
      .catch((err) => {
        if (cancelled || articleSeqRef.current !== seq) return;
        loadedArticleIdRef.current = null;
        setArticle(null);
        setError(err instanceof Error ? err.message : 'Failed to load knowledge article.');
      })
      .finally(() => {
        if (!cancelled && articleSeqRef.current === seq) {
          setIsLoadingArticle(false);
        }
      });
    return () => {
      cancelled = true;
      articleSeqRef.current += 1;
      setIsLoadingArticle(false);
    };
  }, [viewMode, activeArticleId]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: summaries.length };
    for (const s of summaries) {
      counts[s.category] = (counts[s.category] ?? 0) + 1;
    }
    return counts;
  }, [summaries]);

  const visibleItems = useMemo(() => {
    const base: KnowledgeSearchResult[] =
      searchResults !== null
        ? searchResults
        : summaries.map((a) => ({ article: a, score: 0 }));
    if (selectedCategory === 'all') return base;
    return base.filter((item) => item.article.category === selectedCategory);
  }, [searchResults, summaries, selectedCategory]);

  const glossaryCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: GLOSSARY_ENTRIES.length };
    for (const entry of GLOSSARY_ENTRIES) {
      counts[entry.category] = (counts[entry.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const visibleGlossaryResults = useMemo(
    () => searchGlossaryEntries(glossaryQuery, glossaryCategory),
    [glossaryQuery, glossaryCategory]
  );

  const activeGlossaryEntry = useMemo(() => {
    if (visibleGlossaryResults.length === 0) {
      return null;
    }
    const direct = getGlossaryEntry(activeGlossaryTermId);
    if (direct && visibleGlossaryResults.some((r) => r.entry.id === direct.id)) {
      return direct;
    }
    return visibleGlossaryResults[0]?.entry ?? null;
  }, [activeGlossaryTermId, visibleGlossaryResults]);

  // Move focus predictably only after explicit related-term, related-guide, or deep-link navigation
  useEffect(() => {
    const target = pendingFocusTargetRef.current;
    if (!target) return;
    if (target === 'glossary-heading' && viewMode === 'glossary' && activeGlossaryEntry) {
      pendingFocusTargetRef.current = null;
      window.requestAnimationFrame(() => glossaryHeadingRef.current?.focus());
    } else if (target === 'guide-reader' && viewMode === 'guides') {
      pendingFocusTargetRef.current = null;
      window.requestAnimationFrame(() => readerRef.current?.focus());
    }
  }, [viewMode, activeGlossaryEntry, activeArticleId]);

  const handleModeTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    currentMode: KnowledgeViewMode
  ) => {
    let nextMode: KnowledgeViewMode | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextMode = currentMode === 'guides' ? 'glossary' : 'guides';
    } else if (e.key === 'Home') {
      nextMode = 'guides';
    } else if (e.key === 'End') {
      nextMode = 'glossary';
    }
    if (nextMode) {
      e.preventDefault();
      setViewMode(nextMode);
      modeTabRefs.current[nextMode]?.focus();
    }
  };

  const handleJumpToHeading = (headingText: string) => {
    const el = document.getElementById(`kb-${slugifyHeading(headingText)}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="stack-lg" data-testid="knowledge-center">
      <div className="workspace-header">
        <div>
          <h1 className="workspace-title">Toolkit Knowledge Center</h1>
          <p className="workspace-subtitle">
            Read-only offline FFmpeg reference guides and plain-language media glossary.
          </p>
        </div>
        <div className="workspace-actions">
          {onOpenRecipes && (
            <button type="button" className="btn" onClick={onOpenRecipes}>
              <BookOpen size={14} />
              Recipe Library
            </button>
          )}
          {onOpenBuilder && (
            <button type="button" className="btn" onClick={onOpenBuilder}>
              <Sliders size={14} />
              Operation Builder
            </button>
          )}
          {onOpenSettings && (
            <button type="button" className="btn" onClick={onOpenSettings}>
              <Settings size={14} />
              Settings
            </button>
          )}
        </div>
      </div>

      <div
        className="knowledge-mode-tabs"
        role="tablist"
        aria-label="Knowledge sections"
      >
        <button
          ref={(el) => {
            modeTabRefs.current.guides = el;
          }}
          id="knowledge-mode-tab-guides"
          type="button"
          role="tab"
          aria-selected={viewMode === 'guides'}
          aria-controls="knowledge-mode-panel-guides"
          tabIndex={viewMode === 'guides' ? 0 : -1}
          className={`btn btn-sm knowledge-mode-tab ${viewMode === 'guides' ? 'active' : ''}`}
          onClick={() => setViewMode('guides')}
          onKeyDown={(e) => handleModeTabKeyDown(e, 'guides')}
          data-testid="knowledge-mode-guides"
        >
          <BookOpen size={13} aria-hidden="true" />
          <span>Toolkit Guides</span>
          <span className="mono tabular-nums">{summaries.length || 26}</span>
        </button>

        <button
          ref={(el) => {
            modeTabRefs.current.glossary = el;
          }}
          id="knowledge-mode-tab-glossary"
          type="button"
          role="tab"
          aria-selected={viewMode === 'glossary'}
          aria-controls="knowledge-mode-panel-glossary"
          tabIndex={viewMode === 'glossary' ? 0 : -1}
          className={`btn btn-sm knowledge-mode-tab ${viewMode === 'glossary' ? 'active' : ''}`}
          onClick={() => setViewMode('glossary')}
          onKeyDown={(e) => handleModeTabKeyDown(e, 'glossary')}
          data-testid="knowledge-mode-glossary"
        >
          <BookMarked size={13} aria-hidden="true" />
          <span>Offline Glossary</span>
          <span className="mono tabular-nums">{GLOSSARY_ENTRIES.length}</span>
        </button>
      </div>

      {viewMode === 'guides' ? (
        <div
          id="knowledge-mode-panel-guides"
          role="tabpanel"
          aria-labelledby="knowledge-mode-tab-guides"
          className="stack-md"
        >
          {error && (
            <div className="alert alert-danger" role="alert">
              <div className="alert-content">
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            </div>
          )}

          <div className="knowledge-layout">
            <aside className="knowledge-sidebar" aria-label="Knowledge Center navigation">
              <div className="knowledge-search-box" role="search">
                <Search size={14} className="knowledge-search-icon" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && query) {
                      e.preventDefault();
                      setQuery('');
                    }
                  }}
                  placeholder="Search guides… (/)"
                  aria-label="Search Knowledge Center articles"
                  className="input knowledge-search-input"
                  data-testid="knowledge-search-input"
                />
                {query && (
                  <button
                    type="button"
                    className="btn btn-sm knowledge-clear-btn"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <nav className="knowledge-categories" aria-label="Article categories">
                {CATEGORY_OPTIONS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`btn btn-sm knowledge-cat-btn ${selectedCategory === cat.id ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(cat.id)}
                    data-testid={`knowledge-category-${cat.id}`}
                    aria-pressed={selectedCategory === cat.id}
                  >
                    <span>{cat.label}</span>
                    <span className="mono tabular-nums">{categoryCounts[cat.id] ?? 0}</span>
                  </button>
                ))}
              </nav>

              <ul
                className="knowledge-list"
                aria-label="Knowledge articles"
                data-testid="knowledge-article-list"
              >
                {isLoadingIndex && (
                  <li className="knowledge-empty">Loading toolkit documentation…</li>
                )}
                {!isLoadingIndex && visibleItems.length === 0 && (
                  <li className="knowledge-empty">
                    No articles match your current filter.
                  </li>
                )}
                {visibleItems.map(({ article: item, matchSnippet }) => (
                  <li key={item.id} className="knowledge-list-item">
                    <button
                      type="button"
                      className={`knowledge-item ${activeArticleId === item.id ? 'active' : ''}`}
                      onClick={() => setActiveArticleId(item.id)}
                      aria-current={activeArticleId === item.id ? 'page' : undefined}
                    >
                      <div className="knowledge-item-title">{item.title}</div>
                      <div className="knowledge-item-meta">
                        <span className="badge">{item.category}</span>
                      </div>
                      {matchSnippet && (
                        <div className="knowledge-item-snippet">{matchSnippet}</div>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </aside>

            <article
              ref={readerRef}
              tabIndex={-1}
              className="knowledge-reader"
              aria-label={article?.title ?? 'Knowledge article'}
              data-testid="knowledge-article-view"
            >
              {isLoadingArticle && !article && (
                <div className="knowledge-empty">Loading article…</div>
              )}
              {article && (
                <>
                  <div className="knowledge-reader-meta">
                    <span className="badge badge-accent">{article.category}</span>
                    <span className="badge mono">{article.sourcePath}</span>
                    {article.tags.slice(0, 4).map((tag) => (
                      <span key={tag} className="badge">
                        #{tag}
                      </span>
                    ))}
                  </div>

                  {article.headings.length > 0 && (
                    <div className="knowledge-jump-pills" role="region" aria-label="On this page">
                      {article.headings.slice(0, 8).map((heading) => (
                        <button
                          key={heading}
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleJumpToHeading(heading)}
                        >
                          {heading}
                        </button>
                      ))}
                    </div>
                  )}

                  <SafeMarkdownView blocks={article.blocks} />
                </>
              )}
            </article>
          </div>
        </div>
      ) : (
        <div
          id="knowledge-mode-panel-glossary"
          role="tabpanel"
          aria-labelledby="knowledge-mode-tab-glossary"
          className="knowledge-layout"
          data-testid="glossary-view"
        >
          <aside className="knowledge-sidebar" aria-label="Offline Glossary navigation">
            <div className="knowledge-search-box" role="search">
              <Search size={14} className="knowledge-search-icon" aria-hidden="true" />
              <input
                ref={glossarySearchInputRef}
                type="search"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && glossaryQuery) {
                    e.preventDefault();
                    setGlossaryQuery('');
                  }
                }}
                placeholder="Search terms or flags… (/)"
                aria-label="Search Offline Glossary terms"
                className="input knowledge-search-input"
                data-testid="glossary-search-input"
              />
              {glossaryQuery && (
                <button
                  type="button"
                  className="btn btn-sm knowledge-clear-btn"
                  onClick={() => setGlossaryQuery('')}
                  aria-label="Clear glossary search"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <nav className="knowledge-categories" aria-label="Glossary categories">
              {GLOSSARY_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`btn btn-sm knowledge-cat-btn ${glossaryCategory === cat.id ? 'active' : ''}`}
                  onClick={() => setGlossaryCategory(cat.id)}
                  data-testid={`glossary-category-${cat.id}`}
                  aria-pressed={glossaryCategory === cat.id}
                >
                  <span>{cat.label}</span>
                  <span className="mono tabular-nums">{glossaryCategoryCounts[cat.id] ?? 0}</span>
                </button>
              ))}
            </nav>

            <ul
              className="knowledge-list"
              aria-label="Glossary terms"
              data-testid="glossary-term-list"
            >
              {visibleGlossaryResults.length === 0 ? (
                <li className="knowledge-empty" data-testid="glossary-empty-state">
                  <div style={{ marginBottom: 8 }}>
                    No glossary terms match your current filter.
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setGlossaryQuery('');
                      setGlossaryCategory('all');
                      glossarySearchInputRef.current?.focus();
                    }}
                  >
                    Clear Filter
                  </button>
                </li>
              ) : (
                visibleGlossaryResults.map(({ entry }) => (
                  <li key={entry.id} className="knowledge-list-item">
                    <button
                      type="button"
                      className={`knowledge-item ${activeGlossaryEntry?.id === entry.id ? 'active' : ''}`}
                      onClick={() => setActiveGlossaryTermId(entry.id)}
                      aria-current={activeGlossaryEntry?.id === entry.id ? 'page' : undefined}
                      data-testid={`glossary-term-item-${entry.id}`}
                    >
                      <div className="knowledge-item-title">{entry.term}</div>
                      <div className="knowledge-item-meta">
                        <span className="badge">{entry.category}</span>
                        {entry.abbreviation && <span className="badge mono">{entry.abbreviation}</span>}
                      </div>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </aside>

          <article
            ref={glossaryReaderRef}
            className="knowledge-reader"
            aria-label={activeGlossaryEntry?.term ?? 'Offline Glossary empty state'}
            data-testid="glossary-term-detail"
          >
            {!activeGlossaryEntry ? (
              <div
                className="knowledge-empty"
                role="status"
                data-testid="glossary-detail-empty-state"
              >
                <div style={{ marginBottom: 8 }}>
                  <strong>No matching glossary entry</strong>
                </div>
                <div style={{ marginBottom: 12 }}>
                  No offline glossary terms match your current search or category filter.
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setGlossaryQuery('');
                    setGlossaryCategory('all');
                    glossarySearchInputRef.current?.focus();
                  }}
                  data-testid="glossary-detail-reset-btn"
                >
                  Reset Glossary Filter
                </button>
              </div>
            ) : (
              <>
                <div className="knowledge-reader-meta">
                  <span className="badge badge-accent">{activeGlossaryEntry.category}</span>
                  <span className="badge" data-testid="glossary-offline-badge">
                    Offline Glossary
                  </span>
                  {activeGlossaryEntry.abbreviation && (
                    <span className="badge mono">{activeGlossaryEntry.abbreviation}</span>
                  )}
                </div>

                <div className="knowledge-md">
                  <h2
                    ref={glossaryHeadingRef}
                    tabIndex={-1}
                    className="knowledge-h1"
                  >
                    {activeGlossaryEntry.term}
                  </h2>
                  <p className="glossary-lead">{activeGlossaryEntry.shortSummary}</p>
                  <p className="knowledge-p">{activeGlossaryEntry.details}</p>

                  {activeGlossaryEntry.tradeOffs && (
                    <blockquote className="knowledge-blockquote">
                      <strong>Trade-offs: </strong>
                      {activeGlossaryEntry.tradeOffs}
                    </blockquote>
                  )}

                  {activeGlossaryEntry.technicalNames.length > 0 && (
                    <div className="glossary-section">
                      <h3 className="knowledge-h3">Technical Terms &amp; Formats</h3>
                      <div className="glossary-flags">
                        {activeGlossaryEntry.technicalNames.map((name) => (
                          <span key={name} className="badge">
                            {name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeGlossaryEntry.ffmpegFlags && activeGlossaryEntry.ffmpegFlags.length > 0 && (
                    <div className="glossary-section">
                      <h3 className="knowledge-h3">Related FFmpeg Flags</h3>
                      <div className="glossary-flags">
                        {activeGlossaryEntry.ffmpegFlags.map((flag) => (
                          <code key={flag} className="knowledge-inline-code">
                            {flag}
                          </code>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeGlossaryEntry.relatedTermIds && activeGlossaryEntry.relatedTermIds.length > 0 && (
                    <div className="glossary-section">
                      <h3 className="knowledge-h3">Related Terms</h3>
                      <div className="glossary-related">
                        {activeGlossaryEntry.relatedTermIds.map((relatedId) => {
                          const related = getGlossaryEntry(relatedId);
                          if (!related) return null;
                          return (
                            <button
                              key={related.id}
                              type="button"
                              className="btn btn-sm"
                              onClick={() => {
                                setGlossaryQuery('');
                                setGlossaryCategory('all');
                                setActiveGlossaryTermId(related.id);
                                pendingFocusTargetRef.current = 'glossary-heading';
                              }}
                            >
                              {related.term}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activeGlossaryEntry.relatedArticleId && (
                    <div className="glossary-section">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          setActiveArticleId(activeGlossaryEntry.relatedArticleId!);
                          setSelectedCategory('all');
                          pendingFocusTargetRef.current = 'guide-reader';
                          setViewMode('guides');
                        }}
                        data-testid="glossary-open-related-guide"
                      >
                        <BookOpen size={14} aria-hidden="true" />
                        Open Related Toolkit Guide
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </article>
        </div>
      )}
    </div>
  );
};
