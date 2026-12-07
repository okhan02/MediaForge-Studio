import React, { useState } from 'react';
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
} from 'lucide-react';
import type { BuiltCommand, ShellSyntax } from '../../shared/types';

export interface CommandPreviewProps {
  builtCommand: BuiltCommand | null;
  shellSyntax: ShellSyntax;
  onShellSyntaxChange: (syntax: ShellSyntax) => void;
  onAddToQueue: () => Promise<void>;
  onRunNow: () => Promise<void>;
}

export const CommandPreview: React.FC<CommandPreviewProps> = ({
  builtCommand,
  shellSyntax,
  onShellSyntaxChange,
  onAddToQueue,
  onRunNow,
}) => {
  const [copied, setCopied] = useState(false);
  const [showExplanations, setShowExplanations] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const displayedCommand =
    builtCommand?.twoPass?.enabled && builtCommand.twoPass.combinedCommandLine
      ? builtCommand.twoPass.combinedCommandLine
      : builtCommand?.commandLine || '';

  const handleCopy = async () => {
    if (!displayedCommand) return;
    try {
      await navigator.clipboard.writeText(displayedCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via textarea if clipboard permission is restricted
      const ta = document.createElement('textarea');
      ta.value = displayedCommand;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleAddToQueue = async () => {
    if (!builtCommand?.valid || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onAddToQueue();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRunNow = async () => {
    if (!builtCommand?.valid || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onRunNow();
    } finally {
      setIsSubmitting(false);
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
              data-testid="toggle-explanations-btn"
            >
              {showExplanations ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              Explanations ({builtCommand.explanations.length})
            </button>
          )}

          <button
            type="button"
            className="btn btn-sm"
            onClick={handleCopy}
            disabled={!displayedCommand}
            data-testid="copy-command-btn"
          >
            {copied ? <Check size={14} style={{ color: 'var(--success)' }} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy Command'}
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={handleAddToQueue}
            disabled={!canExecute}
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
            data-testid="run-now-btn"
          >
            <Play size={14} />
            Run Now
          </button>
        </div>
      </div>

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
        <div className="explanations-list" data-testid="command-explanations">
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
