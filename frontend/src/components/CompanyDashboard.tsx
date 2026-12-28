import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Cog,
  FileText,
  FolderOpen,
  Mail,
  MapPin,
  Package,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  ChangeRequestRecord,
  CompanyRecord,
  PartMasterRecord,
  UserAccount,
} from '../types/pcms';
import { partBelongsToCompany, WORKFLOW_STAGE_ORDER } from '../utils/workflow';
import { notifyError, notifySuccess } from '../utils/notify';
import { RoleDisplayLabel, StatusText } from './ui/StatusBadge';
import { Select } from './ui/Select';
import { PageHeader } from './ui/PageHeader';
import { EmptyState } from './ui/EmptyState';
import { IndustrialImage } from './ui/IndustrialVisual';
import type { PrintFormSelection } from './print/OfficialFormsPrintTemplates';
import { useJQueryDynamicAlignment } from '../utils/jqueryDynamicAlign';
import sakthiFacilityFoundryImg from '../assets/images/sakthi-facility-foundry.webp';
import sakthiFacilityCncImg from '../assets/images/sakthi-facility-cnc.webp';

interface CompanyDashboardProps {
  user: UserAccount;
  company: CompanyRecord | null;
  users: UserAccount[];
  parts: PartMasterRecord[];
  pcrfs: ChangeRequestRecord[];
  onCreatePart: (payload: Partial<PartMasterRecord>) => Promise<void>;
  onDeletePart: (id: string) => Promise<void>;
  onOpenPCRF: (id: string) => void;
  onPrintForm?: (pcrfId: string, formKey: PrintFormSelection) => void;
  onCreatePCRF: (companyId?: string) => void;
}

