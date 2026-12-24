import React, { useMemo, useState } from 'react';
import { CheckCheck, CheckCircle2, Clock, Plus, Save, Trash2 } from 'lucide-react';
import type {
  FeasibilityRequirementItem,
  Form2Feasibility,
  StagePhase,
  UserAccount,
} from '../../types/pcms';
import { Select } from '../ui/Select';
import { useSilentFormAutoSave } from '../../utils/useSilentFormAutoSave';

interface FeasibilityReportForChangeRequestProps {
  data: Form2Feasibility;
  currentUser?: UserAccount;
  stagePhase?: StagePhase;
  initiatorName?: string;
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form2Feasibility) => Promise<void>;
  onSilentSave?: (updated: Form2Feasibility) => Promise<void>;
  onDraftChange?: (draft: Form2Feasibility) => void;
  onPrintOfficial?: () => void;
}

const SECTIONS: FeasibilityRequirementItem['section'][] = [
  'Manufacturing Process / Product Requirement',
  'System Requirement',
  'Inspection Requirement',
  'Any Other Requirement',
];

const CATEGORY_DROPDOWN = [
  'Process (Method / Machine) — Machine Shop',
  'Process (Material / Method) — Foundry',
  'Product Engineering Drawing Revision — Foundry & Machine Shop',
  'Tooling / Gauge / Fixture Modification',
  'Customer Specific Requirement / ECN',
];

