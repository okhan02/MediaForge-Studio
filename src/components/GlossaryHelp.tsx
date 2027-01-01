import React, { useId, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, HelpCircle, X } from 'lucide-react';
import { getGlossaryEntry } from '../../shared/glossary';

export interface TermHelpButtonProps {
  termId: string;
  label?: string;
  onOpenGlossaryTerm?: (termId: string) => void;
  testId?: string;
}

/**
 * Compact, keyboard-accessible contextual help toggle backed by the local offline glossary.
 * Uses valid block HTML (`<div>`) so inline panels never nest inside `<label>` or `<span>`.
 */
export const TermHelpButton: React.FC<TermHelpButtonProps> = ({
  termId,
  label,
  onOpenGlossaryTerm,
  testId,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const entry = getGlossaryEntry(termId);

  if (!entry) return null;

  const resolvedTestId = testId ?? `term-help-${termId}`;
  const ariaLabel = label ?? `Explain ${entry.term}`;

  const handleClose = () => {
    setIsOpen(false);
    if (document.activeElement !== toggleRef.current) {
      toggleRef.current?.focus();
    }
  };

  return (
    <div
      className="term-help-wrap"
      onKeyDown={(e) => {
        if (isOpen && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          handleClose();
        }
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        className={`term-help-btn ${isOpen ? 'active' : ''}`}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        aria-label={ariaLabel}
        title={entry.shortSummary}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        data-testid={resolvedTestId}
      >
        <HelpCircle size={12} aria-hidden="true" />
        <span aria-hidden="true">?</span>
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-label={`${entry.term} explanation`}
          className="term-help-panel"
          data-testid={`${resolvedTestId}-panel`}
        >
          <div className="term-help-panel-header">
            <div className="term-help-title-row">
              <strong>{entry.term}</strong>
              {entry.abbreviation && <span className="badge">{entry.abbreviation}</span>}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              aria-label={`Hide ${entry.term} explanation`}
              onClick={handleClose}
            >
              <X size={12} aria-hidden="true" />
              Hide
            </button>
          </div>

          <p className="term-help-text">{entry.shortSummary}</p>
          <p className="term-help-text">{entry.details}</p>

          {entry.tradeOffs && (
            <p className="term-help-tradeoff">
              <strong>Trade-off:</strong> {entry.tradeOffs}
            </p>
          )}

          {entry.ffmpegFlags && entry.ffmpegFlags.length > 0 && (
            <div className="glossary-flags">
              {entry.ffmpegFlags.map((flag) => (
                <code key={flag} className="knowledge-inline-code">
                  {flag}
                </code>
              ))}
            </div>
          )}

          {onOpenGlossaryTerm && (
            <div className="term-help-actions">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenGlossaryTerm(entry.id)}
                data-testid={`${resolvedTestId}-open-glossary`}
              >
                <BookOpen size={12} aria-hidden="true" />
                Open in Glossary
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export interface DisclosureSectionProps {
  id: string;
  summary: string;
  defaultOpen?: boolean;
  badge?: string;
  testId?: string;
  children: React.ReactNode;
}

/**
 * Lightweight accessible disclosure container for optional technical explanations.
 * Keeps inner DOM mounted with `hidden` so child state is preserved across toggles.
 */
export const DisclosureSection: React.FC<DisclosureSectionProps> = ({
  id,
  summary,
  defaultOpen = false,
  badge,
  testId,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = `${id}-content`;

  return (
    <div className="disclosure-box" data-testid={testId}>
      <button
        type="button"
        className={`disclosure-toggle ${isOpen ? 'open' : ''}`}
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => setIsOpen((prev) => !prev)}
        data-testid={testId ? `${testId}-toggle` : undefined}
      >
        <span className="disclosure-toggle-main">
          {isOpen ? (
            <ChevronDown size={14} aria-hidden="true" />
          ) : (
            <ChevronRight size={14} aria-hidden="true" />
          )}
          <span>{summary}</span>
        </span>
        {badge && <span className="badge">{badge}</span>}
      </button>

      <div
        id={contentId}
        className="disclosure-body"
        hidden={!isOpen}
        data-testid={testId ? `${testId}-body` : undefined}
      >
        {children}
      </div>
    </div>
  );
};
