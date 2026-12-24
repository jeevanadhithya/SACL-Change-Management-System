import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  ChangeChecklistItem,
  Form5ChangeChecklist,
  UserAccount,
} from '../../types/pcms';
import { computeChecklistProgress, createDefaultChecklistItems } from '../../utils/workflow';
import { Select } from '../ui/Select';
import { OptionPickerModal, type PickerModalOption } from '../ui/OptionPickerModal';
import { useSilentFormAutoSave } from '../../utils/useSilentFormAutoSave';

interface ChecklistForManagingAndTrackingChangeProps {
  data: Form5ChangeChecklist;
  currentUser?: UserAccount;
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form5ChangeChecklist) => Promise<void>;
  onSilentSave?: (updated: Form5ChangeChecklist) => Promise<void>;
  onDraftChange?: (draft: Form5ChangeChecklist) => void;
  onPrintOfficial?: () => void;
}

const RESPONSIBILITY_DROPDOWN = [
  '',
  'Foundry QA',
  'Machine Shop QA',
  'Production Lead',
  'Tooling & Fixtures',
  'NPD / Engineering',
  'Planning',
  'Maintenance',
  'Marketing',
  'CFT Leader',
  'N/A',
];

const CHANGE_TRACKING_STAGES: Array<{
  stage: 1 | 2 | 3 | 4;
  code: string;
  title: string;
}> = [
  {
    stage: 1,
    code: 'Stage 01',
    title: 'Drawings, Specifications & Process Documents',
  },
  {
    stage: 2,
    code: 'Stage 02',
    title: 'FMEA, Tooling, Calibration, MSA & Suppliers',
  },
  {
    stage: 3,
    code: 'Stage 03',
    title: 'Special Characteristics, Trials, PAP & Master Lists (a–h)',
  },
  {
    stage: 4,
    code: 'Stage 04',
    title: 'Master Lists (i–k) & Implementation Controls',
  },
];

function ensureAllStageCatalogItems(items: ChangeChecklistItem[] | undefined | null): ChangeChecklistItem[] {
  const safeItems = Array.isArray(items) ? items : [];
  const existingIds = new Set(safeItems.map((item) => item.id));
  const defaults = createDefaultChecklistItems();
  const missing = defaults.filter((d) => !existingIds.has(d.id));
  if (missing.length === 0) return safeItems;
  return [...safeItems, ...missing];
}

function normalizeChecklist(raw: Form5ChangeChecklist): Form5ChangeChecklist {
  return {
    ...raw,
    items: ensureAllStageCatalogItems(raw?.items),
    informedTo: {
      customer: Boolean(raw?.informedTo?.customer),
      marketing: Boolean(raw?.informedTo?.marketing),
      planning: Boolean(raw?.informedTo?.planning),
      production: Boolean(raw?.informedTo?.production),
      qa: Boolean(raw?.informedTo?.qa),
      qc: Boolean(raw?.informedTo?.qc),
    },
    signOffs: Array.isArray(raw?.signOffs) ? raw.signOffs : [],
  };
}

