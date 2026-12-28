import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  dropCursor,
  highlightSpecialChars,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  undo,
  redo,
  indentMore,
  indentLess,
  cursorCharLeft,
  cursorCharRight,
  cursorLineUp,
  cursorLineDown,
} from '@codemirror/commands';
import {
  indentOnInput,
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentUnit,
} from '@codemirror/language';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches, openSearchPanel, search } from '@codemirror/search';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { python } from '@codemirror/lang-python';
import { markdown } from '@codemirror/lang-markdown';
import { vscodeDarkPlus } from './vscodeTheme';
import { linkedTagEditing } from './linkedTagEditing';
import {
  createSnippetCompletionSource,
  detectLanguage,
  formatCode,
  tryExpandAbbreviation,
  type SupportedLang,
} from '../../services/emmetAndSnippets';

export interface CodeEditorHandle {
  expandOrTab: () => void;
  insertText: (text: string) => void;
  moveCursor: (dir: 'left' | 'right' | 'up' | 'down') => void;
  undo: () => void;
  redo: () => void;
  openSearch: () => void;
  formatDocument: () => void;
  pasteFromClipboard: () => Promise<void>;
  focus: () => void;
}

interface CodeEditorProps {
  fileId: string;
  path: string;
  value: string;
  tabSize: 2 | 4;
  fontSize: number;
  wordWrap: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  onCursorChange?: (line: number, col: number) => void;
  onFocusChange?: (focused: boolean) => void;
  onFormatted?: () => void;
  onError?: (msg: string) => void;
}

