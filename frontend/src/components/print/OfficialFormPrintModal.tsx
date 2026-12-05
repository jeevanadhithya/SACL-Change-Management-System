import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Lock, Printer, X } from 'lucide-react';
import type { ChangeRequestRecord } from '../../types/pcms';
import {
  OfficialFormRenderer,
  type PrintFormSelection,
} from './OfficialFormsPrintTemplates';

interface OfficialFormPrintModalProps {
  record: ChangeRequestRecord;
  initialForm?: PrintFormSelection;
  isBlankTemplate?: boolean;
  onClose: () => void;
}

const FORM_OPTIONS: Array<{ key: PrintFormSelection; label: string; code: string }> = [
  { key: 'complete', label: 'All 7 Forms', code: 'ALL' },
  { key: 'form1', label: '01 PCRF', code: 'QF/07/MRO-15' },
  { key: 'form5', label: '02 Change Tracking', code: 'QF/07/MRO-03' },
  { key: 'form2', label: '03 Feasibility', code: 'QF/07/MRO-02' },
  { key: 'form3', label: '04 Risk Analysis', code: 'QF/07/MKT-14' },
  { key: 'form4', label: '05 Timing Plan', code: 'QF/07/MKT-08' },
  { key: 'form6', label: '06 PTR Form', code: 'QF/07/MRO-16' },
  { key: 'form7', label: '07 PPAP Report', code: 'QF/07/MRO-05' },
];

export function OfficialFormPrintModal({
  record,
  initialForm = 'complete',
  isBlankTemplate = false,
  onClose,
}: OfficialFormPrintModalProps) {
  const isCompleted = record.overallStatus === 'Closed';
  const canPrint = isBlankTemplate || isCompleted;
  const [activeForm, setActiveForm] = useState<PrintFormSelection>(initialForm);
  const isLandscape = activeForm === 'form4' || activeForm === 'form5';
  const isWide = isLandscape || activeForm === 'complete';
  const selectedOpt = FORM_OPTIONS.find((o) => o.key === activeForm);

  useEffect(() => {
    document.body.dataset.printingOfficialForm = activeForm;
    return () => {
      delete document.body.dataset.printingOfficialForm;
    };
  }, [activeForm]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isBlankTemplate
          ? 'Blank Official Form Template Preview'
          : isCompleted
            ? 'Complete Change Process Report Print View'
            : 'Print Format Verification Preview'
      }
      className="fixed inset-0 z-50 bg-[#121417]/90 backdrop-blur-xs flex flex-col overflow-y-auto no-scrollbar official-print-portal"
    >
      <style>{`
        @media print {
          @page {
            size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
            margin: ${isLandscape ? '6mm' : '7mm'};
          }
        }
      `}</style>

      {/* Toolbar (hidden during print) */}
      <div className="bg-[#121417] text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20 no-print border-b border-white/10">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F28C00]">
            {canPrint && !isBlankTemplate ? (
              <Printer className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span>
              {isBlankTemplate
                ? `Blank Form Preview · ${selectedOpt?.code || 'OFFICIAL TEMPLATE'}`
                : isCompleted
                  ? `Complete Change Process Report · ${record.pcrfNo}`
                  : `Format Verification Preview · ${record.pcrfNo}`}
            </span>
          </span>
          <div className="flex flex-wrap gap-1">
            {FORM_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setActiveForm(opt.key)}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
                  activeForm === opt.key
                    ? 'bg-[#F28C00] text-white'
                    : 'bg-[#242424] text-neutral-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {canPrint ? (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#F28C00] hover:bg-[#D97700] text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>
                {isBlankTemplate
                  ? activeForm === 'complete'
                    ? 'Print All Blank Templates'
                    : 'Print Blank Form'
                  : activeForm === 'complete'
                    ? 'Print Complete Change Process Report'
                    : 'Print Selected Form'}
              </span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#242424] border border-white/10 text-neutral-200 text-xs font-medium">
              <Lock className="w-3.5 h-3.5 text-[#F28C00]" />
              <span>Format Verification Only · Printing unlocks when process is Closed</span>
            </span>
          )}
          <button
            type="button"
            aria-label="Close print preview"
            onClick={onClose}
            className="p-2 rounded-md bg-[#242424] hover:bg-white/15 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Paper Sheet Container */}
      <div className="flex-1 w-full max-w-full p-3 sm:p-8 overflow-x-auto no-scrollbar official-print-stage">
        <div
          className={`bg-white mx-auto shadow-2xl p-6 official-print-paper ${
            isWide
              ? 'w-fit min-w-[960px] max-w-[1160px]'
              : 'w-full min-w-[760px] max-w-[880px]'
          }`}
        >
          <OfficialFormRenderer
            record={record}
            formKey={activeForm}
            isBlankTemplate={isBlankTemplate}
          />
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
