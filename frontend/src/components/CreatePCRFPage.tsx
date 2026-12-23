import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Layers,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  ChangeCategoryType,
  ChangeRequestRecord,
  Classification4M,
  CompanyRecord,
  CustomerRecord,
  DepartmentRecord,
  FacilityScope,
  Form1PCRF,
  PartMasterRecord,
  PCRFParticularRow,
  UserAccount,
} from '../types/pcms';
import { Select } from './ui/Select';
import {
  getAllowedChangeTypes,
  getAllowedFacilityScopes,
  getAllowedProcessLabel,
  getDivisionCftMembersLabel,
  partBelongsToCompany,
} from '../utils/workflow';
import { notifyError } from '../utils/notify';
import { RoleDisplayLabel } from './ui/StatusBadge';
import { PageHeader } from './ui/PageHeader';

interface CreatePCRFPageProps {
  user: UserAccount;
  companies: CompanyRecord[];
  departments: DepartmentRecord[];
  customers: CustomerRecord[];
  parts: PartMasterRecord[];
  initialCompanyId?: string;
  onCancel: () => void;
  onCreate: (payload: Record<string, unknown>) => Promise<ChangeRequestRecord>;
  onViewRecord?: (record: ChangeRequestRecord) => void;
}

const CHANGE_TYPE_OPTIONS: Array<{
  value: ChangeCategoryType;
  label: string;
  helper: string;
}> = [
  {
    value: 'Process',
    label: 'Process Change',
    helper: 'Manufacturing process, tooling, parameter, or method change',
  },
  {
    value: 'Product',
    label: 'Product Change',
    helper: 'Component drawing, material, or product specification change',
  },
  {
    value: 'Process & Product',
    label: 'Process & Product Change',
    helper: 'Process change that also results in a product modification',
  },
];

const FACILITY_SCOPE_OPTIONS: Array<{
  value: FacilityScope;
  label: string;
  helper: string;
}> = [
  {
    value: 'Foundry',
    label: 'Casting Process (Foundry)',
    helper: 'Melting, molding, core, sand plant, fettling, coating & casting QA',
  },
  {
    value: 'Machine Shop',
    label: 'Machining Process (Machine Shop)',
    helper: 'CNC machining, tooling, fixtures, design, NPD & machining QA',
  },
  {
    value: 'Foundry & Machine Shop',
    label: 'Casting & Machining',
    helper: 'Cross-divisional change spanning Foundry and Machine Shop',
  },
];

type ValidationErrors = Partial<
  Record<'customer' | 'partName' | 'partNo' | 'particulars' | 'reasonForChange' | 'sopDocumentRef', string>
>;

function getDefaultTargetFacility(scope: FacilityScope): 'F' | 'M' | 'F&M' {
  if (scope === 'Foundry') return 'F';
  if (scope === 'Machine Shop') return 'M';
  return 'F&M';
}

function getTargetFacilityOptions(scope: FacilityScope): Array<{ value: 'F' | 'M' | 'F&M'; label: string }> {
  if (scope === 'Foundry') return [{ value: 'F', label: 'F (Foundry)' }];
  if (scope === 'Machine Shop') return [{ value: 'M', label: 'M (Machine Shop)' }];
  return [
    { value: 'F', label: 'F (Foundry)' },
    { value: 'M', label: 'M (Machine Shop)' },
    { value: 'F&M', label: 'F&M (Both)' },
  ];
}

function getReasonFacilityOptions(scope: FacilityScope): Array<Form1PCRF['reasonFacilityApplicable']> {
  if (scope === 'Foundry') return ['Foundry', 'Other'];
  if (scope === 'Machine Shop') return ['Machine Shop', 'Other'];
  return ['Foundry', 'Machine Shop', 'Both', 'Other'];
}

function getForwardedRoute(scope: FacilityScope): string {
  if (scope === 'Foundry') return 'Foundry CFT Review & CFT Leader';
  if (scope === 'Machine Shop') return 'Machine Shop CFT Review & CFT Leader';
  return 'Foundry & Machine Shop CFT Review & Leaders';
}