function getLanguageExtension(lang: SupportedLang) {
  switch (lang) {
    case 'html':
      return html({ autoCloseTags: true, matchClosingTags: true });
    case 'css':
      return css();
    case 'javascript':
      return javascript({ jsx: false, typescript: false });
    case 'jsx':
      return javascript({ jsx: true, typescript: false });
    case 'typescript':
      return javascript({ jsx: false, typescript: true });
    case 'tsx':
      return javascript({ jsx: true, typescript: true });
    case 'json':
      return json();
    case 'python':
      return python();
    case 'markdown':
      return markdown();
    default:
      return [];
  }
}

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(
  function CodeEditor(
    {
      fileId,
      path,
      value,
      tabSize,
      fontSize,
      wordWrap,
      onChange,
      onSave,
      onCursorChange,
      onFocusChange,
      onFormatted,
      onError,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const wrapCompartment = useRef(new Compartment());
    const langCompartment = useRef(new Compartment());
    const tabCompartment = useRef(new Compartment());
    const fontCompartment = useRef(new Compartment());
    const latestCallbacks = useRef({
      onChange,
      onSave,
      onCursorChange,
      onFocusChange,
      onFormatted,
      onError,
      path,
      tabSize,
    });

    latestCallbacks.current = {
      onChange,
      onSave,
      onCursorChange,
      onFocusChange,
      onFormatted,
      onError,
      path,
      tabSize,
    };

    const runExpandOrTab = (view: EditorView): boolean => {
      const sel = view.state.selection.main;
      if (!sel.empty) {
        return indentMore(view);
      }
      const line = view.state.doc.lineAt(sel.head);
      const lang = detectLanguage(latestCallbacks.current.path);
      const expanded = tryExpandAbbreviation(
        view.state.doc.toString(),
        line.from,
        line.text,
        sel.head,
        lang,
        latestCallbacks.current.tabSize
      );
      if (expanded) {
        view.dispatch({
          changes: { from: expanded.from, to: expanded.to, insert: expanded.text },
          selection: { anchor: expanded.from + expanded.cursorOffset },
          scrollIntoView: true,
        });
        return true;
      }
      const spaces = ' '.repeat(latestCallbacks.current.tabSize);
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: spaces },
        selection: { anchor: sel.from + spaces.length },
        scrollIntoView: true,
      });
      return true;
    };

    const insertSmartSymbol = (view: EditorView, text: string) => {
      const sel = view.state.selection.main;
      const pairs: Record<string, string> = {
        '(': '()',
        '{': '{}',
        '[': '[]',
        '"': '""',
        "'": "''",
        '`': '``',
      };
      if (sel.empty && pairs[text]) {
        const pair = pairs[text];
        view.dispatch({
          changes: { from: sel.from, to: sel.to, insert: pair },
          selection: { anchor: sel.from + 1 },
          scrollIntoView: true,
        });
      } else if (!sel.empty && pairs[text]) {
        const selected = view.state.sliceDoc(sel.from, sel.to);
        const pair = pairs[text];
        view.dispatch({
          changes: { from: sel.from, to: sel.to, insert: pair[0] + selected + pair[1] },
          selection: { anchor: sel.from + 1, head: sel.to + 1 },
          scrollIntoView: true,
        });
      } else {
        view.dispatch({
          changes: { from: sel.from, to: sel.to, insert: text },
          selection: { anchor: sel.from + text.length },
          scrollIntoView: true,
        });
      }
      view.focus();
    };

    useImperativeHandle(ref, () => ({
      expandOrTab: () => {
        if (!viewRef.current) return;
        runExpandOrTab(viewRef.current);
        viewRef.current.focus();
      },
      insertText: (text: string) => {
        if (!viewRef.current) return;
        insertSmartSymbol(viewRef.current, text);
      },
      moveCursor: (dir) => {
        const view = viewRef.current;
        if (!view) return;
        if (dir === 'left') cursorCharLeft(view);
        else if (dir === 'right') cursorCharRight(view);
        else if (dir === 'up') cursorLineUp(view);
        else if (dir === 'down') cursorLineDown(view);
        view.focus();
      },
      undo: () => {
        if (!viewRef.current) return;
        undo(viewRef.current);
        viewRef.current.focus();
      },
      redo: () => {
        if (!viewRef.current) return;
        redo(viewRef.current);
        viewRef.current.focus();
      },
      openSearch: () => {
        if (!viewRef.current) return;
        openSearchPanel(viewRef.current);
      },
      formatDocument: () => {
        const view = viewRef.current;
        if (!view) return;
        const lang = detectLanguage(latestCallbacks.current.path);
        const current = view.state.doc.toString();
        const formatted = formatCode(current, lang, latestCallbacks.current.tabSize);
        if (formatted !== current) {
          const anchor = Math.min(view.state.selection.main.head, formatted.length);
          view.dispatch({
            changes: { from: 0, to: current.length, insert: formatted },
            selection: { anchor },
          });
        }
        latestCallbacks.current.onFormatted?.();
        view.focus();
      },
      pasteFromClipboard: async () => {
        const view = viewRef.current;
        if (!view) return;
        try {
          const clipText = await navigator.clipboard.readText();
          if (clipText) {
            const sel = view.state.selection.main;
            view.dispatch({
              changes: { from: sel.from, to: sel.to, insert: clipText },
              selection: { anchor: sel.from + clipText.length },
              scrollIntoView: true,
            });
          }
          view.focus();
        } catch {
          latestCallbacks.current.onError?.('Clipboard access blocked. Long-press inside editor to paste.');
        }
      },
      focus: () => {
        viewRef.current?.focus();
      },
    }));

    // Mount / recreate EditorState only when fileId changes
    useEffect(() => {
      if (!containerRef.current) return;
      const lang = detectLanguage(path);
      const isMarkup = lang === 'html' || lang === 'jsx' || lang === 'tsx';

      const customKeymap = keymap.of([
        {
          key: 'Tab',
          run: (view) => runExpandOrTab(view),
        },
        {
          key: 'Shift-Tab',
          run: indentLess,
        },
        {
          key: 'Mod-s',
          run: () => {
            latestCallbacks.current.onSave();
            return true;
          },
        },
        {
          key: 'Alt-z',
          run: () => {
            // handled in parent via shortcut if needed
            return false;
          },
        },
        {
          key: 'Mod-Shift-f',
          run: (view) => {
            const currentLang = detectLanguage(latestCallbacks.current.path);
            const cur = view.state.doc.toString();
            const fmt = formatCode(cur, currentLang, latestCallbacks.current.tabSize);
            if (fmt !== cur) {
              view.dispatch({ changes: { from: 0, to: cur.length, insert: fmt } });
            }
            latestCallbacks.current.onFormatted?.();
            return true;
          },
        },
      ]);

      const state = EditorState.create({
        doc: value,
        extensions: [
          vscodeDarkPlus,
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          foldGutter(),
          drawSelection(),
          dropCursor(),
          EditorState.allowMultipleSelections.of(true),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          autocompletion({
            activateOnTyping: true,
            maxRenderedOptions: 12,
            override: lang === 'html' || lang === 'css' || lang === 'javascript' || lang === 'typescript' || lang === 'jsx' || lang === 'tsx' || lang === 'python'
              ? [createSnippetCompletionSource(lang)]
              : undefined,
          }),
          highlightActiveLine(),
          highlightSelectionMatches(),
          search({ top: true }),
          customKeymap,
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...searchKeymap,
            ...historyKeymap,
            ...foldKeymap,
            ...completionKeymap,
          ]),
          isMarkup ? linkedTagEditing : [],
          langCompartment.current.of(getLanguageExtension(lang)),
          wrapCompartment.current.of(wordWrap ? EditorView.lineWrapping : []),
          tabCompartment.current.of([
            EditorState.tabSize.of(tabSize),
            indentUnit.of(' '.repeat(tabSize)),
          ]),
          fontCompartment.current.of(
            EditorView.theme({
              '&': { fontSize: `${fontSize}px`, lineHeight: '1.55' },
              '.cm-scroller': { lineHeight: '1.55' },
            })
          ),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              latestCallbacks.current.onChange(update.state.doc.toString());
            }
            if (update.selectionSet || update.docChanged) {
              const head = update.state.selection.main.head;
              const line = update.state.doc.lineAt(head);
              latestCallbacks.current.onCursorChange?.(line.number, head - line.from + 1);
            }
            if (update.focusChanged) {
              latestCallbacks.current.onFocusChange?.(update.view.hasFocus);
            }
          }),
          EditorView.contentAttributes.of({
            autocapitalize: 'off',
            autocorrect: 'off',
            spellcheck: 'false',
            'data-gramm': 'false',
          }),
        ],
      });

      const view = new EditorView({
        state,
        parent: containerRef.current,
      });
      viewRef.current = view;

      const line = state.doc.lineAt(0);
      latestCallbacks.current.onCursorChange?.(line.number, 1);

      return () => {
        view.destroy();
        viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fileId]);

    // Sync external document replacements (e.g. Pull / Revert)
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const current = view.state.doc.toString();
      if (value !== current) {
        view.dispatch({
          changes: { from: 0, to: current.length, insert: value },
        });
      }
    }, [value]);

    // Reconfigure language if renamed
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const lang = detectLanguage(path);
      view.dispatch({
        effects: langCompartment.current.reconfigure(getLanguageExtension(lang)),
      });
    }, [path]);

    // Reconfigure word wrap
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: wrapCompartment.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
      });
    }, [wordWrap]);

    // Reconfigure tab size
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: tabCompartment.current.reconfigure([
          EditorState.tabSize.of(tabSize),
          indentUnit.of(' '.repeat(tabSize)),
        ]),
      });
    }, [tabSize]);

    // Reconfigure font size
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: fontCompartment.current.reconfigure(
          EditorView.theme({
            '&': { fontSize: `${fontSize}px`, lineHeight: '1.55' },
            '.cm-scroller': { lineHeight: '1.55' },
          })
        ),
      });
    }, [fontSize]);

    return (
      <div
        ref={containerRef}
        className="w-full h-full overflow-hidden bg-[#1E1E1E]"
        aria-label={`Code editor for ${path}`}
      />
    );
  }
);
