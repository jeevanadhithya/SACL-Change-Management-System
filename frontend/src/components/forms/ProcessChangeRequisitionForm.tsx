import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Plus, Save, Trash2 } from 'lucide-react';
import type {
  ChangeCategoryType,
  Classification4M,
  FacilityScope,
  Form1PCRF,
  PCRFParticularRow,
  UserAccount,
  WorkflowStageKey,
} from '../../types/pcms';
import { Select } from '../ui/Select';
import { useSilentFormAutoSave } from '../../utils/useSilentFormAutoSave';

interface ProcessChangeRequisitionFormProps {
  data: Form1PCRF;
  currentUser?: UserAccount;
  currentStage?: WorkflowStageKey;
  overallStatus?: string;
  saving: boolean;
  readOnly?: boolean;
  onSave: (updated: Form1PCRF) => Promise<void>;
  onSilentSave?: (updated: Form1PCRF) => Promise<void>;
  onDraftChange?: (draft: Form1PCRF) => void;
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
            : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#606770]'
        }`}
      >
        {hasValue ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        ) : (
          <Clock className="w-3.5 h-3.5 text-[#606770] shrink-0" />
        )}
        <span className="truncate">{hasValue ? displayValue : pendingLabel}</span>
      </div>
    </div>
  );
}

export function ProcessChangeRequisitionForm({
  data,
  currentStage,
  overallStatus,
  saving,
  readOnly = false,
  onSave,
  onSilentSave,
  onDraftChange,
}: ProcessChangeRequisitionFormProps) {
  const normalizeForm1 = (raw: Form1PCRF): Form1PCRF => ({
    ...raw,
    classifications: Array.isArray(raw?.classifications) ? raw.classifications : [],
    particularsRows: Array.isArray(raw?.particularsRows) && raw.particularsRows.length > 0
      ? raw.particularsRows
      : [
          {
            id: 'part-default-1',
            particulars: '',
            customParticular: '',
            currentStatus: '',
            changeRequired: '',
            targetFacility: raw?.facilityScope === 'Foundry' ? 'F' : raw?.facilityScope === 'Machine Shop' ? 'M' : 'F&M',
          },
        ],
  });
  const normalizedData = useMemo(() => normalizeForm1(data), [data]);
  const [form, setForm] = useState<Form1PCRF>(normalizedData);

  useSilentFormAutoSave({
    form,
    externalData: normalizedData,
    readOnly,
    onSyncExternal: setForm,
    onSilentSave,
    onDraftChange,
  });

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
          <p className="text-[11px] font-mono font-semibold text-[#606770]">
            QF/07/MRO-15 · Rev.No: 03
          </p>
          <h3 className="text-base font-bold text-[#222222]">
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
          <div className="border-b border-[#E5E7EB] pb-3">
            <h4 className="text-sm font-bold text-[#222222]">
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
                className="field-input font-mono font-bold bg-[#F8F9FA]"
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

          {/* Classification + Change Category + Facility Scope (CFT Comments) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-6 border-t border-[#E5E7EB]">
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
                          ? 'bg-[#222222] text-white border-[#222222]'
                          : 'bg-white text-[#606770] border-[#E5E7EB] hover:border-[#222222]'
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
                        : 'bg-white text-[#222222] border-[#E5E7EB] hover:border-[#222222]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="field-label">Facility Scope (CFT Comments)</span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { scope: 'Foundry', label: 'Foundry' },
                    { scope: 'Machine Shop', label: 'Machine Shop' },
                    { scope: 'Foundry & Machine Shop', label: 'Both (F & M)' },
                  ] as Array<{ scope: FacilityScope; label: string }>
                ).map(({ scope, label }) => {
                  const active = form.facilityScope === scope;
                  return (
                    <button
                      key={scope}
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        if (readOnly) return;
                        const mappedReasonScope: Form1PCRF['reasonFacilityApplicable'] =
                          scope === 'Foundry & Machine Shop' ? 'Both' : scope;
                        setForm((prev) => ({
                          ...prev,
                          facilityScope: scope,
                          reasonFacilityApplicable: mappedReasonScope,
                        }));
                      }}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                        readOnly ? 'cursor-default' : 'cursor-pointer'
                      } ${
                        active
                          ? 'bg-[#171717] text-white border-[#171717]'
                          : 'bg-white text-[#222222] border-[#E5E7EB] hover:border-[#222222]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Section B: Details of Change Required */}
        <div className="surface-card p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[#222222]">2 · Details of Change Required</h4>
              <p className="text-xs text-[#606770]">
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

          <div className="overflow-x-auto no-scrollbar border border-[#E5E7EB] rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-bold text-[#606770] uppercase tracking-wider">
                  <th className="h-10 px-4 w-64">Particulars</th>
                  <th className="h-10 px-4">Current Status</th>
                  <th className="h-10 px-4">Change Required</th>
                  {!readOnly && <th className="h-10 px-4 w-12"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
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
                          className="w-full h-9 px-3 text-xs border border-[#E5E7EB] rounded-md bg-white focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="p-3 align-top">
                        <textarea
                          rows={2}
                          value={row.currentStatus}
                          onChange={(e) =>
                            updateParticularRow(row.id, { currentStatus: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-md focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      <td className="p-3 align-top">
                        <textarea
                          rows={2}
                          value={row.changeRequired}
                          onChange={(e) =>
                            updateParticularRow(row.id, { changeRequired: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-md focus:outline-none focus:border-[#F28C00]"
                        />
                      </td>
                      {!readOnly && (
                        <td className="p-3 align-top text-center">
                          <button
                            type="button"
                            aria-label="Remove particular row"
                            onClick={() => removeParticularRow(row.id)}
                            disabled={form.particularsRows.length <= 1}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#606770] hover:text-red-600 disabled:opacity-30 cursor-pointer"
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

          <div>
            <label className="field-label">Reason for Change Required</label>
            <textarea
              rows={2}
              value={form.reasonForChange}
              onChange={(e) => updateField('reasonForChange', e.target.value)}
              className="field-textarea"
            />
          </div>
        </div>

        {/* Section C: CFT Comments — Full End-to-End Width for Single Facility, Split 50/50 for Both */}
        <div
          className={`grid grid-cols-1 ${
            foundryRequired && machineShopRequired ? 'md:grid-cols-2' : ''
          } gap-6`}
        >
          {foundryRequired && (
            <div className="surface-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[#222222]">
                    {machineShopRequired ? '3A · CFT Comments — Foundry' : '3 · CFT Comments — Foundry'}
                  </h4>
                  <p className="text-[11px] text-[#606770]">
                    Approval Status: {form.foundryApprovalStatus || 'Pending'}
                  </p>
                </div>
                <Select
                  disabled={readOnly}
                  value={form.cftFoundryFeasibility}
                  onChange={(e) =>
                    updateField(
                      'cftFoundryFeasibility',
                      e.target.value as Form1PCRF['cftFoundryFeasibility'],
                    )
                  }
                  className="h-8 min-w-[124px] px-2.5 text-xs font-semibold border border-[#D1D5DB] rounded-md bg-white text-[#222222] hover:border-[#98A2B3]"
                >
                  <option value="Pending">Pending</option>
                  <option value="Feasible">Feasible</option>
                  <option value="Not Feasible">Not Feasible</option>
                </Select>
              </div>
              <textarea
                rows={3}
                value={form.cftCommentsFoundry}
                onChange={(e) => updateField('cftCommentsFoundry', e.target.value)}
                placeholder="Foundry CFT review comments (populated automatically on Foundry CFT approval)..."
                className="field-textarea"
              />
              <div className="grid grid-cols-1 gap-3">
                {(form.foundryCftMemberSign || form.foundryCftMemberComments) && (
                  <>
                    <ApprovalStampField
                      label="Foundry CFT Review Record (Name & Date)"
                      value={form.foundryCftMemberSign}
                      date={form.foundryCftMemberDate}
                    />
                    {form.foundryCftMemberComments && (
                      <p className="text-[11px] text-[#606770] bg-[#F8F9FA] border border-[#E5E7EB] rounded-md px-3 py-2">
                        <span className="font-semibold text-[#222222]">CFT Member Notes:</span>{' '}
                        {form.foundryCftMemberComments}
                      </p>
                    )}
                  </>
                )}
                <ApprovalStampField
                  label="Foundry CFT Leader Approval (Name & Date)"
                  value={form.cftLeaderFoundrySign}
                  date={form.cftLeaderFoundryDate}
                  pendingLabel="Pending Foundry CFT Leader Approval"
                />
              </div>
            </div>
          )}

          {machineShopRequired && (
            <div className="surface-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[#222222]">
                    {foundryRequired
                      ? '3B · CFT Comments — Machine Shop'
                      : '3 · CFT Comments — Machine Shop'}
                  </h4>
                  <p className="text-[11px] text-[#606770]">
                    Approval Status: {form.machineShopApprovalStatus || 'Pending'}
                  </p>
                </div>
                <Select
                  disabled={readOnly}
                  value={form.cftMachineShopFeasibility}
                  onChange={(e) =>
                    updateField(
                      'cftMachineShopFeasibility',
                      e.target.value as Form1PCRF['cftMachineShopFeasibility'],
                    )
                  }
                  className="h-8 min-w-[124px] px-2.5 text-xs font-semibold border border-[#D1D5DB] rounded-md bg-white text-[#222222] hover:border-[#98A2B3]"
                >
                  <option value="Pending">Pending</option>
                  <option value="Feasible">Feasible</option>
                  <option value="Not Feasible">Not Feasible</option>
                </Select>
              </div>
              <textarea
                rows={3}
                value={form.cftCommentsMachineShop}
                onChange={(e) => updateField('cftCommentsMachineShop', e.target.value)}
                placeholder="Machine Shop CFT review comments (populated automatically on Machine Shop CFT approval)..."
                className="field-textarea"
              />
              <div className="grid grid-cols-1 gap-3">
                {(form.machineShopCftMemberSign || form.machineShopCftMemberComments) && (
                  <>
                    <ApprovalStampField
                      label="Machine Shop CFT Review Record (Name & Date)"
                      value={form.machineShopCftMemberSign}
                      date={form.machineShopCftMemberDate}
                    />
                    {form.machineShopCftMemberComments && (
                      <p className="text-[11px] text-[#606770] bg-[#F8F9FA] border border-[#E5E7EB] rounded-md px-3 py-2">
                        <span className="font-semibold text-[#222222]">CFT Member Notes:</span>{' '}
                        {form.machineShopCftMemberComments}
                      </p>
                    )}
                  </>
                )}
                <ApprovalStampField
                  label="Machine Shop CFT Leader Approval (Name & Date)"
                  value={form.cftLeaderMachineShopSign}
                  date={form.cftLeaderMachineShopDate}
                  pendingLabel="Pending Machine Shop CFT Leader Approval"
                />
              </div>
            </div>
          )}
        </div>

        {/* Section D: Internal Approval & Customer Communication + SOP Reflection */}
        <div className="surface-card p-6 space-y-6">
          <h4 className="text-sm font-bold text-[#222222] border-b border-[#E5E7EB] pb-4">
            4 · Internal Approval &amp; Customer Communication / SOP Reflection
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="field-label">Internal Approval Status</label>
              <div className="h-10 px-3 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-xs font-bold text-[#222222] flex items-center">
                {form.internalApprovalStatus}
              </div>
            </div>
            <div>
              <label className="field-label">Approving Authority</label>
              <div className="h-10 px-3 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-xs font-semibold text-[#222222] flex items-center truncate">
                {form.approvingAuthority || 'Pending'}
              </div>
            </div>
            <ApprovalStampField
              label="Approving Authority (Name & Date)"
              value={form.approvingAuthoritySign}
              pendingLabel="Pending Internal Approval"
            />
            {(() => {
              const allFormsCompleted = currentStage === 'CLOSURE' || overallStatus === 'Closed';
              const isPlantHeadSigned =
                form.plantHeadApproval === 'Approved' &&
                Boolean(form.plantHeadSign?.trim()) &&
                (!overallStatus || overallStatus === 'Closed' || currentStage === 'CLOSURE');
              if (isPlantHeadSigned) {
                return (
                  <ApprovalStampField
                    label="Plant Head Approval (Name & Date)"
                    value={form.plantHeadSign}
                    pendingLabel="Pending Plant Head Approval"
                  />
                );
              }
              return (
                <div>
                  <span className="field-label">Plant Head Approval (Name &amp; Date)</span>
                  <div
                    className={`min-h-10 px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
                      allFormsCompleted && overallStatus !== 'Rejected'
                        ? 'bg-[#FFF7ED] border-[#FED7AA] text-[#B45309] font-semibold'
                        : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#606770]'
                    }`}
                  >
                    <Clock
                      className={`w-3.5 h-3.5 shrink-0 ${
                        allFormsCompleted && overallStatus !== 'Rejected'
                          ? 'text-[#D97706]'
                          : 'text-[#606770]'
                      }`}
                    />
                    <span className="truncate">
                      {allFormsCompleted && overallStatus !== 'Rejected'
                        ? 'Awaiting Plant Head Final Approval'
                        : 'Awaiting Forms 1–7 Completion'}
                    </span>
                  </div>
                </div>
              );
            })()}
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

          <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-[#E5E7EB]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#222222] cursor-pointer">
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
