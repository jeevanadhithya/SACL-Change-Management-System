import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Eye, Printer, X } from 'lucide-react';
import type { ChangeRequestRecord } from '../../types/pcms';
import { downloadOfficialFormDocument } from '../../utils/downloadOfficialForm';
import { notifyError, notifySuccess } from '../../utils/notify';
import { printOfficialSheets } from '../../utils/printOfficialSheets';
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

const FORM_OPTIONS: Array<{
  key: PrintFormSelection;
  label: string;
  code: string;
  orientation: 'portrait' | 'landscape' | 'mixed';
}> = [
  { key: 'complete', label: 'All 7 Forms', code: 'ALL', orientation: 'mixed' },
  { key: 'form1', label: '01 PCRF', code: 'QF/07/MRO-15', orientation: 'portrait' },
  { key: 'form2', label: '02 Feasibility', code: 'QF/07/MRO-02', orientation: 'portrait' },
  { key: 'form3', label: '03 Risk Analysis', code: 'QF/07/MKT-14', orientation: 'portrait' },
  { key: 'form5', label: '04 Change Tracking', code: 'QF/07/MRO-03', orientation: 'landscape' },
  { key: 'form4', label: '05 Timing Plan', code: 'QF/07/MKT-08', orientation: 'landscape' },
  { key: 'form6', label: '06 PTR Form', code: 'QF/07/MRO-16', orientation: 'portrait' },
  { key: 'form7', label: '07 PPAP Report', code: 'QF/07/MRO-05', orientation: 'portrait' },
];

export function OfficialFormPrintModal({
  record,
  initialForm = 'complete',
  isBlankTemplate = false,
  onClose,
}: OfficialFormPrintModalProps) {
  const isCompleted = record.overallStatus === 'Closed';
  const [activeForm, setActiveForm] = useState<PrintFormSelection>(initialForm);
  const [printing, setPrinting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const sheetsContainerRef = useRef<HTMLDivElement | null>(null);

  const formStageKeyMap: Record<Exclude<PrintFormSelection, 'complete'>, string> = {
    form1: 'PCRF',
    form2: 'FEASIBILITY',
    form3: 'RISK_ANALYSIS',
    form5: 'CHANGE_CHECKLIST',
    form4: 'TIMING_PLAN',
    form6: 'PTR',
    form7: 'PPAP',
  };

  const isSelectedFormCompleted =
    activeForm !== 'complete' &&
    Boolean(
      record.workflow?.some(
        (w) => w.key === formStageKeyMap[activeForm] && w.status === 'COMPLETED',
      ),
    );
  const availableOptions = FORM_OPTIONS.filter((opt) => {
    if (isBlankTemplate || isCompleted) return true;
    const key = opt.key;
    if (key === 'complete') return false;
    return Boolean(
      record.workflow?.some(
        (w) => w.key === formStageKeyMap[key] && w.status === 'COMPLETED',
      ),
    );
  });
  const isSingleFormMode = initialForm !== 'complete';
  const canPrint = isBlankTemplate || isCompleted || isSelectedFormCompleted || isSingleFormMode;

  const selectedOpt = FORM_OPTIONS.find((o) => o.key === activeForm);
  const isLandscape = selectedOpt?.orientation === 'landscape';

  useEffect(() => {
    document.body.dataset.printingOfficialForm = activeForm;
    return () => {
      delete document.body.dataset.printingOfficialForm;
    };
  }, [activeForm]);

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function handlePrint() {
    if (!canPrint || printing) return;
    const container = sheetsContainerRef.current;
    if (!container) {
      window.print();
      return;
    }
    setPrinting(true);
    try {
      const titleSuffix = isBlankTemplate
        ? `Blank_${selectedOpt?.label || 'Forms'}`
        : `${record.pcrfNo}_${selectedOpt?.label || 'Report'}`;
      await printOfficialSheets({
        container,
        documentTitle: `Sakthi_Auto_${titleSuffix}`.replace(/\s+/g, '_'),
        defaultOrientation: isLandscape ? 'landscape' : 'portrait',
      });
    } finally {
      setPrinting(false);
    }
  }

  async function handleDownload() {
    if (!canPrint || downloading) return;
    setDownloading(true);
    try {
      await downloadOfficialFormDocument({
        record,
        formKey: activeForm,
        isBlankTemplate,
      });
      notifySuccess('Official form downloaded with dynamic alignment.');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(false);
    }
  }

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isBlankTemplate
          ? 'Blank Official Form Template Preview'
          : isCompleted
            ? 'Complete Change Process Report Print View'
            : 'Official Form Print View'
      }
      className="fixed inset-0 z-50 bg-[#1B1E24]/95 backdrop-blur-xs flex flex-col overflow-y-auto official-print-portal"
    >
      <style>{`
        @media print {
          @page a4-portrait {
            size: A4 portrait;
            margin: 0;
          }
          @page a4-landscape {
            size: A4 landscape;
            margin: 0;
          }
          @page {
            size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
            margin: 0;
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
                : isSingleFormMode
                  ? `${selectedOpt?.label || 'Form'} Print View · ${selectedOpt?.code || ''} · ${record.pcrfNo}`
                  : isCompleted
                    ? `Complete Change Process Report · ${record.pcrfNo}`
                    : `Approved Forms Print View · ${record.pcrfNo}`}
            </span>
          </span>
          {!isSingleFormMode && availableOptions.length > 1 && (
            <div className="flex flex-wrap gap-1">
              {availableOptions.map((opt) => (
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
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap ml-auto">
          {canPrint && (
            <>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#242424] hover:bg-white/15 border border-white/15 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4 text-[#F28C00]" />
                <span>{downloading ? 'Downloading...' : 'Download'}</span>
              </button>
              <button
                type="button"
                disabled={printing}
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#F28C00] hover:bg-[#D97700] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>
                  {printing
                    ? 'Preparing A4 Print...'
                    : isBlankTemplate
                      ? activeForm === 'complete'
                        ? 'Print All Blank Templates'
                        : 'Print Blank Form'
                      : activeForm === 'complete'
                        ? 'Print Complete Change Process Report'
                        : 'Print Selected Form'}
                </span>
              </button>
            </>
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

      {/* True A4 Sheet Stage */}
      <div className="flex-1 w-full max-w-full px-4 py-6 sm:px-8 sm:py-8 overflow-x-auto official-print-stage">
        <div ref={sheetsContainerRef} className="official-print-paper mx-auto">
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
