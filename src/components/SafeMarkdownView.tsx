import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { parseInlineMarkdown } from '../../shared/knowledge';
import type { KnowledgeBlock } from '../../shared/types';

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
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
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
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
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
