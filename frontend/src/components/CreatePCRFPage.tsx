import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  Lock,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type {
  ChangeCategoryType,
  ChangeRequestRecord,
  Classification4M,
  CompanyRecord,
  CustomerRecord,
  DepartmentRecord,
  FacilityScope,
  PartMasterRecord,
  UserAccount,
} from '../types/pcms';
import { Select } from './ui/Select';
import {
  getAllowedChangeTypes,
  getAllowedFacilityScopes,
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

const LINKED_OFFICIAL_FORMS = [
  { code: 'QF/07/MRO-15', title: 'Process Change Requisition Form (PCRF)' },
  { code: 'QF/07/MRO-02', title: 'Feasibility Report for Change Request' },
  { code: 'QF/07/MKT-14', title: 'Risk Analysis Check Sheet (4M + QCD)' },
  { code: 'QF/07/MRO-03', title: 'Change Tracking Checklist (4 Stages)' },
  { code: 'QF/07/MKT-08', title: 'Timing Plan (APQP Phase I)' },
  { code: 'QF/07/MRO-16', title: 'PTR Initiation Form (PTR 1 / 2 / 3)' },
  { code: 'QF/07/MRO-05', title: 'PPAP Initiation & Production Report' },
];

type ValidationErrors = Partial<
  Record<'customer' | 'partName' | 'partNo' | 'particulars' | 'reasonForChange', string>
>;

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

  const [companyId, setCompanyId] = useState(defaultCompany?.id || '');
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
      : departments.some((d) => d.name === user.department)
      ? user.department
      : departments[0]?.name || user.department || '',
  );
  const [changeType, setChangeType] = useState<ChangeCategoryType>(allowedChangeTypes[0] || 'Process');
  const [facilityScope, setFacilityScope] = useState<FacilityScope>(initialFacilityScope);
  const [classifications, setClassifications] = useState<Classification4M[]>(['Method']);
  const [particulars, setParticulars] = useState('');
  const [currentStatus, setCurrentStatus] = useState('');
  const [changeRequired, setChangeRequired] = useState('');
  const [reasonForChange, setReasonForChange] = useState('');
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

  function clearFieldError(field: keyof ValidationErrors) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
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
        setFacilityScope(found.facility);
      }
      if (!currentStatus.trim()) {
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
          setCurrentStatus(autoDetails);
        }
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
        setFacilityScope('Machine Shop');
      } else if (comp.facilityType === 'Foundry' && allowedFacilityScopes.includes('Foundry')) {
        setFacilityScope('Foundry');
      } else if (
        comp.facilityType === 'Foundry & Machine Shop' &&
        allowedFacilityScopes.includes('Foundry & Machine Shop')
      ) {
        setFacilityScope('Foundry & Machine Shop');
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
          setFacilityScope(firstPart.facility);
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

  function handleResetForm() {
    setParticulars('');
    setCurrentStatus('');
    setChangeRequired('');
    setReasonForChange('');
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
    if (!particulars.trim()) nextErrors.particulars = 'Change particulars are required.';
    if (!reasonForChange.trim()) nextErrors.reasonForChange = 'Reason for change is required.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      notifyError('Complete required fields.');
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onCreate({
        companyId: companyId || undefined,
        companyName: selectedCompany
          ? `${selectedCompany.name} — ${selectedCompany.unitName}`
          : undefined,
        title: `${partName.trim()} — ${particulars.trim()}`,
        priority,
        createdBy: user.name,
        createdByEmployeeId: user.employeeId,
        department: department.trim() || user.department,
        customer: customer.trim(),
        partName: partName.trim(),
        partNo: partNo.trim(),
        changeType,
        facilityScope,
        classifications: classifications.length ? classifications : ['Method'],
        reasonForChange: reasonForChange.trim(),
        particulars: particulars.trim(),
        currentStatus: currentStatus.trim() || 'Baseline process state',
        changeRequired: changeRequired.trim() || reasonForChange.trim(),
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
        subtitle="QF/07/MRO-15 · Process Change Requisition Form"
        backLabel="Back to Change Requests"
        onBack={onCancel}
        actions={
          <button type="button" onClick={handleResetForm} className="btn-secondary">
            <RotateCcw className="w-4 h-4" />
            <span>Reset Form</span>
          </button>
        }
      />

      {/* Main 12-Column Workspace Layout */}
      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: Structured Requisition Form */}
        <div className="xl:col-span-8 space-y-6">
          {/* Section 1: Company, Part & Customer */}
          <section className="surface-card p-6 space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E5E7EB]">
              <Building2 className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">
                1. Customer Company &amp; Component Details
              </h3>
            </div>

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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    <optgroup
                      label={`Components for ${selectedCompany?.code || 'Selected Company'}`}
                    >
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

              <div>
                <label htmlFor="pcrf-dept" className="field-label">
                  Department
                </label>
                {departments.length > 0 ? (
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
                    placeholder="Enter department name"
                    className="field-input"
                  />
                )}
              </div>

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
            </div>
          </section>

          {/* Section 2: Change Scope & 4M Classification */}
          <section className="surface-card p-6 space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E5E7EB]">
              <Layers className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">
                2. Change Type &amp; 4M Classification
              </h3>
            </div>

            <div className="space-y-4">
              <div>
                <span className="field-label mb-1.5">
                  Change Type <span className="text-[#DC2626]">*</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {CHANGE_TYPE_OPTIONS.map((opt) => {
                    const permitted = allowedChangeTypes.includes(opt.value);
                    const active = changeType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={!permitted}
                        aria-pressed={active}
                        onClick={() => permitted && setChangeType(opt.value)}
                        className={`p-3.5 rounded-lg text-left border transition-colors ${
                          !permitted
                            ? 'bg-[#F8F9FA] text-[#9CA3AF] border-[#E5E7EB] cursor-not-allowed opacity-70'
                            : active
                              ? 'bg-[#171717] text-white border-[#171717] cursor-pointer'
                              : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{opt.label}</span>
                          {!permitted ? (
                            <Lock className="w-3.5 h-3.5 shrink-0 text-[#9CA3AF]" />
                          ) : active ? (
                            <Check className="w-3.5 h-3.5 shrink-0 text-[#F28C00]" />
                          ) : null}
                        </div>
                        <p
                          className={`text-[11px] mt-1 leading-4 ${
                            active ? 'text-neutral-300' : 'text-[#606770]'
                          }`}
                        >
                          {opt.helper}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="field-label mb-1.5">
                  Allowed Change Process <span className="text-[#DC2626]">*</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { value: 'Foundry', label: 'Casting Process (Foundry)' },
                      { value: 'Machine Shop', label: 'Machining Process (Machine Shop)' },
                      { value: 'Foundry & Machine Shop', label: 'Casting & Machining' },
                    ] as const
                  ).map((scopeOpt) => {
                    const permitted = allowedFacilityScopes.includes(scopeOpt.value);
                    const active = facilityScope === scopeOpt.value;
                    return (
                      <button
                        key={scopeOpt.value}
                        type="button"
                        disabled={!permitted}
                        aria-pressed={active}
                        onClick={() => permitted && setFacilityScope(scopeOpt.value)}
                        className={`p-3.5 rounded-lg text-left border transition-colors ${
                          !permitted
                            ? 'bg-[#F8F9FA] text-[#9CA3AF] border-[#E5E7EB] cursor-not-allowed opacity-70'
                            : active
                              ? 'bg-[#171717] text-white border-[#171717] cursor-pointer'
                              : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{scopeOpt.label}</span>
                          {!permitted ? (
                            <Lock className="w-3.5 h-3.5 shrink-0 text-[#9CA3AF]" />
                          ) : active ? (
                            <Check className="w-3.5 h-3.5 shrink-0 text-[#F28C00]" />
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <span className="field-label">4M Classification</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(['Man', 'Machine', 'Material', 'Method'] as const).map((c) => {
                  const active = classifications.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleClassification(c)}
                      className={`h-10 px-4 rounded-lg text-xs font-semibold border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                        active
                          ? 'bg-[#FFF7ED] border-[#F28C00] text-[#D97706]'
                          : 'bg-white border-[#D1D5DB] text-[#606770] hover:border-[#171717] hover:text-[#222222]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{c}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Section 3: Particulars & Technical Justification */}
          <section className="surface-card p-6 space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E5E7EB]">
              <FileText className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">
                3. Change Particulars &amp; Engineering Justification
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pcrf-particulars" className="field-label">
                  Particulars <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="pcrf-particulars"
                  type="text"
                  value={particulars}
                  aria-invalid={Boolean(errors.particulars)}
                  onChange={(e) => {
                    setParticulars(e.target.value);
                    clearFieldError('particulars');
                  }}
                  placeholder="e.g., Tooling / fixture modification, parameter change..."
                  className={`field-input ${
                    errors.particulars ? '!border-[#DC2626] ring-2 ring-[#DC2626]/15' : ''
                  }`}
                />
                {errors.particulars && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.particulars}</span>
                  </p>
                )}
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

              <div>
                <label htmlFor="pcrf-current-status" className="field-label">
                  Current Status
                </label>
                <input
                  id="pcrf-current-status"
                  type="text"
                  value={currentStatus}
                  onChange={(e) => setCurrentStatus(e.target.value)}
                  placeholder="e.g., Current CNC tooling / cycle time"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="pcrf-change-req" className="field-label">
                  Change Required
                </label>
                <input
                  id="pcrf-change-req"
                  type="text"
                  value={changeRequired}
                  onChange={(e) => setChangeRequired(e.target.value)}
                  placeholder="e.g., Proposed machining fixture / insert"
                  className="field-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pcrf-reason" className="field-label">
                Reason for Change Required <span className="text-[#DC2626]">*</span>
              </label>
              <textarea
                id="pcrf-reason"
                rows={4}
                value={reasonForChange}
                aria-invalid={Boolean(errors.reasonForChange)}
                onChange={(e) => {
                  setReasonForChange(e.target.value);
                  clearFieldError('reasonForChange');
                }}
                placeholder="Explain engineering, quality, cost, cycle time, or customer justification..."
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

            <div className="pt-6 border-t border-[#E5E7EB] flex flex-wrap items-center justify-end gap-3">
              <button type="button" onClick={onCancel} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary px-6">
                {submitting ? 'Submitting...' : 'Submit Change Request'}
              </button>
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Live Summary & Workflow Forms */}
        <aside className="xl:col-span-4 space-y-6 xl:sticky xl:top-24">
          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E5E7EB]">
              <ShieldCheck className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">Requisition Summary</h3>
            </div>
            <dl className="space-y-3.5 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-[#606770]">PCRF Format</dt>
                <dd className="font-mono font-bold text-[#222222] text-right tabular-nums">
                  PCRF-{currentYear}-XXXX
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#606770]">Initiated By</dt>
                <dd className="font-semibold text-[#222222] text-right">
                  {user.name} ({user.employeeId})
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#606770]">Role</dt>
                <dd className="font-bold text-[#D97706] text-right">{RoleDisplayLabel(user.role)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#606770]">Customer Company</dt>
                <dd className="font-semibold text-[#222222] text-right">
                  {selectedCompany ? `${selectedCompany.code} · ${selectedCompany.unitName}` : 'Not assigned'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#606770]">Part / Customer</dt>
                <dd className="font-semibold text-[#222222] text-right">
                  {partNo || customer ? (
                    <>
                      <span className="font-mono">{partNo || '—'}</span> · {customer || '—'}
                    </>
                  ) : (
                    'Not entered yet'
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#606770]">Change Type &amp; 4M</dt>
                <dd className="font-semibold text-[#222222] text-right">
                  {changeType} ({classifications.join(', ') || 'Method'})
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#606770]">Stage 1 Approval</dt>
                <dd className="font-semibold text-[#D97706] text-right">
                  {facilityScope === 'Foundry'
                    ? 'Foundry CFT'
                    : facilityScope === 'Machine Shop'
                    ? 'Machine Shop CFT'
                    : 'Foundry & Machine Shop CFT'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E5E7EB]">
              <ClipboardCheck className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">7-Stage Workflow Forms</h3>
            </div>
            <ul className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg">
              {LINKED_OFFICIAL_FORMS.map((item, idx) => (
                <li
                  key={item.code}
                  className="flex items-start gap-2.5 text-xs p-3 bg-white first:rounded-t-lg last:rounded-b-lg"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#222222] leading-4">
                      {idx + 1}. {item.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#606770] mt-0.5">{item.code}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </form>
    </div>
  );
}
