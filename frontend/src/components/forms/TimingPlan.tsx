import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Save } from 'lucide-react';
import type { Form4TimingPlan, ReviewerRecord, UserAccount, WorkflowStageKey } from '../../types/pcms';
import { useSilentFormAutoSave } from '../../utils/useSilentFormAutoSave';
import { CftTimingMembersApproval } from './CftMembersApprovalSection';

interface TimingPlanProps {
  data: Form4TimingPlan;
  currentUser?: UserAccount;
  currentStage?: WorkflowStageKey;
  overallStatus?: string;
  facility?: string;
  department?: string;
  reviewers?: ReviewerRecord[];
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form4TimingPlan) => Promise<void>;
  onSilentSave?: (updated: Form4TimingPlan) => Promise<void>;
  onDraftChange?: (draft: Form4TimingPlan) => void;
  onPrintOfficial?: () => void;
}

function buildWeeksArray(count: number): boolean[] {
  const clamped = Math.max(0, Math.min(24, Math.round(count)));
  return Array.from({ length: 24 }, (_, idx) => idx < clamped);
}

function normalizeWeeksArray(value: unknown): boolean[] {
  if (Array.isArray(value)) {
    return Array.from({ length: 24 }, (_, idx) => Boolean(value[idx]));
  }
  return buildWeeksArray(0);
}

function normalizeTimingPlan(raw: Partial<Form4TimingPlan> | undefined | null): Form4TimingPlan {
  const src = raw || {};
  const activities = Array.isArray(src.activities)
    ? src.activities.map((act, idx) => ({
        id: act?.id || `tp-act-${idx + 1}`,
        apqpPhase: act?.apqpPhase || 'I Phase',
        activity: act?.activity || `Activity ${idx + 1}`,
        applicability: act?.applicability || '',
        isCritical: Boolean(act?.isCritical),
        plannedWeeks: normalizeWeeksArray(act?.plannedWeeks),
        actualWeeks: normalizeWeeksArray(act?.actualWeeks),
        remarks: act?.remarks || '',
      }))
    : [];
  const monthLabels = Array.isArray(src.monthLabels) && src.monthLabels.length === 6
    ? src.monthLabels.map((m) => String(m ?? ''))
    : ['', '', '', '', '', ''];
  const cftMembers = Array.from({ length: 6 }, (_, idx) =>
    Array.isArray(src.cftMembers) ? String(src.cftMembers[idx] ?? '') : '',
  );
  return {
    projectName: src.projectName || '',
    drawingPartNo: src.drawingPartNo || '',
    productName: src.productName || '',
    customer: src.customer || '',
    preparedDate: src.preparedDate || '',
    lastRevDate: src.lastRevDate || '',
    revision: src.revision || '',
    productTypeFlags: Array.isArray(src.productTypeFlags) ? src.productTypeFlags : [],
    monthLabels,
    customerTimelineWeeks: normalizeWeeksArray(src.customerTimelineWeeks),
    customerTimelineRemarks: src.customerTimelineRemarks || '',
    internalTimelineWeeks: normalizeWeeksArray(src.internalTimelineWeeks),
    internalTimelineRemarks: src.internalTimelineRemarks || '',
    tier2TimelineWeeks: normalizeWeeksArray(src.tier2TimelineWeeks),
    tier2TimelineRemarks: src.tier2TimelineRemarks || '',
    activities,
    reviewMode: Array.isArray(src.reviewMode) ? src.reviewMode : [],
    cftMembers,
    cftMembersApproved: Boolean(src.cftMembersApproved),
    cftMembersApprovedDate: src.cftMembersApprovedDate || '',
    remarks: src.remarks || '',
    goForNextPhase:
      src.goForNextPhase === 'Yes' || src.goForNextPhase === 'No' ? src.goForNextPhase : 'Pending',
    cftLeaderSign: src.cftLeaderSign || '',
    plantHeadSign: src.plantHeadSign || '',
  };
}

