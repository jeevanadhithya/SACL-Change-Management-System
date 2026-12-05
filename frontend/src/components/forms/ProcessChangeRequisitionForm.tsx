import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Plus, Save, Trash2 } from 'lucide-react';
import type {
  ChangeCategoryType,
  Classification4M,
  Form1PCRF,
  PCRFParticularRow,
  UserAccount,
} from '../../types/pcms';

interface ProcessChangeRequisitionFormProps {
  data: Form1PCRF;
  currentUser?: UserAccount;
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form1PCRF) => Promise<void>;
  onPrintOfficial?: () => void;
}

function ApprovalStampField({
  label,
  value,
  date,
  pendingLabel = 'Pending Approval',
}: {
  label: string;
  value?: string;
  date?: string;
  pendingLabel?: string;
}) {
  const hasValue = Boolean(value && value.trim());
  const displayValue = hasValue
    ? date && !value!.includes(date)
      ? `${value} · ${date}`
      : value
    : '';

  return (
    <div>
      <span className="field-label">{label}</span>
      <div
        className={`min-h-10 px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
          hasValue
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 font-semibold'
            : 'bg-[#F8F9FB] border-[#E4E7EC] text-[#5C6470]'
        }`}
      >
        {hasValue ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        ) : (
          <Clock className="w-3.5 h-3.5 text-[#8C95A4] shrink-0" />
        )}
        <span className="truncate">{hasValue ? displayValue : pendingLabel}</span>
      </div>
    </div>
  );
}

