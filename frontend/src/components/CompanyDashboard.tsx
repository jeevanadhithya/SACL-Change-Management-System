import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cog,
  FileText,
  KeyRound,
  Mail,
  MapPin,
  Package,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  ChangeRequestRecord,
  CompanyRecord,
  PartMasterRecord,
  UserAccount,
} from '../types/pcms';
import {
  type DashboardFilterKey,
  getDashboardBuckets,
  getDashboardRecordPhaseLabel,
  getStageFormDisplay,
  partBelongsToCompany,
} from '../utils/workflow';
import { RoleDisplayLabel, StatusText } from './ui/StatusBadge';
import { PageHeader } from './ui/PageHeader';
import { EmptyState } from './ui/EmptyState';
import { IconTile, IndustrialImage } from './ui/IndustrialVisual';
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
  void users;
  void parts;
  void onCreatePart;
  void onDeletePart;
  void onOpenPCRF;
  void onPrintForm;
  void onCreatePCRF;

  const companyId = company?.id || user.companyId || '';
  const companyCode = company?.code || user.companyCode || 'COMPANY';
  const companyName = company?.name || user.companyName || user.name || 'Company Workspace';
  const facilityScope = company?.facilityType || user.facility || 'Machine Shop';
  const welcomeDisplayName = (company?.name || user.name || 'Partner').replace(/\.+$/, '');

  const buckets = useMemo(
    () => getDashboardBuckets({ ...user, companyId }, pcrfs),
    [user, companyId, pcrfs],
  );

  const [selectedBox, setSelectedBox] = useState<DashboardFilterKey>('active');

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
              Welcome, {welcomeDisplayName}.
            </h2>
            <p className="text-[13px] text-neutral-300 truncate">
              {company?.unitName || user.department} · {facilityScope}
            </p>
          </div>
        </div>
      </section>
      <div className="sr-only">
        <PageHeader title={companyName} />
      </div>

      {/* 3 Interactive Summary Filter Boxes: Active / Approval / Completed */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6" role="group" aria-label="Company Dashboard Status Filter">
        {(
          [
            {
              key: 'active' as const,
              label: 'Active',
              caption: 'In-progress requests',
              count: buckets.active.length,
              icon: FileText,
              selectedClasses: '!border-[#FDBA74] ring-1 ring-inset ring-[#FED7AA] bg-[#FFF7ED] shadow-xs',
              iconTone: 'orange' as const,
              countColor: 'text-[#111113]',
            },
            {
              key: 'approval' as const,
              label: 'Approval',
              caption: 'Pending sign-off',
              count: buckets.approval.length,
              icon: Clock,
              selectedClasses: '!border-[#FDBA74] ring-1 ring-inset ring-[#FED7AA] bg-[#FFF7ED] shadow-xs',
              iconTone: 'orange' as const,
              countColor: 'text-[#111113]',
            },
            {
              key: 'completed' as const,
              label: 'Completed',
              caption: 'Closed requests',
              count: buckets.completed.length,
              icon: CheckCircle2,
              selectedClasses: '!border-[#86EFAC] ring-1 ring-inset ring-[#BBF7D0] bg-[#F0FDF4] shadow-xs',
              iconTone: 'green' as const,
              countColor: 'text-[#16A34A]',
            },
          ]
        ).map((box) => {
          const isSelected = selectedBox === box.key;
          return (
            <button
              key={box.key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedBox(box.key)}
              className={`surface-card p-6 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C00] ${
                isSelected ? box.selectedClasses : 'hover:border-[#D4D4D8] hover:bg-[#FAFAFA]'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="text-xs font-bold uppercase tracking-[0.06em] text-[#52525B] leading-4">
                  {box.label}
                </span>
                <IconTile icon={box.icon} tone={isSelected ? box.iconTone : 'neutral'} size="sm" />
              </div>
              <p className={`kpi-value mt-3 tabular-nums ${box.countColor}`}>{box.count}</p>
              <p className="mt-1.5 text-xs text-[#606770] truncate">{box.caption}</p>
            </button>
          );
        })}
      </div>

      {/* Filtered Company Change Requests Details Directly Below the 3 Boxes (Display Only) */}
      <section className="surface-card overflow-hidden">
        <div className="surface-header flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#F28C00]" />
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#222222]">
                {selectedBox === 'active'
                  ? 'Active Change Requests'
                  : selectedBox === 'approval'
                    ? 'Approval Details'
                    : 'Completed Change Requests'}
              </h3>
              <span className="text-xs font-mono font-semibold text-[#52525B] tabular-nums">
                ({buckets[selectedBox].length})
              </span>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto no-scrollbar min-h-[260px]">
          <table className="w-full table-fixed text-left border-collapse text-sm">
            <colgroup>
              <col className="w-[16%]" />
              <col className="w-[21%]" />
              <col className="w-[35%]" />
              <col className="w-[8%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
            </colgroup>
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                <th className="h-10 px-6">PCRF No.</th>
                <th className="h-10 px-4">Part &amp; Customer</th>
                <th className="h-10 px-4">
                  {selectedBox === 'active'
                    ? 'Active Form & Stage'
                    : selectedBox === 'approval'
                      ? 'Form Awaiting Approval'
                      : 'Completed Form & Closure Details'}
                </th>
                <th className="h-10 px-4">Priority</th>
                <th className="h-10 px-4">Status</th>
                <th className="h-10 px-6">Due Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {buckets[selectedBox].length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-0 h-[216px] align-middle">
                    <EmptyState
                      compact
                      icon={FileText}
                      title={
                        selectedBox === 'active'
                          ? `No active change requests for ${companyCode}`
                          : selectedBox === 'approval'
                            ? `No requests awaiting approval for ${companyCode}`
                            : `No completed change requests for ${companyCode}`
                      }
                    />
                  </td>
                </tr>
              ) : (
                buckets[selectedBox].map((p) => {
                  const formInfo = getStageFormDisplay(p.currentStage);
                  const phaseLabel = getDashboardRecordPhaseLabel(p);
                  return (
                    <tr key={p.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#D97706] whitespace-nowrap">
                        {p.pcrfNo}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#222222]">{p.form1.partName}</p>
                        <p className="text-xs text-[#606770] mt-0.5">
                          {p.form1.customer}
                          {p.form1.partNo ? ` · ${p.form1.partNo}` : ''}
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <p className="text-xs font-semibold text-[#222222]">
                          {formInfo.formName}
                          {formInfo.formCode ? (
                            <span className="ml-1.5 font-mono text-[11px] font-medium text-[#606770]">
                              ({formInfo.formCode})
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-[#606770] mt-0.5">
                          {formInfo.stageNumber ? `${formInfo.stageNumber} · ` : ''}
                          {formInfo.stageLabel} ·{' '}
                          <span
                            className={
                              p.overallStatus === 'Closed'
                                ? 'font-medium text-[#16A34A]'
                                : 'font-medium text-[#D97706]'
                            }
                          >
                            {phaseLabel}
                          </span>
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <StatusText status={p.priority} />
                      </td>
                      <td className="py-4 px-4">
                        <StatusText status={p.overallStatus} />
                      </td>
                      <td className="py-4 px-6 font-mono text-xs text-[#606770] whitespace-nowrap tabular-nums">
                        {p.dueDate}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function CompanyPartsPage({
  user,
  company,
  parts,
}: {
  user: UserAccount;
  company: CompanyRecord | null;
  parts: PartMasterRecord[];
}) {
  const companyId = company?.id || user.companyId || '';
  const companyCode = company?.code || user.companyCode || 'COMPANY';
  const companyName = company?.name || user.companyName || user.name || 'Company Workspace';
  const companyParts = useMemo(
    () => parts.filter((pt) => partBelongsToCompany(pt, companyId)),
    [parts, companyId],
  );
  const partsTableRef = useRef<HTMLDivElement>(null);
  useJQueryDynamicAlignment(partsTableRef, undefined, [companyParts.length]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manufactured Parts"
        subtitle={`Components supplied by Sakthi Auto for ${companyName}`}
      />

      <section className="surface-card overflow-hidden">
        <div className="surface-header flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0 border border-[#FED7AA]">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#222222]">
                Supplied Components ({companyParts.length})
              </h3>
              <p className="text-xs text-[#606770]">
                Engineering drawings, material grades, and active revisions for {companyCode}.
              </p>
            </div>
          </div>
        </div>

        <div ref={partsTableRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                <th className="h-10 px-6">Part No.</th>
                <th className="h-10 px-4">Drawing No.</th>
                <th className="h-10 px-4">Component Name</th>
                <th className="h-10 px-4">Material</th>
                <th className="h-10 px-4">Process</th>
                <th className="h-10 px-6">Revision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {companyParts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-0">
                    <EmptyState
                      compact
                      icon={Package}
                      title={`No manufactured components for ${companyCode}`}
                      description="Manufactured parts linked to this customer will be listed here."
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
                    <td className="py-4 px-4 text-xs text-[#222222]">{pt.materialGrade || '—'}</td>
                    <td className="py-4 px-4 text-xs text-[#606770]">{pt.processType || '—'}</td>
                    <td className="py-4 px-6 font-mono text-xs font-bold text-[#D97706] whitespace-nowrap">
                      {pt.currentRevision}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function CompanyLoginPage({
  user,
  company,
  users,
}: {
  user: UserAccount;
  company: CompanyRecord | null;
  users: UserAccount[];
}) {
  const companyId = company?.id || user.companyId || '';
  const companyName = company?.name || user.companyName || user.name || 'Company Workspace';
  const companyUsers = useMemo(
    () => users.filter((u) => u.companyId === companyId),
    [users, companyId],
  );
  const accountTableRef = useRef<HTMLDivElement>(null);
  useJQueryDynamicAlignment(accountTableRef, undefined, [companyUsers.length]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Login"
        subtitle={`Registered organization details and portal login credentials for ${companyName}`}
      />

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

      <section className="surface-card overflow-hidden">
        <div className="surface-header flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0 border border-[#FED7AA]">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#222222]">Customer Portal Account</h3>
              <p className="text-xs text-[#606770]">
                Single dedicated view-only portal login assigned to {companyName.replace(/\.+$/, '')}.
              </p>
            </div>
          </div>
        </div>

        <div ref={accountTableRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                <th className="h-10 px-6">Login ID</th>
                <th className="h-10 px-4">Customer Display Name &amp; Email</th>
                <th className="h-10 px-4">Role</th>
                <th className="h-10 px-4">Division / Unit</th>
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
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      <span>{u.active ? 'Active' : 'Inactive'}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
