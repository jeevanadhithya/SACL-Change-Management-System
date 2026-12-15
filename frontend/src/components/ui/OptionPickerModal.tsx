import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, X } from 'lucide-react';

export interface PickerModalOption {
  id: string;
  label: string;
  isCustom?: boolean;
}

interface OptionPickerModalProps {
  open: boolean;
  code: string;
  title: string;
  subtitle?: string;
  options: PickerModalOption[];
  selectedIds: string[];
  customPlaceholder: string;
  onClose: () => void;
  onDone: (selectedIds: string[], addedCustomLabels: string[]) => void;
}

export function OptionPickerModal({
  open,
  code,
  title,
  subtitle = 'Select the applicable items to include, then click Done.',
  options,
  selectedIds,
  customPlaceholder,
  onClose,
  onDone,
}: OptionPickerModalProps) {
  const [draftSelected, setDraftSelected] = useState<Set<string>>(() => new Set(selectedIds));
  const [draftCustomItems, setDraftCustomItems] = useState<Array<{ id: string; label: string }>>([]);
  const [customInput, setCustomInput] = useState('');

  useEffect(() => {
    if (open) {
      setDraftSelected(new Set(selectedIds));
      setDraftCustomItems([]);
      setCustomInput('');
    }
  }, [open, selectedIds]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const toggleId = (id: string) => {
    setDraftSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddCustom = () => {
    const clean = customInput.trim();
    if (!clean) return;
    const existingOpt = options.find(
      (opt) => opt.label.trim().toLowerCase() === clean.toLowerCase(),
    );
    if (existingOpt) {
      setDraftSelected((prev) => new Set(prev).add(existingOpt.id));
      setCustomInput('');
      return;
    }
    const existingCustom = draftCustomItems.find(
      (c) => c.label.trim().toLowerCase() === clean.toLowerCase(),
    );
    if (existingCustom) {
      setDraftSelected((prev) => new Set(prev).add(existingCustom.id));
      setCustomInput('');
      return;
    }
    const tempId = `draft-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDraftCustomItems((prev) => [...prev, { id: tempId, label: clean }]);
    setDraftSelected((prev) => new Set(prev).add(tempId));
    setCustomInput('');
  };

  const handleConfirm = () => {
    const keptExistingIds = options
      .filter((opt) => draftSelected.has(opt.id))
      .map((opt) => opt.id);
    const keptCustomLabels = draftCustomItems
      .filter((item) => draftSelected.has(item.id))
      .map((item) => item.label);
    onDone(keptExistingIds, keptCustomLabels);
  };

  const allDisplayOptions: PickerModalOption[] = [
    ...options,
    ...draftCustomItems.map((item) => ({ id: item.id, label: item.label, isCustom: true })),
  ];
  const selectedCount = allDisplayOptions.filter((opt) => draftSelected.has(opt.id)).length;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="option-picker-modal-title"
      className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-[#121417]/45 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white rounded-xl border border-[#D4D8E0] shadow-[0_24px_48px_-12px_rgba(16,24,40,0.22)] flex flex-col max-h-[82vh] overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EE] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#D97700]">{code}</span>
              <span className="text-[#CBD5E1]">/</span>
              <h3
                id="option-picker-modal-title"
                className="text-sm font-bold text-[#111318] truncate"
              >
                {title}
              </h3>
            </div>
            <p className="text-xs text-[#5C6470] mt-1">{subtitle}</p>
          </div>
          <button
            type="button"
            aria-label="Close popup"
            onClick={onClose}
            className="w-8 h-8 rounded-md flex items-center justify-center text-[#667085] hover:text-[#111318] hover:bg-[#EAECF0] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Options Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {allDisplayOptions.map((opt) => {
              const isChecked = draftSelected.has(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleId(opt.id)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                    isChecked
                      ? 'bg-[#FFF6EB] border-[#F28C00] text-[#111318] font-semibold'
                      : 'bg-white border-[#E2E6EE] text-[#334155] font-medium hover:border-[#98A2B3] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                      isChecked
                        ? 'bg-[#F28C00] border-[#F28C00] text-white'
                        : 'bg-white border-[#CBD5E1]'
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3 stroke-[2.75]" />}
                  </span>
                  <span className="leading-4 break-words">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Add Custom Option */}
          <div className="pt-4 border-t border-[#E2E6EE] space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
              Add Custom Option
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustom();
                  }
                }}
                placeholder={customPlaceholder}
                className="field-input flex-1"
              />
              <button
                type="button"
                onClick={handleAddCustom}
                disabled={!customInput.trim()}
                className="btn-secondary shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#F8FAFC] border-t border-[#E2E6EE] flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#526075] tabular-nums">
            {selectedCount} of {allDisplayOptions.length} selected
          </span>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={onClose} className="btn-secondary h-9 px-4 text-xs">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="btn-primary h-9 px-5 text-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
