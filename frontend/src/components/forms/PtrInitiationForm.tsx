import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Lock, Save } from 'lucide-react';
import type {
  Form6PTR,
  PTRCoreTeamApproval,
  PTRStageDetail,
  ReviewerRecord,
  UserAccount,
} from '../../types/pcms';
import { canAdvancePTRStage, filterReviewersForProcess } from '../../utils/workflow';
import { Select } from '../ui/Select';
import { useSilentFormAutoSave } from '../../utils/useSilentFormAutoSave';

interface PtrInitiationFormProps {
  data: Form6PTR;
  currentUser?: UserAccount;
  facility?: string;
  department?: string;
  reviewers?: ReviewerRecord[];
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form6PTR) => Promise<void>;
  onSilentSave?: (updated: Form6PTR) => Promise<void>;
  onDraftChange?: (draft: Form6PTR) => void;
  onPrintOfficial?: () => void;
}

const emptyPtrStage = (required: 'Yes' | 'No' = 'No'): PTRStageDetail => ({
  required,
  productionRunDate: '',
  quantityProduced: '',
  meetsDrawingReq: 'Pending',
  sampleSubmissionReq: 'No',
  sampleSubmittedDate: '',
  sampleStatus: 'Pending',
  actionPlanComments: '',
});

function normalizePtrForm(raw: Form6PTR): Form6PTR {
  const defaultDepts: PTRCoreTeamApproval['department'][] = [
    'Production',
    'Quality',
    'Tooling & Fixtures',
    'Marketing',
    'Maintenance',
  ];
  const coreTeamApprovals =
    Array.isArray(raw?.coreTeamApprovals) && raw.coreTeamApprovals.length > 0
      ? raw.coreTeamApprovals
      : defaultDepts.map((department) => ({
          department,
          ptr1Status: 'Pending' as const,
          ptr1Comment: '',
          ptr1Sign: '',
          ptr2Status: 'Pending' as const,
          ptr2Comment: '',
          ptr2Sign: '',
          ptr3Status: 'Pending' as const,
          ptr3Comment: '',
          ptr3Sign: '',
        }));
  return {
    ...raw,
    ptr1: { ...emptyPtrStage('Yes'), ...(raw?.ptr1 || {}) },
    ptr2: { ...emptyPtrStage('No'), ...(raw?.ptr2 || {}) },
    ptr3: { ...emptyPtrStage('No'), ...(raw?.ptr3 || {}) },
    coreTeamApprovals,
  };
}