export function ChecklistForManagingAndTrackingChange({
  data,
  saving,
  readOnly = false,
  onSave,
  onSilentSave,
  onDraftChange,
}: ChecklistForManagingAndTrackingChangeProps) {
  const normalizedData = useMemo(() => normalizeChecklist(data), [data]);
  const [form, setForm] = useState<Form5ChangeChecklist>(normalizedData);
  const [activeStageFilter, setActiveStageFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [modalStage, setModalStage] = useState<1 | 2 | 3 | 4 | null>(null);

  useSilentFormAutoSave({
    form,
    externalData: normalizedData,
    readOnly,
    onSyncExternal: setForm,
    onSilentSave,
    onDraftChange,
  });

  const progress = computeChecklistProgress(form.items);

  function updateItem(id: string, patch: Partial<ChangeChecklistItem>) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function removeAddedChange(item: ChangeChecklistItem) {
    if (readOnly) return;
    if (item.id.startsWith('chk-custom-')) {
      setForm((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.id !== item.id),
      }));
    } else {
      updateItem(item.id, { isAffected: 'No' });
    }
  }

  const activeModalStageMeta = modalStage
    ? CHANGE_TRACKING_STAGES.find((s) => s.stage === modalStage) || null
    : null;

  const modalPickerData = useMemo<{
    options: PickerModalOption[];
    selectedIds: string[];
  }>(() => {
    if (!modalStage) return { options: [], selectedIds: [] };
    const stageItems = form.items.filter((i) => i.page === modalStage);
    return {
      options: stageItems.map((item) => ({
        id: item.id,
        label: item.impactArea,
        isCustom: item.id.startsWith('chk-custom-'),
      })),
      selectedIds: stageItems.filter((i) => i.isAffected === 'Yes').map((i) => i.id),
    };
  }, [modalStage, form.items]);

  function handleModalDone(selectedIds: string[], addedCustomLabels: string[]) {
    if (!modalStage || readOnly) {
      setModalStage(null);
      return;
    }
    const stage = modalStage;
    const selectedSet = new Set(selectedIds);

    setForm((prev) => {
      const updatedItems: ChangeChecklistItem[] = [];
      for (const item of prev.items) {
        if (item.page !== stage) {
          updatedItems.push(item);
          continue;
        }
        const isChecked = selectedSet.has(item.id);
        if (item.id.startsWith('chk-custom-')) {
          if (isChecked) updatedItems.push({ ...item, isAffected: 'Yes' });
        } else if (isChecked) {
          updatedItems.push({ ...item, isAffected: 'Yes' });
        } else if (item.isAffected === 'Yes') {
          updatedItems.push({ ...item, isAffected: 'No' });
        } else {
          updatedItems.push(item);
        }
      }

      addedCustomLabels.forEach((label, idx) => {
        const clean = label.trim();
        if (!clean) return;
        updatedItems.push({
          id: `chk-custom-${stage}-${Date.now()}-${idx}`,
          page: stage,
          impactArea: clean,
          isAffected: 'Yes',
          actionComments: '',
          responsibility: '',
          reqdDate: '',
          actualDate: '',
          docNo: '',
          curRev: '',
          remarks: '',
        });
      });

      return { ...prev, items: updatedItems };
    });

    setModalStage(null);
  }

  const visibleStages =
    activeStageFilter === 0
      ? CHANGE_TRACKING_STAGES
      : CHANGE_TRACKING_STAGES.filter((s) => s.stage === activeStageFilter);

  return (
    <div className="space-y-5">
      {/* Unified Header, Product Metadata & Single-Row Stage Filter */}
      <div className="surface-card overflow-visible">
        <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8ECF2]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#606770]">
              <span className="font-mono font-semibold text-[#222222]">QF/07/MRO-03</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{form.productCode}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{form.customerName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-base font-bold text-[#222222]">
                Change Tracking — Checklist for Managing and Tracking Change
              </h3>
              <div className="flex items-center gap-2 text-xs tabular-nums text-[#606770]">
                <span aria-hidden="true" className="text-[#D1D5DB]">|</span>
                <span className="font-medium text-[#222222]">
                  {progress.affectedYes} added
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#156F5C] font-semibold">
                  {progress.completedAffected}/{progress.affectedYes} completed (
                  {progress.affectedPercentComplete}%)
                </span>
              </div>
            </div>
          </div>

          {!readOnly && (
            <button
              type="button"
              disabled={saving}
              onClick={() => onSave(form)}
              className="btn-primary shrink-0 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          )}
        </div>

        <fieldset disabled={readOnly} className="px-6 py-4 border-b border-[#E8ECF2] min-w-0">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="field-label">Product Code</label>
              <input
                type="text"
                readOnly
                value={form.productCode}
                className="field-input font-mono bg-[#F8F9FA]"
              />
            </div>
            <div>
              <label className="field-label">Product Description</label>
              <input
                type="text"
                readOnly
                value={form.productDescription}
                className="field-input bg-[#F8F9FA]"
              />
            </div>
            <div>
              <label className="field-label">Customer Name</label>
              <input
                type="text"
                readOnly
                value={form.customerName}
                className="field-input bg-[#F8F9FA]"
              />
            </div>
            <div>
              <label className="field-label">Customer Part No.</label>
              <input
                type="text"
                value={form.customerPartNo}
                onChange={(e) => setForm({ ...form, customerPartNo: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">Change Type</label>
              <Select
                disabled={readOnly}
                value={form.changeCategoryType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    changeCategoryType: e.target.value as Form5ChangeChecklist['changeCategoryType'],
                  })
                }
                className="field-input"
              >
                <option value="Prod. Change">Prod. Change</option>
                <option value="Desg. Change">Desg. Change</option>
                <option value="Proc. Change">Proc. Change</option>
                <option value="Proc. & Prod. Change">Proc. &amp; Prod. Change</option>
              </Select>
            </div>
          </div>
        </fieldset>

        {/* Full-Width Single-Line Stage Filter Tabs */}
        <div className="px-5 py-2 bg-[#FAFBFD] rounded-b-[10px] flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveStageFilter(0)}
            className={`h-8 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              activeStageFilter === 0
                ? 'bg-[#171717] text-white'
                : 'text-[#606770] hover:text-[#222222] hover:bg-white'
            }`}
          >
            All ({progress.affectedYes})
          </button>
          {CHANGE_TRACKING_STAGES.map((st) => {
            const count = form.items.filter(
              (i) => i.page === st.stage && i.isAffected === 'Yes',
            ).length;
            return (
              <button
                key={st.stage}
                type="button"
                onClick={() => setActiveStageFilter(st.stage)}
                className={`h-8 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeStageFilter === st.stage
                    ? 'bg-[#F28C00] text-white'
                    : 'text-[#606770] hover:text-[#222222] hover:bg-white'
                }`}
              >
                Stage {st.stage} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <fieldset disabled={readOnly} className="space-y-5 min-w-0">

        {/* 4 Stage Sections — Popup Picker + Minimalist Active Table */}
        <div className="space-y-5">
          {visibleStages.map((stageMeta) => {
            const stageAllItems = form.items.filter((i) => i.page === stageMeta.stage);
            const stageAddedItems = stageAllItems.filter((i) => i.isAffected === 'Yes');

            return (
              <section key={stageMeta.stage} className="surface-card overflow-hidden">
                {/* Clean Stage Header */}
                <div className="px-6 py-4 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs font-bold text-[#222222]">
                      {stageMeta.code}
                    </span>
                    <span className="text-[#D1D5DB]">/</span>
                    <h4 className="text-sm font-bold text-[#222222]">{stageMeta.title}</h4>
                    <span className="text-xs font-medium text-[#606770] tabular-nums">
                      ({stageAddedItems.length} of {stageAllItems.length} selected)
                    </span>
                  </div>

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setModalStage(stageMeta.stage)}
                      className="btn-secondary h-8 px-3 text-xs border-[#F28C00]/50 text-[#D97706] hover:border-[#F28C00] hover:bg-[#FFF7ED] shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Change</span>
                    </button>
                  )}
                </div>

                {/* Active Table — Only Selected Changes (Minimalist Row-1-Only Example Hints) */}
                {stageAddedItems.length === 0 ? (
                  <div className="px-6 py-4 text-xs text-[#64748B]">
                    No changes selected for {stageMeta.code}.
                  </div>
                ) : (
                  <div className="overflow-x-auto no-scrollbar">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                          <th className="h-9 px-4 min-w-[220px]">Change Item</th>
                          <th className="h-9 px-3 min-w-[180px]">Action Comments</th>
                          <th className="h-9 px-3 w-40">Responsibility</th>
                          <th className="h-9 px-3 w-32">Reqd. Date</th>
                          <th className="h-9 px-3 w-32">Actual Date</th>
                          <th className="h-9 px-3 w-28">Doc. No.</th>
                          <th className="h-9 px-3 w-24">Cur. Rev.</th>
                          <th className="h-9 px-3 min-w-[130px]">Remarks</th>
                          {!readOnly && <th className="h-9 px-4 w-12 text-right" />}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {stageAddedItems.map((item, idx) => {
                          const isFirstRow = idx === 0;
                          return (
                            <tr key={item.id} className="hover:bg-[#F8F9FA] transition-colors">
                              <td className="py-2.5 px-4 font-semibold text-[#222222]">
                                <input
                                  type="text"
                                  value={item.impactArea}
                                  onChange={(e) =>
                                    updateItem(item.id, { impactArea: e.target.value })
                                  }
                                  className="w-full h-8 bg-transparent focus:outline-none focus:border-b focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={item.actionComments}
                                  onChange={(e) =>
                                    updateItem(item.id, { actionComments: e.target.value })
                                  }
                                  placeholder="e.g. Update drawing rev."
                                  className="w-full h-8 px-2 border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <Select
                                  disabled={readOnly}
                                  value={
                                    RESPONSIBILITY_DROPDOWN.includes(item.responsibility)
                                      ? item.responsibility
                                      : ''
                                  }
                                  placeholder="e.g. Foundry QA"
                                  onChange={(e) =>
                                    updateItem(item.id, { responsibility: e.target.value })
                                  }
                                  className="w-full h-8 px-2.5 text-xs border border-[#D1D5DB] rounded-md bg-white text-[#222222] hover:border-[#98A2B3]"
                                >
                                  {RESPONSIBILITY_DROPDOWN.map((r) => (
                                    <option key={r} value={r}>
                                      {r || 'e.g. Foundry QA'}
                                    </option>
                                  ))}
                                </Select>
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="date"
                                  value={item.reqdDate}
                                  data-empty={!item.reqdDate ? 'true' : 'false'}
                                  onChange={(e) =>
                                    updateItem(item.id, { reqdDate: e.target.value })
                                  }
                                  className={`w-full h-8 px-2 font-mono border border-[#CBD5E1] rounded bg-white focus:outline-none focus:border-[#F28C00] ${
                                    isFirstRow ? '' : 'date-input-minimal'
                                  }`}
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="date"
                                  value={item.actualDate}
                                  data-empty={!item.actualDate ? 'true' : 'false'}
                                  onChange={(e) =>
                                    updateItem(item.id, { actualDate: e.target.value })
                                  }
                                  className={`w-full h-8 px-2 font-mono border border-[#CBD5E1] rounded bg-white focus:outline-none focus:border-[#F28C00] ${
                                    isFirstRow ? '' : 'date-input-minimal'
                                  }`}
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={item.docNo}
                                  onChange={(e) =>
                                    updateItem(item.id, { docNo: e.target.value })
                                  }
                                  placeholder="e.g. DRG-01"
                                  className="w-full h-8 px-2 font-mono border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={item.curRev}
                                  onChange={(e) =>
                                    updateItem(item.id, { curRev: e.target.value })
                                  }
                                  placeholder="e.g. R01"
                                  className="w-full h-8 px-2 font-mono border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={item.remarks}
                                  onChange={(e) =>
                                    updateItem(item.id, { remarks: e.target.value })
                                  }
                                  placeholder="e.g. Remarks"
                                  className="w-full h-8 px-2 border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              {!readOnly && (
                                <td className="py-2.5 px-4 text-right">
                                  <button
                                    type="button"
                                    aria-label={`Remove ${item.impactArea}`}
                                    onClick={() => removeAddedChange(item)}
                                    className="inline-flex items-center justify-center w-7 h-7 rounded text-[#64748B] hover:text-[#B91C1C] hover:bg-red-50 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Implementation Details & Approval Record */}
        <div className="surface-card p-6 space-y-5">
          <h4 className="text-sm font-bold text-[#222222] border-b border-[#E5E7EB] pb-3">
            Implementation Details &amp; Approvals
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="field-label">
                Actual Date of Implementation of Change (By CFT &amp; Planning)
              </label>
              <input
                type="date"
                value={form.actualImplementationDate}
                onChange={(e) =>
                  setForm({ ...form, actualImplementationDate: e.target.value })
                }
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">Any Other Remarks</label>
              <input
                type="text"
                value={form.otherRemarks}
                onChange={(e) => setForm({ ...form, otherRemarks: e.target.value })}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">
                Actions on Stock Produced Prior to Modification (Product changes only)
              </label>
              <textarea
                rows={2}
                value={form.actionsOnStockProduced}
                onChange={(e) =>
                  setForm({ ...form, actionsOnStockProduced: e.target.value })
                }
                className="field-textarea"
              />
            </div>
            <div>
              <label className="field-label">
                Actions on Toolings Prior to Modification (By CFT &amp; Planning)
              </label>
              <textarea
                rows={2}
                value={form.actionsOnToolings}
                onChange={(e) => setForm({ ...form, actionsOnToolings: e.target.value })}
                className="field-textarea"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center gap-6">
            <span className="text-xs font-semibold text-[#222222]">Informed To:</span>
            {(
              [
                ['customer', 'Customer'],
                ['marketing', 'Marketing'],
                ['planning', 'Planning'],
                ['production', 'Production'],
                ['qa', 'QA'],
                ['qc', 'QC'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#222222] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.informedTo[key]}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      informedTo: { ...form.informedTo, [key]: e.target.checked },
                    })
                  }
                  className="accent-[#F28C00] w-4 h-4"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          {/* Core Team Approval Records (Name & Date) */}
          <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
            <h5 className="text-xs font-semibold text-[#606770] uppercase tracking-wider">
              Core Team Approvals
            </h5>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {form.signOffs.map((s, idx) => {
                const isApproved = Boolean(s.name || s.sign);
                return (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-md border space-y-1 ${
                      isApproved
                        ? 'bg-[#F0FDF9] border-[#156F5C]/30'
                        : 'bg-[#F8F9FA] border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#222222]">Approver {idx + 1}</span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          isApproved ? 'text-[#156F5C]' : 'text-[#64748B]'
                        }`}
                      >
                        {isApproved ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5" /> Pending
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#222222]">
                      {isApproved
                        ? s.name && s.sign && s.name !== s.sign
                          ? `${s.name} · ${s.sign}`
                          : s.name || s.sign
                        : 'Pending'}
                    </p>
                    {s.title && <p className="text-[11px] text-[#606770]">{s.title}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </fieldset>

      {/* Stage Change Item Selection Popup */}
      <OptionPickerModal
        open={Boolean(activeModalStageMeta && !readOnly)}
        code={activeModalStageMeta?.code || ''}
        title={activeModalStageMeta?.title || ''}
        subtitle="Select the affected change items for this stage, then click Done."
        options={modalPickerData.options}
        selectedIds={modalPickerData.selectedIds}
        customPlaceholder={
          activeModalStageMeta
            ? `Add custom change item under ${activeModalStageMeta.code}...`
            : ''
        }
        onClose={() => setModalStage(null)}
        onDone={handleModalDone}
      />
    </div>
  );
}
