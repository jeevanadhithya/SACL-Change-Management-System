import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Save } from 'lucide-react';
import type { Form7PPAP, UserAccount } from '../../types/pcms';
import { Select } from '../ui/Select';

interface PpapInitiationFormCumProductionReportProps {
  data: Form7PPAP;
  currentUser?: UserAccount;
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form7PPAP) => Promise<void>;
  onPrintOfficial?: () => void;
}

export function PpapInitiationFormCumProductionReport({
  data,
  saving,
  readOnly = false,
  onSave,
}: PpapInitiationFormCumProductionReportProps) {
  const [form, setForm] = useState<Form7PPAP>(data);

  useEffect(() => {
    setForm(data);
  }, [data]);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="surface-card px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-[11px] font-mono font-semibold text-[#526075]">
            QF/07/MRO-05 · {form.partNameNumber}
          </p>
          <h3 className="text-base font-bold text-[#0F172A]">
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
      {/* Linked Request Header */}
      <div className="surface-card p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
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
          <label className="field-label">Customer</label>
          <input
            type="text"
            readOnly
            value={form.customer}
            className="field-input bg-[#F8F9FB]"
          />
        </div>
        <div>
          <label className="field-label">Part Name / Number</label>
          <input
            type="text"
            readOnly
            value={form.partNameNumber}
            className="field-input bg-[#F8F9FB]"
          />
        </div>
      </div>

      {/* 13 Numbered CFT Production & PPAP Fields */}
      <div className="surface-card p-6 space-y-6">
        <h4 className="text-sm font-bold text-[#111318] border-b border-[#E4E7EC] pb-4">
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
              className="field-input font-mono"
            />
          </div>
          <div>
            <label className="field-label">3) Cycle Time / Production Rate</label>
            <input
              type="text"
              value={form.cycleTimeProductionRate}
              onChange={(e) => setForm({ ...form, cycleTimeProductionRate: e.target.value })}
              placeholder="e.g., 118 sec / pc"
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

        {/* Conditional Deviation Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-[#E4E7EC]">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111318]">
                6) Any Deviations to Process Flow Routing?
              </span>
              <div className="flex gap-2">
                {(['Yes', 'No'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setForm({ ...form, deviationsToProcessFlow: opt })}
                    className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                      form.deviationsToProcessFlow === opt
                        ? 'bg-[#111318] text-white border-[#111318]'
                        : 'bg-white text-[#5C6470] border-[#E4E7EC] hover:border-[#111318]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
            {form.deviationsToProcessFlow === 'Yes' && (
              <input
                type="text"
                value={form.processFlowDeviationNature}
                onChange={(e) => setForm({ ...form, processFlowDeviationNature: e.target.value })}
                placeholder="7) If yes — Nature of Process Flow Deviation..."
                className="field-input !border-[#F28C00]"
              />
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111318]">
                8) Any Deviations to Control Plan?
              </span>
              <div className="flex gap-2">
                {(['Yes', 'No'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setForm({ ...form, deviationsToControlPlan: opt })}
                    className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                      form.deviationsToControlPlan === opt
                        ? 'bg-[#111318] text-white border-[#111318]'
                        : 'bg-white text-[#5C6470] border-[#E4E7EC] hover:border-[#111318]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
            {form.deviationsToControlPlan === 'Yes' && (
              <input
                type="text"
                value={form.controlPlanDeviationNature}
                onChange={(e) => setForm({ ...form, controlPlanDeviationNature: e.target.value })}
                placeholder="9) If yes — Nature of Control Plan Deviation..."
                className="field-input !border-[#F28C00]"
              />
            )}
          </div>
        </div>

        {/* PSW, Submission & Dispatch */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-6 border-t border-[#E4E7EC]">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-[#5C6470]">
                10) PSW Internal Approval On
              </label>
              <button
                type="button"
                onClick={() => setForm({ ...form, pswInternalApprovalDate: today })}
                className="text-[11px] font-bold text-[#D97700] hover:underline cursor-pointer"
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
            <span className="field-label">13) Product Dispatch Auth. By</span>
            <div
              className={`min-h-10 px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
                form.productDispatchAuthBy
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 font-semibold'
                  : 'bg-[#F8F9FB] border-[#E4E7EC] text-[#5C6470]'
              }`}
            >
              {form.productDispatchAuthBy ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-[#8C95A4] shrink-0" />
              )}
              <span className="truncate">
                {form.productDispatchAuthBy || 'Pending Final Dispatch Approval'}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Core Team Automatic Approval Records */}
        <div className="space-y-3 pt-6 border-t border-[#E4E7EC]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="text-xs font-bold text-[#5C6470] uppercase tracking-wider">
              Core Team PPAP Approval Record (Name &amp; Date)
            </h5>
            <span className="text-xs text-[#5C6470]">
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
                      : 'bg-[#F8F9FB] border-[#E4E7EC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#111318]">
                      Core Team Approval {idx + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                        isApproved ? 'text-emerald-700' : 'text-[#5C6470]'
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
                  <p className="text-xs font-semibold text-[#111318]">
                    {isApproved ? s.name || s.sign : 'Pending Approval'}
                  </p>
                  <p className="text-[11px] font-mono text-[#5C6470]">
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
