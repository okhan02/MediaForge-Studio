import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, X } from 'lucide-react';
import { parseInlineMarkdown } from '../../shared/knowledge';
import type { KnowledgeBlock } from '../../shared/types';
import { copyTextToClipboard } from '../utils/clipboard';

export interface SafeMarkdownViewProps {
  blocks: KnowledgeBlock[];
  testId?: string;
}

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  return parseInlineMarkdown(text).map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.type === 'code') {
      return (
        <code key={key} className="knowledge-inline-code">
          {token.text}
        </code>
      );
    }
    if (token.type === 'strong') {
      return <strong key={key}>{token.text}</strong>;
    }
    return <React.Fragment key={key}>{token.text}</React.Fragment>;
  });
}

function CodeBlock({ language, code }: { language?: string; code: string }) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const fallbackRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    const result = await copyTextToClipboard(code);
    if (result.ok) {
      setCopyStatus('copied');
      setCopyError(null);
      copyTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle');
        copyTimerRef.current = null;
      }, 1600);
    } else {
      setCopyStatus('failed');
      setCopyError(result.error || 'Clipboard copy was blocked.');
    }
  };

  return (
    <div className="knowledge-code-block">
      <div className="knowledge-code-header">
        <span className="mono">{language || 'text'}</span>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => void handleCopy()}
          aria-label="Copy code snippet"
        >
          {copyStatus === 'copied' ? (
            <Check size={12} style={{ color: 'var(--success)' }} />
          ) : copyStatus === 'failed' ? (
            <AlertTriangle size={12} style={{ color: 'var(--warning)' }} />
          ) : (
            <Copy size={12} />
          )}
          {copyStatus === 'copied'
            ? 'Copied'
            : copyStatus === 'failed'
            ? 'Copy Failed'
            : 'Copy'}
        </button>
      </div>
      {copyStatus === 'failed' && (
        <div className="alert alert-warning clipboard-fallback-box knowledge-copy-fallback" role="alert">
          <div className="clipboard-fallback-body">
            <div className="alert-content">
              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Automatic copy failed:</strong> {copyError} Select the snippet below and
                press <kbd>Ctrl+C</kbd>.
              </span>
            </div>
            <div className="clipboard-fallback-row">
              <textarea
                ref={fallbackRef}
                readOnly
                rows={2}
                className="input mono clipboard-fallback-textarea"
                aria-label="Manual copy code snippet"
                value={code}
                onFocus={(e) => e.currentTarget.select()}
              />
              <div className="clipboard-fallback-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    fallbackRef.current?.focus();
                    fallbackRef.current?.select();
                  }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label="Dismiss copy fallback"
                  onClick={() => {
                    setCopyStatus('idle');
                    setCopyError(null);
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <pre className="knowledge-code-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Pure React JSX Markdown block renderer.
 * Renders typed KnowledgeBlock[] with zero dangerouslySetInnerHTML / innerHTML.
 */
export const SafeMarkdownView: React.FC<SafeMarkdownViewProps> = ({
  blocks,
  testId = 'safe-markdown-view',
}) => {
  return (
    <div className="knowledge-md" data-testid={testId}>
      {blocks.map((block, idx) => {
        const key = `blk-${idx}`;
        switch (block.type) {
          case 'heading': {
            const id = `kb-${slugifyHeading(block.text)}`;
            if (block.level === 1) {
              return (
                <h1 key={key} id={id} className="knowledge-h1">
                  {renderInline(block.text, key)}
                </h1>
              );
            }
            if (block.level === 2) {
              return (
                <h2 key={key} id={id} className="knowledge-h2">
                  {renderInline(block.text, key)}
                </h2>
              );
            }
            if (block.level === 3) {
              return (
                <h3 key={key} id={id} className="knowledge-h3">
                  {renderInline(block.text, key)}
                </h3>
              );
            }
            return (
              <h4 key={key} id={id} className="knowledge-h4">
                {renderInline(block.text, key)}
              </h4>
            );
          }

          case 'paragraph':
            return (
              <p key={key} className="knowledge-p">
                {renderInline(block.text, key)}
              </p>
            );

          case 'code':
            return <CodeBlock key={key} language={block.language} code={block.code} />;

          case 'blockquote':
            return (
              <blockquote key={key} className="knowledge-blockquote">
                {renderInline(block.text, key)}
              </blockquote>
            );

          case 'list': {
            const items = block.items.map((item, itemIdx) => (
              <li key={`${key}-li-${itemIdx}`}>{renderInline(item, `${key}-li-${itemIdx}`)}</li>
            ));
            return block.ordered ? (
              <ol key={key} className="knowledge-list-block">
                {items}
              </ol>
            ) : (
              <ul key={key} className="knowledge-list-block">
                {items}
              </ul>
            );
          }

          case 'table':
            return (
              <div key={key} className="knowledge-table-wrap">
                <table className="knowledge-table">
                  <thead>
                    <tr>
                      {block.headers.map((header, hIdx) => (
                        <th key={`${key}-th-${hIdx}`} scope="col">
                          {renderInline(header, `${key}-th-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr key={`${key}-tr-${rIdx}`}>
                        {row.map((cell, cIdx) => (
                          <td key={`${key}-td-${rIdx}-${cIdx}`}>
                            {renderInline(cell, `${key}-td-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
};