export function TimingPlan({
  data,
  currentStage,
  overallStatus,
  facility,
  department,
  reviewers = [],
  saving,
  readOnly = false,
  onSave,
  onSilentSave,
  onDraftChange,
}: TimingPlanProps) {
  const normalizedData = useMemo(() => normalizeTimingPlan(data), [data]);
  const [form, setForm] = useState<Form4TimingPlan>(normalizedData);

  useSilentFormAutoSave({
    form,
    externalData: normalizedData,
    readOnly,
    onSyncExternal: setForm,
    onSilentSave,
    onDraftChange,
  });

  function updateActivityWeekCount(
    actId: string,
    type: 'plannedWeeks' | 'actualWeeks',
    weeksCount: number,
  ) {
    setForm((prev) => ({
      ...prev,
      activities: prev.activities.map((act) =>
        act.id === actId ? { ...act, [type]: buildWeeksArray(weeksCount) } : act,
      ),
    }));
  }

  function toggleActivityWeek(
    actId: string,
    type: 'plannedWeeks' | 'actualWeeks',
    weekIndex: number,
  ) {
    setForm((prev) => ({
      ...prev,
      activities: prev.activities.map((act) =>
        act.id === actId
          ? {
              ...act,
              [type]: act[type].map((on, idx) => (idx === weekIndex ? !on : on)),
            }
          : act,
      ),
    }));
  }

  function toggleMilestoneWeek(
    field: 'customerTimelineWeeks' | 'internalTimelineWeeks' | 'tier2TimelineWeeks',
    weekIndex: number,
  ) {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].map((on, idx) => (idx === weekIndex ? !on : on)),
    }));
  }

  function updateMilestoneWeekCount(
    field: 'customerTimelineWeeks' | 'internalTimelineWeeks' | 'tier2TimelineWeeks',
    weeksCount: number,
  ) {
    setForm((prev) => ({
      ...prev,
      [field]: buildWeeksArray(weeksCount),
    }));
  }

  function toggleFlag(flag: 'AA' | 'A' | 'B' | 'C') {
    setForm((prev) => {
      const flags = Array.isArray(prev.productTypeFlags) ? prev.productTypeFlags : [];
      return {
        ...prev,
        productTypeFlags: flags.includes(flag)
          ? flags.filter((f) => f !== flag)
          : [...flags, flag],
      };
    });
  }

  function toggleReviewMode(mode: 'Initial Plan' | 'Actual Status' | 'Plan for Remaining') {
    setForm((prev) => {
      const modes = Array.isArray(prev.reviewMode) ? prev.reviewMode : [];
      return {
        ...prev,
        reviewMode: modes.includes(mode)
          ? modes.filter((m) => m !== mode)
          : [...modes, mode],
      };
    });
  }

  const totalPlanned = (form.activities || []).reduce(
    (sum, a) => sum + (Array.isArray(a.plannedWeeks) ? a.plannedWeeks.filter(Boolean).length : 0),
    0,
  );
  const totalActual = (form.activities || []).reduce(
    (sum, a) => sum + (Array.isArray(a.actualWeeks) ? a.actualWeeks.filter(Boolean).length : 0),
    0,
  );
  const completedCount = (form.activities || []).filter((a) => {
    const p = Array.isArray(a.plannedWeeks) ? a.plannedWeeks.filter(Boolean).length : 0;
    const ac = Array.isArray(a.actualWeeks) ? a.actualWeeks.filter(Boolean).length : 0;
    return p > 0 && ac >= p;
  }).length;

  return (
    <div className="space-y-5">
      {/* Unified Header, Schedule Summary & Project Metadata */}
      <div className="surface-card overflow-hidden">
        {/* Band 1: Title & Primary Save Action */}
        <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8ECF2]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#606770]">
              <span className="font-mono font-semibold text-[#222222]">QF/07/MKT-08</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{form.drawingPartNo}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{form.productName}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{form.customer}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-base font-bold text-[#222222]">Timing Plan (APQP Phase I)</h3>
              <div className="flex items-center gap-2 text-xs tabular-nums text-[#606770]">
                <span aria-hidden="true" className="text-[#D1D5DB]">
                  |
                </span>
                <span className="font-medium text-[#222222]">
                  {form.activities.length} activities
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {totalActual}/{totalPlanned} weeks logged
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#156F5C] font-semibold">
                  {completedCount}/{form.activities.length} on schedule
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
              <span>{saving ? 'Saving...' : 'Save Timing Plan'}</span>
            </button>
          )}
        </div>

        {/* Band 2: Header Metadata & AA/A/B/C Classification */}
        <fieldset disabled={readOnly} className="px-6 py-4 min-w-0">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="field-label">Project Name</label>
              <input
                type="text"
                value={form.projectName}
                onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                placeholder="e.g. Steering Knuckle Process Change"
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Drg.No / Part No</label>
              <input
                type="text"
                readOnly
                value={form.drawingPartNo}
                className="field-input font-mono bg-[#F8F9FA]"
              />
            </div>
            <div>
              <label className="field-label">Product Name</label>
              <input
                type="text"
                readOnly
                value={form.productName}
                className="field-input bg-[#F8F9FA]"
              />
            </div>
            <div>
              <label className="field-label">Customer</label>
              <input
                type="text"
                readOnly
                value={form.customer}
                className="field-input bg-[#F8F9FA]"
              />
            </div>
            <div>
              <label className="field-label">Prepared Date</label>
              <input
                type="date"
                value={form.preparedDate}
                onChange={(e) => setForm({ ...form, preparedDate: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">Last Rev Date</label>
              <input
                type="date"
                value={form.lastRevDate}
                onChange={(e) => setForm({ ...form, lastRevDate: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">Revision</label>
              <input
                type="text"
                value={form.revision}
                onChange={(e) => setForm({ ...form, revision: e.target.value })}
                placeholder="e.g. 00"
                className="field-input font-mono"
              />
            </div>
            <div>
              <span className="field-label">Classification (AA/A New · B/C Change)</span>
              <div className="inline-flex w-full rounded-md border border-[#D1D5DB] overflow-hidden bg-white">
                {(['AA', 'A', 'B', 'C'] as const).map((flag, idx) => {
                  const active = (form.productTypeFlags || []).includes(flag);
                  return (
                    <button
                      key={flag}
                      type="button"
                      onClick={() => toggleFlag(flag)}
                      className={`flex-1 h-9 text-xs font-bold cursor-pointer transition-colors ${
                        idx > 0 ? 'border-l border-[#E5E7EB]' : ''
                      } ${
                        active
                          ? 'bg-[#F28C00] text-white'
                          : 'bg-white text-[#606770] hover:bg-[#F8F9FA] hover:text-[#222222]'
                      }`}
                    >
                      {flag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </fieldset>
      </div>

      <fieldset disabled={readOnly} className="space-y-5 min-w-0">
        {/* Major Milestones — Stakeholder Timeline Alignment Notes & 24-Week Milestone Bars */}
        <section className="surface-card overflow-hidden">
          <div className="px-6 py-3.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-[#222222]">01</span>
              <span className="text-[#D1D5DB]">/</span>
              <h4 className="text-sm font-bold text-[#222222]">
                Activity (Major Milestones) — Timeline Alignment
              </h4>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#606770]">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#3B82F6]" />
              <span>Major Milestone Weeks (Click cells or enter weeks)</span>
            </div>
          </div>

          <div className="p-6 space-y-4">
            {(
              [
                {
                  label: 'Customer Time line',
                  weeksField: 'customerTimelineWeeks' as const,
                  remarksField: 'customerTimelineRemarks' as const,
                  placeholder: 'e.g. Customer PPAP / SOP target',
                },
                {
                  label: 'Internal time line',
                  weeksField: 'internalTimelineWeeks' as const,
                  remarksField: 'internalTimelineRemarks' as const,
                  placeholder: 'e.g. Tooling, PTR & QA readiness',
                },
                {
                  label: 'Tier 2 (Sub supplier) Time line if applicable',
                  weeksField: 'tier2TimelineWeeks' as const,
                  remarksField: 'tier2TimelineRemarks' as const,
                  placeholder: 'e.g. Sub-supplier / casting alignment',
                },
              ] as const
            ).map((row) => {
              const wks = form[row.weeksField] || buildWeeksArray(0);
              const count = wks.filter(Boolean).length;
              return (
                <div
                  key={row.weeksField}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center pb-3 border-b border-[#F1F5F9] last:border-b-0 last:pb-0"
                >
                  <div className="lg:col-span-3">
                    <label className="field-label mb-1">{row.label}</label>
                    <input
                      type="text"
                      value={form[row.remarksField]}
                      onChange={(e) => setForm({ ...form, [row.remarksField]: e.target.value })}
                      placeholder={row.placeholder}
                      className="field-input h-9 text-xs"
                    />
                  </div>
                  <div className="lg:col-span-1">
                    <span className="block text-[11px] font-semibold text-[#606770] mb-1">Wks</span>
                    <input
                      type="number"
                      min={0}
                      max={24}
                      aria-label={`Weeks for ${row.label}`}
                      value={count}
                      onChange={(e) => updateMilestoneWeekCount(row.weeksField, Number(e.target.value))}
                      className="w-full h-9 px-2 text-center font-mono text-xs border border-[#CBD5E1] rounded bg-white tabular-nums focus:outline-none focus:border-[#F28C00]"
                    />
                  </div>
                  <div className="lg:col-span-8">
                    <div className="flex items-center justify-between text-[11px] text-[#606770] mb-1">
                      <span>24-Week Schedule ({count} wks)</span>
                      <span className="font-mono text-[10px]">M1 – M6</span>
                    </div>
                    <div className="grid grid-cols-24 gap-px bg-[#CBD5E1] border border-[#CBD5E1] rounded overflow-hidden">
                      {wks.map((on, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={readOnly}
                          title={`${row.label} · Week ${idx + 1}`}
                          aria-label={`${row.label} Week ${idx + 1}`}
                          onClick={() => toggleMilestoneWeek(row.weeksField, idx)}
                          className={`h-6 transition-colors ${
                            on
                              ? 'bg-[#3B82F6] hover:bg-[#2563EB]'
                              : 'bg-white hover:bg-[#EFF6FF]'
                          } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* APQP Phase I Activity Schedule Table — Unified Light Enterprise Theme with Color Bars */}
        <section className="surface-card overflow-hidden">
          <div className="px-6 py-3.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-[#222222]">02</span>
              <span className="text-[#D1D5DB]">/</span>
              <h4 className="text-sm font-bold text-[#222222]">APQP Phase I — Activity Schedule</h4>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#606770]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#222222]">
                <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#F28C00]" />
                P : Planned
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#222222]">
                <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#16A34A]" />
                A : Actual
              </span>
              <span className="tabular-nums text-[#606770]">
                {totalActual} actual / {totalPlanned} planned weeks
              </span>
            </div>
          </div>

          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                  <th className="h-9 px-6 min-w-[210px]">APQP Phase / Activity</th>
                  <th className="h-9 px-3 w-24">Applicability</th>
                  <th className="h-9 px-3 w-24 text-center">Planned (Wks)</th>
                  <th className="h-9 px-3 w-24 text-center">Actual (Wks)</th>
                  <th className="h-9 px-4 min-w-[220px]">24-Week P / A Timeline</th>
                  <th className="h-9 px-3 w-28">Status</th>
                  <th className="h-9 px-6 min-w-[190px]">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {(form.activities || []).map((act) => {
                  const pCount = (act.plannedWeeks || []).filter(Boolean).length;
                  const aCount = (act.actualWeeks || []).filter(Boolean).length;
                  return (
                    <tr key={act.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-2.5 px-6 font-semibold text-[#222222]">
                        <span>{act.activity}</span>
                        {act.isCritical && (
                          <span className="ml-1.5 text-red-600 font-bold">***</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-[#606770] whitespace-nowrap">
                        {act.applicability}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={24}
                          aria-label={`Planned weeks for ${act.activity}`}
                          value={pCount}
                          onChange={(e) =>
                            updateActivityWeekCount(act.id, 'plannedWeeks', Number(e.target.value))
                          }
                          className="w-14 h-8 px-1.5 text-center font-mono text-xs border border-[#CBD5E1] rounded bg-white tabular-nums focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={24}
                          aria-label={`Actual weeks for ${act.activity}`}
                          value={aCount}
                          onChange={(e) =>
                            updateActivityWeekCount(act.id, 'actualWeeks', Number(e.target.value))
                          }
                          className="w-14 h-8 px-1.5 text-center font-mono text-xs border border-[#CBD5E1] rounded bg-white tabular-nums focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="w-3 text-[10px] font-bold text-[#B45309]">P</span>
                            <div className="flex-1 grid grid-cols-24 gap-px bg-[#E2E8F0] border border-[#CBD5E1] rounded-xs overflow-hidden">
                              {(act.plannedWeeks || []).map((on, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  disabled={readOnly}
                                  title={`${act.activity} Planned Wk ${i + 1}`}
                                  aria-label={`${act.activity} Planned Week ${i + 1}`}
                                  onClick={() => toggleActivityWeek(act.id, 'plannedWeeks', i)}
                                  className={`h-3 transition-colors ${
                                    on
                                      ? 'bg-[#F28C00] hover:bg-[#D97706]'
                                      : 'bg-white hover:bg-[#FFF7ED]'
                                  } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-3 text-[10px] font-bold text-[#15803D]">A</span>
                            <div className="flex-1 grid grid-cols-24 gap-px bg-[#E2E8F0] border border-[#CBD5E1] rounded-xs overflow-hidden">
                              {(act.actualWeeks || []).map((on, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  disabled={readOnly}
                                  title={`${act.activity} Actual Wk ${i + 1}`}
                                  aria-label={`${act.activity} Actual Week ${i + 1}`}
                                  onClick={() => toggleActivityWeek(act.id, 'actualWeeks', i)}
                                  className={`h-3 transition-colors ${
                                    on
                                      ? 'bg-[#16A34A] hover:bg-[#15803D]'
                                      : 'bg-white hover:bg-[#F0FDF4]'
                                  } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-semibold whitespace-nowrap">
                        {aCount >= pCount && pCount > 0 ? (
                          <span className="text-emerald-700">On Schedule</span>
                        ) : aCount > 0 ? (
                          <span className="text-[#D97706]">In Progress</span>
                        ) : (
                          <span className="text-[#606770]">Planned</span>
                        )}
                      </td>
                      <td className="py-2.5 px-6">
                        <input
                          type="text"
                          value={act.remarks}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              activities: prev.activities.map((a) =>
                                a.id === act.id ? { ...a, remarks: e.target.value } : a,
                              ),
                            }))
                          }
                          placeholder="e.g. Milestone remarks"
                          className="w-full h-8 px-2.5 text-xs border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:border-[#F28C00] focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Footer Review, CFT Members & Go/No-Go */}
        <section className="surface-card overflow-hidden">
          <div className="px-6 py-3.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-xs font-bold text-[#606770] uppercase tracking-wider">
                Reviewed By:
              </span>
              {(['Initial Plan', 'Actual Status', 'Plan for Remaining'] as const).map((m) => (
                <label
                  key={m}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#222222] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={(form.reviewMode || []).includes(m)}
                    onChange={() => toggleReviewMode(m)}
                    className="accent-[#F28C00]"
                  />
                  <span>{m}</span>
                </label>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#222222]">Go for next Phase:</span>
              <div className="inline-flex rounded-md border border-[#D1D5DB] overflow-hidden bg-white">
                {(['Yes', 'No', 'Pending'] as const).map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setForm({ ...form, goForNextPhase: opt })}
                    className={`h-8 px-3 text-xs font-semibold cursor-pointer transition-colors ${
                      idx > 0 ? 'border-l border-[#E5E7EB]' : ''
                    } ${
                      form.goForNextPhase === opt
                        ? opt === 'Yes'
                          ? 'bg-emerald-600 text-white'
                          : opt === 'No'
                          ? 'bg-red-600 text-white'
                          : 'bg-[#171717] text-white'
                        : 'bg-white text-[#606770] hover:bg-[#F8F9FA] hover:text-[#222222]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <CftTimingMembersApproval
              members={form.cftMembers}
              approved={Boolean(form.cftMembersApproved)}
              approvedDate={form.cftMembersApprovedDate || ''}
              reviewers={reviewers}
              facility={facility}
              department={department}
              readOnly={readOnly}
              onChange={(members, approved, approvedDate) =>
                setForm((prev) => ({
                  ...prev,
                  cftMembers: members,
                  cftMembersApproved: approved,
                  cftMembersApprovedDate: approvedDate,
                }))
              }
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#E8ECF2]">
              <div>
                <label className="field-label">Remarks</label>
                <input
                  type="text"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  placeholder="e.g. Phase gate review notes"
                  className="field-input"
                />
              </div>
              <div>
                <span className="field-label">CFT Leader Approval (Name &amp; Date)</span>
                <div
                  className={`min-h-[38px] px-3 py-2 rounded-md border text-xs flex items-center gap-2 ${
                    form.cftLeaderSign
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 font-semibold'
                      : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#606770]'
                  }`}
                >
                  {form.cftLeaderSign ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-[#606770] shrink-0" />
                  )}
                  <span className="truncate">
                    {form.cftLeaderSign || 'Pending CFT Leader Approval'}
                  </span>
                </div>
              </div>
              <div>
                <span className="field-label">Plant Head Approval (Name &amp; Date)</span>
                {(() => {
                  const isClosedWithSign =
                    Boolean(form.plantHeadSign?.trim()) &&
                    (!overallStatus || overallStatus === 'Closed' || currentStage === 'CLOSURE');
                  const awaitingPlantHead =
                    currentStage === 'CLOSURE' &&
                    overallStatus !== 'Closed' &&
                    overallStatus !== 'Rejected';
                  return (
                    <div
                      className={`min-h-[38px] px-3 py-2 rounded-md border text-xs flex items-center gap-2 ${
                        isClosedWithSign
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 font-semibold'
                          : awaitingPlantHead
                            ? 'bg-[#FFF7ED] border-[#FED7AA] text-[#B45309] font-semibold'
                            : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#606770]'
                      }`}
                    >
                      {isClosedWithSign ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Clock
                          className={`w-3.5 h-3.5 shrink-0 ${
                            awaitingPlantHead ? 'text-[#D97706]' : 'text-[#606770]'
                          }`}
                        />
                      )}
                      <span className="truncate">
                        {isClosedWithSign
                          ? form.plantHeadSign
                          : awaitingPlantHead
                            ? 'Awaiting Plant Head Final Approval'
                            : 'Awaiting Forms 1–7 Completion'}
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </section>
      </fieldset>
    </div>
  );
}
