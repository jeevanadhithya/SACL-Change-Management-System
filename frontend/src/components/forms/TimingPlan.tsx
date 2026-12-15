import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Save } from 'lucide-react';
import type { Form4TimingPlan, UserAccount } from '../../types/pcms';

interface TimingPlanProps {
  data: Form4TimingPlan;
  currentUser?: UserAccount;
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form4TimingPlan) => Promise<void>;
  onPrintOfficial?: () => void;
}

function buildWeeksArray(count: number): boolean[] {
  const clamped = Math.max(0, Math.min(24, Math.round(count)));
  return Array.from({ length: 24 }, (_, idx) => idx < clamped);
}

export function TimingPlan({
  data,
  saving,
  readOnly = false,
  onSave,
}: TimingPlanProps) {
  const [form, setForm] = useState<Form4TimingPlan>(data);

  useEffect(() => {
    setForm(data);
  }, [data]);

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

  function toggleFlag(flag: 'AA' | 'A' | 'B' | 'C') {
    setForm((prev) => ({
      ...prev,
      productTypeFlags: prev.productTypeFlags.includes(flag)
        ? prev.productTypeFlags.filter((f) => f !== flag)
        : [...prev.productTypeFlags, flag],
    }));
  }

  function toggleReviewMode(mode: 'Initial Plan' | 'Actual Status' | 'Plan for Remaining') {
    setForm((prev) => ({
      ...prev,
      reviewMode: prev.reviewMode.includes(mode)
        ? prev.reviewMode.filter((m) => m !== mode)
        : [...prev.reviewMode, mode],
    }));
  }

  const totalPlanned = form.activities.reduce(
    (sum, a) => sum + a.plannedWeeks.filter(Boolean).length,
    0,
  );
  const totalActual = form.activities.reduce(
    (sum, a) => sum + a.actualWeeks.filter(Boolean).length,
    0,
  );
  const completedCount = form.activities.filter((a) => {
    const p = a.plannedWeeks.filter(Boolean).length;
    const ac = a.actualWeeks.filter(Boolean).length;
    return p > 0 && ac >= p;
  }).length;

  return (
    <div className="space-y-5">
      {/* Unified Header, Schedule Summary & Project Metadata */}
      <div className="surface-card overflow-hidden">
        {/* Band 1: Title & Primary Save Action */}
        <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8ECF2]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#526075]">
              <span className="font-mono font-semibold text-[#111318]">QF/07/MKT-08</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{form.drawingPartNo}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{form.productName}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{form.customer}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-base font-bold text-[#0F172A]">Timing Plan (APQP Phase I)</h3>
              <div className="flex items-center gap-2 text-xs tabular-nums text-[#5C6470]">
                <span aria-hidden="true" className="text-[#D4D8E0]">
                  |
                </span>
                <span className="font-medium text-[#111318]">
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
                className="field-input font-mono bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="field-label">Product Name</label>
              <input
                type="text"
                readOnly
                value={form.productName}
                className="field-input bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="field-label">Customer</label>
              <input
                type="text"
                readOnly
                value={form.customer}
                className="field-input bg-[#F8FAFC]"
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
              <div className="inline-flex w-full rounded-md border border-[#D4D8E0] overflow-hidden bg-white">
                {(['AA', 'A', 'B', 'C'] as const).map((flag, idx) => {
                  const active = form.productTypeFlags.includes(flag);
                  return (
                    <button
                      key={flag}
                      type="button"
                      onClick={() => toggleFlag(flag)}
                      className={`flex-1 h-9 text-xs font-bold cursor-pointer transition-colors ${
                        idx > 0 ? 'border-l border-[#E2E6EE]' : ''
                      } ${
                        active
                          ? 'bg-[#F28C00] text-white'
                          : 'bg-white text-[#5C6470] hover:bg-[#F8FAFC] hover:text-[#111318]'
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
        {/* Major Milestones — Stakeholder Timeline Alignment Notes */}
        <section className="surface-card overflow-hidden">
          <div className="px-6 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EE] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-[#111318]">01</span>
              <span className="text-[#D4D8E0]">/</span>
              <h4 className="text-sm font-bold text-[#111318]">
                Activity (Major Milestones) — Timeline Alignment
              </h4>
            </div>
            <span className="text-xs text-[#5C6470]">
              Customer, internal CFT, and sub-supplier milestone notes
            </span>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="field-label">Customer Time line</label>
              <input
                type="text"
                value={form.customerTimelineRemarks}
                onChange={(e) => setForm({ ...form, customerTimelineRemarks: e.target.value })}
                placeholder="e.g. Customer PPAP / SOP target"
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Internal time line</label>
              <input
                type="text"
                value={form.internalTimelineRemarks}
                onChange={(e) => setForm({ ...form, internalTimelineRemarks: e.target.value })}
                placeholder="e.g. Tooling, PTR & QA readiness"
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Tier 2 (Sub supplier) Time line if applicable</label>
              <input
                type="text"
                value={form.tier2TimelineRemarks}
                onChange={(e) => setForm({ ...form, tier2TimelineRemarks: e.target.value })}
                placeholder="e.g. Sub-supplier / casting alignment"
                className="field-input"
              />
            </div>
          </div>
        </section>

        {/* APQP Phase I Activity Schedule Table — Unified Light Enterprise Theme (No Controls Column) */}
        <section className="surface-card overflow-hidden">
          <div className="px-6 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EE] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-[#111318]">02</span>
              <span className="text-[#D4D8E0]">/</span>
              <h4 className="text-sm font-bold text-[#111318]">APQP Phase I — Activity Schedule</h4>
            </div>
            <span className="text-xs text-[#5C6470] tabular-nums">
              {totalActual} actual / {totalPlanned} planned weeks
            </span>
          </div>

          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6EE] text-[11px] font-semibold text-[#526075] uppercase tracking-wider">
                  <th className="h-9 px-6 min-w-[240px]">APQP Phase / Activity</th>
                  <th className="h-9 px-4 w-32">Applicability</th>
                  <th className="h-9 px-4 w-32 text-center">Planned (Wks)</th>
                  <th className="h-9 px-4 w-32 text-center">Actual (Wks)</th>
                  <th className="h-9 px-4 w-32">Status</th>
                  <th className="h-9 px-6 min-w-[220px]">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EE]">
                {form.activities.map((act) => {
                  const pCount = act.plannedWeeks.filter(Boolean).length;
                  const aCount = act.actualWeeks.filter(Boolean).length;
                  return (
                    <tr key={act.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2.5 px-6 font-semibold text-[#0F172A]">
                        <span>{act.activity}</span>
                        {act.isCritical && (
                          <span className="ml-1.5 text-red-600 font-bold">***</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#5C6470] whitespace-nowrap">
                        {act.applicability}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <input
                          type="number"
                          min={0}
                          max={24}
                          aria-label={`Planned weeks for ${act.activity}`}
                          value={pCount}
                          onChange={(e) =>
                            updateActivityWeekCount(act.id, 'plannedWeeks', Number(e.target.value))
                          }
                          className="w-16 h-8 px-2 text-center font-mono text-xs border border-[#CBD5E1] rounded bg-white tabular-nums focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <input
                          type="number"
                          min={0}
                          max={24}
                          aria-label={`Actual weeks for ${act.activity}`}
                          value={aCount}
                          onChange={(e) =>
                            updateActivityWeekCount(act.id, 'actualWeeks', Number(e.target.value))
                          }
                          className="w-16 h-8 px-2 text-center font-mono text-xs border border-[#CBD5E1] rounded bg-white tabular-nums focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-xs font-semibold whitespace-nowrap">
                        {aCount >= pCount && pCount > 0 ? (
                          <span className="text-emerald-700">On Schedule</span>
                        ) : aCount > 0 ? (
                          <span className="text-[#D97700]">In Progress</span>
                        ) : (
                          <span className="text-[#5C6470]">Planned</span>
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
          <div className="px-6 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EE] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-xs font-bold text-[#526075] uppercase tracking-wider">
                Reviewed By:
              </span>
              {(['Initial Plan', 'Actual Status', 'Plan for Remaining'] as const).map((m) => (
                <label
                  key={m}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#111318] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.reviewMode.includes(m)}
                    onChange={() => toggleReviewMode(m)}
                    className="accent-[#F28C00]"
                  />
                  <span>{m}</span>
                </label>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#111318]">Go for next Phase:</span>
              <div className="inline-flex rounded-md border border-[#D4D8E0] overflow-hidden bg-white">
                {(['Yes', 'No', 'Pending'] as const).map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setForm({ ...form, goForNextPhase: opt })}
                    className={`h-8 px-3 text-xs font-semibold cursor-pointer transition-colors ${
                      idx > 0 ? 'border-l border-[#E2E6EE]' : ''
                    } ${
                      form.goForNextPhase === opt
                        ? opt === 'Yes'
                          ? 'bg-emerald-600 text-white'
                          : opt === 'No'
                          ? 'bg-red-600 text-white'
                          : 'bg-[#121417] text-white'
                        : 'bg-white text-[#5C6470] hover:bg-[#F8FAFC] hover:text-[#111318]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-2">
              <span className="field-label">CFT Members (1 – 6)</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {form.cftMembers.map((mem, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={mem}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        cftMembers: prev.cftMembers.map((m, i) => (i === idx ? e.target.value : m)),
                      }))
                    }
                    placeholder={`e.g. CFT Member ${idx + 1}`}
                    className="field-input"
                  />
                ))}
              </div>
            </div>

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
                      : 'bg-[#F8FAFC] border-[#E2E6EE] text-[#5C6470]'
                  }`}
                >
                  {form.cftLeaderSign ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-[#8C95A4] shrink-0" />
                  )}
                  <span className="truncate">
                    {form.cftLeaderSign || 'Pending CFT Leader Approval'}
                  </span>
                </div>
              </div>
              <div>
                <span className="field-label">Plant Head Approval (Name &amp; Date)</span>
                <div
                  className={`min-h-[38px] px-3 py-2 rounded-md border text-xs flex items-center gap-2 ${
                    form.plantHeadSign
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 font-semibold'
                      : 'bg-[#F8FAFC] border-[#E2E6EE] text-[#5C6470]'
                  }`}
                >
                  {form.plantHeadSign ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-[#8C95A4] shrink-0" />
                  )}
                  <span className="truncate">
                    {form.plantHeadSign || 'Pending Plant Head Approval'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </fieldset>
    </div>
  );
}
