import {
  Zap,
  Undo2,
  Redo2,
  ClipboardPaste,
  Wand2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import type { CodeEditorHandle } from './CodeEditor';

interface AccessoryToolbarProps {
  editorRef: React.RefObject<CodeEditorHandle | null>;
}

const SYMBOLS = [
  '<', '>', '/', '{', '}', '(', ')', '[', ']', '=', '"', "'", '`',
  ';', ':', '!', '&', '|', '=>', '$', '.', ',', '_', '-', '*', '#',
];

/**
 * Zed / Linear inspired mobile keyboard Accessory Toolbar:
 * Uses onMouseDown preventDefault so tapping keys never dismisses the virtual keyboard.
 */
export function AccessoryToolbar({ editorRef }: AccessoryToolbarProps) {
  const keepFocus = (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault();
  };

  return (
    <div
      className="flex items-center gap-1.5 px-2 h-[50px] bg-[#14171D]/95 backdrop-blur-md border-t border-white/[0.07] overflow-x-auto no-scrollbar select-none shrink-0"
      role="toolbar"
      aria-label="Coding accessory toolbar"
    >
      {/* Primary Expand / Tab keycap */}
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editorRef.current?.expandOrTab()}
        title="Expand Emmet / Snippet or Tab"
        className="flex items-center justify-center gap-1 min-w-[50px] h-[36px] px-3 rounded-lg bg-[#5B9CF6] hover:bg-[#74AEFF] active:scale-[0.97] text-[#0B0E14] font-semibold text-xs shrink-0 transition-all cursor-pointer"
      >
        <Zap className="w-3.5 h-3.5 fill-current" />
        <span>Tab</span>
      </button>

      <div className="w-px h-5 bg-white/[0.08] shrink-0 mx-0.5" />

      {/* Cursor navigation arrows */}
      <div className="flex items-center gap-1 shrink-0">
        {[
          { dir: 'left' as const, icon: ChevronLeft, label: 'Move cursor left' },
          { dir: 'right' as const, icon: ChevronRight, label: 'Move cursor right' },
          { dir: 'up' as const, icon: ChevronUp, label: 'Move cursor up' },
          { dir: 'down' as const, icon: ChevronDown, label: 'Move cursor down' },
        ].map(({ dir, icon: Icon, label }) => (
          <button
            key={dir}
            type="button"
            onMouseDown={keepFocus}
            onClick={() => editorRef.current?.moveCursor(dir)}
            aria-label={label}
            className="flex items-center justify-center w-[36px] h-[36px] rounded-lg bg-[#1C2029] hover:bg-[#232834] active:bg-[#5B9CF6]/25 text-[#DCE0E8] shrink-0 transition-colors cursor-pointer"
          >
            <Icon className="w-4 h-4" />
          </button>
        ))}
      </div>

      <div className="w-px h-5 bg-white/[0.08] shrink-0 mx-0.5" />

      {/* Quick actions */}
      {[
        { onClick: () => editorRef.current?.undo(), icon: Undo2, label: 'Undo' },
        { onClick: () => editorRef.current?.redo(), icon: Redo2, label: 'Redo' },
        { onClick: () => editorRef.current?.pasteFromClipboard(), icon: ClipboardPaste, label: 'Paste' },
        { onClick: () => editorRef.current?.formatDocument(), icon: Wand2, label: 'Format code' },
      ].map(({ onClick, icon: Icon, label }) => (
        <button
          key={label}
          type="button"
          onMouseDown={keepFocus}
          onClick={onClick}
          title={label}
          aria-label={label}
          className="flex items-center justify-center w-[36px] h-[36px] rounded-lg bg-[#1C2029] hover:bg-[#232834] active:bg-[#5B9CF6]/25 text-[#B4BAC9] hover:text-[#E6E8EE] shrink-0 transition-colors cursor-pointer"
        >
          <Icon className="w-4 h-4" />
        </button>
      ))}

      <div className="w-px h-5 bg-white/[0.08] shrink-0 mx-0.5" />

      {/* Frequent coding symbols */}
      {SYMBOLS.map((sym) => (
        <button
          key={sym}
          type="button"
          onMouseDown={keepFocus}
          onClick={() => editorRef.current?.insertText(sym)}
          className="flex items-center justify-center min-w-[36px] h-[36px] px-2 rounded-lg bg-[#1C2029] hover:bg-[#232834] active:bg-[#5B9CF6]/25 active:scale-[0.97] text-[#E6E8EE] font-mono text-[14px] font-medium shrink-0 transition-all cursor-pointer"
        >
          {sym}
        </button>
      ))}
    </div>
  );
}
