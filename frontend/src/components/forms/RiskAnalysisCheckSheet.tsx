import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  Form3RiskAnalysis,
  ReviewerRecord,
  RiskCategoryName,
  RiskPointRow,
  StagePhase,
  UserAccount,
} from '../../types/pcms';
import {
  RISK_CATEGORY_ORDER,
  computeOverallRisk,
  createDefaultRiskPoints,
  getActiveRiskRows,
} from '../../utils/workflow';
import { Select } from '../ui/Select';
import { OptionPickerModal, type PickerModalOption } from '../ui/OptionPickerModal';
import { useSilentFormAutoSave } from '../../utils/useSilentFormAutoSave';
import { CftMembersApprovalSection } from './CftMembersApprovalSection';

interface RiskAnalysisCheckSheetProps {
  data: Form3RiskAnalysis;
  currentUser?: UserAccount;
  stagePhase?: StagePhase;
  reviewers?: ReviewerRecord[];
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form3RiskAnalysis) => Promise<void>;
  onSilentSave?: (updated: Form3RiskAnalysis) => Promise<void>;
  onDraftChange?: (draft: Form3RiskAnalysis) => void;
  onPrintOfficial?: () => void;
}

const STANDARD_RISK_CATALOG = createDefaultRiskPoints();

const CATEGORY_PLACEHOLDERS: Record<
  RiskCategoryName,
  { controlMethod: string; actions: string }
> = {
  Man: {
    controlMethod: 'e.g. Skill matrix check',
    actions: 'e.g. Refresher training',
  },
  Method: {
    controlMethod: 'e.g. SOP / Work instruction',
    actions: 'e.g. Update control plan',
  },
  Machine: {
    controlMethod: 'e.g. Preventive maintenance',
    actions: 'e.g. Run capability study',
  },
  Material: {
    controlMethod: 'e.g. Incoming lab inspection',
    actions: 'e.g. Validate alternate lot',
  },
  Cost: {
    controlMethod: 'e.g. Cost variance audit',
    actions: 'e.g. Approve revised quote',
  },
  Quality: {
    controlMethod: 'e.g. CMM / Gauge verification',
    actions: 'e.g. 100% containment check',
  },
  Delivery: {
    controlMethod: 'e.g. Schedule & stock review',
    actions: 'e.g. Build safety buffer',
  },
};

function normalizeFormData(data: Form3RiskAnalysis): Form3RiskAnalysis {
  const activeRows = getActiveRiskRows(data?.riskRows);
  const stats = computeOverallRisk(activeRows);
  return {
    ...data,
    riskRows: activeRows,
    cftSignatures: Array.isArray(data?.cftSignatures) ? data.cftSignatures : [],
    overallRiskLevel: stats.evaluatedCount > 0 ? stats.overallRiskLevel : data?.overallRiskLevel || 'L',
  };
}

