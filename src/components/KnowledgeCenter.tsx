import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Search,
  Settings,
  Sliders,
  X,
} from 'lucide-react';
import { searchKnowledgeIndex } from '../../shared/knowledge';
import type {
  KnowledgeArticle,
  KnowledgeArticleSummary,
  KnowledgeCategory,
  KnowledgeSearchResult,
} from '../../shared/types';
import { SafeMarkdownView, slugifyHeading } from './SafeMarkdownView';

export interface KnowledgeCenterProps {
  initialArticleId?: string | null;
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
  onOpenRecipes,
  onOpenBuilder,
  onOpenSettings,
}) => {
  const [summaries, setSummaries] = useState<KnowledgeArticleSummary[]>([]);
  const [searchResults, setSearchResults] = useState<KnowledgeSearchResult[] | null>(null);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | KnowledgeCategory>('all');
  const [activeArticleId, setActiveArticleId] = useState<string>(
    initialArticleId || 'docs/getting-started'
  );
  const [article, setArticle] = useState<KnowledgeArticle | null>(null);
  const [isLoadingIndex, setIsLoadingIndex] = useState(true);
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const readerRef = useRef<HTMLElement | null>(null);
  const articleSeqRef = useRef(0);
  const searchSeqRef = useRef(0);

  // Sync deep-link article selection from other tabs
  useEffect(() => {
    if (initialArticleId) {
      setActiveArticleId(initialArticleId);
      setSelectedCategory('all');
      if (readerRef.current) {
        readerRef.current.scrollTop = 0;
      }
    }
  }, [initialArticleId]);

  // '/' focuses Knowledge search when not typing in an input or inside a modal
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

  // Load offline index on mount
  useEffect(() => {
    let cancelled = false;
    setIsLoadingIndex(true);
    setError(null);
    window.mediaforge
      .listKnowledgeArticles()
      .then((list) => {
        if (cancelled) return;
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
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load Toolkit Knowledge Center.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingIndex(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialArticleId]);

  // Offline search via main-process index (with pure local fallback)
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }
    const seq = ++searchSeqRef.current;
    window.mediaforge
      .searchKnowledge(trimmed)
      .then((results) => {
        if (searchSeqRef.current !== seq) return;
        setSearchResults(results);
      })
      .catch(() => {
        if (searchSeqRef.current !== seq) return;
        setSearchResults(searchKnowledgeIndex(summaries, trimmed));
      });
  }, [query, summaries]);

  // Load selected article
  useEffect(() => {
    if (!activeArticleId) return;
    const seq = ++articleSeqRef.current;
    setIsLoadingArticle(true);
    setError(null);
    window.mediaforge
      .getKnowledgeArticle(activeArticleId)
      .then((loaded) => {
        if (articleSeqRef.current !== seq) return;
        setArticle(loaded);
      })
      .catch((err) => {
        if (articleSeqRef.current !== seq) return;
        setArticle(null);
        setError(err instanceof Error ? err.message : 'Failed to load knowledge article.');
      })
      .finally(() => {
        if (articleSeqRef.current === seq) {
          setIsLoadingArticle(false);
        }
      });
  }, [activeArticleId]);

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
            Read-only offline FFmpeg reference indexed from bundled toolkit documentation.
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

          <div
            className="knowledge-list"
            role="list"
            aria-label="Knowledge articles"
            data-testid="knowledge-article-list"
          >
            {isLoadingIndex && (
              <div className="knowledge-empty">Loading toolkit documentation…</div>
            )}
            {!isLoadingIndex && visibleItems.length === 0 && (
              <div className="knowledge-empty">
                No articles match your current filter.
              </div>
            )}
            {visibleItems.map(({ article: item, matchSnippet }) => (
              <button
                key={item.id}
                type="button"
                role="listitem"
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
            ))}
          </div>
        </aside>

        <article
          ref={readerRef}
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
  );
};