export function CompanyDashboard({
  user,
  company,
  users,
  parts,
  pcrfs,
  onCreatePart,
  onDeletePart,
  onOpenPCRF,
  onPrintForm,
  onCreatePCRF,
}: CompanyDashboardProps) {
  const companyId = company?.id || user.companyId || '';
  const companyCode = company?.code || user.companyCode || 'COMPANY';
  const companyName = company?.name || user.companyName || user.department || 'Customer Company Workspace';
  const facilityScope = company?.facilityType || user.facility || 'Machine Shop';

  const companyUsers = users.filter((u) => u.companyId === companyId);
  const companyParts = parts.filter((pt) => partBelongsToCompany(pt, companyId));
  const companyPcrfs = pcrfs.filter((p) => p.companyId === companyId);
  const closedPcrfsCount = companyPcrfs.filter((p) => p.overallStatus === 'Closed').length;
  const companyDocuments = companyPcrfs.flatMap((p) =>
    (p.documents || []).map((doc) => ({
      ...doc,
      pcrfId: p.id,
      pcrfNo: p.pcrfNo,
      partName: p.form1.partName,
    })),
  );

  const [activeTab, setActiveTab] = useState<'overview' | 'account' | 'parts' | 'documents'>('overview');
  const accountTableRef = useRef<HTMLDivElement>(null);
  const partsTableRef = useRef<HTMLDivElement>(null);
  const companyPcrfTableRef = useRef<HTMLDivElement>(null);

  useJQueryDynamicAlignment(accountTableRef, undefined, [activeTab, companyUsers.length]);
  useJQueryDynamicAlignment(partsTableRef, undefined, [activeTab, companyParts.length]);
  useJQueryDynamicAlignment(companyPcrfTableRef, undefined, [activeTab, companyPcrfs.length]);

  // Add Manufactured Part state
  const [showAddPart, setShowAddPart] = useState(false);
  const [partNumber, setPartNumber] = useState('');
  const [partName, setPartName] = useState('');
  const [partDrawing, setPartDrawing] = useState('');
  const [partRev, setPartRev] = useState('Rev 01');
  const [partMaterial, setPartMaterial] = useState('');
  const [partProcess, setPartProcess] = useState('');
  const [partFacility, setPartFacility] = useState<PartMasterRecord['facility']>(
    facilityScope === 'Foundry'
      ? 'Foundry'
      : facilityScope === 'Foundry & Machine Shop'
      ? 'Foundry & Machine Shop'
      : 'Machine Shop',
  );
  const [partSpecs, setPartSpecs] = useState('');
  const [partSaving, setPartSaving] = useState(false);

  async function handleCreateManufacturedPart(e: React.FormEvent) {
    e.preventDefault();
    if (!partNumber.trim() || !partName.trim()) {
      notifyError('Part number and name required.');
      return;
    }
    setPartSaving(true);
    try {
      await onCreatePart({
        companyId: companyId || undefined,
        partNumber: partNumber.trim().toUpperCase(),
        partName: partName.trim(),
        customer: companyName,
        facility: partFacility,
        currentRevision: partRev.trim() || 'Rev 01',
        drawingNumber: partDrawing.trim(),
        materialGrade: partMaterial.trim(),
        processType: partProcess.trim(),
        specifications: partSpecs.trim(),
      });
      notifySuccess('Part added.');
      setPartNumber('');
      setPartName('');
      setPartDrawing('');
      setPartRev('Rev 01');
      setPartMaterial('');
      setPartProcess('');
      setPartSpecs('');
      setShowAddPart(false);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to add part.');
    } finally {
      setPartSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="relative rounded-xl overflow-hidden bg-[#121417] border border-[#262626] shadow-sm ux-img-zoom">
        <IndustrialImage
          src={facilityScope === 'Foundry' ? sakthiFacilityFoundryImg : sakthiFacilityCncImg}
          alt={`${companyName} manufacturing facility`}
          className="absolute inset-0 w-full h-full pointer-events-none"
          imgClassName="opacity-30"
          fallbackLabel={companyName}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(96deg, rgba(16, 18, 22, 0.90) 0%, rgba(16, 18, 22, 0.72) 56%, rgba(16, 18, 22, 0.50) 100%)',
          }}
        />
        <div className="relative z-10 px-6 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#F28C00]">
              Sakthi Auto Partner Portal · {companyCode}
            </p>
            <h2 className="text-[22px] sm:text-[24px] leading-tight font-bold text-white tracking-[-0.02em]">
              Welcome, {user.name}.
            </h2>
            <p className="text-[13px] text-neutral-300 truncate">
              {companyName} · {facilityScope}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCreatePCRF(companyId || undefined)}
            className="btn-primary shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Change Request</span>
          </button>
        </div>
      </section>
      <div className="sr-only">
        <PageHeader title={companyName} />
      </div>

      {/* Company Details Summary Card */}
      {company && (
        <section className="surface-card p-6">
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] space-y-1.5">
              <dt className="text-[#606770] flex items-center gap-2 font-medium">
                <MapPin className="w-4 h-4 text-[#F28C00] shrink-0" /> Location
              </dt>
              <dd className="font-bold text-[#222222]">{company.location}</dd>
            </div>
            <div className="p-4 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] space-y-1.5">
              <dt className="text-[#606770] flex items-center gap-2 font-medium">
                <Cog className="w-4 h-4 text-[#F28C00] shrink-0" /> Facility Scope
              </dt>
              <dd className="font-bold text-[#222222]">{company.facilityType}</dd>
            </div>
            <div className="p-4 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] space-y-1.5">
              <dt className="text-[#606770] flex items-center gap-2 font-medium">
                <ShieldCheck className="w-4 h-4 text-[#F28C00] shrink-0" /> GST / Reg. No.
              </dt>
              <dd className="font-mono font-bold text-[#222222]">
                {company.gstOrRegNo || 'Not specified'}
              </dd>
            </div>
            <div className="p-4 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] space-y-1.5">
              <dt className="text-[#606770] flex items-center gap-2 font-medium">
                <Mail className="w-4 h-4 text-[#F28C00] shrink-0" /> Contact Email
              </dt>
              <dd className="font-bold text-[#222222] truncate">
                {company.contactEmail || user.email}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* 3 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <button
          type="button"
          onClick={() => setActiveTab('parts')}
          className="surface-card-interactive p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#606770]">
            <span>Manufactured Parts</span>
            <Package className="w-4 h-4 text-[#F28C00]" />
          </div>
          <p className="kpi-value text-[#D97706] mt-3 tabular-nums">{companyParts.length}</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className="surface-card-interactive p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#606770]">
            <span>Change Requests</span>
            <FileText className="w-4 h-4 text-[#222222]" />
          </div>
          <p className="kpi-value text-[#222222] mt-3 tabular-nums">{companyPcrfs.length}</p>
        </button>

        <div className="surface-card p-5 text-left">
          <div className="flex items-center justify-between text-xs font-semibold text-[#606770]">
            <span>Completed &amp; Closed</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="kpi-value text-[#16A34A] mt-3 tabular-nums">{closedPcrfsCount}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="surface-card flex flex-wrap items-center gap-1.5 p-1.5 w-fit">
        {(
          [
            { key: 'overview', label: 'Overview' },
            { key: 'account', label: 'Company Login' },
            { key: 'parts', label: `Parts (${companyParts.length})` },
            { key: 'documents', label: `Documents (${companyPcrfs.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`h-9 px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === t.key
                ? 'bg-[#171717] text-white'
                : 'text-[#606770] hover:text-[#222222] hover:bg-[#F5F6F7]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: Single Company Login Account */}
      {(activeTab === 'overview' || activeTab === 'account') && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0 border border-[#FED7AA]">
                <Users className="w-4 h-4" />
              </div>
              <h3 className="text-[15px] font-bold text-[#222222]">Company Login Account</h3>
            </div>
          </div>

          <div ref={accountTableRef} className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                  <th className="h-10 px-6">Login ID</th>
                  <th className="h-10 px-4">Account Holder &amp; Email</th>
                  <th className="h-10 px-4">Role</th>
                  <th className="h-10 px-4">Unit</th>
                  <th className="h-10 px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {(companyUsers.length > 0 ? companyUsers.slice(0, 1) : [user]).map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8F9FA] transition-colors">
                    <td className="py-4 px-6 font-mono text-xs font-bold text-[#222222]">
                      {u.username || u.employeeId}
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-semibold text-[#222222]">{u.name}</p>
                      <p className="text-xs text-[#606770] mt-0.5">{u.email}</p>
                    </td>
                    <td className="py-4 px-4 text-xs font-bold text-[#D97706]">
                      {RoleDisplayLabel(u.role)}
                    </td>
                    <td className="py-4 px-4 text-xs text-[#606770]">{u.department}</td>
                    <td className="py-4 px-6 text-xs font-semibold text-[#16A34A]">
                      {u.active ? 'Active' : 'Inactive'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 2: Manufactured Parts for this Company */}
      {(activeTab === 'overview' || activeTab === 'parts') && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0 border border-[#FED7AA]">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#222222]">
                  Manufactured Parts ({companyParts.length})
                </h3>
                <p className="text-xs text-[#606770]">Components supplied to {companyName}.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAddPart((v) => !v)}
              className="btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddPart ? 'Close Form' : 'Add Manufactured Part'}</span>
            </button>
          </div>

          {showAddPart && (
            <form
              onSubmit={handleCreateManufacturedPart}
              className="p-6 bg-[#F8F9FA] border-b border-[#E5E7EB] space-y-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="cd-part-no" className="field-label">
                    Part Number <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="cd-part-no"
                    type="text"
                    value={partNumber}
                    onChange={(e) => setPartNumber(e.target.value)}
                    placeholder="PT-2001"
                    className="field-input font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="cd-part-name" className="field-label">
                    Part Name <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="cd-part-name"
                    type="text"
                    value={partName}
                    onChange={(e) => setPartName(e.target.value)}
                    placeholder="Steering Knuckle LH"
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="cd-part-drg" className="field-label">
                    Drawing Number
                  </label>
                  <input
                    id="cd-part-drg"
                    type="text"
                    value={partDrawing}
                    onChange={(e) => setPartDrawing(e.target.value)}
                    placeholder="DRG-2001-A"
                    className="field-input font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="cd-part-rev" className="field-label">
                    Revision
                  </label>
                  <input
                    id="cd-part-rev"
                    type="text"
                    value={partRev}
                    onChange={(e) => setPartRev(e.target.value)}
                    placeholder="Rev 01"
                    className="field-input font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="cd-part-mat" className="field-label">
                    Material Grade
                  </label>
                  <input
                    id="cd-part-mat"
                    type="text"
                    value={partMaterial}
                    onChange={(e) => setPartMaterial(e.target.value)}
                    placeholder="SG500/7 Ductile Iron"
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="cd-part-proc" className="field-label">
                    Manufacturing Process
                  </label>
                  <input
                    id="cd-part-proc"
                    type="text"
                    value={partProcess}
                    onChange={(e) => setPartProcess(e.target.value)}
                    placeholder="VMC Machining"
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="cd-part-fac" className="field-label">
                    Facility
                  </label>
                  <Select
                    id="cd-part-fac"
                    value={partFacility}
                    onChange={(e) => setPartFacility(e.target.value as PartMasterRecord['facility'])}
                    className="field-input"
                  >
                    <option value="Machine Shop">Machine Shop</option>
                    <option value="Foundry">Foundry</option>
                    <option value="Foundry & Machine Shop">Foundry &amp; Machine Shop</option>
                  </Select>
                </div>
                <div>
                  <label htmlFor="cd-part-specs" className="field-label">
                    Critical Specifications
                  </label>
                  <input
                    id="cd-part-specs"
                    type="text"
                    value={partSpecs}
                    onChange={(e) => setPartSpecs(e.target.value)}
                    placeholder="e.g., Bore Ø42 ±0.015mm, Ra 1.6"
                    className="field-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddPart(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={partSaving} className="btn-dark hover:bg-[#F28C00]">
                  <Plus className="w-4 h-4" />
                  <span>{partSaving ? 'Saving...' : 'Save Manufactured Part'}</span>
                </button>
              </div>
            </form>
          )}

          <div ref={partsTableRef} className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                  <th className="h-10 px-6">Part No.</th>
                  <th className="h-10 px-4">Drawing No.</th>
                  <th className="h-10 px-4">Component Name</th>
                  <th className="h-10 px-4">Material</th>
                  <th className="h-10 px-4">Process</th>
                  <th className="h-10 px-4">Revision</th>
                  <th className="h-10 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {companyParts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-0">
                      <EmptyState
                        compact
                        icon={Package}
                        title={`No manufactured components for ${companyCode}`}
                        description="Add manufactured parts to link them when raising change requests."
                      />
                    </td>
                  </tr>
                ) : (
                  companyParts.map((pt) => (
                    <tr key={pt.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#222222] whitespace-nowrap">
                        {pt.partNumber}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-[#606770] whitespace-nowrap">
                        {pt.drawingNumber || '—'}
                      </td>
                      <td className="py-4 px-4 font-semibold text-[#222222]">{pt.partName}</td>
                      <td className="py-4 px-4 text-xs text-[#222222]">
                        {pt.materialGrade || '—'}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#606770]">
                        {pt.processType || '—'}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs font-bold text-[#D97706] whitespace-nowrap">
                        {pt.currentRevision}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onDeletePart(pt.id);
                              notifySuccess('Part removed.');
                            } catch (err) {
                              notifyError(
                                err instanceof Error ? err.message : 'Failed to remove part.',
                              );
                            }
                          }}
                          className="btn-compact border border-[#FCA5A5] bg-white text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 3: Company Change Requests */}
      {activeTab === 'overview' && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-[15px] font-bold text-[#222222]">
                Company Change Requests ({companyPcrfs.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onCreatePCRF(companyId || undefined)}
              className="btn-compact bg-[#171717] hover:bg-[#F28C00] text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Request</span>
            </button>
          </div>
          <div ref={companyPcrfTableRef} className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                  <th className="h-10 px-6">PCRF No.</th>
                  <th className="h-10 px-4">Part &amp; Customer</th>
                  <th className="h-10 px-4">Active Stage</th>
                  <th className="h-10 px-4">Status</th>
                  <th className="h-10 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {companyPcrfs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-0">
                      <EmptyState
                        compact
                        icon={FileText}
                        title={`No change requests for ${companyCode}`}
                        description="Click New Request to initiate a process or product change."
                      />
                    </td>
                  </tr>
                ) : (
                  companyPcrfs.map((p) => {
                    const stObj = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => onOpenPCRF(p.id)}
                        className="hover:bg-[#FFF7ED]/60 transition-colors cursor-pointer"
                      >
                        <td className="py-4 px-6 font-mono text-xs font-bold text-[#D97706]">
                          {p.pcrfNo}
                        </td>
                        <td className="py-4 px-4">
                          <p className="font-semibold text-[#222222]">{p.form1.partName}</p>
                          <p className="text-xs text-[#606770] mt-0.5">{p.form1.customer}</p>
                        </td>
                        <td className="py-4 px-4 text-xs font-semibold text-[#222222]">
                          {stObj?.label || p.currentStage}
                        </td>
                        <td className="py-4 px-4">
                          <StatusText status={p.overallStatus} />
                        </td>
                        <td className="py-4 px-6 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenPCRF(p.id);
                            }}
                            className="btn-compact bg-[#171717] hover:bg-[#F28C00] text-white"
                          >
                            <span>Open</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 4: Company Related Documents & Printable 7-Form Dossiers */}
      {(activeTab === 'overview' || activeTab === 'documents') && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0 border border-[#FED7AA]">
                <FolderOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#222222]">
                  {companyName} — Related Documents &amp; Quality Forms
                </h3>
                <p className="text-xs text-[#606770]">
                  Change request forms and supporting documents for {companyName}.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {companyPcrfs.length === 0 ? (
              <EmptyState
                compact
                icon={FolderOpen}
                title={`No documents for ${companyCode}`}
                description="Quality forms and reports will appear once change requests are created."
              />
            ) : (
              <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg bg-white">
                {companyPcrfs.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#F8F9FA] transition-colors"
                  >
                    <div>
                      <span className="font-mono text-xs font-bold text-[#D97706]">{p.pcrfNo}</span>
                      <p className="text-sm font-bold text-[#222222] mt-0.5">
                        {p.form1.partName}{' '}
                        <span className="font-mono text-xs font-normal text-[#606770]">
                          ({p.form1.partNo})
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {onPrintForm && p.overallStatus === 'Closed' && (
                        <button
                          type="button"
                          onClick={() => onPrintForm(p.id, 'complete')}
                          className="btn-compact bg-[#F28C00] hover:bg-[#D97706] text-white"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Full Report</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenPCRF(p.id)}
                        className="btn-compact bg-[#171717] hover:bg-[#F28C00] text-white"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {companyDocuments.length > 0 && (
              <div className="border-t border-[#E5E7EB] pt-5 space-y-2.5">
                <p className="text-xs font-bold text-[#222222] uppercase tracking-wider">
                  Attached Evidence Documents ({companyDocuments.length})
                </p>
                <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg bg-white">
                  {companyDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#222222]">{doc.name}</p>
                        <p className="text-[#606770] mt-0.5">
                          <span className="font-mono font-bold text-[#D97706]">{doc.pcrfNo}</span> ·{' '}
                          {doc.partName} · {doc.category}
                        </p>
                      </div>
                      <span className="font-mono text-[#606770] tabular-nums">{doc.uploadedDate}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
