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
    <div className="flex flex-col h-full bg-[#0F1115] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-2.5 h-[48px] bg-[#14171D] border-b border-white/[0.07] shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to changes"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#232834] text-[#E6E8EE] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-mono font-medium text-[#E6E8EE] truncate">
              {file.path}
            </div>
            <div className="text-[11px] font-mono tabular-nums flex items-center gap-2">
              <span className="text-[#6FD094]">+{addedCount}</span>
              <span className="text-[#F07C7C]">−{removedCount}</span>
              <span className="text-[#8B92A5] capitalize">{file.status}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onRevertFile(file)}
          title="Discard changes to this file"
          className="flex items-center gap-1.5 min-h-[34px] px-2.5 rounded bg-[#1C2029] hover:bg-[#232834] border border-white/[0.07] text-xs font-medium text-[#F07C7C] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Revert</span>
        </button>
      </div>

      {/* Unified diff table */}
      <div className="flex-1 overflow-auto font-mono text-xs leading-[1.6]">
        {rows.length === 0 ? (
          <div className="p-8 text-center text-[#8B92A5]">No line differences detected.</div>
        ) : (
          <div className="min-w-max">
            {rows.map((row, idx) => (
              <div
                key={idx}
                className={`flex items-stretch ${
                  row.type === 'added'
                    ? 'bg-[#6FD094]/12 text-[#B8F0CB]'
                    : row.type === 'removed'
                    ? 'bg-[#F07C7C]/12 text-[#F7BABA]'
                    : 'text-[#B4BAC9]'
                }`}
              >
                <span className="w-10 px-1.5 text-right text-[#8B92A5] select-none shrink-0 tabular-nums border-r border-white/[0.05]">
                  {row.oldLine ?? ''}
                </span>
                <span className="w-10 px-1.5 text-right text-[#8B92A5] select-none shrink-0 tabular-nums border-r border-white/[0.05]">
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