export function PtrInitiationForm({
  data,
  facility,
  department,
  reviewers = [],
  saving,
  readOnly = false,
  onSave,
  onSilentSave,
  onDraftChange,
}: PtrInitiationFormProps) {
  const today = new Date().toISOString().slice(0, 10);
  const scopedReviewers = useMemo(
    () => filterReviewersForProcess(reviewers, facility, department),
    [reviewers, facility, department],
  );
  const normalizedData = useMemo(() => normalizePtrForm(data), [data]);
  const [form, setForm] = useState<Form6PTR>(normalizedData);

  useSilentFormAutoSave({
    form,
    externalData: normalizedData,
    readOnly,
    onSyncExternal: setForm,
    onSilentSave,
    onDraftChange,
  });

  const ptr2Gate = canAdvancePTRStage(form, 'ptr2');
  const ptr3Gate = canAdvancePTRStage(form, 'ptr3');

  function updateStage(stageKey: 'ptr1' | 'ptr2' | 'ptr3', patch: Partial<PTRStageDetail>) {
    setForm((prev) => ({
      ...prev,
      [stageKey]: { ...prev[stageKey], ...patch },
    }));
  }

  function updateCoreTeamRow(
    dept: PTRCoreTeamApproval['department'],
    patch: Partial<PTRCoreTeamApproval>,
  ) {
    setForm((prev) => ({
      ...prev,
      coreTeamApprovals: prev.coreTeamApprovals.map((row) =>
        row.department === dept ? { ...row, ...patch } : row,
      ),
    }));
  }

  return (
    <div className="space-y-6">
      <div className="surface-card px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-[11px] font-mono font-semibold text-[#606770]">
            QF/07/MRO-16 · {form.partNameNumber}
          </p>
          <h3 className="text-base font-bold text-[#222222]">
            PTR Initiation Form (Production Trial Run)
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
              <span>{saving ? 'Saving...' : 'Save PTR Form'}</span>
            </button>
          </div>
        )}
      </div>

      <fieldset disabled={readOnly} className="space-y-6 min-w-0">
        {/* Complete Details of Request (Matches Official QF/07/MRO-16 Header) */}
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
                placeholder="Reason for Production Trial Run"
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
              <label className="field-label">Signature (Initiated By)</label>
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

        {/* 3-Stage PTR Matrix */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {(
            [
              { key: 'ptr1', title: 'PTR 1 — Initial Trial (5 Nos)', locked: false, reason: '' },
              {
                key: 'ptr2',
                title: 'PTR 2 — Validation Run (25 Nos)',
                locked: !ptr2Gate.allowed,
                reason: ptr2Gate.reason || '',
              },
              {
                key: 'ptr3',
                title: 'PTR 3 — Pilot Lot (50 Nos)',
                locked: !ptr3Gate.allowed,
                reason: ptr3Gate.reason || '',
              },
            ] as const
          ).map(({ key, title, locked, reason }, stageIdx) => {
            const st = form[key];
            const isFirstCard = stageIdx === 0;
            return (
              <div
                key={key}
                className={`surface-card p-6 space-y-4 ${locked ? 'opacity-75' : ''}`}
              >
                <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
                  <h4 className="text-sm font-bold text-[#222222]">{title}</h4>
                  {locked && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D97706]">
                      <Lock className="w-3.5 h-3.5" /> Locked
                    </span>
                  )}
                </div>

                {locked && (
                  <p className="text-xs text-[#606770] bg-[#FFF5E8] p-3.5 rounded-lg">{reason}</p>
                )}

                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#606770]">1. If Required</span>
                    <Select
                      disabled={readOnly || locked}
                      value={st.required}
                      onChange={(e) => updateStage(key, { required: e.target.value as 'Yes' | 'No' })}
                      className="h-8 min-w-[96px] px-2.5 border border-[#D1D5DB] rounded-md bg-white text-xs font-semibold text-[#222222] hover:border-[#98A2B3]"
                    >
                      <option value="Yes">Yes</option>
                      <option value="No">No</option>
                    </Select>
                  </div>

                  <div>
                    <label className="field-label">2. Date of Production Run</label>
                    <input
                      type="date"
                      disabled={locked}
                      value={st.productionRunDate}
                      data-empty={!st.productionRunDate ? 'true' : 'false'}
                      onChange={(e) => updateStage(key, { productionRunDate: e.target.value })}
                      className={`field-input !h-8 !text-xs font-mono ${
                        isFirstCard ? '' : 'date-input-minimal'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="field-label">3. Quantity Produced</label>
                    <input
                      type="text"
                      disabled={locked}
                      value={st.quantityProduced}
                      onChange={(e) => updateStage(key, { quantityProduced: e.target.value })}
                      className="field-input !h-8 !text-xs font-mono"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#606770]">4. Meets Drawing Req.</span>
                    <Select
                      disabled={readOnly || locked}
                      value={st.meetsDrawingReq}
                      onChange={(e) =>
                        updateStage(key, {
                          meetsDrawingReq: e.target.value as 'Yes' | 'No' | 'Pending',
                        })
                      }
                      className="h-8 min-w-[104px] px-2.5 border border-[#D1D5DB] rounded-md bg-white text-xs font-semibold text-[#222222] hover:border-[#98A2B3]"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Yes">Yes</option>
                      <option value="No">No</option>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#606770]">5. Sample Submission Req.</span>
                    <Select
                      disabled={readOnly || locked}
                      value={st.sampleSubmissionReq}
                      onChange={(e) =>
                        updateStage(key, { sampleSubmissionReq: e.target.value as 'Yes' | 'No' })
                      }
                      className="h-8 min-w-[96px] px-2.5 border border-[#D1D5DB] rounded-md bg-white text-xs font-semibold text-[#222222] hover:border-[#98A2B3]"
                    >
                      <option value="Yes">Yes</option>
                      <option value="No">No</option>
                    </Select>
                  </div>

                  <div>
                    <label className="field-label">6. Sample Submitted Date</label>
                    <input
                      type="date"
                      disabled={locked}
                      value={st.sampleSubmittedDate}
                      data-empty={!st.sampleSubmittedDate ? 'true' : 'false'}
                      onChange={(e) => updateStage(key, { sampleSubmittedDate: e.target.value })}
                      className={`field-input !h-8 !text-xs font-mono ${
                        isFirstCard ? '' : 'date-input-minimal'
                      }`}
                    />
                  </div>

                  <div>
                    <span className="field-label">7. Status of Samples Submitted</span>
                    <div className="flex gap-2">
                      {(['OK', 'Not OK', 'Pending'] as const).map((statusOpt) => (
                        <button
                          key={statusOpt}
                          type="button"
                          disabled={locked}
                          onClick={() => updateStage(key, { sampleStatus: statusOpt })}
                          className={`flex-1 h-8 rounded-lg text-xs font-bold border cursor-pointer disabled:cursor-not-allowed transition-colors ${
                            st.sampleStatus === statusOpt
                              ? statusOpt === 'OK'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : statusOpt === 'Not OK'
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-[#222222] text-white border-[#222222]'
                              : 'bg-white text-[#606770] border-[#E5E7EB] hover:border-[#222222]'
                          }`}
                        >
                          {statusOpt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="field-label">
                      Comments / Action Plan ({key.toUpperCase()})
                    </label>
                    <textarea
                      rows={2}
                      disabled={locked}
                      value={st.actionPlanComments}
                      onChange={(e) => updateStage(key, { actionPlanComments: e.target.value })}
                      placeholder={isFirstCard ? 'e.g. Dimensional check OK, proceed to PTR 2' : ''}
                      className="field-textarea !text-xs"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Approved By Core Team Matrix (Editable Status, Comments & Automatic Sign-Off Stamp) */}
        <div id="cft-members-approval-section" className="surface-card overflow-hidden">
          <div className="surface-header flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#222222]">
              Approved By Core Team (Status, Comments &amp; Approval Record)
            </h4>
            <span className="text-xs text-[#606770]">
              Record department status &amp; comments; signatures stamp automatically on PTR approval.
            </span>
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-bold text-[#606770] uppercase tracking-wider">
                  <th className="h-10 px-5 min-w-[160px]">Department</th>
                  <th className="h-10 px-4 min-w-[220px]">PTR 1 — Status / Comment / Sign</th>
                  <th className="h-10 px-4 min-w-[220px]">PTR 2 — Status / Comment / Sign</th>
                  <th className="h-10 px-5 min-w-[220px]">PTR 3 — Status / Comment / Sign</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {form.coreTeamApprovals.map((row, rowIdx) => {
                  const isFirstRow = rowIdx === 0;
                  return (
                    <tr key={row.department} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-3.5 px-5 font-bold text-[#222222] align-top">
                        {row.department}
                      </td>
                      {(
                        [
                          { pKey: 'ptr1', locked: false },
                          { pKey: 'ptr2', locked: !ptr2Gate.allowed },
                          { pKey: 'ptr3', locked: !ptr3Gate.allowed },
                        ] as const
                      ).map(({ pKey, locked }) => {
                        const stField = `${pKey}Status` as const;
                        const cmField = `${pKey}Comment` as const;
                        const sgField = `${pKey}Sign` as const;
                        const statusVal = row[stField];
                        const commentVal = row[cmField] || '';
                        const signVal = row[sgField] || '';
                        const isSignedOk = statusVal === 'OK' && Boolean(signVal);

                        return (
                          <td key={pKey} className="py-3 px-4 align-top">
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <Select
                                  disabled={readOnly || locked}
                                  value={statusVal}
                                  onChange={(e) =>
                                    updateCoreTeamRow(row.department, {
                                      [stField]: e.target.value as 'OK' | 'Not OK' | 'Pending',
                                    })
                                  }
                                  className="h-7 w-24 shrink-0 px-2 text-[11px] font-semibold border border-[#D1D5DB] rounded bg-white text-[#222222]"
                                >
                                  <option value="Pending">Pending</option>
                                  <option value="OK">OK</option>
                                  <option value="Not OK">Not OK</option>
                                </Select>
                                <input
                                  type="text"
                                  disabled={readOnly || locked}
                                  value={commentVal}
                                  onChange={(e) =>
                                    updateCoreTeamRow(row.department, {
                                      [cmField]: e.target.value,
                                    })
                                  }
                                  placeholder={isFirstRow && pKey === 'ptr1' ? 'e.g. Checked OK' : ''}
                                  className="w-full h-7 px-2 text-[11px] border border-[#CBD5E1] rounded bg-white placeholder:text-[#98A2B3] focus:outline-none focus:border-[#F28C00] disabled:bg-[#F5F6F7]"
                                />
                              </div>
                              {!readOnly && !locked && scopedReviewers.length > 0 && (
                                <Select
                                  aria-label={`${row.department} ${pKey.toUpperCase()} approving CFT member`}
                                  value={signVal}
                                  onChange={(e) =>
                                    updateCoreTeamRow(row.department, {
                                      [sgField]: e.target.value,
                                      ...(!e.target.value ? { [stField]: 'Pending' as const } : {}),
                                    })
                                  }
                                  className="w-full h-7 px-2 text-[11px] border border-[#D1D5DB] rounded bg-white text-[#222222]"
                                >
                                  <option value="">Select CFT Member Sign...</option>
                                  {signVal &&
                                    !scopedReviewers.some((r) => `${r.name} (${today})` === signVal || r.name === signVal) && (
                                      <option value={signVal}>{signVal}</option>
                                    )}
                                  {scopedReviewers.map((rev) => {
                                    const formatted = `${rev.name} (${today})`;
                                    return (
                                      <option key={rev.id} value={formatted}>
                                        {rev.name} ({rev.email})
                                      </option>
                                    );
                                  })}
                                </Select>
                              )}
                              <div className="flex items-center gap-1.5 text-[11px] text-[#606770]">
                                {isSignedOk ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                    <span className="font-medium text-emerald-800 truncate">
                                      {signVal}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Clock className="w-3 h-3 text-[#98A2B3] shrink-0" />
                                    <span className="truncate">
                                      {signVal || (locked ? 'Locked' : 'Sign on approval')}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!readOnly && (
            <div className="px-5 py-3 bg-[#F8F9FA] border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[#606770]">
                Select the approving CFT Member for each department in the meeting, or click Approve as CFT Members to stamp selected departments.
              </span>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    coreTeamApprovals: prev.coreTeamApprovals.map((row) => ({
                      ...row,
                      ptr1Status: row.ptr1Status === 'Pending' && row.ptr1Sign ? 'OK' : row.ptr1Status,
                      ptr2Status: row.ptr2Status === 'Pending' && row.ptr2Sign ? 'OK' : row.ptr2Status,
                      ptr3Status: row.ptr3Status === 'Pending' && row.ptr3Sign ? 'OK' : row.ptr3Status,
                    })),
                  }))
                }
                className="btn-primary h-8 text-xs shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve as CFT Members</span>
              </button>
            </div>
          )}
        </div>

        {/* Final PTR Logistics Fields */}
        <div className="surface-card p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-4">
            <label className="field-label">CFT Comments</label>
            <textarea
              rows={2}
              value={form.cftComments}
              onChange={(e) => setForm({ ...form, cftComments: e.target.value })}
              className="field-textarea"
            />
          </div>
          <div>
            <label className="field-label">Break Point Date</label>
            <input
              type="date"
              value={form.breakPointDate}
              onChange={(e) => setForm({ ...form, breakPointDate: e.target.value })}
              className="field-input font-mono"
            />
          </div>
          <div>
            <label className="field-label">Invoice Details</label>
            <input
              type="text"
              value={form.invoiceDetails}
              onChange={(e) => setForm({ ...form, invoiceDetails: e.target.value })}
              className="field-input"
            />
          </div>
          <div className="md:col-span-2">
            <label className="field-label">Identification on Part / Box / Trolley</label>
            <input
              type="text"
              value={form.identificationOnPartBoxTrolley}
              onChange={(e) => setForm({ ...form, identificationOnPartBoxTrolley: e.target.value })}
              placeholder="e.g. Green PTR Tag / Batch Label reference"
              className="field-input"
            />
          </div>
        </div>
      </fieldset>
    </div>
  );
}
