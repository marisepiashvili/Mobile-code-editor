import { useMemo } from 'react';
import { diffLines } from 'diff';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import type { FileRecord } from '../../types/ide';

interface DiffViewerProps {
  file: FileRecord;
  onClose: () => void;
  onRevertFile: (file: FileRecord) => void;
}

interface DiffRow {
  type: 'context' | 'added' | 'removed';
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

export function DiffViewer({ file, onClose, onRevertFile }: DiffViewerProps) {
  const { rows, addedCount, removedCount } = useMemo(() => {
    const oldText = file.status === 'added' ? '' : file.originalContent;
    const newText = file.status === 'deleted' ? '' : file.content;
    const parts = diffLines(oldText, newText);
    const result: DiffRow[] = [];
    let oldNum = 1;
    let newNum = 1;
    let added = 0;
    let removed = 0;

    for (const part of parts) {
      const lines = part.value.split('\n');
      if (lines[lines.length - 1] === '') lines.pop();

      for (const line of lines) {
        if (part.added) {
          result.push({ type: 'added', oldLine: null, newLine: newNum++, text: line });
          added += 1;
        } else if (part.removed) {
          result.push({ type: 'removed', oldLine: oldNum++, newLine: null, text: line });
          removed += 1;
        } else {
          result.push({ type: 'context', oldLine: oldNum++, newLine: newNum++, text: line });
        }
      }
    }

    return { rows: result, addedCount: added, removedCount: removed };
  }, [file]);

  return (
    <div className="flex flex-col h-full bg-[#1E1E1E] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-2.5 h-[48px] bg-[#252526] border-b border-[#3E3E42] shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to changes"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#D4D4D4] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-mono font-medium text-[#D4D4D4] truncate">
              {file.path}
            </div>
            <div className="text-[11px] font-mono tabular-nums flex items-center gap-2">
              <span className="text-[#73C991]">+{addedCount}</span>
              <span className="text-[#F48771]">−{removedCount}</span>
              <span className="text-[#858585] capitalize">{file.status}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onRevertFile(file)}
          title="Discard changes to this file"
          className="flex items-center gap-1.5 min-h-[34px] px-2.5 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-xs font-medium text-[#F48771] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Revert</span>
        </button>
      </div>

      {/* Unified diff table */}
      <div className="flex-1 overflow-auto font-mono text-xs leading-[1.6]">
        {rows.length === 0 ? (
          <div className="p-8 text-center text-[#858585]">No line differences detected.</div>
        ) : (
          <div className="min-w-max">
            {rows.map((row, idx) => (
              <div
                key={idx}
                className={`flex items-stretch ${
                  row.type === 'added'
                    ? 'bg-[#234828]/55 text-[#B5E8BC]'
                    : row.type === 'removed'
                    ? 'bg-[#4E2323]/60 text-[#F8B4A8]'
                    : 'text-[#CCCCCC]'
                }`}
              >
                <span className="w-10 px-1.5 text-right text-[#858585] select-none shrink-0 tabular-nums border-r border-[#2D2D30]">
                  {row.oldLine ?? ''}
                </span>
                <span className="w-10 px-1.5 text-right text-[#858585] select-none shrink-0 tabular-nums border-r border-[#2D2D30]">
                  {row.newLine ?? ''}
                </span>
                <span className="w-5 text-center select-none shrink-0 font-semibold">
                  {row.type === 'added' ? '+' : row.type === 'removed' ? '−' : ' '}
                </span>
                <span className="pr-4 whitespace-pre">{row.text || ' '}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