export function RiskAnalysisCheckSheet({
  data,
  stagePhase,
  reviewers = [],
  saving,
  readOnly = false,
  onSave,
  onSilentSave,
  onDraftChange,
}: RiskAnalysisCheckSheetProps) {
  const normalizedData = useMemo(() => normalizeFormData(data), [data]);
  const [form, setForm] = useState<Form3RiskAnalysis>(normalizedData);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | RiskCategoryName>('ALL');
  const [modalCategory, setModalCategory] = useState<RiskCategoryName | null>(null);
  const [pendingSelection, setPendingSelection] = useState<Partial<Record<RiskCategoryName, string>>>({});
  const [missingRiskRowId, setMissingRiskRowId] = useState<string | null>(null);

  const rowRefs = useRef<Map<string, HTMLTableRowElement>>(new Map());

  useSilentFormAutoSave({
    form,
    externalData: normalizedData,
    readOnly,
    onSyncExternal: (next) => {
      setForm(next);
      setMissingRiskRowId(null);
    },
    onSilentSave,
    onDraftChange,
  });

  const stats = useMemo(() => computeOverallRisk(form.riskRows), [form.riskRows]);

  function applyRowsUpdate(updater: (prevRows: RiskPointRow[]) => RiskPointRow[]) {
    setForm((prev) => {
      const nextRows = getActiveRiskRows(updater(prev.riskRows));
      const nextStats = computeOverallRisk(nextRows);
      return {
        ...prev,
        riskRows: nextRows,
        overallRiskLevel: nextStats.overallRiskLevel,
      };
    });
  }

  function updateRow(id: string, patch: Partial<RiskPointRow>) {
    if (patch.riskLevel && id === missingRiskRowId) {
      setMissingRiskRowId(null);
    }
    applyRowsUpdate((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function removeAddedRisk(id: string) {
    if (readOnly) return;
    if (id === missingRiskRowId) {
      setMissingRiskRowId(null);
    }
    applyRowsUpdate((rows) => rows.filter((r) => r.id !== id));
  }

  function addSelectedCatalogRisk(category: RiskCategoryName) {
    if (readOnly) return;
    const selectedId = pendingSelection[category];
    if (!selectedId) return;
    const catalogItem = STANDARD_RISK_CATALOG.find(
      (item) => item.category === category && item.id === selectedId,
    );
    if (!catalogItem) return;

    applyRowsUpdate((prevRows) => {
      const exists = prevRows.some(
        (r) =>
          r.category === category &&
          (r.id === catalogItem.id ||
            r.riskPoint.trim().toLowerCase() === catalogItem.riskPoint.trim().toLowerCase()),
      );
      if (exists) return prevRows;
      return [
        ...prevRows,
        {
          id: catalogItem.id,
          category,
          riskPoint: catalogItem.riskPoint,
          controlMethod: '',
          riskLevel: '',
          effectOnQCD: '',
          actions: '',
        },
      ];
    });

    setPendingSelection((prev) => ({ ...prev, [category]: '' }));
  }

  function handleSaveClick() {
    const firstUnrated = form.riskRows.find((r) => !r.riskLevel);
    if (firstUnrated) {
      if (categoryFilter !== 'ALL' && categoryFilter !== firstUnrated.category) {
        setCategoryFilter('ALL');
      }
      setMissingRiskRowId(firstUnrated.id);
      requestAnimationFrame(() => {
        const el = rowRefs.current.get(firstUnrated.id);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    setMissingRiskRowId(null);
    void onSave(form);
  }

  const activeModalMeta = modalCategory
    ? RISK_CATEGORY_ORDER.find((c) => c.category === modalCategory) || null
    : null;

  const modalPickerData = useMemo<{
    options: PickerModalOption[];
    selectedIds: string[];
  }>(() => {
    if (!modalCategory) return { options: [], selectedIds: [] };
    const catalogItems = STANDARD_RISK_CATALOG.filter((item) => item.category === modalCategory);
    const addedInCategory = form.riskRows.filter((row) => row.category === modalCategory);

    const customExisting = addedInCategory.filter(
      (row) =>
        !catalogItems.some(
          (c) =>
            c.id === row.id ||
            c.riskPoint.trim().toLowerCase() === row.riskPoint.trim().toLowerCase(),
        ),
    );

    const options: PickerModalOption[] = [
      ...catalogItems.map((c) => ({ id: c.id, label: c.riskPoint })),
      ...customExisting.map((c) => ({ id: c.id, label: c.riskPoint, isCustom: true })),
    ];

    const selectedIds: string[] = [];
    for (const c of catalogItems) {
      const matched = addedInCategory.some(
        (r) =>
          r.id === c.id ||
          r.riskPoint.trim().toLowerCase() === c.riskPoint.trim().toLowerCase(),
      );
      if (matched) selectedIds.push(c.id);
    }
    for (const custom of customExisting) {
      selectedIds.push(custom.id);
    }

    return { options, selectedIds };
  }, [modalCategory, form.riskRows]);

  function handleModalDone(selectedIds: string[], addedCustomLabels: string[]) {
    if (!modalCategory || readOnly) {
      setModalCategory(null);
      return;
    }
    const category = modalCategory;
    const selectedSet = new Set(selectedIds);
    const catalogItems = STANDARD_RISK_CATALOG.filter((item) => item.category === category);

    applyRowsUpdate((prevRows) => {
      const otherCategoryRows = prevRows.filter((r) => r.category !== category);
      const currentCategoryRows = prevRows.filter((r) => r.category === category);
      const nextCategoryRows: RiskPointRow[] = [];

      for (const catalogItem of catalogItems) {
        if (!selectedSet.has(catalogItem.id)) continue;
        const existing = currentCategoryRows.find(
          (r) =>
            r.id === catalogItem.id ||
            r.riskPoint.trim().toLowerCase() === catalogItem.riskPoint.trim().toLowerCase(),
        );
        if (existing) {
          nextCategoryRows.push(existing);
        } else {
          nextCategoryRows.push({
            id: catalogItem.id,
            category,
            riskPoint: catalogItem.riskPoint,
            controlMethod: '',
            riskLevel: '',
            effectOnQCD: '',
            actions: '',
          });
        }
      }

      for (const row of currentCategoryRows) {
        const isCatalog = catalogItems.some(
          (c) =>
            c.id === row.id ||
            c.riskPoint.trim().toLowerCase() === row.riskPoint.trim().toLowerCase(),
        );
        if (!isCatalog && selectedSet.has(row.id)) {
          nextCategoryRows.push(row);
        }
      }

      addedCustomLabels.forEach((label, idx) => {
        const clean = label.trim();
        if (!clean) return;
        const alreadyExists = nextCategoryRows.some(
          (r) => r.riskPoint.trim().toLowerCase() === clean.toLowerCase(),
        );
        if (!alreadyExists) {
          nextCategoryRows.push({
            id: `risk-custom-${category.toLowerCase()}-${Date.now()}-${idx}`,
            category,
            riskPoint: clean,
            controlMethod: '',
            riskLevel: '',
            effectOnQCD: '',
            actions: '',
          });
        }
      });

      return [...otherCategoryRows, ...nextCategoryRows];
    });

    setModalCategory(null);
  }

  const visibleCategories =
    categoryFilter === 'ALL'
      ? RISK_CATEGORY_ORDER
      : RISK_CATEGORY_ORDER.filter((c) => c.category === categoryFilter);

  return (
    <div className="space-y-5">
      {/* Unified Header, Risk Summary & Single-Row Category Filter */}
      <div className="surface-card overflow-hidden">
        {/* Band 1: Title, Component Metadata & Save Action */}
        <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8ECF2]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#606770]">
              <span className="font-mono font-semibold text-[#222222]">QF/07/MKT-14</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{form.partNo}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{form.partName}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{form.customer}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-base font-bold text-[#222222]">Risk Analysis Check Sheet</h3>
              <div className="flex items-center gap-2 text-xs tabular-nums text-[#606770]">
                <span aria-hidden="true" className="text-[#D1D5DB]">|</span>
                <span className="font-medium text-[#222222]">
                  {form.riskRows.length} {form.riskRows.length === 1 ? 'risk point' : 'risk points'}
                </span>
                {stats.unratedCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#B45309] font-semibold">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {stats.unratedCount} pending risk level
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {!readOnly && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveClick}
              className="btn-primary shrink-0 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Risk Analysis'}</span>
            </button>
          )}
        </div>

        {/* Band 2: Compact 5-Column Risk Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E8ECF2] border-b border-[#E8ECF2]">
          <div className="px-5 py-3 flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-[#606770]">High Risk</span>
            <span className="text-xl font-bold text-red-600 tabular-nums">{stats.highCount}</span>
          </div>
          <div className="px-5 py-3 flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-[#606770]">Medium Risk</span>
            <span className="text-xl font-bold text-[#D97706] tabular-nums">
              {stats.mediumCount}
            </span>
          </div>
          <div className="px-5 py-3 flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-[#606770]">Low Risk</span>
            <span className="text-xl font-bold text-emerald-700 tabular-nums">
              {stats.lowCount}
            </span>
          </div>
          <div className="px-5 py-3 flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-[#606770]">N/A</span>
            <span className="text-xl font-bold text-[#475569] tabular-nums">
              {stats.naCount}
            </span>
          </div>
          <div className="px-5 py-3 flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-[#606770]">Overall Risk</span>
            <span
              className={`text-xl font-bold tabular-nums ${
                form.overallRiskLevel === 'H'
                  ? 'text-red-600'
                  : form.overallRiskLevel === 'M'
                  ? 'text-[#D97706]'
                  : 'text-emerald-700'
              }`}
            >
              Level {form.overallRiskLevel}
            </span>
          </div>
        </div>

        {/* Band 3: Full-Width Single-Line Category Filter Tabs */}
        <div className="px-5 py-2 bg-[#FAFBFD] flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`h-8 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              categoryFilter === 'ALL'
                ? 'bg-[#171717] text-white'
                : 'text-[#606770] hover:text-[#222222] hover:bg-white'
            }`}
          >
            All ({form.riskRows.length})
          </button>
          {RISK_CATEGORY_ORDER.map((catMeta) => {
            const count = form.riskRows.filter((r) => r.category === catMeta.category).length;
            return (
              <button
                key={catMeta.category}
                type="button"
                onClick={() => setCategoryFilter(catMeta.category)}
                className={`h-8 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  categoryFilter === catMeta.category
                    ? 'bg-[#F28C00] text-white'
                    : 'text-[#606770] hover:text-[#222222] hover:bg-white'
                }`}
              >
                {catMeta.title} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty-State Readiness Banner (Matches Form 2 Feasibility Pattern) */}
      {form.riskRows.length === 0 && (
        <div
          className={`surface-card px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            readOnly && stagePhase === 'FILLING'
              ? 'bg-[#EFF6FF]/60 border-[#BFDBFE]'
              : 'bg-[#F8F9FA] border-[#E5E7EB]'
          }`}
        >
          <div className="flex items-start gap-3">
            <Clock
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                readOnly && stagePhase === 'FILLING' ? 'text-[#1D4ED8]' : 'text-[#D97706]'
              }`}
            />
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#222222]">
                {readOnly && stagePhase === 'FILLING'
                  ? 'Under Processing — Awaiting Risk Analysis from CFT Team'
                  : readOnly
                    ? 'No Risk Analysis Data Entered'
                    : 'Risk Analysis Initialized — Ready for Entry'}
              </p>
              <p className="text-xs text-[#606770]">
                {readOnly && stagePhase === 'FILLING'
                  ? `Stage 03 (QF/07/MKT-14) is currently open for the CFT Team to select applicable risk points and record controls for ${form.partNo || 'this change request'}.`
                  : readOnly
                    ? 'No risk points have been recorded on this check sheet yet.'
                    : 'No default risk points are pre-populated. Select a specific risk point from the dropdown or click "+ Add Risk" under any category below.'}
              </p>
            </div>
          </div>
          <span
            className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
              readOnly && stagePhase === 'FILLING'
                ? 'text-[#1D4ED8]'
                : readOnly
                  ? 'text-[#606770]'
                  : 'text-[#D97706]'
            }`}
          >
            {readOnly && stagePhase === 'FILLING'
              ? 'Under Processing'
              : readOnly
                ? 'No Data Entered'
                : 'Awaiting Entry'}
          </span>
        </div>
      )}

      <fieldset disabled={readOnly} className="space-y-5 min-w-0">
        {/* 7 Category Sections — Dropdown + Modal Picker + Active Table */}
        <div className="space-y-5">
          {visibleCategories.map((catMeta) => {
            const catalogItems = STANDARD_RISK_CATALOG.filter(
              (item) => item.category === catMeta.category,
            );
            const addedItems = form.riskRows.filter((row) => row.category === catMeta.category);
            const unselectedCatalogItems = catalogItems.filter(
              (c) =>
                !addedItems.some(
                  (r) =>
                    r.id === c.id ||
                    r.riskPoint.trim().toLowerCase() === c.riskPoint.trim().toLowerCase(),
                ),
            );
            const customAddedCount = addedItems.filter(
              (row) =>
                !catalogItems.some(
                  (c) =>
                    c.id === row.id ||
                    c.riskPoint.trim().toLowerCase() === row.riskPoint.trim().toLowerCase(),
                ),
            ).length;
            const totalAvailable = catalogItems.length + customAddedCount;
            const selectedCatalogId = pendingSelection[catMeta.category] || '';

            return (
              <section key={catMeta.category} className="surface-card overflow-visible">
                {/* Category Header */}
                <div className="px-6 py-4 bg-[#F8F9FA] border-b border-[#E5E7EB] rounded-t-[10px] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs font-bold text-[#222222]">
                      {catMeta.code}
                    </span>
                    <span className="text-[#D1D5DB]">/</span>
                    <h4 className="text-sm font-bold text-[#222222]">{catMeta.title}</h4>
                    <span className="text-xs font-medium text-[#606770] tabular-nums">
                      ({addedItems.length} of {totalAvailable} selected)
                    </span>
                  </div>

                  {!readOnly && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {unselectedCatalogItems.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <Select
                            aria-label={`Select risk point under ${catMeta.title}`}
                            value={selectedCatalogId}
                            placeholder={`Select ${catMeta.title} risk point...`}
                            onChange={(e) =>
                              setPendingSelection((prev) => ({
                                ...prev,
                                [catMeta.category]: e.target.value,
                              }))
                            }
                            className="h-8 w-56 px-2.5 border border-[#D1D5DB] rounded-md bg-white text-xs text-[#222222] hover:border-[#98A2B3]"
                          >
                            <option value="">Select {catMeta.title} risk point...</option>
                            {unselectedCatalogItems.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.riskPoint}
                              </option>
                            ))}
                          </Select>
                          <button
                            type="button"
                            disabled={!selectedCatalogId}
                            onClick={() => addSelectedCatalogRisk(catMeta.category)}
                            className="h-8 px-2.5 rounded-md text-xs font-semibold bg-[#171717] text-white hover:bg-[#333333] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1 transition-colors shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setModalCategory(catMeta.category)}
                        className="btn-secondary h-8 px-3 text-xs border-[#F28C00]/50 text-[#D97706] hover:border-[#F28C00] hover:bg-[#FFF7ED] shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Risk</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Active Table — Only Added Risk Points */}
                {addedItems.length === 0 ? (
                  <div className="px-6 py-4 text-xs text-[#64748B]">
                    No risk points selected for {catMeta.title}. Select a risk point above or click &ldquo;+ Add Risk&rdquo; to add one.
                  </div>
                ) : (
                  <div className="overflow-x-auto overflow-y-visible no-scrollbar">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                          <th className="h-9 px-4 min-w-[190px]">Risk Point</th>
                          <th className="h-9 px-3 min-w-[170px]">Control Method</th>
                          <th className="h-9 px-3 w-56">
                            Risk Level <span className="text-red-500">*</span>
                          </th>
                          <th className="h-9 px-3 w-36">Effect on QCD</th>
                          <th className="h-9 px-3 min-w-[170px]">Actions</th>
                          {!readOnly && <th className="h-9 px-4 w-12 text-right" />}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {addedItems.map((row) => {
                          const catHints = CATEGORY_PLACEHOLDERS[catMeta.category];
                          const isHigh = row.riskLevel === 'HIGH';
                          const isMissingLevel = missingRiskRowId === row.id && !row.riskLevel;

                          return (
                            <tr
                              key={row.id}
                              ref={(el) => {
                                if (el) rowRefs.current.set(row.id, el);
                                else rowRefs.current.delete(row.id);
                              }}
                              className={
                                isMissingLevel
                                  ? 'bg-red-50/40'
                                  : isHigh
                                  ? 'bg-red-50/70'
                                  : 'hover:bg-[#F8F9FA] transition-colors'
                              }
                            >
                              <td className="py-2.5 px-4 font-semibold text-[#222222]">
                                <div className="flex items-center gap-1.5">
                                  {isHigh && (
                                    <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                  )}
                                  <input
                                    type="text"
                                    value={row.riskPoint}
                                    onChange={(e) =>
                                      updateRow(row.id, { riskPoint: e.target.value })
                                    }
                                    className="w-full h-8 bg-transparent focus:outline-none focus:border-b focus:border-[#F28C00]"
                                  />
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={row.controlMethod}
                                  onChange={(e) =>
                                    updateRow(row.id, { controlMethod: e.target.value })
                                  }
                                  placeholder={catHints.controlMethod}
                                  className="w-full h-8 px-2 border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="relative inline-block">
                                  {isMissingLevel && (
                                    <div
                                      role="alert"
                                      className="absolute left-0 bottom-full mb-2 z-30 whitespace-nowrap rounded-md bg-[#171717] text-white px-2.5 py-1.5 text-[11px] font-medium shadow-lg flex items-center gap-1.5 pointer-events-none"
                                    >
                                      <AlertCircle className="w-3.5 h-3.5 text-[#F28C00] shrink-0" />
                                      <span>Please select a risk level (High, Med, Low, or NA)</span>
                                      <span
                                        aria-hidden="true"
                                        className="absolute left-5 top-full w-2 h-2 bg-[#171717] rotate-45 -mt-1"
                                      />
                                    </div>
                                  )}
                                  <div
                                    className={`inline-flex rounded-md border overflow-hidden bg-white transition-all whitespace-nowrap ${
                                      isMissingLevel
                                        ? 'border-red-500 ring-2 ring-red-500/30'
                                        : 'border-[#D1D5DB]'
                                    }`}
                                  >
                                    {(['HIGH', 'MEDIUM', 'LOW', 'NA'] as const).map((lvl) => {
                                      const active = row.riskLevel === lvl;
                                      const activeStyle =
                                        lvl === 'HIGH'
                                          ? 'bg-red-600 text-white'
                                          : lvl === 'MEDIUM'
                                          ? 'bg-[#F28C00] text-white'
                                          : lvl === 'LOW'
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-[#475569] text-white';
                                      return (
                                        <button
                                          key={lvl}
                                          type="button"
                                          onClick={() => updateRow(row.id, { riskLevel: lvl })}
                                          className={`h-8 px-2.5 text-[11px] font-bold cursor-pointer transition-colors ${
                                            active
                                              ? activeStyle
                                              : 'text-[#606770] hover:bg-[#F8F9FA]'
                                          }`}
                                        >
                                          {lvl === 'MEDIUM' ? 'MED' : lvl}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <Select
                                  disabled={readOnly}
                                  value={row.effectOnQCD}
                                  placeholder="e.g. Quality"
                                  onChange={(e) =>
                                    updateRow(row.id, { effectOnQCD: e.target.value })
                                  }
                                  className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-md bg-white text-xs text-[#222222] hover:border-[#98A2B3]"
                                >
                                  <option value="">e.g. Quality</option>
                                  <option value="Quality">Quality</option>
                                  <option value="Cost">Cost</option>
                                  <option value="Delivery">Delivery</option>
                                  <option value="Quality / Cost">Quality / Cost</option>
                                  <option value="Quality / Delivery">Quality / Delivery</option>
                                  <option value="None">None</option>
                                </Select>
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={row.actions}
                                  onChange={(e) => updateRow(row.id, { actions: e.target.value })}
                                  placeholder={catHints.actions}
                                  className="w-full h-8 px-2 border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00]"
                                />
                              </td>
                              {!readOnly && (
                                <td className="py-2.5 px-4 text-right">
                                  <button
                                    type="button"
                                    aria-label={`Remove ${row.riskPoint}`}
                                    onClick={() => removeAddedRisk(row.id)}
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

        {/* Conclusion & 6 CFT Signatures */}
        <div className="surface-card p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#222222] mr-2">Risk Conclusion:</span>
              {(['Acceptable', 'Not Acceptable', 'Pending'] as const).map((conc) => (
                <button
                  key={conc}
                  type="button"
                  onClick={() => setForm({ ...form, conclusion: conc })}
                  className={`h-8 px-4 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    form.conclusion === conc
                      ? conc === 'Acceptable'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : conc === 'Not Acceptable'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-[#222222] text-white border-[#222222]'
                      : 'bg-white text-[#606770] border-[#E5E7EB] hover:border-[#222222]'
                  }`}
                >
                  {conc}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#606770]">Overall Risk Level:</span>
              {(['H', 'L', 'M'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setForm({ ...form, overallRiskLevel: lvl })}
                  className={`w-10 h-8 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    form.overallRiskLevel === lvl
                      ? 'bg-[#F28C00] text-white border-[#F28C00]'
                      : 'bg-white text-[#222222] border-[#E5E7EB] hover:border-[#222222]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <CftMembersApprovalSection
            signatures={form.cftSignatures}
            reviewers={reviewers}
            readOnly={readOnly}
            onChange={(nextSignatures) =>
              setForm((prev) => ({ ...prev, cftSignatures: nextSignatures }))
            }
          />
        </div>
      </fieldset>

      {/* Category Risk Point Selection Popup */}
      <OptionPickerModal
        open={Boolean(activeModalMeta && !readOnly)}
        code={activeModalMeta?.code || ''}
        title={activeModalMeta ? `${activeModalMeta.title} — Risk Points` : ''}
        subtitle="Select the applicable risk points for this category, then click Done."
        options={modalPickerData.options}
        selectedIds={modalPickerData.selectedIds}
        customPlaceholder={
          activeModalMeta ? `Add custom risk point under ${activeModalMeta.title}...` : ''
        }
        onClose={() => setModalCategory(null)}
        onDone={handleModalDone}
      />
    </div>
  );
}