export function FeasibilityReportForChangeRequest({
  data,
  stagePhase,
  initiatorName,
  saving,
  readOnly = false,
  onSave,
  onSilentSave,
  onDraftChange,
}: FeasibilityReportForChangeRequestProps) {
  const normalize = (raw: Form2Feasibility): Form2Feasibility => ({
    ...raw,
    requirements: Array.isArray(raw?.requirements) ? raw.requirements : [],
    cftSignatures: Array.isArray(raw?.cftSignatures) ? raw.cftSignatures : [],
  });
  const normalizedData = useMemo(() => normalize(data), [data]);
  const [form, setForm] = useState<Form2Feasibility>(normalizedData);

  useSilentFormAutoSave({
    form,
    externalData: normalizedData,
    readOnly,
    onSyncExternal: setForm,
    onSilentSave,
    onDraftChange,
  });

  const today = new Date().toISOString().slice(0, 10);
  const feasibleCount = (form.requirements || []).filter((r) => r.decision === 'Feasible').length;
  const notFeasibleCount = (form.requirements || []).filter((r) => r.decision === 'Not Feasible').length;
  const pendingCount = (form.requirements || []).filter((r) => r.decision === 'Pending').length;

  function addRequirement(section: FeasibilityRequirementItem['section']) {
    setForm((prev) => ({
      ...prev,
      requirements: [
        ...prev.requirements,
        {
          id: `req-${Date.now()}`,
          section,
          description: '',
          decision: 'Pending',
        },
      ],
    }));
  }

  function updateReq(id: string, patch: Partial<FeasibilityRequirementItem>) {
    setForm((prev) => ({
      ...prev,
      requirements: prev.requirements.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }

  function removeReq(id: string) {
    setForm((prev) => ({
      ...prev,
      requirements: prev.requirements.filter((r) => r.id !== id),
    }));
  }

  function markAllPendingFeasible() {
    if (readOnly) return;
    setForm((prev) => ({
      ...prev,
      requirements: prev.requirements.map((r) =>
        r.decision === 'Pending' ? { ...r, decision: 'Feasible' } : r,
      ),
      conclusion: prev.conclusion === 'PENDING' ? 'FEASIBLE' : prev.conclusion,
    }));
  }

  return (
    <div className="space-y-6">
      <div className="surface-card px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-[11px] font-mono font-semibold text-[#606770]">
            QF/07/MRO-02 · {form.slNo} · {form.partNo}
          </p>
          <h3 className="text-base font-bold text-[#222222]">
            Feasibility Report for Change Request
          </h3>
        </div>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => onSave(form)}
              className="btn-primary"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Feasibility'}</span>
            </button>
          </div>
        )}
      </div>

      {form.requirements.length === 0 && (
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
                  ? 'Under Processing — Awaiting Feasibility Data from Initiator'
                  : readOnly
                    ? 'No Feasibility Data Entered'
                    : 'Feasibility Report Initialized — Ready for Entry'}
              </p>
              <p className="text-xs text-[#606770]">
                {readOnly && stagePhase === 'FILLING'
                  ? `Stage 02 (QF/07/MRO-02) is currently open for ${initiatorName || 'the initiator'} to record manufacturing, system, inspection, and resource assessments for ${form.slNo}.`
                  : readOnly
                    ? `No requirement assessment entries have been recorded for ${form.slNo} yet.`
                    : `No pre-filled assessment lines exist. Use "+ Add Line" in any section below to record actual feasibility checks for ${form.slNo}.`}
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

      <fieldset disabled={readOnly} className="space-y-6 min-w-0">
      {/* Auto-linked Metadata */}
      <div className="surface-card p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="field-label">SL. No (of Change Request)</label>
          <input
            type="text"
            readOnly
            value={form.slNo}
            className="field-input font-mono font-bold bg-[#F8F9FA]"
          />
        </div>
        <div>
          <label className="field-label">From (Department Owner)</label>
          <input
            type="text"
            value={form.from}
            onChange={(e) => setForm({ ...form, from: e.target.value })}
            className="field-input"
          />
        </div>
        <div>
          <label className="field-label">To (Team)</label>
          <input
            type="text"
            value={form.to}
            onChange={(e) => setForm({ ...form, to: e.target.value })}
            className="field-input"
          />
        </div>
        <div>
          <label className="field-label">Part Name</label>
          <input
            type="text"
            readOnly
            value={form.partName}
            className="field-input bg-[#F8F9FA]"
          />
        </div>
        <div>
          <label className="field-label">Part No.</label>
          <input
            type="text"
            readOnly
            value={form.partNo}
            className="field-input font-mono bg-[#F8F9FA]"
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
        <div className="md:col-span-2">
          <label className="field-label">
            Category of Change
          </label>
          <Select
            disabled={readOnly}
            value={
              CATEGORY_DROPDOWN.includes(form.categoryOfChange)
                ? form.categoryOfChange
                : CATEGORY_DROPDOWN[0]
            }
            onChange={(e) => setForm({ ...form, categoryOfChange: e.target.value })}
            className="field-input"
          >
            {CATEGORY_DROPDOWN.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="field-label">Report Date</label>
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="field-input font-mono"
          />
        </div>
      </div>

      {/* Assessment Sections */}
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-[#222222]">Requirements Assessment</h4>
            <p className="text-xs text-[#606770] tabular-nums">
              {feasibleCount} Feasible · {notFeasibleCount} Not Feasible · {pendingCount} Pending
            </p>
          </div>
          {pendingCount > 0 && (
            <button type="button" onClick={markAllPendingFeasible} className="btn-compact">
              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Mark All Pending Feasible</span>
            </button>
          )}
        </div>

        {SECTIONS.map((section) => {
          const rows = form.requirements.filter((r) => r.section === section);
          return (
            <div key={section} className="border border-[#E5E7EB] rounded-lg overflow-hidden">
              <div className="bg-[#F8F9FA] px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
                <span className="text-xs font-bold text-[#222222]">{section}</span>
                <button
                  type="button"
                  onClick={() => addRequirement(section)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Line
                </button>
              </div>
              <div className="divide-y divide-[#E5E7EB]">
                {rows.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-[#606770] bg-white">
                    {readOnly
                      ? 'No feasibility lines entered in this section yet.'
                      : 'No lines added yet — click "+ Add Line" above to enter an assessment item.'}
                  </div>
                ) : (
                  rows.map((row) => (
                    <div key={row.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) => updateReq(row.id, { description: e.target.value })}
                        placeholder="Enter requirement description..."
                        className="flex-1 h-8 px-3 text-sm border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#F28C00]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        {(['Feasible', 'Not Feasible', 'Pending'] as const).map((dec) => (
                          <button
                            key={dec}
                            type="button"
                            onClick={() => updateReq(row.id, { decision: dec })}
                            className={`h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                              row.decision === dec
                                ? dec === 'Feasible'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : dec === 'Not Feasible'
                                  ? 'bg-red-600 text-white border-red-600'
                                  : 'bg-[#222222] text-white border-[#222222]'
                                : 'bg-white text-[#606770] border-[#E5E7EB] hover:border-[#222222]'
                            }`}
                          >
                            {dec}
                          </button>
                        ))}
                        <button
                          type="button"
                          aria-label="Remove requirement"
                          onClick={() => removeReq(row.id)}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#606770] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}

        <div>
          <label className="field-label">
            Additional Manufacturing or Inspection or Other Resource Requirement at Foundry / Machine Shop
          </label>
          <textarea
            rows={2}
            value={form.additionalResourceRequirement}
            onChange={(e) => setForm({ ...form, additionalResourceRequirement: e.target.value })}
            className="field-textarea"
          />
        </div>
      </div>

      {/* Conclusion, 6 CFT Signatures & Acknowledgement */}
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
          <div className="space-y-1">
            <span className="text-sm font-bold text-[#222222]">Feasibility Conclusion</span>
            <p className="text-xs text-[#606770]">
              Determines Decision 1 gate to Risk Analysis &amp; Timing Plan.
            </p>
          </div>
          <div className="flex gap-2">
            {(['FEASIBLE', 'NOT FEASIBLE', 'PENDING'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm({ ...form, conclusion: c })}
                className={`h-10 px-4 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                  form.conclusion === c
                    ? c === 'FEASIBLE'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : c === 'NOT FEASIBLE'
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-[#222222] text-white border-[#222222]'
                    : 'bg-white text-[#606770] border-[#E5E7EB] hover:border-[#222222]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-[#606770] uppercase tracking-wider">
              6 CFT Members Approval Record (Name &amp; Date)
            </h4>
            <span className="text-xs text-[#606770]">
              Automatically stamped with approver Name &amp; Date upon stage approval.
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {form.cftSignatures.map((sig) => {
              const isApproved = Boolean(sig.signed && sig.name);
              return (
                <div
                  key={sig.slot}
                  className={`p-4 rounded-lg border space-y-1.5 ${
                    isApproved
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-[#F8F9FA] border-[#E5E7EB]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#222222]">
                      {sig.slot}. {sig.department}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                        isApproved ? 'text-emerald-700' : 'text-[#606770]'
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
                  <p className="text-xs font-semibold text-[#222222]">
                    {isApproved ? sig.name : 'Pending Approval'}
                  </p>
                  <p className="text-[11px] font-mono text-[#606770]">
                    {isApproved && sig.date ? `Approved on ${sig.date}` : 'Date recorded on approval'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#E5E7EB]">
          <div>
            <label className="field-label">Comments</label>
            <input
              type="text"
              value={form.comments}
              onChange={(e) => setForm({ ...form, comments: e.target.value })}
              className="field-input"
            />
          </div>
          <div>
            <label className="field-label">Forwarded To</label>
            <input
              type="text"
              value={form.forwardedTo}
              onChange={(e) => setForm({ ...form, forwardedTo: e.target.value })}
              className="field-input"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-[#606770]">Acknowledgement</label>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    acknowledgementStatus: 'Acknowledged',
                    acknowledgementDate: form.acknowledgementDate || today,
                  })
                }
                className="text-[11px] font-bold text-[#D97706] hover:underline cursor-pointer"
              >
                Acknowledge Today
              </button>
            </div>
            <div className="flex gap-2">
              <Select
                disabled={readOnly}
                value={form.acknowledgementStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    acknowledgementStatus: e.target.value as 'Pending' | 'Acknowledged',
                  })
                }
                className="field-input flex-1"
              >
                <option value="Pending">Pending</option>
                <option value="Acknowledged">Acknowledged</option>
              </Select>
              <input
                type="date"
                value={form.acknowledgementDate}
                onChange={(e) => setForm({ ...form, acknowledgementDate: e.target.value })}
                className="field-input !w-auto font-mono"
              />
            </div>
          </div>
        </div>
      </div>
      </fieldset>
    </div>
  );
}