export function ProcessChangeRequisitionForm({
  data,
  saving,
  readOnly = false,
  onSave,
}: ProcessChangeRequisitionFormProps) {
  const [form, setForm] = useState<Form1PCRF>(data);

  useEffect(() => {
    setForm(data);
  }, [data]);

  function updateField<K extends keyof Form1PCRF>(key: K, val: Form1PCRF[K]) {
    if (readOnly) return;
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  function toggleClassification(c: Classification4M) {
    if (readOnly) return;
    setForm((prev) => ({
      ...prev,
      classifications: prev.classifications.includes(c)
        ? prev.classifications.filter((x) => x !== c)
        : [...prev.classifications, c],
    }));
  }

  function addParticularRow() {
    if (readOnly) return;
    const newRow: PCRFParticularRow = {
      id: `part-${Date.now()}`,
      particulars: '',
      customParticular: '',
      currentStatus: '',
      changeRequired: '',
      targetFacility:
        form.facilityScope === 'Foundry'
          ? 'F'
          : form.facilityScope === 'Machine Shop'
          ? 'M'
          : 'F&M',
    };
    setForm((prev) => ({ ...prev, particularsRows: [...prev.particularsRows, newRow] }));
  }

  function updateParticularRow(id: string, patch: Partial<PCRFParticularRow>) {
    if (readOnly) return;
    setForm((prev) => ({
      ...prev,
      particularsRows: prev.particularsRows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }

  function removeParticularRow(id: string) {
    if (readOnly || form.particularsRows.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      particularsRows: prev.particularsRows.filter((r) => r.id !== id),
    }));
  }

  const foundryRequired = form.facilityScope !== 'Machine Shop';
  const machineShopRequired = form.facilityScope !== 'Foundry';

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="surface-card px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-[11px] font-mono font-semibold text-[#526075]">
            QF/07/MRO-15 · Rev.No: 03
          </p>
          <h3 className="text-base font-bold text-[#0F172A]">
            Process Change Requisition Form (PCRF)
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
            <span>{saving ? 'Saving...' : 'Save Form'}</span>
          </button>
        )}
      </div>

      <fieldset disabled={readOnly} className="space-y-5 min-w-0">
        {/* Section A: Header Information */}
        <div className="surface-card p-6 space-y-5">
          <div className="border-b border-[#E2E6EE] pb-3">
            <h4 className="text-sm font-bold text-[#0F172A]">
              1. Requisition &amp; Part Details
            </h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="field-label">PCRF No.</label>
              <input
                type="text"
                value={form.pcrfNo}
                onChange={(e) => updateField('pcrfNo', e.target.value)}
                className="field-input font-mono font-bold bg-[#F8F9FB]"
              />
            </div>
            <div>
              <label className="field-label">Requisition By</label>
              <input
                type="text"
                value={form.requisitionBy}
                onChange={(e) => updateField('requisitionBy', e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => updateField('date', e.target.value)}
                className="field-input font-mono"
              />
            </div>
            <div>
              <label className="field-label">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => updateField('department', e.target.value)}
                className="field-input"
              />
            </div>
            <ApprovalStampField
              label="Requisitioner Record (Name & Date)"
              value={form.requisitionerSign}
              pendingLabel="Recorded on initiation"
            />
            <ApprovalStampField
              label="Requisitioner HOD Approval (Name & Date)"
              value={form.requisitionerHodSign}
              pendingLabel="Pending HOD Approval"
            />
            <div>
              <label className="field-label">Customer</label>
              <input
                type="text"
                value={form.customer}
                onChange={(e) => updateField('customer', e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Part Name</label>
              <input
                type="text"
                value={form.partName}
                onChange={(e) => updateField('partName', e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Part No.</label>
              <input
                type="text"
                value={form.partNo}
                onChange={(e) => updateField('partNo', e.target.value)}
                className="field-input font-mono"
              />
            </div>
          </div>

          {/* Classification + Change Category (3 types) + Foundry/Machine Shop Scope */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-6 border-t border-[#E4E7EC]">
            <div>
              <span className="field-label">Classification (4M)</span>
              <div className="flex flex-wrap gap-2">
                {(['Man', 'Machine', 'Material', 'Method'] as const).map((c) => {
                  const active = form.classifications.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={readOnly}
                      onClick={() => toggleClassification(c)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                        readOnly ? 'cursor-default' : 'cursor-pointer'
                      } ${
                        active
                          ? 'bg-[#111318] text-white border-[#111318]'
                          : 'bg-white text-[#5C6470] border-[#E4E7EC] hover:border-[#111318]'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="field-label">Change Category</span>
              <div className="flex flex-wrap gap-2">
                {(['Process', 'Product', 'Process & Product'] as ChangeCategoryType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={readOnly}
                    onClick={() => updateField('changeType', t)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      readOnly ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      form.changeType === t
                        ? 'bg-[#F28C00] text-white border-[#F28C00]'
                        : 'bg-white text-[#111318] border-[#E4E7EC] hover:border-[#111318]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="field-label">Applicable Facility (F / M / F&amp;M)</span>
              <div className="flex gap-2">
                {(['Foundry', 'Machine Shop', 'Foundry & Machine Shop'] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    disabled={readOnly}
                    onClick={() => updateField('facilityScope', sc)}
                    className={`flex-1 h-8 px-2 rounded-lg text-xs font-semibold border truncate transition-colors ${
                      readOnly ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      form.facilityScope === sc
                        ? 'bg-[#111318] text-white border-[#111318]'
                        : 'bg-white text-[#111318] border-[#E4E7EC] hover:border-[#111318]'
                    }`}
                  >
                    {sc === 'Foundry & Machine Shop' ? 'F & M' : sc === 'Foundry' ? 'F' : 'M'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Section B: Details of Change Required */}
        <div className="surface-card p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[#111318]">2 · Details of Change Required</h4>
              <p className="text-xs text-[#5C6470]">
                Enter the affected particulars, current status, and required engineering change.
              </p>
            </div>
            {!readOnly && (
              <button type="button" onClick={addParticularRow} className="btn-compact">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Particular Row</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto no-scrollbar border border-[#E4E7EC] rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-bold text-[#5C6470] uppercase tracking-wider">
                  <th className="h-10 px-4 w-64">Particulars</th>
                  <th className="h-10 px-4">Current Status</th>
                  <th className="h-10 px-4">Change Required</th>
                  <th className="h-10 px-4 w-28">Facility</th>
                  {!readOnly && <th className="h-10 px-4 w-12"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {form.particularsRows.map((row) => {
                  const particularText =
                    row.particulars === 'Any Other'
                      ? row.customParticular || ''
                      : row.particulars;
                  return (
                    <tr key={row.id}>
                      <td className="p-3 align-top">
                        <input
                          type="text"
                          value={particularText}
                          onChange={(e) =>
                            updateParticularRow(row.id, {
                              particulars: e.target.value,
                              customParticular: '',
                            })
                          }
                          placeholder="e.g., CNC Fixture / Pattern / Process Parameter"
                          className="w-full h-9 px-3 text-xs border border-[#E4E7EC] rounded-md bg-white focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="p-3 align-top">
                        <textarea
                          rows={2}
                          value={row.currentStatus}
                          onChange={(e) =>
                            updateParticularRow(row.id, { currentStatus: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-[#E4E7EC] rounded-md focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="p-3 align-top">
                        <textarea
                          rows={2}
                          value={row.changeRequired}
                          onChange={(e) =>
                            updateParticularRow(row.id, { changeRequired: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-[#E4E7EC] rounded-md focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="p-3 align-top">
                        <select
                          value={row.targetFacility}
                          onChange={(e) =>
                            updateParticularRow(row.id, {
                              targetFacility: e.target.value as 'F' | 'M' | 'F&M',
                            })
                          }
                          className="w-full h-9 px-2 text-xs font-semibold border border-[#E4E7EC] rounded-md bg-white"
                        >
                          <option value="F">F (Foundry)</option>
                          <option value="M">M (Machine)</option>
                          <option value="F&M">F &amp; M</option>
                        </select>
                      </td>
                      {!readOnly && (
                        <td className="p-3 align-top text-center">
                          <button
                            type="button"
                            aria-label="Remove particular row"
                            onClick={() => removeParticularRow(row.id)}
                            disabled={form.particularsRows.length <= 1}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#8C95A4] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="field-label">Reason for Change Required</label>
              <textarea
                rows={2}
                value={form.reasonForChange}
                onChange={(e) => updateField('reasonForChange', e.target.value)}
                className="field-textarea"
              />
            </div>
            <div>
              <label className="field-label">Facility Applicability (F / M / Both)</label>
              <select
                value={form.reasonFacilityApplicable}
                onChange={(e) =>
                  updateField(
                    'reasonFacilityApplicable',
                    e.target.value as Form1PCRF['reasonFacilityApplicable'],
                  )
                }
                className="field-input"
              >
                <option value="Foundry">Foundry (F)</option>
                <option value="Machine Shop">Machine Shop (M)</option>
                <option value="Both">Both Foundry &amp; Machine Shop</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section C: CFT Comments (Foundry & Machine Shop) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[#111318]">3A · CFT Comments — Foundry</h4>
                <p className="text-[11px] text-[#5C6470]">
                  {foundryRequired
                    ? `Approval Status: ${form.foundryApprovalStatus || 'Pending'}`
                    : 'Not Applicable for Machine Shop-only scope'}
                </p>
              </div>
              <select
                value={form.cftFoundryFeasibility}
                onChange={(e) =>
                  updateField(
                    'cftFoundryFeasibility',
                    e.target.value as Form1PCRF['cftFoundryFeasibility'],
                  )
                }
                className="h-8 px-3 text-xs font-semibold border border-[#E4E7EC] rounded-lg bg-white"
              >
                <option value="Pending">Pending</option>
                <option value="Feasible">Feasible</option>
                <option value="Not Feasible">Not Feasible</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={form.cftCommentsFoundry}
              onChange={(e) => updateField('cftCommentsFoundry', e.target.value)}
              placeholder="Foundry CFT review comments (populated automatically on Foundry CFT approval)..."
              className="field-textarea"
            />
            <ApprovalStampField
              label="Foundry CFT Approval (Name & Date)"
              value={form.cftLeaderFoundrySign}
              date={form.cftLeaderFoundryDate}
              pendingLabel={foundryRequired ? 'Pending Foundry CFT Approval' : 'Not Applicable'}
            />
          </div>

          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[#111318]">
                  3B · CFT Comments — Machine Shop
                </h4>
                <p className="text-[11px] text-[#5C6470]">
                  {machineShopRequired
                    ? `Approval Status: ${form.machineShopApprovalStatus || 'Pending'}`
                    : 'Not Applicable for Foundry-only scope'}
                </p>
              </div>
              <select
                value={form.cftMachineShopFeasibility}
                onChange={(e) =>
                  updateField(
                    'cftMachineShopFeasibility',
                    e.target.value as Form1PCRF['cftMachineShopFeasibility'],
                  )
                }
                className="h-8 px-3 text-xs font-semibold border border-[#E4E7EC] rounded-lg bg-white"
              >
                <option value="Pending">Pending</option>
                <option value="Feasible">Feasible</option>
                <option value="Not Feasible">Not Feasible</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={form.cftCommentsMachineShop}
              onChange={(e) => updateField('cftCommentsMachineShop', e.target.value)}
              placeholder="Machine Shop CFT review comments (populated automatically on Machine Shop CFT approval)..."
              className="field-textarea"
            />
            <ApprovalStampField
              label="Machine Shop CFT Approval (Name & Date)"
              value={form.cftLeaderMachineShopSign}
              date={form.cftLeaderMachineShopDate}
              pendingLabel={
                machineShopRequired ? 'Pending Machine Shop CFT Approval' : 'Not Applicable'
              }
            />
          </div>
        </div>

        {/* Section D: Internal Approval & Customer Communication + SOP Reflection */}
        <div className="surface-card p-6 space-y-6">
          <h4 className="text-sm font-bold text-[#111318] border-b border-[#E4E7EC] pb-4">
            4 · Internal Approval &amp; Customer Communication / SOP Reflection
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="field-label">Internal Approval Status</label>
              <div className="h-10 px-3 rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] text-xs font-bold text-[#111318] flex items-center">
                {form.internalApprovalStatus}
              </div>
            </div>
            <div>
              <label className="field-label">Approving Authority</label>
              <div className="h-10 px-3 rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] text-xs font-semibold text-[#111318] flex items-center truncate">
                {form.approvingAuthority || 'Pending'}
              </div>
            </div>
            <ApprovalStampField
              label="Approving Authority (Name & Date)"
              value={form.approvingAuthoritySign}
              pendingLabel="Pending Internal Approval"
            />
            <ApprovalStampField
              label="Plant Head Approval (Name & Date)"
              value={form.plantHeadSign}
              pendingLabel="Pending Plant Head Approval"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="field-label">Customer Communication Detail</label>
              <input
                type="text"
                value={form.customerCommunicationDetail}
                onChange={(e) => updateField('customerCommunicationDetail', e.target.value)}
                placeholder="ECN / customer notification reference & handling summary..."
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Forwarded To (Next Stage)</label>
              <input
                type="text"
                value={form.forwardedTo}
                onChange={(e) => updateField('forwardedTo', e.target.value)}
                className="field-input"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-[#E4E7EC]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111318] cursor-pointer">
              <input
                type="checkbox"
                checked={form.changeReflectionInSOP}
                onChange={(e) => updateField('changeReflectionInSOP', e.target.checked)}
                className="accent-[#F28C00] w-4 h-4"
              />
              <span>Change Reflection Required in SOP</span>
            </label>
            {form.changeReflectionInSOP && (
              <input
                type="text"
                value={form.sopDocumentRef}
                onChange={(e) => updateField('sopDocumentRef', e.target.value)}
                placeholder="SOP Document Ref (e.g., SOP-MSH-4410-R04)"
                className="field-input font-mono !w-72"
              />
            )}
          </div>
        </div>
      </fieldset>
    </div>
  );
}
