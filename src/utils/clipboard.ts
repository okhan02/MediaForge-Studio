export interface ClipboardCopyResult {
  ok: boolean;
  method: 'clipboard' | 'fallback' | 'none';
  error?: string;
}

interface FocusableElement {
  focus: (options?: { preventScroll?: boolean }) => void;
  isConnected?: boolean;
}

interface FallbackTextarea extends FocusableElement {
  value: string;
  tabIndex: number;
  style: {
    position: string;
    top: string;
    left: string;
    opacity: string;
    pointerEvents: string;
  };
  parentNode: { removeChild: (node: FallbackTextarea) => unknown } | null;
  setAttribute: (name: string, value: string) => void;
  select?: () => void;
  setSelectionRange?: (start: number, end: number) => void;
}

interface ClipboardDocument {
  activeElement?: unknown;
  body?: {
    appendChild: (node: FallbackTextarea) => unknown;
    removeChild?: (node: FallbackTextarea) => unknown;
  } | null;
  createElement?: (tagName: string) => FallbackTextarea;
  execCommand?: (commandId: string) => boolean;
}

interface ClipboardNavigator {
  clipboard?: {
    writeText?: (data: string) => Promise<void>;
  };
}

interface ClipboardGlobalScope {
  navigator?: ClipboardNavigator;
  document?: ClipboardDocument;
}

function getGlobalScope(): ClipboardGlobalScope {
  return globalThis as unknown as ClipboardGlobalScope;
}

function getSafeErrorMessage(err: unknown, fallbackMessage: string): string {
  if (err instanceof Error && err.message.trim()) {
    // Keep error messages concise and never reflect copied payload content
    return err.message.trim().slice(0, 140);
  }
  return fallbackMessage;
}

function getRestorableActiveElement(doc: ClipboardDocument): FocusableElement | null {
  const active = doc.activeElement as Partial<FocusableElement> | null | undefined;
  if (active && typeof active.focus === 'function') {
    return active as FocusableElement;
  }
  return null;
}

function tryExecCommandFallback(text: string): { ok: boolean; error?: string } {
  const doc = getGlobalScope().document;
  if (
    !doc ||
    typeof doc.createElement !== 'function' ||
    !doc.body ||
    typeof doc.execCommand !== 'function'
  ) {
    return {
      ok: false,
      error: 'Clipboard fallback is unavailable in this environment.',
    };
  }

  const previousActive = getRestorableActiveElement(doc);
  const textarea = doc.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.tabIndex = -1;
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';

  doc.body.appendChild(textarea);

  try {
    if (typeof textarea.focus === 'function') {
      textarea.focus({ preventScroll: true });
    }
    if (typeof textarea.select === 'function') {
      textarea.select();
    }
    if (typeof textarea.setSelectionRange === 'function') {
      textarea.setSelectionRange(0, text.length);
    }

    const copied = doc.execCommand('copy') === true;
    if (copied) {
      return { ok: true };
    }
    return {
      ok: false,
      error: 'Copy command was rejected by the browser.',
    };
  } catch (err) {
    return {
      ok: false,
      error: getSafeErrorMessage(err, 'Fallback copy failed.'),
    };
  } finally {
    try {
      if (textarea.parentNode) {
        textarea.parentNode.removeChild(textarea);
      } else if (typeof doc.body.removeChild === 'function') {
        doc.body.removeChild(textarea);
      }
    } catch {
      // Ignore cleanup errors if element was already detached
    }

    if (previousActive && previousActive.isConnected !== false) {
      try {
        previousActive.focus({ preventScroll: true });
      } catch {
        // Ignore focus restoration errors on detached/unfocusable nodes
      }
    }
  }
}

/**
 * Copies exact text to the system clipboard using the async Clipboard API
 * with a verified DOM execCommand('copy') fallback.
 *
 * Security & reliability guarantees:
 * - Never logs copied content or includes copied text in error messages.
 * - Reports `ok: true` only when the copy operation actually succeeded.
 * - Always cleans up temporary fallback DOM nodes and restores focus in `finally`.
 */
export async function copyTextToClipboard(text: string): Promise<ClipboardCopyResult> {
  if (typeof text !== 'string' || text.length === 0) {
    return {
      ok: false,
      method: 'none',
      error: 'Nothing to copy.',
    };
  }

  let clipboardApiError: string | undefined;
  const nav = getGlobalScope().navigator;

  if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(text);
      return {
        ok: true,
        method: 'clipboard',
      };
    } catch (err) {
      clipboardApiError = getSafeErrorMessage(err, 'Clipboard access was denied.');
    }
  }

  const fallback = tryExecCommandFallback(text);
  if (fallback.ok) {
    return {
      ok: true,
      method: 'fallback',
    };
  }

  return {
    ok: false,
    method: 'none',
    error: clipboardApiError
      ? `${clipboardApiError} ${fallback.error ?? ''}`.trim()
      : fallback.error ?? 'Clipboard copy is unavailable.',
  };
}
