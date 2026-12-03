import React, { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Cog,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Mail,
  MapPin,
  Package,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { CreateCompanyAccountPayload } from '../api/client';
import type {
  ChangeRequestRecord,
  CompanyRecord,
  FormIdentifier,
  PartMasterRecord,
  UserAccount,
} from '../types/pcms';
import { partBelongsToCompany, WORKFLOW_STAGE_ORDER } from '../utils/workflow';
import { notifyError, notifySuccess } from '../utils/notify';
import { RoleDisplayLabel, StatusText } from './ui/StatusBadge';

const COMPANY_DOCUMENT_FORMS: Array<{ formKey: FormIdentifier; code: string; label: string }> = [
  { formKey: 'form1', code: 'QF/07/MRO-15', label: '01 Change Initiation (PCRF)' },
  { formKey: 'form5', code: 'QF/07/MRO-03', label: '02 Change Tracking' },
  { formKey: 'form2', code: 'QF/07/MRO-02', label: '03 Feasibility Report' },
  { formKey: 'form3', code: 'QF/07/MKT-14', label: '04 Risk Analysis' },
  { formKey: 'form4', code: 'QF/07/MKT-08', label: '05 Timing Plan' },
  { formKey: 'form6', code: 'QF/07/MRO-16', label: '06 PTR Initiation' },
  { formKey: 'form7', code: 'QF/07/MRO-05', label: '07 PPAP Report' },
];

interface CompanyDashboardProps {
  user: UserAccount;
  company: CompanyRecord | null;
  users: UserAccount[];
  parts: PartMasterRecord[];
  pcrfs: ChangeRequestRecord[];
  onCreateCompanyAccount: (companyId: string, payload: CreateCompanyAccountPayload) => Promise<void>;
  onCreatePart: (payload: Partial<PartMasterRecord>) => Promise<void>;
  onDeletePart: (id: string) => Promise<void>;
  onOpenPCRF: (id: string) => void;
  onPrintForm?: (pcrfId: string, formKey: FormIdentifier) => void;
  onCreatePCRF: (companyId?: string) => void;
}

export function CompanyDashboard({
  user,
  company,
  users,
  parts,
  pcrfs,
  onCreateCompanyAccount,
  onCreatePart,
  onDeletePart,
  onOpenPCRF,
  onPrintForm,
  onCreatePCRF,
}: CompanyDashboardProps) {
  const companyId = company?.id || user.companyId || '';
  const companyCode = company?.code || user.companyCode || 'COMPANY';
  const companyName = company?.name || user.companyName || user.department || 'Customer Company Workspace';
  const unitName = company?.unitName || user.department || 'Customer Division';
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

  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'parts' | 'documents'>('overview');

  // Create Company User state (strictly JWT role COMPANY)
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newDept, setNewDept] = useState(unitName);
  const [userSaving, setUserSaving] = useState(false);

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

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) {
      notifyError('No company unit is linked to this login account.');
      return;
    }
    if (!newUsername.trim() || !newFullName.trim() || newPassword.trim().length < 4) {
      notifyError('Username, Full Name, and Password (min 4 characters) are required.');
      return;
    }
    setUserSaving(true);
    try {
      await onCreateCompanyAccount(companyId, {
        username: newUsername.trim(),
        name: newFullName.trim(),
        email: newEmail.trim() || undefined,
        password: newPassword.trim(),
        role: 'COMPANY',
        department: newDept.trim() || unitName,
      });
      notifySuccess(
        `Created company user "${newUsername.trim()}" (JWT Role: COMPANY) for ${companyCode}.`,
      );
      setNewUsername('');
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setShowAddUser(false);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to create company user.');
    } finally {
      setUserSaving(false);
    }
  }

  async function handleCreateManufacturedPart(e: React.FormEvent) {
    e.preventDefault();
    if (!partNumber.trim() || !partName.trim()) {
      notifyError('Part Number and Part Name are required.');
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
      notifySuccess(`Registered part "${partNumber.trim().toUpperCase()} — ${partName.trim()}".`);
      setPartNumber('');
      setPartName('');
      setPartDrawing('');
      setPartRev('Rev 01');
      setPartMaterial('');
      setPartProcess('');
      setPartSpecs('');
      setShowAddPart(false);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to register part.');
    } finally {
      setPartSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Company Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-extrabold text-[#D97700] uppercase tracking-wider">
              {companyCode}
            </span>
            <span className="text-[#D5DAE1]">·</span>
            <span className="font-semibold text-[#5C6470]">{facilityScope}</span>
            <span className="text-[#D5DAE1]">·</span>
            <span className="font-semibold text-emerald-700">Customer Company Portal</span>
          </div>
          <h2 className="text-2xl leading-8 font-extrabold text-[#111318] tracking-tight">
            {companyName} — Company Dashboard
          </h2>
          <p className="text-xs text-[#5C6470]">
            {unitName} · Signed in as <strong className="text-[#111318]">{user.name}</strong> (
            <span className="font-mono">{user.username || user.employeeId}</span>)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('users');
              setShowAddUser(true);
            }}
            className="btn-secondary"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create Company User</span>
          </button>
          <button
            type="button"
            onClick={() => onCreatePCRF(companyId || undefined)}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Raise Change Request</span>
          </button>
        </div>
      </div>

      {/* Company Details Summary Card */}
      {company && (
        <section className="surface-card p-6">
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-[#F8F9FB] space-y-2">
              <dt className="text-[#5C6470] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#F28C00] shrink-0" /> Location
              </dt>
              <dd className="font-bold text-[#111318]">{company.location}</dd>
            </div>
            <div className="p-4 rounded-lg bg-[#F8F9FB] space-y-2">
              <dt className="text-[#5C6470] flex items-center gap-2">
                <Cog className="w-4 h-4 text-[#F28C00] shrink-0" /> Facility Scope
              </dt>
              <dd className="font-bold text-[#111318]">{company.facilityType}</dd>
            </div>
            <div className="p-4 rounded-lg bg-[#F8F9FB] space-y-2">
              <dt className="text-[#5C6470] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F28C00] shrink-0" /> GST / Reg. No.
              </dt>
              <dd className="font-mono font-bold text-[#111318]">
                {company.gstOrRegNo || 'Not specified'}
              </dd>
            </div>
            <div className="p-4 rounded-lg bg-[#F8F9FB] space-y-2">
              <dt className="text-[#5C6470] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#F28C00] shrink-0" /> Contact Email
              </dt>
              <dd className="font-bold text-[#111318] truncate">
                {company.contactEmail || user.email}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className="surface-card p-6 text-left hover:border-[#F28C00] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6470]">
            <span>Company Users</span>
            <Users className="w-4 h-4 text-[#F28C00]" />
          </div>
          <p className="text-[32px] leading-10 font-extrabold text-[#111318] mt-4 tabular-nums">
            {companyUsers.length}
          </p>
          <p className="text-xs text-[#D97700] font-semibold mt-2">Manage Team Logins →</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('parts')}
          className="surface-card p-6 text-left hover:border-[#F28C00] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6470]">
            <span>Manufactured Parts</span>
            <Package className="w-4 h-4 text-[#F28C00]" />
          </div>
          <p className="text-[32px] leading-10 font-extrabold text-[#D97700] mt-4 tabular-nums">
            {companyParts.length}
          </p>
          <p className="text-xs text-[#5C6470] mt-2">Parts &amp; drawings →</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className="surface-card p-6 text-left hover:border-[#F28C00] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6470]">
            <span>Change Requests</span>
            <FileText className="w-4 h-4 text-[#111318]" />
          </div>
          <p className="text-[32px] leading-10 font-extrabold text-[#111318] mt-4 tabular-nums">
            {companyPcrfs.length}
          </p>
          <p className="text-xs text-[#5C6470] mt-2">Company PCRFs →</p>
        </button>

        <div className="surface-card p-6 text-left">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6470]">
            <span>Completed &amp; Closed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[32px] leading-10 font-extrabold text-emerald-700 mt-4 tabular-nums">
            {closedPcrfsCount}
          </p>
          <p className="text-xs text-[#5C6470] mt-2">PPAP &amp; PSW approved</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="surface-card flex flex-wrap items-center gap-2 p-2 w-fit">
        {(
          [
            { key: 'overview', label: 'All Company Sections' },
            { key: 'users', label: `Company Users (${companyUsers.length})` },
            { key: 'parts', label: `Manufactured Parts (${companyParts.length})` },
            { key: 'documents', label: `Related Documents (${companyPcrfs.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`h-9 px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === t.key
                ? 'bg-[#121417] text-white'
                : 'text-[#5C6470] hover:text-[#111318] hover:bg-[#F8F9FB]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: Company Users (Create & View Company Team Users) */}
      {(activeTab === 'overview' || activeTab === 'users') && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 rounded-lg bg-[#FFF6EB] text-[#D97700] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#111318]">
                  Company Users &amp; Team Accounts ({companyUsers.length})
                </h3>
                <p className="text-xs text-[#5C6470]">
                  Create customer portal login credentials (JWT Role: COMPANY) for team members within{' '}
                  {companyName}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAddUser((v) => !v)}
              className="btn-dark hover:bg-[#F28C00]"
            >
              <UserPlus className="w-4 h-4" />
              <span>{showAddUser ? 'Close Form' : 'Add Company User'}</span>
            </button>
          </div>

          {showAddUser && (
            <form
              onSubmit={handleCreateUser}
              className="p-6 bg-[#F8F9FB] border-b border-[#E4E7EC] space-y-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="cd-user-username" className="field-label">
                    Username / Login ID *
                  </label>
                  <input
                    id="cd-user-username"
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="e.g., u1_eng02"
                    className="field-input font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="cd-user-name" className="field-label">
                    Full Name *
                  </label>
                  <input
                    id="cd-user-name"
                    type="text"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    placeholder="e.g., S. Prakash"
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="cd-user-pass" className="field-label">
                    Initial Password (min 4 chars) *
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="cd-user-pass"
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Set login password"
                      className="field-input !pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute right-2 w-8 h-8 flex items-center justify-center text-[#5C6470] hover:text-[#111318] cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="cd-user-role" className="field-label">
                    Assigned JWT Role
                  </label>
                  <input
                    id="cd-user-role"
                    type="text"
                    readOnly
                    value="COMPANY (Customer Portal JWT Role)"
                    className="field-input bg-[#F4F5F7] font-mono text-xs font-bold text-[#D97700] cursor-not-allowed"
                  />
                </div>
                <div>
                  <label htmlFor="cd-user-dept" className="field-label">
                    Department / Section
                  </label>
                  <input
                    id="cd-user-dept"
                    type="text"
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    placeholder={unitName}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="cd-user-email" className="field-label">
                    Email Address
                  </label>
                  <input
                    id="cd-user-email"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="engineer@sakthiauto.com"
                    className="field-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-4">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={userSaving} className="btn-primary">
                  <UserPlus className="w-4 h-4" />
                  <span>{userSaving ? 'Creating...' : 'Create Company User'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-semibold text-[#5C6470] uppercase tracking-wider">
                  <th className="h-10 px-6">Username / ID</th>
                  <th className="h-10 px-4">Full Name &amp; Email</th>
                  <th className="h-10 px-4">Role</th>
                  <th className="h-10 px-4">Department</th>
                  <th className="h-10 px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {companyUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-xs text-[#5C6470]">
                      No company users found. Click &ldquo;Add Company User&rdquo; above to add team members.
                    </td>
                  </tr>
                ) : (
                  companyUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[#F8F9FB] transition-colors">
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#111318]">
                        {u.username || u.employeeId}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#111318]">{u.name}</p>
                        <p className="text-xs text-[#5C6470] mt-2">{u.email}</p>
                      </td>
                      <td className="py-4 px-4 text-xs font-bold text-[#D97700]">
                        {RoleDisplayLabel(u.role)}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#5C6470]">{u.department}</td>
                      <td className="py-4 px-6 text-xs font-semibold text-emerald-700">
                        {u.active ? 'Active' : 'Inactive'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 2: Manufactured Parts for this Company */}
      {(activeTab === 'overview' || activeTab === 'parts') && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 rounded-lg bg-[#FFF6EB] text-[#D97700] flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#111318]">
                  Parts Manufactured by Sakthi Auto for {companyName} ({companyParts.length})
                </h3>
                <p className="text-xs text-[#5C6470]">
                  Components, drawings, and specifications manufactured by Sakthi Auto for {companyName}.
                </p>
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
              className="p-6 bg-[#F8F9FB] border-b border-[#E4E7EC] space-y-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="cd-part-no" className="field-label">
                    Part Number *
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
                    Part Name *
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
                  <select
                    id="cd-part-fac"
                    value={partFacility}
                    onChange={(e) => setPartFacility(e.target.value as PartMasterRecord['facility'])}
                    className="field-input"
                  >
                    <option value="Machine Shop">Machine Shop</option>
                    <option value="Foundry">Foundry</option>
                    <option value="Foundry & Machine Shop">Foundry &amp; Machine Shop</option>
                  </select>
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
              <div className="flex justify-end gap-4">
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

          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-semibold text-[#5C6470] uppercase tracking-wider">
                  <th className="h-10 px-6">Part &amp; Drawing No.</th>
                  <th className="h-10 px-4">Part Name</th>
                  <th className="h-10 px-4">Material &amp; Process</th>
                  <th className="h-10 px-4">Revision</th>
                  <th className="h-10 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {companyParts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-xs text-[#5C6470]">
                      No manufactured parts registered for {companyCode} yet.
                    </td>
                  </tr>
                ) : (
                  companyParts.map((pt) => (
                    <tr key={pt.id} className="hover:bg-[#F8F9FB] transition-colors">
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#111318]">
                        {pt.partNumber}
                        {pt.drawingNumber && (
                          <p className="text-xs font-normal text-[#5C6470] mt-2">
                            Drg: {pt.drawingNumber}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#111318]">{pt.partName}</p>
                        <p className="text-xs text-[#5C6470] mt-2">{pt.specifications || '—'}</p>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#5C6470]">
                        <p className="text-[#111318]">{pt.materialGrade || '—'}</p>
                        <p>{pt.processType || ''}</p>
                      </td>
                      <td className="py-4 px-4 font-mono text-xs font-bold text-[#D97700]">
                        {pt.currentRevision}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onDeletePart(pt.id);
                              notifySuccess(`Removed part "${pt.partNumber}".`);
                            } catch (err) {
                              notifyError(
                                err instanceof Error ? err.message : 'Unable to remove this part.',
                              );
                            }
                          }}
                          className="btn-compact border border-red-200 bg-white text-red-600 hover:bg-red-50"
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
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-sm font-bold text-[#111318]">
                Company Change Requests ({companyPcrfs.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onCreatePCRF(companyId || undefined)}
              className="btn-compact bg-[#121417] hover:bg-[#F28C00] text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New PCRF</span>
            </button>
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-semibold text-[#5C6470] uppercase tracking-wider">
                  <th className="h-10 px-6">PCRF No.</th>
                  <th className="h-10 px-4">Part &amp; Customer</th>
                  <th className="h-10 px-4">Active Stage</th>
                  <th className="h-10 px-4">Status</th>
                  <th className="h-10 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {companyPcrfs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-xs text-[#5C6470]">
                      No Change Requests raised for {companyCode} yet.
                    </td>
                  </tr>
                ) : (
                  companyPcrfs.map((p) => {
                    const stObj = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => onOpenPCRF(p.id)}
                        className="hover:bg-[#FFF6EB]/50 transition-colors cursor-pointer"
                      >
                        <td className="py-4 px-6 font-mono text-xs font-bold text-[#D97700]">
                          {p.pcrfNo}
                        </td>
                        <td className="py-4 px-4">
                          <p className="font-semibold text-[#111318]">{p.form1.partName}</p>
                          <p className="text-xs text-[#5C6470] mt-2">{p.form1.customer}</p>
                        </td>
                        <td className="py-4 px-4 text-xs font-semibold text-[#111318]">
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
                            className="btn-compact bg-[#121417] hover:bg-[#F28C00] text-white"
                          >
                            <span>Open</span>
                            <ArrowUpRight className="w-4 h-4" />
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
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 rounded-lg bg-[#FFF6EB] text-[#D97700] flex items-center justify-center shrink-0">
                <FolderOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#111318]">
                  {companyName} — Related Documents &amp; Official Forms
                </h3>
                <p className="text-xs text-[#5C6470]">
                  Only documents and 7-form change packages belonging strictly to {companyName} are shown here.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {companyPcrfs.length === 0 ? (
              <p className="text-xs text-[#5C6470] text-center py-6">
                No company documents or change dossiers are linked to {companyCode} yet.
              </p>
            ) : (
              <div className="space-y-4">
                {companyPcrfs.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[#E4E7EC] p-4 bg-[#F8F9FB] space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <span className="font-mono text-xs font-bold text-[#D97700]">{p.pcrfNo}</span>
                        <p className="text-sm font-bold text-[#111318] mt-1">
                          {p.form1.partName}{' '}
                          <span className="font-mono text-xs font-normal text-[#5C6470]">
                            ({p.form1.partNo})
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenPCRF(p.id)}
                        className="btn-compact bg-[#121417] hover:bg-[#F28C00] text-white"
                      >
                        <span>Open Dossier</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {onPrintForm && (
                      <div className="flex flex-wrap gap-2">
                        {COMPANY_DOCUMENT_FORMS.map((f) => (
                          <button
                            key={f.formKey}
                            type="button"
                            onClick={() => onPrintForm(p.id, f.formKey)}
                            className="btn-compact border border-[#D5DAE1] bg-white hover:border-[#F28C00] hover:text-[#D97700] text-[#111318]"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{f.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {companyDocuments.length > 0 && (
              <div className="border-t border-[#E4E7EC] pt-4 space-y-2">
                <p className="text-xs font-bold text-[#111318] uppercase tracking-wider">
                  Attached Evidence Documents ({companyDocuments.length})
                </p>
                <div className="divide-y divide-[#E4E7EC] border border-[#E4E7EC] rounded-lg bg-white">
                  {companyDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#111318]">{doc.name}</p>
                        <p className="text-[#5C6470] mt-0.5">
                          <span className="font-mono font-bold text-[#D97700]">{doc.pcrfNo}</span> ·{' '}
                          {doc.partName} · {doc.category}
                        </p>
                      </div>
                      <span className="font-mono text-[#5C6470]">{doc.uploadedDate}</span>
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
