import React, { useMemo, useState } from 'react';
import {
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  ChangeChecklistItem,
  Form5ChangeChecklist,
  ReviewerRecord,
  UserAccount,
} from '../../types/pcms';
import { computeChecklistProgress, createDefaultChecklistItems } from '../../utils/workflow';
import { Select } from '../ui/Select';
import { OptionPickerModal, type PickerModalOption } from '../ui/OptionPickerModal';
import { useSilentFormAutoSave } from '../../utils/useSilentFormAutoSave';
import { CoreTeamCftSelector } from './CftMembersApprovalSection';

interface ChecklistForManagingAndTrackingChangeProps {
  data: Form5ChangeChecklist;
  currentUser?: UserAccount;
  reviewers?: ReviewerRecord[];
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
    code: 'Page 01',
    title: 'Drawings, Specifications & Process Documents',
  },
  {
    stage: 2,
    code: 'Page 02',
    title: 'FMEA, Tooling, Calibration, MSA & Suppliers',
  },
  {
    stage: 3,
    code: 'Page 03',
    title: 'Special Characteristics, Trials, PAP & Master Lists (a–h)',
  },
  {
    stage: 4,
    code: 'Page 04',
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
  reviewers = [],
  saving,
  readOnly = false,
  onSave,
  onSilentSave,
  onDraftChange,
}: ChecklistForManagingAndTrackingChangeProps) {
  const normalizedData = useMemo(() => normalizeChecklist(data), [data]);
  const [form, setForm] = useState<Form5ChangeChecklist>(normalizedData);
  const [activeStageFilter, setActiveStageFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [showPendingItems, setShowPendingItems] = useState(false);
  const [pendingSelectByStage, setPendingSelectByStage] = useState<Partial<Record<1 | 2 | 3 | 4, string>>>({});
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

  function addInlineStageItem(stage: 1 | 2 | 3 | 4) {
    if (readOnly) return;
    const itemId = pendingSelectByStage[stage];
    if (!itemId) return;
    updateItem(itemId, { isAffected: 'Yes' });
    setPendingSelectByStage((prev) => ({ ...prev, [stage]: '' }));
  }

  function removeAddedChange(item: ChangeChecklistItem) {
    if (readOnly) return;
    if (item.id.startsWith('chk-custom-')) {
      setForm((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.id !== item.id),
      }));
    } else {
      updateItem(item.id, { isAffected: 'Pending' });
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
          updatedItems.push({ ...item, isAffected: 'Pending' });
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
      {/* Unified Header, Product Metadata & Single-Row Page Filter */}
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
                Checklist for Managing and Tracking Change
              </h3>
              <div className="flex items-center gap-2 text-xs tabular-nums text-[#606770]">
                <span aria-hidden="true" className="text-[#D1D5DB]">|</span>
                <span className="font-medium text-[#222222]">
                  {progress.affectedYes} Yes · {progress.affectedNo} No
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
              <label className="field-label">Change Category Type</label>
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

        {/* Full-Width Single-Line Page Filter Tabs + Show Pending Items Toggle */}
        <div className="px-5 py-2 bg-[#FAFBFD] rounded-b-[10px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveStageFilter(0)}
              className={`h-8 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                activeStageFilter === 0
                  ? 'bg-[#171717] text-white'
                  : 'text-[#606770] hover:text-[#222222] hover:bg-white'
              }`}
            >
              All ({progress.affectedYes + progress.affectedNo})
            </button>
            {CHANGE_TRACKING_STAGES.map((st) => {
              const count = form.items.filter(
                (i) => i.page === st.stage && (i.isAffected === 'Yes' || i.isAffected === 'No'),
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
                  {st.code} ({count})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowPendingItems((prev) => !prev)}
            className={`h-8 px-3 rounded-md text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              showPendingItems
                ? 'bg-[#171717] text-white border-[#171717]'
                : 'bg-white text-[#606770] border-[#D1D5DB] hover:border-[#222222] hover:text-[#222222]'
            }`}
          >
            {showPendingItems ? 'Hide Pending Items' : `Show Pending Items (${progress.pending})`}
          </button>
        </div>
      </div>

      <fieldset disabled={readOnly} className="space-y-5 min-w-0">
        {/* 4 Page Sections Matching QF/07/MRO-03 Pages 01-04 */}
        <div className="space-y-5">
          {visibleStages.map((stageMeta) => {
            const stageAllItems = form.items.filter((i) => i.page === stageMeta.stage);
            const stagePendingItems = stageAllItems.filter((i) => i.isAffected === 'Pending');
            const stageDisplayedItems = showPendingItems
              ? stageAllItems
              : stageAllItems.filter((i) => i.isAffected === 'Yes' || i.isAffected === 'No');
            const stageYesCount = stageAllItems.filter((i) => i.isAffected === 'Yes').length;
            const stageNoCount = stageAllItems.filter((i) => i.isAffected === 'No').length;
            const selectedInlineId = pendingSelectByStage[stageMeta.stage] || '';

            return (
              <section key={stageMeta.stage} className="surface-card overflow-hidden">
                {/* Page Header with Inline Select + Add & Modal Picker */}
                <div className="px-5 py-3.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-[#222222]">
                      {stageMeta.code}
                    </span>
                    <span className="text-[#D1D5DB]">/</span>
                    <h4 className="text-sm font-bold text-[#222222]">{stageMeta.title}</h4>
                    <span className="text-xs font-medium text-[#606770] tabular-nums">
                      ({stageYesCount} Yes · {stageNoCount} No of {stageAllItems.length})
                    </span>
                  </div>

                  {!readOnly && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {stagePendingItems.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <Select
                            aria-label={`Select impact item under ${stageMeta.code}`}
                            value={selectedInlineId}
                            placeholder={`Select impact item under ${stageMeta.code}...`}
                            onChange={(e) =>
                              setPendingSelectByStage((prev) => ({
                                ...prev,
                                [stageMeta.stage]: e.target.value,
                              }))
                            }
                            className="h-8 w-60 px-2.5 border border-[#D1D5DB] rounded-md bg-white text-xs text-[#222222] hover:border-[#98A2B3]"
                          >
                            <option value="">Select impact item under {stageMeta.code}...</option>
                            {stagePendingItems.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.impactArea}
                              </option>
                            ))}
                          </Select>
                          <button
                            type="button"
                            disabled={!selectedInlineId}
                            onClick={() => addInlineStageItem(stageMeta.stage)}
                            className="h-8 px-2.5 rounded-md text-xs font-semibold bg-[#171717] text-white hover:bg-[#333333] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1 transition-colors shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setModalStage(stageMeta.stage)}
                        className="btn-secondary h-8 px-3 text-xs border-[#F28C00]/50 text-[#D97706] hover:border-[#F28C00] hover:bg-[#FFF7ED] shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Change</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* QF/07/MRO-03 Exact 10-Column Grouped Table (+ Delete Action) */}
                {stageDisplayedItems.length === 0 ? (
                  <div className="px-6 py-4 text-xs text-[#64748B]">
                    No changes selected for {stageMeta.code}. Select an item above, click &ldquo;+ Add Change&rdquo;, or toggle &ldquo;Show Pending Items&rdquo;.
                  </div>
                ) : (
                  <div className="overflow-x-auto no-scrollbar">
                    <table className="w-full table-fixed text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[10px] font-semibold text-[#606770] uppercase tracking-wider">
                          <th rowSpan={2} className="py-1.5 px-2 w-[160px] border-r border-[#E5E7EB] align-middle">
                            Impact of Change to be considered on
                          </th>
                          <th colSpan={2} className="py-1 px-1 w-[84px] text-center border-b border-r border-[#E5E7EB]">
                            Is affected ?
                          </th>
                          <th rowSpan={2} className="py-1.5 px-1.5 w-[132px] border-r border-[#E5E7EB] align-middle">
                            Action Comments
                          </th>
                          <th rowSpan={2} className="py-1.5 px-1.5 w-[114px] border-r border-[#E5E7EB] align-middle">
                            Responsibility
                          </th>
                          <th colSpan={2} className="py-1 px-1 w-[216px] text-center border-b border-r border-[#E5E7EB]">
                            Date
                          </th>
                          <th colSpan={2} className="py-1 px-1 w-[136px] text-center border-b border-r border-[#E5E7EB]">
                            Documents Changed
                          </th>
                          <th rowSpan={2} className="py-1.5 px-1.5 w-[100px] align-middle">
                            Remarks
                          </th>
                          {!readOnly && <th rowSpan={2} className="py-1.5 px-1 w-[32px] text-right" />}
                        </tr>
                        <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[10px] font-semibold text-[#606770] uppercase tracking-wider">
                          <th className="py-1 px-1 w-[42px] text-center border-r border-[#E5E7EB]">Yes</th>
                          <th className="py-1 px-1 w-[42px] text-center border-r border-[#E5E7EB]">No</th>
                          <th className="py-1 px-1.5 w-[108px] text-center border-r border-[#E5E7EB]">Reqd.</th>
                          <th className="py-1 px-1.5 w-[108px] text-center border-r border-[#E5E7EB]">Actual</th>
                          <th className="py-1 px-1.5 w-[74px] text-center border-r border-[#E5E7EB]">Doc. No.</th>
                          <th className="py-1 px-1.5 w-[62px] text-center border-r border-[#E5E7EB]">Cur. Rev.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {stageDisplayedItems.map((item, idx) => {
                          const isFirstRow = idx === 0;
                          const isNo = item.isAffected === 'No';
                          const isCustomResp =
                            Boolean(item.responsibility) &&
                            !RESPONSIBILITY_DROPDOWN.includes(item.responsibility);

                          return (
                            <tr
                              key={item.id}
                              className={
                                isNo
                                  ? 'bg-[#F8FAFC] text-[#64748B]'
                                  : 'hover:bg-[#F8F9FA] transition-colors'
                              }
                            >
                              <td className="py-2 px-2 font-semibold text-[#222222] border-r border-[#F1F5F9]">
                                <input
                                  type="text"
                                  value={item.impactArea}
                                  onChange={(e) =>
                                    updateItem(item.id, { impactArea: e.target.value })
                                  }
                                  title={item.impactArea}
                                  className="w-full h-7 text-[11px] bg-transparent truncate focus:outline-none focus:border-b focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2 px-1 text-center border-r border-[#F1F5F9]">
                                <button
                                  type="button"
                                  onClick={() => updateItem(item.id, { isAffected: 'Yes' })}
                                  className={`w-full h-7 rounded text-[11px] font-bold border cursor-pointer transition-colors ${
                                    item.isAffected === 'Yes'
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white text-[#606770] border-[#D1D5DB] hover:border-[#222222]'
                                  }`}
                                >
                                  Yes
                                </button>
                              </td>
                              <td className="py-2 px-1 text-center border-r border-[#F1F5F9]">
                                <button
                                  type="button"
                                  onClick={() => updateItem(item.id, { isAffected: 'No' })}
                                  className={`w-full h-7 rounded text-[11px] font-bold border cursor-pointer transition-colors ${
                                    item.isAffected === 'No'
                                      ? 'bg-[#475569] text-white border-[#475569]'
                                      : 'bg-white text-[#606770] border-[#D1D5DB] hover:border-[#222222]'
                                  }`}
                                >
                                  No
                                </button>
                              </td>
                              <td className="py-2 px-1.5 border-r border-[#F1F5F9]">
                                <input
                                  type="text"
                                  disabled={readOnly || isNo}
                                  value={item.actionComments}
                                  onChange={(e) =>
                                    updateItem(item.id, { actionComments: e.target.value })
                                  }
                                  placeholder={isNo ? 'Terminated (No)' : 'Action comments'}
                                  className="w-full h-7 px-1.5 text-[11px] border border-[#CBD5E1] rounded bg-white disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2 px-1.5 border-r border-[#F1F5F9]">
                                <Select
                                  disabled={readOnly || isNo}
                                  value={item.responsibility || ''}
                                  placeholder="Responsibility"
                                  onChange={(e) =>
                                    updateItem(item.id, { responsibility: e.target.value })
                                  }
                                  className="w-full h-7 px-1.5 text-[11px] border border-[#D1D5DB] rounded bg-white text-[#222222] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] hover:border-[#98A2B3]"
                                >
                                  {RESPONSIBILITY_DROPDOWN.map((r) => (
                                    <option key={r} value={r}>
                                      {r || 'Select...'}
                                    </option>
                                  ))}
                                  {isCustomResp && (
                                    <option value={item.responsibility}>{item.responsibility}</option>
                                  )}
                                </Select>
                              </td>
                              <td className="py-2 px-1 border-r border-[#F1F5F9]">
                                <input
                                  type="date"
                                  disabled={readOnly || isNo}
                                  value={item.reqdDate}
                                  data-empty={!item.reqdDate ? 'true' : 'false'}
                                  onChange={(e) =>
                                    updateItem(item.id, { reqdDate: e.target.value })
                                  }
                                  className={`w-full min-w-0 h-7 px-1 text-[11px] font-mono border border-[#CBD5E1] rounded bg-white disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] focus:outline-none focus:border-[#F28C00] ${
                                    isFirstRow ? '' : 'date-input-minimal'
                                  }`}
                                />
                              </td>
                              <td className="py-2 px-1 border-r border-[#F1F5F9]">
                                <input
                                  type="date"
                                  disabled={readOnly || isNo}
                                  value={item.actualDate}
                                  data-empty={!item.actualDate ? 'true' : 'false'}
                                  onChange={(e) =>
                                    updateItem(item.id, { actualDate: e.target.value })
                                  }
                                  className={`w-full min-w-0 h-7 px-1 text-[11px] font-mono border border-[#CBD5E1] rounded bg-white disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] focus:outline-none focus:border-[#F28C00] ${
                                    isFirstRow ? '' : 'date-input-minimal'
                                  }`}
                                />
                              </td>
                              <td className="py-2 px-1 border-r border-[#F1F5F9]">
                                <input
                                  type="text"
                                  disabled={readOnly || isNo}
                                  value={item.docNo}
                                  onChange={(e) =>
                                    updateItem(item.id, { docNo: e.target.value })
                                  }
                                  placeholder="Doc. No."
                                  className="w-full h-7 px-1.5 text-[11px] font-mono border border-[#CBD5E1] rounded bg-white disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2 px-1 border-r border-[#F1F5F9]">
                                <input
                                  type="text"
                                  disabled={readOnly || isNo}
                                  value={item.curRev}
                                  onChange={(e) =>
                                    updateItem(item.id, { curRev: e.target.value })
                                  }
                                  placeholder="Rev."
                                  className="w-full h-7 px-1.5 text-[11px] font-mono border border-[#CBD5E1] rounded bg-white disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2 px-1.5">
                                <input
                                  type="text"
                                  value={item.remarks}
                                  onChange={(e) =>
                                    updateItem(item.id, { remarks: e.target.value })
                                  }
                                  placeholder="Remarks"
                                  className="w-full h-7 px-1.5 text-[11px] border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              {!readOnly && (
                                <td className="py-2 px-1 text-right">
                                  <button
                                    type="button"
                                    aria-label={`Remove ${item.impactArea}`}
                                    onClick={() => removeAddedChange(item)}
                                    className="inline-flex items-center justify-center w-6 h-6 rounded text-[#64748B] hover:text-[#B91C1C] hover:bg-red-50 transition-colors cursor-pointer"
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

        {/* Implementation Details & Approval Record — Matching PDF Page 8 */}
        <div className="surface-card p-6 space-y-5">
          <h4 className="text-sm font-bold text-[#222222] border-b border-[#E5E7EB] pb-3">
            Implementation Details &amp; CFT &amp; Planning Sign-Off (Page 04)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="field-label">
                Actual date of implementation of change (By CFT &amp; Planning)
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
              <label className="field-label">Any other Remarks</label>
              <input
                type="text"
                value={form.otherRemarks}
                onChange={(e) => setForm({ ...form, otherRemarks: e.target.value })}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">
                Actions taken / Proposed on the Stock produce prior to modification (Product changes only)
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
                Actions taken / Proposed on toolings of prior to modification (By CFT &amp; Planning)
              </label>
              <textarea
                rows={2}
                value={form.actionsOnToolings}
                onChange={(e) => setForm({ ...form, actionsOnToolings: e.target.value })}
                className="field-textarea"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <span className="text-xs font-semibold text-[#222222]">Informed to:</span>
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
            <span className="text-xs font-bold tracking-wider text-[#606770] uppercase">
              CFT &amp; PLANNING
            </span>
          </div>

          {/* Core Team Approval Records (CFT Meeting Selector & Stamp) */}
          <div className="pt-4 border-t border-[#E5E7EB]">
            <CoreTeamCftSelector
              slots={form.signOffs.map((s) => ({
                name: s.name || '',
                titleOrDate: s.sign ? `${s.title ? `${s.title} · ` : ''}${s.sign}` : s.title || '',
                signed: Boolean(s.name && s.sign),
              }))}
              reviewers={reviewers}
              readOnly={readOnly}
              heading="Core Team Approvals (CFT Members Meeting Sign-Off)"
              slotLabelPrefix="Approver"
              onSelectSlot={(idx, name, rev) =>
                setForm((prev) => ({
                  ...prev,
                  signOffs: prev.signOffs.map((s, i) =>
                    i === idx
                      ? {
                          name,
                          title: rev?.processArea || '',
                          sign: '',
                        }
                      : s,
                  ),
                }))
              }
              onApproveAll={(date) =>
                setForm((prev) => ({
                  ...prev,
                  preparedOnDate: prev.preparedOnDate || date,
                  signOffs: prev.signOffs.map((s) =>
                    s.name.trim()
                      ? {
                          ...s,
                          sign: date,
                          title: s.title || 'CFT Member',
                        }
                      : s,
                  ),
                }))
              }
            />
          </div>
        </div>
      </fieldset>

      {/* Page Change Item Selection Popup */}
      <OptionPickerModal
        open={Boolean(activeModalStageMeta && !readOnly)}
        code={activeModalStageMeta?.code || ''}
        title={activeModalStageMeta?.title || ''}
        subtitle="Select the affected change items for this page, then click Done."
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
