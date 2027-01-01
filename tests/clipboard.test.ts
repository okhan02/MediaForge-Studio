import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyTextToClipboard } from '../src/utils/clipboard';

interface MockTextarea {
  tagName: string;
  value: string;
  tabIndex: number;
  style: Record<string, string>;
  attributes: Record<string, string>;
  parentNode: MockBody | null;
  focused: boolean;
  selected: boolean;
  selectionRange: [number, number] | null;
  setAttribute: (name: string, val: string) => void;
  focus: (options?: { preventScroll?: boolean }) => void;
  select: () => void;
  setSelectionRange: (start: number, end: number) => void;
}

interface MockBody {
  children: MockTextarea[];
  appendChild: (node: MockTextarea) => MockTextarea;
  removeChild: (node: MockTextarea) => MockTextarea;
}

function createMockDom(options?: {
  execCommandResult?: boolean | (() => boolean);
  execCommandUnavailable?: boolean;
  activeElement?: { focus: ReturnType<typeof vi.fn>; isConnected?: boolean } | null;
  onSelect?: () => void;
}) {
  const body: MockBody = {
    children: [],
    appendChild(node: MockTextarea) {
      node.parentNode = body;
      body.children.push(node);
      return node;
    },
    removeChild(node: MockTextarea) {
      const idx = body.children.indexOf(node);
      if (idx >= 0) {
        body.children.splice(idx, 1);
      }
      node.parentNode = null;
      return node;
    },
  };

  let createdTextarea: MockTextarea | null = null;
  let activeElement: unknown = options?.activeElement ?? null;

  const mockDocument = {
    body,
    get activeElement() {
      return activeElement;
    },
    createElement(tag: string) {
      const ta: MockTextarea = {
        tagName: tag.toUpperCase(),
        value: '',
        tabIndex: 0,
        style: {},
        attributes: {},
        parentNode: null,
        focused: false,
        selected: false,
        selectionRange: null,
        setAttribute(name: string, val: string) {
          this.attributes[name] = val;
        },
        focus() {
          this.focused = true;
          activeElement = this;
        },
        select() {
          this.selected = true;
          options?.onSelect?.();
        },
        setSelectionRange(start: number, end: number) {
          this.selectionRange = [start, end];
        },
      };
      createdTextarea = ta;
      return ta;
    },
    execCommand: options?.execCommandUnavailable
      ? undefined
      : vi.fn((cmd: string) => {
          if (cmd !== 'copy') return false;
          if (typeof options?.execCommandResult === 'function') {
            return options.execCommandResult();
          }
          return options?.execCommandResult ?? true;
        }),
  };

  return {
    mockDocument,
    body,
    getCreatedTextarea: () => createdTextarea,
  };
}

