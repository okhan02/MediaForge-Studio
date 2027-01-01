import React, { useEffect, useRef, useState } from 'react';
import {
  Terminal,
  Copy,
  Check,
  ListPlus,
  Play,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import type { BuiltCommand, ShellSyntax } from '../../shared/types';
import { copyTextToClipboard } from '../utils/clipboard';

export interface CommandPreviewProps {
  builtCommand: BuiltCommand | null;
  shellSyntax: ShellSyntax;
  isSubmitting?: boolean;
  executionError?: string | null;
  onDismissExecutionError?: () => void;
  onShellSyntaxChange: (syntax: ShellSyntax) => void;
  onAddToQueue: () => Promise<void>;
  onRunNow: () => Promise<void>;
}

export const CommandPreview: React.FC<CommandPreviewProps> = ({
  builtCommand,
  shellSyntax,
  isSubmitting: isSubmittingProp,
  executionError: executionErrorProp,
  onDismissExecutionError,
  onShellSyntaxChange,
  onAddToQueue,
  onRunNow,
}) => {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const fallbackInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [showExplanations, setShowExplanations] = useState(false);
  const [localSubmitting, setLocalSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const localSubmittingRef = useRef(false);

  const isSubmitting = Boolean(isSubmittingProp) || localSubmitting;
  const displayedExecutionError = executionErrorProp ?? localError;

  const sanitizeActionError = (err: unknown, fallback: string): string => {
    const raw = err instanceof Error ? err.message : String(err ?? '');
    const clean = raw
      .replace(/^Error invoking remote method '[^']+':\s*(?:[A-Za-z]*Error:\s*)?/i, '')
      .split(/\r?\n/)[0]
      ?.trim();
    return clean || fallback;
  };

  const displayedCommand =
    builtCommand?.twoPass?.enabled && builtCommand.twoPass.combinedCommandLine
      ? builtCommand.twoPass.combinedCommandLine
      : builtCommand?.commandLine || '';

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopyStatus('idle');
    setCopyError(null);
  }, [displayedCommand]);

  const handleCopy = async () => {
    if (!displayedCommand) return;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    const result = await copyTextToClipboard(displayedCommand);
    if (result.ok) {
      setCopyStatus('copied');
      setCopyError(null);
      copyTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle');
        copyTimerRef.current = null;
      }, 1800);
    } else {
      setCopyStatus('failed');
      setCopyError(result.error || 'Clipboard copy was blocked.');
    }
  };

  const handleAddToQueue = async () => {
    if (!builtCommand?.valid || isSubmitting || localSubmittingRef.current) return;
    localSubmittingRef.current = true;
    setLocalSubmitting(true);
    setLocalError(null);
    try {
      await onAddToQueue();
    } catch (err) {
      setLocalError(sanitizeActionError(err, 'Failed to add job to queue.'));
    } finally {
      localSubmittingRef.current = false;
      setLocalSubmitting(false);
    }
  };

  const handleRunNow = async () => {
    if (!builtCommand?.valid || isSubmitting || localSubmittingRef.current) return;
    localSubmittingRef.current = true;
    setLocalSubmitting(true);
    setLocalError(null);
    try {
      await onRunNow();
    } catch (err) {
      setLocalError(sanitizeActionError(err, 'Failed to start job execution.'));
    } finally {
      localSubmittingRef.current = false;
      setLocalSubmitting(false);
    }
  };

  const isOverwrite = Boolean(builtCommand?.overwrite);
  const canExecute = Boolean(builtCommand?.valid) && !isSubmitting;

  return (
    <section className="command-dock" data-testid="command-preview" aria-label="Command Preview">
      <div className="command-dock-top">
        <div className="command-dock-left">
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            <Terminal size={15} style={{ color: 'var(--accent)' }} />
            Command Preview
          </span>

          <div className="shell-toggle" role="group" aria-label="Shell quoting syntax">
            <button
              type="button"
              className={`shell-toggle-btn ${shellSyntax === 'powershell' ? 'active' : ''}`}
              onClick={() => onShellSyntaxChange('powershell')}
              data-testid="shell-toggle-powershell"
            >
              PowerShell
            </button>
            <button
              type="button"
              className={`shell-toggle-btn ${shellSyntax === 'bash' ? 'active' : ''}`}
              onClick={() => onShellSyntaxChange('bash')}
              data-testid="shell-toggle-bash"
            >
              Bash
            </button>
          </div>

          <span
            className={`badge ${isOverwrite ? 'badge-danger' : 'badge-success'}`}
            data-testid="command-safety-badge"
          >
            {isOverwrite ? <ShieldAlert size={11} /> : <ShieldCheck size={11} />}
            {isOverwrite ? '-y Overwrite' : '-n No Overwrite'}
          </span>

          {builtCommand && (
            <span className={`badge ${builtCommand.valid ? 'badge-accent' : 'badge-danger'}`}>
              {builtCommand.valid ? 'Ready' : 'Incomplete / Invalid'}
            </span>
          )}

          {builtCommand?.twoPass?.enabled && (
            <span className="badge badge-accent" data-testid="command-twopass-badge">
              2-Pass
            </span>
          )}
        </div>

        <div className="command-dock-actions">
          {builtCommand && builtCommand.explanations.length > 0 && (
            <button
              type="button"
              className="btn btn-sm tabular-nums"
              onClick={() => setShowExplanations((v) => !v)}
              aria-expanded={showExplanations}
              aria-controls="command-explanations-panel"
              data-testid="toggle-explanations-btn"
            >
              {showExplanations ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              Explanations ({builtCommand.explanations.length})
            </button>
          )}

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void handleCopy()}
            disabled={!displayedCommand}
            title={!displayedCommand ? 'Select an input file to generate a command' : undefined}
            data-testid="copy-command-btn"
          >
            {copyStatus === 'copied' ? (
              <Check size={14} style={{ color: 'var(--success)' }} />
            ) : copyStatus === 'failed' ? (
              <AlertTriangle size={14} style={{ color: 'var(--warning)' }} />
            ) : (
              <Copy size={14} />
            )}
            {copyStatus === 'copied'
              ? 'Copied'
              : copyStatus === 'failed'
              ? 'Copy Failed'
              : 'Copy Command'}
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={handleAddToQueue}
            disabled={!canExecute}
            title={
              isSubmitting
                ? 'Submitting job…'
                : !displayedCommand
                ? 'Select an input file first'
                : !builtCommand?.valid
                ? 'Resolve command errors before queueing'
                : undefined
            }
            data-testid="add-to-queue-btn"
          >
            <ListPlus size={14} />
            Add to Queue
          </button>

          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={handleRunNow}
            disabled={!canExecute}
            title={
              isSubmitting
                ? 'Submitting job…'
                : !displayedCommand
                ? 'Select an input file first'
                : !builtCommand?.valid
                ? 'Resolve command errors before running'
                : undefined
            }
            data-testid="run-now-btn"
          >
            <Play size={14} />
            Run Now
          </button>
        </div>
      </div>

      {displayedExecutionError && (
        <div
          className="alert alert-danger"
          role="alert"
          data-testid="command-execution-error"
        >
          <div className="alert-content" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 6 }}>
              <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{displayedExecutionError}</span>
            </span>
            <button
              type="button"
              className="btn btn-sm"
              aria-label="Dismiss execution error"
              onClick={() => {
                setLocalError(null);
                onDismissExecutionError?.();
              }}
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {copyStatus === 'failed' && displayedCommand && (
        <div
          className="alert alert-warning clipboard-fallback-box"
          role="alert"
          data-testid="command-copy-fallback"
        >
          <div className="clipboard-fallback-body">
            <div className="alert-content">
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Automatic copy failed:</strong> {copyError} Select the command below and press{' '}
                <kbd>Ctrl+C</kbd>.
              </span>
            </div>
            <div className="clipboard-fallback-row">
              <textarea
                ref={fallbackInputRef}
                readOnly
                rows={2}
                className="input mono clipboard-fallback-textarea"
                aria-label="Manual copy command text"
                value={displayedCommand}
                onFocus={(e) => e.currentTarget.select()}
                data-testid="command-copy-fallback-textarea"
              />
              <div className="clipboard-fallback-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    fallbackInputRef.current?.focus();
                    fallbackInputRef.current?.select();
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
                  <X size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <pre className="command-code-box" data-testid="command-preview-code">
        {displayedCommand || 'Select an input file to generate the FFmpeg command…'}
      </pre>

      {builtCommand && builtCommand.outputPath && (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span>Output Target:</span>
          <code className="mono" style={{ color: 'var(--text-primary)' }} data-testid="command-output-path">
            {builtCommand.outputPath}
          </code>
        </div>
      )}

      {builtCommand && builtCommand.warnings.length > 0 && (
        <div className="stack-sm" data-testid="command-warnings">
          {builtCommand.warnings.map((w, idx) => (
            <div
              key={`${w.code}-${idx}`}
              className={`alert ${
                w.level === 'error'
                  ? 'alert-danger'
                  : w.level === 'warning'
                  ? 'alert-warning'
                  : 'alert-info'
              }`}
              style={{ padding: '7px 10px' }}
            >
              <div className="alert-content">
                {w.level === 'error' ? (
                  <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                ) : w.level === 'warning' ? (
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                ) : (
                  <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                )}
                <span>
                  <strong className="mono" style={{ fontSize: 11, marginRight: 6 }}>
                    [{w.code}]
                  </strong>
                  {w.message}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showExplanations && builtCommand && builtCommand.explanations.length > 0 && (
        <div
          id="command-explanations-panel"
          className="explanations-list"
          data-testid="command-explanations"
        >
          {builtCommand.explanations.map((exp, idx) => (
            <div key={`${exp.flag}-${idx}`} className="explanation-item">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="explanation-flag">{exp.flag}</span>
                <span className="badge" style={{ fontSize: 10 }}>
                  {exp.category}
                </span>
              </div>
              <span className="explanation-desc">{exp.description}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
