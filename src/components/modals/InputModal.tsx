import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface InputModalProps {
  open: boolean;
  title: string;
  description?: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  mode: 'input' | 'confirm';
  onConfirm: (value: string) => void;
  onClose: () => void;
}

export function InputModal({
  open,
  title,
  description,
  placeholder,
  initialValue = '',
  confirmLabel = 'Confirm',
  confirmVariant = 'primary',
  mode,
  onConfirm,
  onClose,
}: InputModalProps) {
  const [val, setVal] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setVal(initialValue);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open, initialValue]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'input' && !val.trim()) return;
    onConfirm(val.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-lg bg-[#252526] border border-[#3E3E42] p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-semibold text-[#D4D4D4]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#858585] hover:text-[#D4D4D4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {description && (
          <p className="text-sm text-[#858585] mb-4 leading-relaxed">{description}</p>
        )}

        {mode === 'input' && (
          <input
            ref={inputRef}
            type="text"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder={placeholder}
            className="w-full min-h-[44px] px-3 rounded bg-[#3C3C3C] border border-[#3E3E42] focus:border-[#007ACC] text-sm text-[#D4D4D4] placeholder-[#858585] outline-none font-mono mb-4"
          />
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-sm font-medium text-[#D4D4D4] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mode === 'input' && !val.trim()}
            className={`min-h-[44px] px-4 rounded text-sm font-medium text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              confirmVariant === 'danger'
                ? 'bg-[#C72E2E] hover:bg-[#D93838]'
                : 'bg-[#007ACC] hover:bg-[#1A8AD4]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
