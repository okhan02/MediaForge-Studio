import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  FolderSearch,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  WatchFolderRule,
  WatchFolderStatus,
  WorkflowDefinition,
} from '../../shared/types';
import { createStarterWorkflows } from '../../shared/workflows';

interface WatchFoldersPanelProps {
  savedWorkflows: WorkflowDefinition[];
}

export function WatchFoldersPanel({ savedWorkflows }: WatchFoldersPanelProps) {
  const starterWorkflows = useMemo(() => createStarterWorkflows(), []);
  const allWorkflows = useMemo(
    () => [...savedWorkflows, ...starterWorkflows],
    [savedWorkflows, starterWorkflows]
  );

  const [rules, setRules] = useState<WatchFolderRule[]>([]);
  const [statuses, setStatuses] = useState<WatchFolderStatus[]>([]);
  const [name, setName] = useState('Incoming Media');
  const [folderPath, setFolderPath] = useState('');
  const [outputDir, setOutputDir] = useState('');
  const [workflowId, setWorkflowId] = useState(
    () => starterWorkflows[0]?.id ?? 'starter-web-1080p'
  );
  const [extensionsText, setExtensionsText] = useState('mp4, mkv, mov');
  const [stabilityMs, setStabilityMs] = useState(1500);
  const [enabled, setEnabled] = useState(true);
  const [autoStart, setAutoStart] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const savingRuleRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const [loadedRules, loadedStatuses] = await Promise.all([
        window.mediaforge.listWatchFolders(),
        window.mediaforge.getWatchFolderStatus(),
      ]);
      setRules(loadedRules);
      setStatuses(loadedStatuses);
    } catch {
      // Ignore transient refresh errors
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const statusMap = useMemo(() => {
    const map = new Map<string, WatchFolderStatus>();
    for (const s of statuses) {
      map.set(s.ruleId, s);
    }
    return map;
  }, [statuses]);

  const handleSaveRule = async () => {
    if (busy || savingRuleRef.current) return;
    setErrorMsg(null);
    setStatusMsg(null);
    const extensions = extensionsText
      .split(/[,\s]+/)
      .map((ext) => ext.trim().replace(/^\./, '').toLowerCase())
      .filter(Boolean);

    if (!name.trim()) {
      setErrorMsg('Watch rule name is required.');
      return;
    }
    if (!folderPath.trim() || !outputDir.trim()) {
      setErrorMsg('Both watch folder and output directory are required.');
      return;
    }
    if (extensions.length === 0) {
      setErrorMsg('Specify at least one media extension (e.g. mp4, mkv).');
      return;
    }

    const trimmedFolder = folderPath.trim();
    const trimmedOutput = outputDir.trim();
    const duplicate = rules.some(
      (r) =>
        r.folderPath.trim().toLowerCase() === trimmedFolder.toLowerCase() &&
        r.outputDir.trim().toLowerCase() === trimmedOutput.toLowerCase() &&
        r.workflowId === workflowId
    );
    if (duplicate) {
      setErrorMsg('A watch rule with this folder, output directory, and workflow already exists.');
      return;
    }

    const now = new Date().toISOString();
    const rule: WatchFolderRule = {
      id: `watch-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      folderPath: trimmedFolder,
      outputDir: trimmedOutput,
      workflowId,
      extensions,
      stabilityMs: Math.max(500, Math.min(60000, Math.round(stabilityMs) || 1500)),
      enabled,
      autoStart,
      createdAt: now,
      updatedAt: now,
    };

    savingRuleRef.current = true;
    setBusy(true);
    try {
      const saved = await window.mediaforge.saveWatchFolder(rule);
      await refresh();
      setFolderPath('');
      setOutputDir('');
      setStatusMsg(`Saved watch rule "${saved.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save watch rule.');
    } finally {
      savingRuleRef.current = false;
      setBusy(false);
    }
  };

  const handleBrowseDirectory = async (target: 'folder' | 'output') => {
    if (busy) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const picked = await window.mediaforge.openDirectory();
      if (picked) {
        if (target === 'folder') {
          setFolderPath(picked);
        } else {
          setOutputDir(picked);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to open directory picker.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (rule: WatchFolderRule) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await window.mediaforge.saveWatchFolder({
        ...rule,
        enabled: !rule.enabled,
      });
      await refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update watch rule.');
    } finally {
      setBusy(false);
    }
  };

  const handleScanNow = async (rule: WatchFolderRule) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await window.mediaforge.scanWatchFolder(rule.id);
      await refresh();
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setStatusMsg(
          `Scanned "${rule.name}": enqueued ${res.enqueuedCount}, skipped ${res.skippedCount}.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scan failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRule = async (rule: WatchFolderRule) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await window.mediaforge.deleteWatchFolder(rule.id);
      await refresh();
      setStatusMsg(`Deleted watch rule "${rule.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete watch rule.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="card watch-folders-panel"
      data-testid="watch-folders-panel"
      aria-label="Watch Folders"
    >
      <div className="card-header">
        <div>
          <h2 className="card-title">Watch Folders</h2>
          <p className="workflow-empty-hint">
            Automatically enqueue settled media files using a saved or starter workflow (-n safe).
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => void refresh()}
          disabled={busy}
        >
          <RefreshCw size={13} />
          Refresh Status
        </button>
      </div>

      {errorMsg && (
        <div className="workflow-banner workflow-banner-error" role="alert">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="workflow-banner workflow-banner-success" role="status">
          {statusMsg}
        </div>
      )}

      <div className="watch-form-grid">
        <div className="watch-field">
          <label className="form-label" htmlFor="watch-rule-name">
            Rule Name
          </label>
          <input
            id="watch-rule-name"
            type="text"
            className="form-input"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="watch-field">
          <label className="form-label" htmlFor="watch-rule-workflow">
            Workflow
          </label>
          <select
            id="watch-rule-workflow"
            className="form-input"
            value={workflowId}
            onChange={(e) => setWorkflowId(e.target.value)}
          >
            {allWorkflows.map((wf) => (
              <option key={wf.id} value={wf.id}>
                {wf.name}
              </option>
            ))}
          </select>
        </div>

        <div className="watch-field">
          <label className="form-label" htmlFor="watch-rule-folder">
            Watch Folder
          </label>
          <div className="watch-path-row">
            <input
              id="watch-rule-folder"
              type="text"
              className="form-input mono"
              value={folderPath}
              placeholder="C:\Media\Incoming"
              onChange={(e) => setFolderPath(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void handleBrowseDirectory('folder')}
            >
              <FolderOpen size={13} />
              Browse
            </button>
          </div>
        </div>

        <div className="watch-field">
          <label className="form-label" htmlFor="watch-rule-output">
            Output Directory (must be outside watch folder)
          </label>
          <div className="watch-path-row">
            <input
              id="watch-rule-output"
              type="text"
              className="form-input mono"
              value={outputDir}
              placeholder="C:\Media\Processed"
              onChange={(e) => setOutputDir(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void handleBrowseDirectory('output')}
            >
              <FolderOpen size={13} />
              Browse
            </button>
          </div>
        </div>

        <div className="watch-field">
          <label className="form-label" htmlFor="watch-rule-ext">
            Extensions (comma-separated)
          </label>
          <input
            id="watch-rule-ext"
            type="text"
            className="form-input mono"
            value={extensionsText}
            onChange={(e) => setExtensionsText(e.target.value)}
          />
        </div>

        <div className="watch-field">
          <label className="form-label" htmlFor="watch-rule-stability">
            Stability Debounce (ms, 500–60000)
          </label>
          <input
            id="watch-rule-stability"
            type="number"
            min={500}
            max={60000}
            className="form-input"
            value={stabilityMs}
            onChange={(e) => setStabilityMs(Number(e.target.value))}
          />
        </div>
      </div>

      <div className="watch-toggles-row">
        <label className="workflow-checkbox">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          Enabled
        </label>

        <label className="workflow-checkbox">
          <input
            type="checkbox"
            checked={autoStart}
            onChange={(e) => setAutoStart(e.target.checked)}
          />
          Auto-start queue on new files
        </label>

        {autoStart && (
          <span className="badge badge-warning">
            Auto-start runs FFmpeg automatically when files settle
          </span>
        )}

        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => void handleSaveRule()}
          disabled={busy}
          data-testid="watch-save-rule-btn"
        >
          <Plus size={13} />
          Add Watch Rule
        </button>
      </div>

      <div className="watch-rules-list" data-testid="watch-rules-list">
        {rules.length === 0 ? (
          <p className="workflow-empty-hint">No watch folder rules configured.</p>
        ) : (
          rules.map((rule) => {
            const st = statusMap.get(rule.id);
            return (
              <div
                key={rule.id}
                className="watch-rule-row"
                data-testid={`watch-rule-${rule.id}`}
              >
                <div className="watch-rule-info">
                  <div className="watch-rule-title-row">
                    <strong>{rule.name}</strong>
                    <span
                      className={`badge ${
                        st?.lastError
                          ? 'badge-danger'
                          : st?.watching
                            ? 'badge-success'
                            : 'badge-warning'
                      }`}
                    >
                      {st?.lastError ? 'Error' : st?.watching ? 'Watching' : 'Paused'}
                    </span>
                    <span className="badge">
                      {rule.autoStart ? 'Auto-Start' : 'Enqueue Only'}
                    </span>
                    <span className="workflow-list-item-meta">
                      Processed: {st?.processedCount ?? 0}
                    </span>
                  </div>
                  <div className="workflow-list-item-meta mono">
                    {rule.folderPath} -&gt; {rule.outputDir} ({rule.extensions.join(', ')})
                  </div>
                  {st?.lastError && (
                    <div className="workflow-banner-error">{st.lastError}</div>
                  )}
                </div>

                <div className="watch-rule-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void handleScanNow(rule)}
                    disabled={busy}
                    data-testid={`watch-scan-${rule.id}`}
                  >
                    <FolderSearch size={13} />
                    Scan Now
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void handleToggleEnabled(rule)}
                    disabled={busy}
                  >
                    <Play size={13} />
                    {rule.enabled ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => void handleDeleteRule(rule)}
                    disabled={busy}
                    data-testid={`watch-delete-${rule.id}`}
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
