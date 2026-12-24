import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Save } from 'lucide-react';
import type { Form7PPAP, UserAccount } from '../../types/pcms';
import { Select } from '../ui/Select';
import { useSilentFormAutoSave } from '../../utils/useSilentFormAutoSave';

interface PpapInitiationFormCumProductionReportProps {
  data: Form7PPAP;
  currentUser?: UserAccount;
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form7PPAP) => Promise<void>;
  onSilentSave?: (updated: Form7PPAP) => Promise<void>;
  onDraftChange?: (draft: Form7PPAP) => void;
  onPrintOfficial?: () => void;
}

export function PpapInitiationFormCumProductionReport({
  data,
  saving,
  readOnly = false,
  onSave,
  onSilentSave,
  onDraftChange,
}: PpapInitiationFormCumProductionReportProps) {
  const normalizePpap = (raw: Form7PPAP): Form7PPAP => ({
    ...raw,
    coreTeamSignOffs:
      Array.isArray(raw?.coreTeamSignOffs) && raw.coreTeamSignOffs.length > 0
        ? raw.coreTeamSignOffs
        : [
            { sign: '', name: '', date: '' },
            { sign: '', name: '', date: '' },
            { sign: '', name: '', date: '' },
          ],
  });
  const normalizedData = useMemo(() => normalizePpap(data), [data]);
  const [form, setForm] = useState<Form7PPAP>(normalizedData);

  useSilentFormAutoSave({
    form,
    externalData: normalizedData,
    readOnly,
    onSyncExternal: setForm,
    onSilentSave,
    onDraftChange,
  });

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="surface-card px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-[11px] font-mono font-semibold text-[#606770]">
            QF/07/MRO-05 · {form.partNameNumber}
          </p>
          <h3 className="text-base font-bold text-[#222222]">
            PPAP Initiation Form cum Production Report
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
              <span>{saving ? 'Saving...' : 'Save PPAP Report'}</span>
            </button>
          </div>
        )}
      </div>

      <fieldset disabled={readOnly} className="space-y-6 min-w-0">
        {/* Complete Details of Request (Matches Official QF/07/MRO-05 Header) */}
        <div className="surface-card p-6 space-y-4">
          <h4 className="text-sm font-bold text-[#222222] border-b border-[#E5E7EB] pb-3">
            Details of Request
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="field-label">Document Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">From</label>
              <input
                type="text"
                value={form.from}
                onChange={(e) => setForm({ ...form, from: e.target.value })}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">To</label>
              <input
                type="text"
                value={form.to}
                onChange={(e) => setForm({ ...form, to: e.target.value })}
                placeholder="CFT"
                className="field-input"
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
              <label className="field-label">Part Name / Number</label>
              <input
                type="text"
                readOnly
                value={form.partNameNumber}
                className="field-input bg-[#F8F9FA]"
              />
            </div>
            <div>
              <label className="field-label">Rev. Number</label>
              <input
                type="text"
                value={form.revNumber}
                onChange={(e) => setForm({ ...form, revNumber: e.target.value })}
                placeholder="e.g. Rev 03"
                className="field-input font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="field-label">Reason</label>
              <input
                type="text"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Reason for PPAP initiation"
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Request Date</label>
              <input
                type="date"
                value={form.requestDate}
                onChange={(e) => setForm({ ...form, requestDate: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">Signature</label>
              <input
                type="text"
                value={form.requestSignature}
                onChange={(e) => setForm({ ...form, requestSignature: e.target.value })}
                placeholder="Name / Date"
                className="field-input"
              />
            </div>
          </div>
        </div>

        {/* 13 Numbered CFT Production & PPAP Fields */}
        <div className="surface-card p-6 space-y-6">
          <h4 className="text-sm font-bold text-[#222222] border-b border-[#E5E7EB] pb-4">
            For Use of CFT — Production Run &amp; PSW Verification
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="field-label">1) Date of First Production Run</label>
              <input
                type="date"
                value={form.firstProductionRunDate}
                onChange={(e) => setForm({ ...form, firstProductionRunDate: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">2) Quantity Produced (300 Nos or 1 Day Qty)</label>
              <input
                type="text"
                value={form.quantityProduced}
                onChange={(e) => setForm({ ...form, quantityProduced: e.target.value })}
                placeholder="e.g. 300 Nos"
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">3) Cycle Time / Production Rate</label>
              <input
                type="text"
                value={form.cycleTimeProductionRate}
                onChange={(e) => setForm({ ...form, cycleTimeProductionRate: e.target.value })}
                placeholder="e.g. 118 sec / pc"
                className="field-input"
              />
            </div>

            <div>
              <label className="field-label">4) Process Flow Diagram Number</label>
              <input
                type="text"
                value={form.pfdNumber}
                onChange={(e) => setForm({ ...form, pfdNumber: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">PFD Rev No.</label>
              <input
                type="text"
                value={form.pfdRevNo}
                onChange={(e) => setForm({ ...form, pfdRevNo: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">PFD Date</label>
              <input
                type="date"
                value={form.pfdDate}
                onChange={(e) => setForm({ ...form, pfdDate: e.target.value })}
                className="field-input font-mono"
              />
            </div>

            <div>
              <label className="field-label">5) Control Plan Number</label>
              <input
                type="text"
                value={form.controlPlanNumber}
                onChange={(e) => setForm({ ...form, controlPlanNumber: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">Control Plan Rev No.</label>
              <input
                type="text"
                value={form.controlPlanRevNo}
                onChange={(e) => setForm({ ...form, controlPlanRevNo: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">Control Plan Date</label>
              <input
                type="date"
                value={form.controlPlanDate}
                onChange={(e) => setForm({ ...form, controlPlanDate: e.target.value })}
                className="field-input font-mono"
              />
            </div>
          </div>

          {/* Items 6–9: Deviations & Nature of Deviations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-[#E5E7EB]">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#222222]">
                  6) Any Deviations to Process Flow Routing?
                </span>
                <div className="flex gap-2">
                  {(['Yes', 'No'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          deviationsToProcessFlow: opt,
                          processFlowDeviationNature:
                            opt === 'No' ? '' : form.processFlowDeviationNature,
                        })
                      }
                      className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                        form.deviationsToProcessFlow === opt
                          ? 'bg-[#222222] text-white border-[#222222]'
                          : 'bg-white text-[#606770] border-[#E5E7EB] hover:border-[#222222]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="field-label">7) If Yes — Nature of Deviation (Process Flow)</label>
                <input
                  type="text"
                  disabled={readOnly || form.deviationsToProcessFlow !== 'Yes'}
                  value={form.processFlowDeviationNature}
                  onChange={(e) =>
                    setForm({ ...form, processFlowDeviationNature: e.target.value })
                  }
                  placeholder={
                    form.deviationsToProcessFlow === 'Yes'
                      ? 'Specify nature of process flow deviation...'
                      : 'Applicable only if Item 6 is Yes'
                  }
                  className={`field-input ${
                    form.deviationsToProcessFlow === 'Yes' ? '!border-[#F28C00]' : ''
                  }`}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#222222]">
                  8) Any Deviations to Control Plan?
                </span>
                <div className="flex gap-2">
                  {(['Yes', 'No'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          deviationsToControlPlan: opt,
                          controlPlanDeviationNature:
                            opt === 'No' ? '' : form.controlPlanDeviationNature,
                        })
                      }
                      className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                        form.deviationsToControlPlan === opt
                          ? 'bg-[#222222] text-white border-[#222222]'
                          : 'bg-white text-[#606770] border-[#E5E7EB] hover:border-[#222222]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="field-label">9) If Yes — Nature of Deviation (Control Plan)</label>
                <input
                  type="text"
                  disabled={readOnly || form.deviationsToControlPlan !== 'Yes'}
                  value={form.controlPlanDeviationNature}
                  onChange={(e) =>
                    setForm({ ...form, controlPlanDeviationNature: e.target.value })
                  }
                  placeholder={
                    form.deviationsToControlPlan === 'Yes'
                      ? 'Specify nature of control plan deviation...'
                      : 'Applicable only if Item 8 is Yes'
                  }
                  className={`field-input ${
                    form.deviationsToControlPlan === 'Yes' ? '!border-[#F28C00]' : ''
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Items 10–13: PSW, Submission & Dispatch Authorisation */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-6 border-t border-[#E5E7EB]">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[13px] font-medium text-[#344054]">
                  10) PSW Internal Approval On
                </label>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, pswInternalApprovalDate: today })}
                  className="text-[11px] font-bold text-[#D97706] hover:underline cursor-pointer"
                >
                  Today
                </button>
              </div>
              <input
                type="date"
                value={form.pswInternalApprovalDate}
                onChange={(e) => setForm({ ...form, pswInternalApprovalDate: e.target.value })}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">11) Submission Required</label>
              <Select
                disabled={readOnly}
                value={form.submissionRequired}
                onChange={(e) =>
                  setForm({ ...form, submissionRequired: e.target.value as 'Yes' | 'No' })
                }
                className="field-input"
              >
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </Select>
            </div>
            <div>
              <label className="field-label">12) Status of Submission</label>
              <Select
                disabled={readOnly}
                value={form.submissionStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    submissionStatus: e.target.value as Form7PPAP['submissionStatus'],
                  })
                }
                className="field-input"
              >
                <option value="Pending">Pending</option>
                <option value="Yes">Yes (Submitted / Approved)</option>
                <option value="No">No</option>
                <option value="Rejected">Rejected</option>
              </Select>
            </div>
            <div>
              <label className="field-label">13) Product Dispatch Authorisation By</label>
              <input
                type="text"
                value={form.productDispatchAuthBy}
                onChange={(e) => setForm({ ...form, productDispatchAuthBy: e.target.value })}
                placeholder="Authorising authority name"
                className="field-input"
              />
            </div>
          </div>

          {/* 3 Core Team Automatic Approval Records */}
          <div className="space-y-3 pt-6 border-t border-[#E5E7EB]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-bold text-[#606770] uppercase tracking-wider">
                Core Team PPAP Approval Record (Name &amp; Date)
              </h5>
              <span className="text-xs text-[#606770]">
                Automatically stamped with approver Name &amp; Date upon PPAP stage approval.
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {form.coreTeamSignOffs.map((s, idx) => {
                const isApproved = Boolean(s.name || s.sign);
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-lg border space-y-1.5 ${
                      isApproved
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-[#F8F9FA] border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#222222]">
                        Core Team Approval {idx + 1}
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
                      {isApproved ? s.name || s.sign : 'Pending Approval'}
                    </p>
                    <p className="text-[11px] font-mono text-[#606770]">
                      {isApproved && s.date ? `Approved on ${s.date}` : 'Date recorded on approval'}
                    </p>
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