describe('copyTextToClipboard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses navigator.clipboard.writeText when available and returns clipboard success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const consoleSpy = vi.spyOn(console, 'log');

    const command = 'ffmpeg -n -i "input.mp4" -c:v libx264 "output.mp4"';
    const result = await copyTextToClipboard(command);

    expect(result).toEqual({ ok: true, method: 'clipboard' });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(command);
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('preserves exact multi-line / two-pass combined command content verbatim', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    const twoPassCommand =
      'ffmpeg -y -i "clip with spaces.mp4" -c:v libx264 -b:v 1800k -pass 1 -passlogfile "passlog" -an -f mp4 NUL && ffmpeg -n -i "clip with spaces.mp4" -c:v libx264 -b:v 1800k -pass 2 -passlogfile "passlog" -c:a aac -b:a 128k "out.mp4"';
    const result = await copyTextToClipboard(twoPassCommand);

    expect(result).toEqual({ ok: true, method: 'clipboard' });
    expect(writeText).toHaveBeenCalledWith(twoPassCommand);
  });

  it('falls back to execCommand when navigator.clipboard.writeText rejects, cleans up DOM, and restores focus', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'));
    const previousFocus = vi.fn();
    const activeButton = { focus: previousFocus, isConnected: true };
    const { mockDocument, body, getCreatedTextarea } = createMockDom({
      execCommandResult: true,
      activeElement: activeButton,
    });

    vi.stubGlobal('navigator', { clipboard: { writeText } });
    vi.stubGlobal('document', mockDocument);

    const payload = 'ffmpeg -n -i "a.mov" "b.mp4"';
    const result = await copyTextToClipboard(payload);

    expect(result).toEqual({ ok: true, method: 'fallback' });
    expect(mockDocument.execCommand).toHaveBeenCalledWith('copy');
    const ta = getCreatedTextarea();
    expect(ta?.value).toBe(payload);
    expect(ta?.selected).toBe(true);
    expect(ta?.selectionRange).toEqual([0, payload.length]);
    expect(body.children).toHaveLength(0);
    expect(previousFocus).toHaveBeenCalledTimes(1);
  });

  it('returns truthful failure when clipboard API rejects and execCommand returns false', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Clipboard blocked'));
    const previousFocus = vi.fn();
    const { mockDocument, body } = createMockDom({
      execCommandResult: false,
      activeElement: { focus: previousFocus, isConnected: true },
    });

    vi.stubGlobal('navigator', { clipboard: { writeText } });
    vi.stubGlobal('document', mockDocument);

    const secretPayload = 'ffmpeg -i "private-file.mp4" "out.mp4"';
    const result = await copyTextToClipboard(secretPayload);

    expect(result.ok).toBe(false);
    expect(result.method).toBe('none');
    expect(result.error).toBeTruthy();
    expect(result.error).not.toContain('private-file.mp4');
    expect(body.children).toHaveLength(0);
    expect(previousFocus).toHaveBeenCalledTimes(1);
  });

  it('cleans up temporary textarea and restores focus even when execCommand throws', async () => {
    const previousFocus = vi.fn();
    const { mockDocument, body } = createMockDom({
      execCommandResult: () => {
        throw new Error('execCommand crashed');
      },
      activeElement: { focus: previousFocus, isConnected: true },
    });

    vi.stubGlobal('navigator', {});
    vi.stubGlobal('document', mockDocument);

    const result = await copyTextToClipboard('ffmpeg -version');

    expect(result.ok).toBe(false);
    expect(result.method).toBe('none');
    expect(result.error).toContain('execCommand crashed');
    expect(body.children).toHaveLength(0);
    expect(previousFocus).toHaveBeenCalledTimes(1);
  });

  it('handles unavailable navigator.clipboard by using fallback when available', async () => {
    const { mockDocument, body, getCreatedTextarea } = createMockDom({
      execCommandResult: true,
    });

    vi.stubGlobal('navigator', undefined);
    vi.stubGlobal('document', mockDocument);

    const result = await copyTextToClipboard('ffprobe -v quiet -print_format json "demo.mkv"');

    expect(result).toEqual({ ok: true, method: 'fallback' });
    expect(getCreatedTextarea()?.value).toBe('ffprobe -v quiet -print_format json "demo.mkv"');
    expect(body.children).toHaveLength(0);
  });

  it('returns failure cleanly when both navigator.clipboard and document.execCommand are unavailable', async () => {
    const { mockDocument } = createMockDom({ execCommandUnavailable: true });
    vi.stubGlobal('navigator', undefined);
    vi.stubGlobal('document', mockDocument);

    const result = await copyTextToClipboard('ffmpeg -version');

    expect(result.ok).toBe(false);
    expect(result.method).toBe('none');
    expect(result.error).toBeTruthy();
  });

  it('returns failure without touching clipboard APIs when given empty text', async () => {
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    const result = await copyTextToClipboard('');

    expect(result).toEqual({ ok: false, method: 'none', error: 'Nothing to copy.' });
    expect(writeText).not.toHaveBeenCalled();
  });
});
