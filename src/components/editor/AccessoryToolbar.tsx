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
 * Mobile keyboard Accessory Toolbar:
 * Uses onMouseDown / onPointerDown preventDefault so tapping keys never dismisses the iOS/Android virtual keyboard.
 */
export function AccessoryToolbar({ editorRef }: AccessoryToolbarProps) {
  const keepFocus = (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault();
  };

  return (
    <div
      className="flex items-center gap-1 px-1.5 h-[46px] bg-[#252526] border-t border-b border-[#3E3E42] overflow-x-auto no-scrollbar select-none shrink-0"
      role="toolbar"
      aria-label="Coding accessory toolbar"
    >
      {/* Primary Expand / Tab button */}
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editorRef.current?.expandOrTab()}
        title="Expand Emmet / Snippet or Tab"
        className="flex items-center justify-center gap-1 min-w-[46px] h-[36px] px-2.5 rounded bg-[#007ACC] hover:bg-[#1A8AD4] active:scale-95 text-white font-semibold text-xs shrink-0 transition-transform cursor-pointer"
      >
        <Zap className="w-3.5 h-3.5 fill-current" />
        <span>Tab</span>
      </button>

      <div className="w-px h-5 bg-[#3E3E42] shrink-0 mx-0.5" />

      {/* Cursor navigation arrows */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => editorRef.current?.moveCursor('left')}
          aria-label="Move cursor left"
          className="flex items-center justify-center w-[36px] h-[36px] rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => editorRef.current?.moveCursor('right')}
          aria-label="Move cursor right"
          className="flex items-center justify-center w-[36px] h-[36px] rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => editorRef.current?.moveCursor('up')}
          aria-label="Move cursor up"
          className="flex items-center justify-center w-[36px] h-[36px] rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] shrink-0 cursor-pointer"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => editorRef.current?.moveCursor('down')}
          aria-label="Move cursor down"
          className="flex items-center justify-center w-[36px] h-[36px] rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] shrink-0 cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      <div className="w-px h-5 bg-[#3E3E42] shrink-0 mx-0.5" />

      {/* Quick actions */}
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editorRef.current?.undo()}
        title="Undo"
        aria-label="Undo"
        className="flex items-center justify-center w-[36px] h-[36px] rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] shrink-0 cursor-pointer"
      >
        <Undo2 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editorRef.current?.redo()}
        title="Redo"
        aria-label="Redo"
        className="flex items-center justify-center w-[36px] h-[36px] rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] shrink-0 cursor-pointer"
      >
        <Redo2 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editorRef.current?.pasteFromClipboard()}
        title="Paste"
        aria-label="Paste"
        className="flex items-center justify-center w-[36px] h-[36px] rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] shrink-0 cursor-pointer"
      >
        <ClipboardPaste className="w-4 h-4" />
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editorRef.current?.formatDocument()}
        title="Format code"
        aria-label="Format code"
        className="flex items-center justify-center w-[36px] h-[36px] rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] shrink-0 cursor-pointer"
      >
        <Wand2 className="w-4 h-4" />
      </button>

      <div className="w-px h-5 bg-[#3E3E42] shrink-0 mx-0.5" />

      {/* Frequent coding symbols */}
      {SYMBOLS.map((sym) => (
        <button
          key={sym}
          type="button"
          onMouseDown={keepFocus}
          onClick={() => editorRef.current?.insertText(sym)}
          className="flex items-center justify-center min-w-[36px] h-[36px] px-2 rounded bg-[#2D2D30] hover:bg-[#37373D] active:bg-[#094771] text-[#D4D4D4] font-mono text-[15px] font-medium shrink-0 cursor-pointer"
        >
          {sym}
        </button>
      ))}
    </div>
  );
}
