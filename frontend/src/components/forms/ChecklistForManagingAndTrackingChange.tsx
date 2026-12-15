import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChangeChecklistItem,
  Form5ChangeChecklist,
  UserAccount,
} from '../../types/pcms';
import { computeChecklistProgress, createDefaultChecklistItems } from '../../utils/workflow';
import { Select } from '../ui/Select';

interface ChecklistForManagingAndTrackingChangeProps {
  data: Form5ChangeChecklist;
  currentUser?: UserAccount;
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form5ChangeChecklist) => Promise<void>;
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

function ensureAllStageCatalogItems(items: ChangeChecklistItem[]): ChangeChecklistItem[] {
  const existingIds = new Set(items.map((item) => item.id));
  const defaults = createDefaultChecklistItems();
  const missing = defaults.filter((d) => !existingIds.has(d.id));
  if (missing.length === 0) return items;
  return [...items, ...missing];
}

export function ChecklistForManagingAndTrackingChange({
  data,
  saving,
  readOnly = false,
  onSave,
}: ChecklistForManagingAndTrackingChangeProps) {
  const [form, setForm] = useState<Form5ChangeChecklist>(() => ({
    ...data,
    items: ensureAllStageCatalogItems(data.items),
  }));
  const [activeStageFilter, setActiveStageFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [openPickerStage, setOpenPickerStage] = useState<1 | 2 | 3 | 4 | null>(null);
  const [customDraftByStage, setCustomDraftByStage] = useState<Record<number, string>>({});

  useEffect(() => {
    setForm({
      ...data,
      items: ensureAllStageCatalogItems(data.items),
    });
  }, [data]);

  const progress = computeChecklistProgress(form.items);

  function updateItem(id: string, patch: Partial<ChangeChecklistItem>) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function toggleStageChange(item: ChangeChecklistItem) {
    if (readOnly) return;
    if (item.isAffected === 'Yes') {
      if (item.id.startsWith('chk-custom-')) {
        setForm((prev) => ({
          ...prev,
          items: prev.items.filter((i) => i.id !== item.id),
        }));
      } else {
        updateItem(item.id, { isAffected: 'No' });
      }
    } else {
      updateItem(item.id, { isAffected: 'Yes' });
    }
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

  function addCustomChangeForStage(stage: 1 | 2 | 3 | 4) {
    if (readOnly) return;
    const text = (customDraftByStage[stage] || '').trim();
    if (!text) return;
    const newItem: ChangeChecklistItem = {
      id: `chk-custom-${stage}-${Date.now()}`,
      page: stage,
      impactArea: text,
      isAffected: 'Yes',
      actionComments: '',
      responsibility: '',
      reqdDate: '',
      actualDate: '',
      docNo: '',
      curRev: '',
      remarks: '',
    };
    setForm((prev) => ({ ...prev, items: [...prev.items, newItem] }));
    setCustomDraftByStage((prev) => ({ ...prev, [stage]: '' }));
  }

  const visibleStages =
    activeStageFilter === 0
      ? CHANGE_TRACKING_STAGES
      : CHANGE_TRACKING_STAGES.filter((s) => s.stage === activeStageFilter);

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="surface-card px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-[11px] font-mono font-semibold text-[#526075]">
            QF/07/MRO-03 · {form.productCode}
          </p>
          <h3 className="text-base font-bold text-[#0F172A]">
            Change Tracking — Checklist for Managing and Tracking Change
          </h3>
        </div>
        {!readOnly && (
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(form)}
            className="btn-primary shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        )}
      </div>

      <fieldset disabled={readOnly} className="space-y-5 min-w-0">
        {/* Product Metadata & Stage Filter */}
        <div className="surface-card p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="field-label">Product Code</label>
              <input
                type="text"
                readOnly
                value={form.productCode}
                className="field-input font-mono bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="field-label">Product Description</label>
              <input
                type="text"
                readOnly
                value={form.productDescription}
                className="field-input bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="field-label">Customer Name</label>
              <input
                type="text"
                readOnly
                value={form.customerName}
                className="field-input bg-[#F8FAFC]"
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

          <div className="pt-4 border-t border-[#E2E6EE] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <span className="font-semibold text-[#0F172A]">
                Added Changes: {progress.affectedYes}
              </span>
              <span className="text-[#156F5C] font-semibold">
                Completed: {progress.completedAffected}/{progress.affectedYes} (
                {progress.affectedPercentComplete}%)
              </span>
            </div>

            {/* Clean Stage Filter */}
            <div className="flex flex-wrap items-center gap-1 border border-[#E2E6EE] rounded-md p-1 bg-[#F8FAFC] w-fit">
              <button
                type="button"
                onClick={() => setActiveStageFilter(0)}
                className={`h-7 px-3 rounded text-xs font-semibold cursor-pointer transition-colors ${
                  activeStageFilter === 0
                    ? 'bg-[#121417] text-white'
                    : 'text-[#5C6470] hover:text-[#111318]'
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
                    className={`h-7 px-3 rounded text-xs font-semibold cursor-pointer transition-colors tabular-nums ${
                      activeStageFilter === st.stage
                        ? 'bg-[#F28C00] text-white'
                        : 'text-[#5C6470] hover:text-[#111318]'
                    }`}
                  >
                    Stage {st.stage} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4 Stage Sections — Clean Corporate Headers & Refined Multi-Select Picker */}
        <div className="space-y-5">
          {visibleStages.map((stageMeta) => {
            const stageAllItems = form.items.filter((i) => i.page === stageMeta.stage);
            const stageAddedItems = stageAllItems.filter((i) => i.isAffected === 'Yes');
            const isPickerOpen = openPickerStage === stageMeta.stage && !readOnly;

            return (
              <section key={stageMeta.stage} className="surface-card overflow-hidden">
                {/* Clean Stage Header (Zero Redundant Sub-Descriptions) */}
                <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EE] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs font-bold text-[#111318]">
                      {stageMeta.code}
                    </span>
                    <span className="text-[#D4D8E0]">/</span>
                    <h4 className="text-sm font-bold text-[#111318]">{stageMeta.title}</h4>
                    <span className="text-xs font-medium text-[#5C6470] tabular-nums">
                      ({stageAddedItems.length} of {stageAllItems.length} selected)
                    </span>
                  </div>

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenPickerStage((prev) =>
                          prev === stageMeta.stage ? null : stageMeta.stage,
                        )
                      }
                      className={
                        isPickerOpen
                          ? 'btn-dark h-8 px-3 text-xs shrink-0'
                          : 'btn-secondary h-8 px-3 text-xs border-[#F28C00]/50 text-[#D97700] hover:border-[#F28C00] hover:bg-[#FFF6EB] shrink-0'
                      }
                    >
                      {isPickerOpen ? (
                        <>
                          <X className="w-3.5 h-3.5" />
                          <span>Done</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Change</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Refined Corporate Multi-Select Checklist */}
                {isPickerOpen && (
                  <div className="p-5 bg-white border-b border-[#E2E6EE] space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                      {stageAllItems.map((item) => {
                        const isAdded = item.isAffected === 'Yes';
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleStageChange(item)}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-md border text-left text-xs transition-colors cursor-pointer ${
                              isAdded
                                ? 'bg-[#F0FDF9] border-[#156F5C]/40 text-[#0F172A] font-semibold'
                                : 'bg-white border-[#E2E6EE] text-[#334155] font-medium hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                                isAdded
                                  ? 'bg-[#156F5C] border-[#156F5C] text-white'
                                  : 'bg-white border-[#CBD5E1]'
                              }`}
                            >
                              {isAdded && <Check className="w-3 h-3 stroke-[2.5]" />}
                            </span>
                            <span className="leading-4">{item.impactArea}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Add Custom Change Item */}
                    <div className="pt-3 border-t border-[#E2E6EE] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={customDraftByStage[stageMeta.stage] || ''}
                        onChange={(e) =>
                          setCustomDraftByStage((prev) => ({
                            ...prev,
                            [stageMeta.stage]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomChangeForStage(stageMeta.stage);
                          }
                        }}
                        placeholder={`Add custom change item under ${stageMeta.code}...`}
                        className="field-input flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomChangeForStage(stageMeta.stage)}
                        disabled={!(customDraftByStage[stageMeta.stage] || '').trim()}
                        className="btn-secondary shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Item</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Active Table — Only Selected Changes */}
                {stageAddedItems.length === 0 ? (
                  <div className="px-6 py-4 text-xs text-[#64748B]">
                    No changes selected for {stageMeta.code}.
                  </div>
                ) : (
                  <div className="overflow-x-auto no-scrollbar">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8FAFC] border-b border-[#E2E6EE] text-[11px] font-semibold text-[#526075] uppercase tracking-wider">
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
                      <tbody className="divide-y divide-[#E2E6EE]">
                        {stageAddedItems.map((item) => (
                          <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                            <td className="py-2.5 px-4 font-semibold text-[#0F172A]">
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
                                placeholder="Required action..."
                                className="w-full h-8 px-2 border border-[#CBD5E1] rounded bg-white"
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
                                onChange={(e) =>
                                  updateItem(item.id, { responsibility: e.target.value })
                                }
                                className="w-full h-8 px-2.5 text-xs border border-[#D4D8E0] rounded-md bg-white text-[#111318] hover:border-[#98A2B3]"
                              >
                                {RESPONSIBILITY_DROPDOWN.map((r) => (
                                  <option key={r} value={r}>
                                    {r || 'Select Dept'}
                                  </option>
                                ))}
                              </Select>
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="date"
                                value={item.reqdDate}
                                onChange={(e) =>
                                  updateItem(item.id, { reqdDate: e.target.value })
                                }
                                className="w-full h-8 px-2 font-mono border border-[#CBD5E1] rounded bg-white"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="date"
                                value={item.actualDate}
                                onChange={(e) =>
                                  updateItem(item.id, { actualDate: e.target.value })
                                }
                                className="w-full h-8 px-2 font-mono border border-[#CBD5E1] rounded bg-white"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={item.docNo}
                                onChange={(e) =>
                                  updateItem(item.id, { docNo: e.target.value })
                                }
                                placeholder="Doc No."
                                className="w-full h-8 px-2 font-mono border border-[#CBD5E1] rounded bg-white"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={item.curRev}
                                onChange={(e) =>
                                  updateItem(item.id, { curRev: e.target.value })
                                }
                                placeholder="Rev"
                                className="w-full h-8 px-2 font-mono border border-[#CBD5E1] rounded bg-white"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={item.remarks}
                                onChange={(e) =>
                                  updateItem(item.id, { remarks: e.target.value })
                                }
                                placeholder="Remarks"
                                className="w-full h-8 px-2 border border-[#CBD5E1] rounded bg-white"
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
                        ))}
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
          <h4 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E6EE] pb-3">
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

          <div className="pt-4 border-t border-[#E2E6EE] flex flex-wrap items-center gap-6">
            <span className="text-xs font-semibold text-[#0F172A]">Informed To:</span>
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
                className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer"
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
          <div className="pt-4 border-t border-[#E2E6EE] space-y-3">
            <h5 className="text-xs font-semibold text-[#526075] uppercase tracking-wider">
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
                        : 'bg-[#F8FAFC] border-[#E2E6EE]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0F172A]">Approver {idx + 1}</span>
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
                    <p className="text-xs font-medium text-[#0F172A]">
                      {isApproved
                        ? s.name && s.sign && s.name !== s.sign
                          ? `${s.name} · ${s.sign}`
                          : s.name || s.sign
                        : 'Pending'}
                    </p>
                    {s.title && <p className="text-[11px] text-[#526075]">{s.title}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </fieldset>
    </div>
  );
}