export function CreatePCRFPage({
  user,
  companies,
  departments,
  customers,
  parts,
  initialCompanyId,
  onCancel,
  onCreate,
}: CreatePCRFPageProps) {
  const allowedChangeTypes = getAllowedChangeTypes(user.changeAccess, user.role);
  const allowedFacilityScopes = getAllowedFacilityScopes(user.role, user.facility);
  const permittedChangeOptions = CHANGE_TYPE_OPTIONS.filter((opt) =>
    allowedChangeTypes.includes(opt.value),
  );
  const permittedFacilityOptions = FACILITY_SCOPE_OPTIONS.filter((opt) =>
    allowedFacilityScopes.includes(opt.value),
  );
  const processOwnerLabel = getAllowedProcessLabel(user);

  const isLockedCompanyUser = user.role === 'COMPANY' && !!user.companyId;
  const defaultCompany =
    (isLockedCompanyUser ? companies.find((c) => c.id === user.companyId) : undefined) ||
    (initialCompanyId ? companies.find((c) => c.id === initialCompanyId) : undefined) ||
    (user.companyId ? companies.find((c) => c.id === user.companyId) : undefined) ||
    companies[0];

  const initialPartsForCompany = defaultCompany
    ? parts.filter((pt) => partBelongsToCompany(pt, defaultCompany.id))
    : [];
  const defaultPart = isLockedCompanyUser
    ? initialPartsForCompany[0]
    : initialPartsForCompany[0] || parts[0];

  const preferredFacilityScope: FacilityScope =
    defaultCompany?.facilityType === 'Foundry'
      ? 'Foundry'
      : defaultCompany?.facilityType === 'Foundry & Machine Shop'
      ? 'Foundry & Machine Shop'
      : 'Machine Shop';
  const initialFacilityScope: FacilityScope = allowedFacilityScopes.includes(preferredFacilityScope)
    ? preferredFacilityScope
    : allowedFacilityScopes[0] || 'Machine Shop';

  const today = new Date().toISOString().slice(0, 10);

  const [companyId, setCompanyId] = useState(defaultCompany?.id || '');
  const [requisitionDate, setRequisitionDate] = useState(today);
  const [customer, setCustomer] = useState(
    isLockedCompanyUser
      ? defaultCompany?.name || user.companyName || ''
      : defaultCompany?.name || defaultPart?.customer || customers[0]?.name || '',
  );
  const [selectedPartNo, setSelectedPartNo] = useState(defaultPart?.partNumber || '');
  const [partName, setPartName] = useState(defaultPart?.partName || '');
  const [partNo, setPartNo] = useState(defaultPart?.partNumber || '');
  const [department, setDepartment] = useState(
    isLockedCompanyUser
      ? user.department || defaultCompany?.unitName || 'Customer Portal'
      : user.department || departments[0]?.name || '',
  );
  const [changeType, setChangeType] = useState<ChangeCategoryType>(allowedChangeTypes[0] || 'Process');
  const [facilityScope, setFacilityScope] = useState<FacilityScope>(initialFacilityScope);
  const [classifications, setClassifications] = useState<Classification4M[]>(['Method']);
  const [reasonFacilityApplicable, setReasonFacilityApplicable] =
    useState<Form1PCRF['reasonFacilityApplicable']>(
      initialFacilityScope === 'Foundry'
        ? 'Foundry'
        : initialFacilityScope === 'Machine Shop'
        ? 'Machine Shop'
        : 'Both',
    );
  const [particularsRows, setParticularsRows] = useState<PCRFParticularRow[]>([
    {
      id: `part-row-1`,
      particulars: '',
      customParticular: '',
      currentStatus: '',
      changeRequired: '',
      targetFacility: getDefaultTargetFacility(initialFacilityScope),
    },
  ]);
  const [reasonForChange, setReasonForChange] = useState('');
  const [customerCommunicationDetail, setCustomerCommunicationDetail] = useState('');
  const [changeReflectionInSOP, setChangeReflectionInSOP] = useState(false);
  const [sopDocumentRef, setSopDocumentRef] = useState('');
  const [priority, setPriority] = useState<'Critical' | 'High' | 'Normal'>('High');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const selectedCompany = companies.find((c) => c.id === companyId);
  const companySpecificParts = companyId
    ? parts.filter((pt) => partBelongsToCompany(pt, companyId))
    : [];
  const otherMasterParts = isLockedCompanyUser
    ? []
    : companyId
    ? parts.filter((pt) => !partBelongsToCompany(pt, companyId))
    : parts;
  const selectedPartObj = parts.find(
    (pt) => pt.partNumber.toUpperCase() === (selectedPartNo || partNo).trim().toUpperCase(),
  );

  const targetFacilityOptions = getTargetFacilityOptions(facilityScope);
  const reasonFacilityOptions = getReasonFacilityOptions(facilityScope);
  const forwardedTo = getForwardedRoute(facilityScope);

  function clearFieldError(field: keyof ValidationErrors) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function applyFacilityScope(nextScope: FacilityScope) {
    if (!allowedFacilityScopes.includes(nextScope)) return;
    setFacilityScope(nextScope);
    const nextTarget = getDefaultTargetFacility(nextScope);
    setParticularsRows((prev) =>
      prev.map((row) => ({
        ...row,
        targetFacility: nextScope === 'Foundry & Machine Shop' ? row.targetFacility : nextTarget,
      })),
    );
    const nextReasonOptions = getReasonFacilityOptions(nextScope);
    if (!nextReasonOptions.includes(reasonFacilityApplicable)) {
      setReasonFacilityApplicable(nextScope === 'Foundry & Machine Shop' ? 'Both' : nextScope);
    }
  }

  function handlePartPick(pNum: string) {
    setSelectedPartNo(pNum);
    const found = parts.find((p) => p.partNumber === pNum);
    if (found) {
      setPartName(found.partName);
      setPartNo(found.partNumber);
      clearFieldError('partName');
      clearFieldError('partNo');
      setCustomer(
        isLockedCompanyUser
          ? selectedCompany?.name || customer
          : selectedCompany?.name || found.customer || customer,
      );
      clearFieldError('customer');
      if (allowedFacilityScopes.includes(found.facility)) {
        applyFacilityScope(found.facility);
      }
      const autoDetails = [
        found.materialGrade ? `Material: ${found.materialGrade}` : '',
        found.processType ? `Process: ${found.processType}` : '',
        found.drawingNumber
          ? `Drg: ${found.drawingNumber} (${found.currentRevision})`
          : `Rev: ${found.currentRevision}`,
        found.specifications ? `Specs: ${found.specifications}` : '',
      ]
        .filter(Boolean)
        .join(' | ');
      if (autoDetails) {
        setParticularsRows((prev) =>
          prev.map((row, idx) =>
            idx === 0 && !row.currentStatus.trim() ? { ...row, currentStatus: autoDetails } : row,
          ),
        );
      }
    }
  }

  function handleCompanyPick(compId: string) {
    setCompanyId(compId);
    const comp = companies.find((c) => c.id === compId);
    if (comp) {
      setCustomer(comp.name);
      clearFieldError('customer');
      if (comp.facilityType === 'Machine Shop' && allowedFacilityScopes.includes('Machine Shop')) {
        applyFacilityScope('Machine Shop');
      } else if (comp.facilityType === 'Foundry' && allowedFacilityScopes.includes('Foundry')) {
        applyFacilityScope('Foundry');
      } else if (
        comp.facilityType === 'Foundry & Machine Shop' &&
        allowedFacilityScopes.includes('Foundry & Machine Shop')
      ) {
        applyFacilityScope('Foundry & Machine Shop');
      }
      const compParts = parts.filter((pt) => partBelongsToCompany(pt, comp.id));
      if (compParts.length > 0) {
        const firstPart = compParts[0];
        setSelectedPartNo(firstPart.partNumber);
        setPartName(firstPart.partName);
        setPartNo(firstPart.partNumber);
        clearFieldError('partName');
        clearFieldError('partNo');
        setCustomer(comp.name);
        if (allowedFacilityScopes.includes(firstPart.facility)) {
          applyFacilityScope(firstPart.facility);
        }
      } else {
        setSelectedPartNo('');
        setPartName('');
        setPartNo('');
      }
    }
  }

  function toggleClassification(c: Classification4M) {
    setClassifications((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c],
    );
  }

  function addParticularRow() {
    setParticularsRows((prev) => [
      ...prev,
      {
        id: `part-row-${Date.now()}-${prev.length + 1}`,
        particulars: '',
        customParticular: '',
        currentStatus: '',
        changeRequired: '',
        targetFacility: getDefaultTargetFacility(facilityScope),
      },
    ]);
  }

  function updateParticularRow(id: string, patch: Partial<PCRFParticularRow>) {
    setParticularsRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
    clearFieldError('particulars');
  }

  function removeParticularRow(id: string) {
    setParticularsRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  }

  function handleResetForm() {
    setRequisitionDate(today);
    setParticularsRows([
      {
        id: `part-row-${Date.now()}`,
        particulars: '',
        customParticular: '',
        currentStatus: '',
        changeRequired: '',
        targetFacility: getDefaultTargetFacility(facilityScope),
      },
    ]);
    setReasonForChange('');
    setCustomerCommunicationDetail('');
    setChangeReflectionInSOP(false);
    setSopDocumentRef('');
    setClassifications(['Method']);
    setPriority('High');
    setErrors({});
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!allowedChangeTypes.includes(changeType)) {
      notifyError('Not authorized for this change type.');
      return;
    }
    if (!allowedFacilityScopes.includes(facilityScope)) {
      notifyError('Not authorized for this change process.');
      return;
    }

    const nextErrors: ValidationErrors = {};
    if (!customer.trim()) nextErrors.customer = 'Customer company is required.';
    if (!partName.trim()) nextErrors.partName = 'Part name is required.';
    if (!partNo.trim()) nextErrors.partNo = 'Part number is required.';
    const hasInvalidRow = particularsRows.some((row) => {
      const label =
        row.particulars === 'Any Other' ? (row.customParticular || '').trim() : row.particulars.trim();
      return !label || !row.changeRequired.trim();
    });
    if (hasInvalidRow) {
      nextErrors.particulars = 'Each row needs Particulars and Change Required details.';
    }
    if (!reasonForChange.trim()) nextErrors.reasonForChange = 'Reason for change is required.';
    if (changeReflectionInSOP && !sopDocumentRef.trim()) {
      nextErrors.sopDocumentRef = 'Enter the SOP document reference when SOP reflection is checked.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      notifyError('Complete all required Process Change Requisition fields.');
      return;
    }

    const firstRow = particularsRows[0];
    const firstLabel =
      firstRow.particulars === 'Any Other' && firstRow.customParticular?.trim()
        ? firstRow.customParticular.trim()
        : firstRow.particulars.trim();

    setErrors({});
    setSubmitting(true);
    try {
      await onCreate({
        companyId: companyId || undefined,
        companyName: selectedCompany
          ? `${selectedCompany.name} — ${selectedCompany.unitName}`
          : undefined,
        title: `${partName.trim()} — ${firstLabel}`,
        priority,
        createdBy: user.name,
        createdByEmployeeId: user.employeeId,
        requisitionBy: user.name,
        date: requisitionDate,
        department: department.trim() || user.department,
        customer: customer.trim(),
        partName: partName.trim(),
        partNo: partNo.trim(),
        changeType,
        facilityScope,
        classifications: classifications.length ? classifications : ['Method'],
        particularsRows,
        particulars: firstLabel,
        currentStatus: firstRow.currentStatus.trim() || 'Baseline process state',
        changeRequired: firstRow.changeRequired.trim() || reasonForChange.trim(),
        reasonForChange: reasonForChange.trim(),
        reasonFacilityApplicable,
        customerCommunicationDetail: customerCommunicationDetail.trim(),
        changeReflectionInSOP,
        sopDocumentRef: changeReflectionInSOP ? sopDocumentRef.trim() : '',
        forwardedTo,
        dueDate,
        currentRevision: selectedPartObj?.currentRevision,
        drawingNumber: selectedPartObj?.drawingNumber,
        materialGrade: selectedPartObj?.materialGrade,
        processType: selectedPartObj?.processType,
        specifications: selectedPartObj?.specifications,
      });
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const currentYear = new Date().getFullYear();

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Change Request"
        subtitle={`QF/07/MRO-15 · Process Change Requisition Form${processOwnerLabel ? ` · ${processOwnerLabel}` : ''}`}
        backLabel="Back to Change Requests"
        onBack={onCancel}
        actions={
          <button type="button" onClick={handleResetForm} className="btn-secondary">
            <RotateCcw className="w-4 h-4" />
            <span>Reset Form</span>
          </button>
        }
      />

      {/* Full-Width Requisition Workspace */}
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Top Horizontal Card: Requisition Summary + Current & Next Approval Routing */}
        <div className="surface-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">Requisition Summary</h3>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#606770]">PCRF Format</span>
              <span className="font-mono font-bold text-[#222222] tabular-nums">
                {partNo ? `${partNo.toUpperCase()}/001/01` : `PCRF-${currentYear}-XXXX`}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-3 text-xs">
            <div className="min-w-0">
              <dt className="text-[11px] text-[#606770]">Initiated By</dt>
              <dd className="font-semibold text-[#222222] mt-0.5 truncate" title={`${user.name} (${user.employeeId})`}>
                {user.name} ({user.employeeId})
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[#606770]">Role</dt>
              <dd className="font-semibold text-[#D97706] mt-0.5 truncate">
                {RoleDisplayLabel(user.role)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[#606770]">Customer Company</dt>
              <dd
                className="font-semibold text-[#222222] mt-0.5 truncate"
                title={
                  selectedCompany
                    ? `${selectedCompany.code} · ${selectedCompany.name}`
                    : customer.trim() || 'Select Customer'
                }
              >
                {selectedCompany
                  ? `${selectedCompany.code} · ${selectedCompany.name}`
                  : customer.trim() || 'Select Customer'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[#606770]">Part / Component</dt>
              <dd
                className="font-semibold text-[#222222] mt-0.5 truncate"
                title={
                  partNo.trim()
                    ? `${partNo.trim()} · ${partName.trim() || customer.trim()}`
                    : partName.trim() || 'Select Part'
                }
              >
                {partNo.trim()
                  ? `${partNo.trim()} · ${partName.trim() || customer.trim()}`
                  : partName.trim() || 'Select Part'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[#606770]">Change Type &amp; 4M</dt>
              <dd className="font-semibold text-[#222222] mt-0.5 truncate">
                {changeType} ({classifications.join(', ') || 'Method'})
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[#606770]">Stage 1 Approval</dt>
              <dd className="font-semibold text-[#D97706] mt-0.5 truncate">
                {facilityScope === 'Foundry'
                  ? 'Foundry CFT'
                  : facilityScope === 'Machine Shop'
                  ? 'Machine Shop CFT'
                  : 'Foundry & Machine Shop CFT'}
              </dd>
            </div>
          </dl>

          {/* Horizontal Current & Next Approval Routing */}
          <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#F28C00]" />
                <span className="text-xs font-bold text-[#222222]">
                  Approval Routing
                </span>
              </div>
              <span className="text-[11px] text-[#606770]">
                Current: <strong className="text-[#15803D]">Initiator Entry</strong> · Next on Submit:{' '}
                <strong className="text-[#D97706]">{getDivisionCftMembersLabel(facilityScope)}</strong>
              </span>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                {
                  step: 1,
                  state: 'current' as const,
                  title: '1. Initiator (Form Entry)',
                  detail: `${user.name} · stamped on submit`,
                },
                {
                  step: 2,
                  state: 'next' as const,
                  title: `2. ${getDivisionCftMembersLabel(facilityScope)}`,
                  detail: 'Next · Review & recommend or return',
                },
                {
                  step: 3,
                  state: 'upcoming' as const,
                  title:
                    facilityScope === 'Foundry'
                      ? '3. Foundry CFT Leader'
                      : facilityScope === 'Machine Shop'
                      ? '3. Machine Shop CFT Leader'
                      : '3. Division CFT Leaders',
                  detail: 'Stage 1 approval & sign-off',
                },
                {
                  step: 4,
                  state: 'upcoming' as const,
                  title: '4. Forms 2–7 & SOPs',
                  detail: 'Sequential stage approvals',
                },
                {
                  step: 5,
                  state: 'upcoming' as const,
                  title: '5. Plant Head Approval',
                  detail: 'Final sign-off after Forms 1–7',
                },
              ].map((item) => (
                <li
                  key={item.step}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border ${
                    item.state === 'current'
                      ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                      : item.state === 'next'
                      ? 'bg-[#FFF7ED] border-[#FED7AA]'
                      : 'bg-[#F8F9FA] border-[#E5E7EB]'
                  }`}
                >
                  {item.state === 'current' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  ) : item.state === 'next' ? (
                    <Clock className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                  ) : (
                    <span className="w-4 h-4 rounded-full bg-[#E5E7EB] text-[#606770] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {item.step}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold leading-4 truncate ${
                        item.state === 'current'
                          ? 'text-[#166534]'
                          : item.state === 'next'
                          ? 'text-[#9A3412]'
                          : 'text-[#222222]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 leading-4 truncate ${
                        item.state === 'current'
                          ? 'text-[#15803D]'
                          : item.state === 'next'
                          ? 'text-[#B45309]'
                          : 'text-[#606770]'
                      }`}
                    >
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Full QF/07/MRO-15 Initiation Form */}
        <div className="space-y-6">
          {/* Section 1: Requisition Header & Component Details */}
          <section className="surface-card p-6 space-y-5">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E5E7EB]">
              <Building2 className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">
                1. Requisition Header &amp; Component Details
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="field-label">Requisition By</label>
                <input
                  type="text"
                  readOnly
                  value={`${user.name} (${user.employeeId})`}
                  className="field-input bg-[#F8F9FA] text-[#222222] font-medium"
                />
              </div>
              <div>
                <label htmlFor="pcrf-date" className="field-label">
                  Requisition Date
                </label>
                <input
                  id="pcrf-date"
                  type="date"
                  value={requisitionDate}
                  onChange={(e) => setRequisitionDate(e.target.value)}
                  className="field-input font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="pcrf-dept" className="field-label">
                  Department / Process Owner
                </label>
                {departments.length > 0 && user.role === 'ADMIN' ? (
                  <Select
                    id="pcrf-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Select department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <input
                    id="pcrf-dept"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Department / Process Owner"
                    className="field-input"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pcrf-company" className="field-label">
                  Customer Company
                </label>
                <Select
                  id="pcrf-company"
                  value={companyId}
                  disabled={isLockedCompanyUser}
                  onChange={(e) => handleCompanyPick(e.target.value)}
                  className="field-input"
                >
                  <option value="">
                    {companies.length === 0
                      ? 'No customer companies registered yet'
                      : 'Select customer company'}
                  </option>
                  {companies.map((comp) => (
                    <option key={comp.id} value={comp.id}>
                      {comp.code} — {comp.name} ({comp.unitName})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label htmlFor="pcrf-customer" className="field-label">
                  Customer Name <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="pcrf-customer"
                  type="text"
                  list={isLockedCompanyUser ? undefined : 'pcrf-customers-datalist'}
                  value={customer}
                  readOnly={isLockedCompanyUser}
                  aria-invalid={Boolean(errors.customer)}
                  onChange={(e) => {
                    if (!isLockedCompanyUser) {
                      setCustomer(e.target.value);
                      clearFieldError('customer');
                    }
                  }}
                  placeholder="Customer company name"
                  className={`field-input ${
                    isLockedCompanyUser ? 'bg-[#F5F6F7] cursor-not-allowed' : ''
                  } ${errors.customer ? '!border-[#DC2626] ring-2 ring-[#DC2626]/15' : ''}`}
                />
                {errors.customer && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.customer}</span>
                  </p>
                )}
                {!isLockedCompanyUser && (companies.length > 0 || customers.length > 0) && (
                  <datalist id="pcrf-customers-datalist">
                    {companies.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                    {customers.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="pcrf-part-select" className="field-label">
                  Manufactured Component
                </label>
                <Select
                  id="pcrf-part-select"
                  value={selectedPartNo}
                  onChange={(e) => handlePartPick(e.target.value)}
                  className="field-input"
                >
                  <option value="">
                    {parts.length === 0
                      ? 'No components linked yet — enter details below'
                      : 'Choose a component...'}
                  </option>
                  {companySpecificParts.length > 0 && (
                    <optgroup label={`Components for ${selectedCompany?.code || 'Selected Company'}`}>
                      {companySpecificParts.map((pt) => (
                        <option key={pt.id} value={pt.partNumber}>
                          {pt.partNumber} — {pt.partName} ({pt.currentRevision})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherMasterParts.length > 0 && (
                    <optgroup label="Other Master Parts">
                      {otherMasterParts.map((pt) => (
                        <option key={pt.id} value={pt.partNumber}>
                          {pt.partNumber} — {pt.partName} ({pt.currentRevision})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </Select>
              </div>

              <div>
                <label htmlFor="pcrf-part-name" className="field-label">
                  Part Name <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="pcrf-part-name"
                  type="text"
                  value={partName}
                  aria-invalid={Boolean(errors.partName)}
                  onChange={(e) => {
                    setPartName(e.target.value);
                    clearFieldError('partName');
                  }}
                  placeholder="Enter component / part name"
                  className={`field-input ${
                    errors.partName ? '!border-[#DC2626] ring-2 ring-[#DC2626]/15' : ''
                  }`}
                />
                {errors.partName && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.partName}</span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="pcrf-part-no" className="field-label">
                  Part Number <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="pcrf-part-no"
                  type="text"
                  value={partNo}
                  aria-invalid={Boolean(errors.partNo)}
                  onChange={(e) => {
                    setPartNo(e.target.value);
                    clearFieldError('partNo');
                  }}
                  placeholder="Enter drawing / part number"
                  className={`field-input font-mono ${
                    errors.partNo ? '!border-[#DC2626] ring-2 ring-[#DC2626]/15' : ''
                  }`}
                />
                {errors.partNo && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.partNo}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pcrf-priority" className="field-label">
                  Priority
                </label>
                <Select
                  id="pcrf-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'Critical' | 'High' | 'Normal')}
                  className="field-input"
                >
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </Select>
              </div>

              <div>
                <label htmlFor="pcrf-due-date" className="field-label">
                  Target Due Date
                </label>
                <input
                  id="pcrf-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="field-input font-mono tabular-nums"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Clean Minimal Classification, Change Category & Process Area */}
          <section className="surface-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#F28C00]" />
                <h3 className="text-[15px] font-bold text-[#222222]">
                  2. Classification &amp; Change Category
                </h3>
              </div>
              <span className="text-xs font-medium text-[#606770]">
                {user.name} ·{' '}
                {user.facility === 'Foundry'
                  ? 'Casting Process'
                  : user.facility === 'Machine Shop'
                  ? 'Machining Process'
                  : user.department}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5">
                <span className="field-label block mb-2">Classification (4M)</span>
                <div className="flex flex-wrap gap-2">
                  {(['Man', 'Machine', 'Material', 'Method'] as const).map((c) => {
                    const active = classifications.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleClassification(c)}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#222222] text-white border-[#222222]'
                            : 'bg-white text-[#606770] border-[#E5E7EB] hover:border-[#222222] hover:text-[#222222]'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4">
                <span className="field-label block mb-2">
                  Change Category <span className="text-[#DC2626]">*</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {permittedChangeOptions.map((opt) => {
                    const active = changeType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setChangeType(opt.value)}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#F28C00] text-white border-[#F28C00]'
                            : 'bg-white text-[#222222] border-[#E5E7EB] hover:border-[#222222]'
                        }`}
                      >
                        {opt.value}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3">
                <span className="field-label block mb-2">
                  Process Area <span className="text-[#DC2626]">*</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {permittedFacilityOptions.map((scopeOpt) => {
                    const active = facilityScope === scopeOpt.value;
                    return (
                      <button
                        key={scopeOpt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyFacilityScope(scopeOpt.value)}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#171717] text-white border-[#171717]'
                            : 'bg-white text-[#222222] border-[#E5E7EB] hover:border-[#222222]'
                        }`}
                      >
                        {scopeOpt.value === 'Foundry'
                          ? 'Casting (Foundry)'
                          : scopeOpt.value === 'Machine Shop'
                          ? 'Machining (Machine Shop)'
                          : 'Both'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {facilityScope === 'Foundry & Machine Shop' && (
              <div className="pt-3 border-t border-[#E5E7EB] max-w-xs">
                <label htmlFor="pcrf-reason-facility" className="field-label">
                  Reason Applicable Facility
                </label>
                <Select
                  id="pcrf-reason-facility"
                  value={reasonFacilityApplicable}
                  onChange={(e) =>
                    setReasonFacilityApplicable(e.target.value as Form1PCRF['reasonFacilityApplicable'])
                  }
                  className="field-input"
                >
                  {reasonFacilityOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </section>

          {/* Section 3: Neat & Minimal 3-Column Details of Change Required Table (No Dropdown) */}
          <section className="surface-card p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-[15px] font-bold text-[#222222]">
                  3 · Details of Change Required
                </h3>
                <p className="text-xs text-[#606770]">
                  Enter the affected particulars, current status, and required engineering change.
                </p>
              </div>
              <button type="button" onClick={addParticularRow} className="btn-compact">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Particular Row</span>
              </button>
            </div>

            {errors.particulars && (
              <p role="alert" className="text-xs font-medium text-[#DC2626] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.particulars}</span>
              </p>
            )}

            <div className="overflow-x-auto no-scrollbar border border-[#E5E7EB] rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-bold text-[#606770] uppercase tracking-wider">
                    <th className="h-10 px-4 w-64">
                      Particulars <span className="text-[#DC2626]">*</span>
                    </th>
                    <th className="h-10 px-4">Current Status</th>
                    <th className="h-10 px-4">
                      Change Required <span className="text-[#DC2626]">*</span>
                    </th>
                    {facilityScope === 'Foundry & Machine Shop' && (
                      <th className="h-10 px-4 w-32">Facility</th>
                    )}
                    <th className="h-10 px-4 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {particularsRows.map((row) => {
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
                            className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-md bg-white focus:outline-none focus:border-[#F28C00]"
                          />
                        </td>
                        <td className="p-3 align-top">
                          <textarea
                            rows={2}
                            value={row.changeRequired}
                            onChange={(e) =>
                              updateParticularRow(row.id, { changeRequired: e.target.value })
                            }
                            className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-md bg-white focus:outline-none focus:border-[#F28C00]"
                          />
                        </td>
                        {facilityScope === 'Foundry & Machine Shop' && (
                          <td className="p-3 align-top">
                            <Select
                              value={row.targetFacility}
                              onChange={(e) =>
                                updateParticularRow(row.id, {
                                  targetFacility: e.target.value as PCRFParticularRow['targetFacility'],
                                })
                              }
                              className="w-full h-9 px-2.5 text-xs border border-[#E5E7EB] rounded-md bg-white"
                            >
                              {targetFacilityOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.value}
                                </option>
                              ))}
                            </Select>
                          </td>
                        )}
                        <td className="p-3 align-top text-center">
                          <button
                            type="button"
                            aria-label="Remove particular row"
                            onClick={() => removeParticularRow(row.id)}
                            disabled={particularsRows.length <= 1}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#606770] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div>
              <label htmlFor="pcrf-reason" className="field-label">
                Reason for Change Required <span className="text-[#DC2626]">*</span>
              </label>
              <textarea
                id="pcrf-reason"
                rows={2}
                value={reasonForChange}
                aria-invalid={Boolean(errors.reasonForChange)}
                onChange={(e) => {
                  setReasonForChange(e.target.value);
                  clearFieldError('reasonForChange');
                }}
                placeholder="Explain engineering, quality, cost, cycle time, safety, or customer justification..."
                className={`field-textarea ${
                  errors.reasonForChange ? '!border-[#DC2626] ring-2 ring-[#DC2626]/15' : ''
                }`}
              />
              {errors.reasonForChange && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.reasonForChange}</span>
                </p>
              )}
            </div>
          </section>

          {/* Section 4: Customer Communication, SOP Reflection & Routing */}
          <section className="surface-card p-6 space-y-5">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E5E7EB]">
              <ClipboardCheck className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">
                4. Customer Communication &amp; SOP Reflection
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-7">
                <label htmlFor="pcrf-cust-comm" className="field-label">
                  Customer Communication Detail
                </label>
                <input
                  id="pcrf-cust-comm"
                  type="text"
                  value={customerCommunicationDetail}
                  onChange={(e) => setCustomerCommunicationDetail(e.target.value)}
                  placeholder="ECN / customer notification reference & handling summary..."
                  className="field-input"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="field-label">Approval Route</label>
                <input
                  type="text"
                  readOnly
                  value={forwardedTo}
                  className="field-input bg-[#F8F9FA] text-[#222222] font-medium"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#222222] cursor-pointer">
                <input
                  type="checkbox"
                  checked={changeReflectionInSOP}
                  onChange={(e) => {
                    setChangeReflectionInSOP(e.target.checked);
                    clearFieldError('sopDocumentRef');
                  }}
                  className="accent-[#F28C00] w-4 h-4"
                />
                <span>Change Reflection Required in SOP</span>
              </label>

              {changeReflectionInSOP && (
                <div className="flex-1 min-w-[240px]">
                  <input
                    type="text"
                    value={sopDocumentRef}
                    onChange={(e) => {
                      setSopDocumentRef(e.target.value);
                      clearFieldError('sopDocumentRef');
                    }}
                    placeholder="SOP Document Ref (e.g., SOP-FDY-4410-R04)"
                    className={`field-input font-mono ${
                      errors.sopDocumentRef ? '!border-[#DC2626] ring-2 ring-[#DC2626]/15' : ''
                    }`}
                  />
                  {errors.sopDocumentRef && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626]">
                      {errors.sopDocumentRef}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="pt-5 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#606770]">
                Upon submission, this request is routed to{' '}
                <span className="font-semibold text-[#222222]">
                  {getDivisionCftMembersLabel(facilityScope)}
                </span>{' '}
                for review.
              </p>
              <div className="flex items-center gap-3">
                <button type="button" onClick={onCancel} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary px-6">
                  {submitting ? 'Submitting...' : 'Submit Change Request'}
                </button>
              </div>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
}
