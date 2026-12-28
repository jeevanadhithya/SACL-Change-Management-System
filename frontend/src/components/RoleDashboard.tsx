import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
} from 'lucide-react';
import type { ChangeRequestRecord, CompanyRecord, ReviewerRecord, UserAccount } from '../types/pcms';
import type { CreateCompanyPayload } from '../api/client';
import {
  type DashboardFilterKey,
  getAllowedProcessLabel,
  getDashboardBuckets,
  getDashboardRecordPhaseLabel,
  getEffectiveStagePhase,
  getStageFormDisplay,
} from '../utils/workflow';
import { StatusText } from './ui/StatusBadge';
import { EmptyState } from './ui/EmptyState';
import { IconTile, IndustrialImage } from './ui/IndustrialVisual';
import type { NavSectionKey } from './AppShell';
import sakthiHeroPartsImg from '../assets/images/sakthi-hero-parts.webp';

interface RoleDashboardProps {
  user: UserAccount;
  pcrfs: ChangeRequestRecord[];
  companies?: CompanyRecord[];
  reviewers?: ReviewerRecord[];
  users?: UserAccount[];
  canCreatePCRF?: boolean;
  onCreateCompany?: (payload: CreateCompanyPayload) => Promise<void>;
  onViewCompany?: (companyId: string) => void;
  onOpenPCRF: (id: string) => void;
  onCreateNew: () => void;
  onNavigate: (nav: NavSectionKey) => void;
  onNavigateFilteredPcrfs?: (preset: { stage?: string; department?: string; status?: string }) => void;
}

export function RoleDashboard({
  user,
  pcrfs,
  companies = [],
  reviewers = [],
  users = [],
  canCreatePCRF = true,
  onViewCompany,
  onOpenPCRF,
  onCreateNew,
  onNavigate,
}: RoleDashboardProps) {
  void reviewers;
  void users;
  void canCreatePCRF;
  void onViewCompany;
  void onOpenPCRF;
  void onCreateNew;
  void onNavigate;

  const [selectedBox, setSelectedBox] = useState<DashboardFilterKey>('active');
  const todayIso = new Date().toISOString().slice(0, 10);

  const buckets = useMemo(() => getDashboardBuckets(user, pcrfs), [user, pcrfs]);

  const initiatorArea =
    user.role === 'EMPLOYEE' && user.title
      ? user.title.replace(/^Initiator\s*[—-]\s*/i, '').trim()
      : '';

  const roleWorkspaceSubtitle: Record<string, string> = {
    ADMIN: 'Plant-wide change management and administration workspace',
    HOF: 'Foundry change review and approval workspace',
    COF: 'Facility change coordination and approval workspace',
    HOD: 'Department review and approval workspace',
    EMPLOYEE: initiatorArea
      ? `${initiatorArea} · ${getAllowedProcessLabel(user)}`
      : `Change initiation workspace · ${getAllowedProcessLabel(user)}`,
    COMPANY: `${user.companyName || 'Customer company'} change management workspace`,
    CFT: 'Cross-functional engineering and quality workspace',
    CFT_LEADER: 'CFT leadership and cross-functional review workspace',
    PLANT_HEAD: 'Executive plant oversight and closure authorization workspace',
  };

  const workspaceSubtitle = roleWorkspaceSubtitle[user.role] || 'Change management workspace';

  const filterBoxes: Array<{
    key: DashboardFilterKey;
    label: string;
    caption: string;
    count: number;
    icon: typeof FileText;
    selectedClasses: string;
    iconTone: 'orange' | 'green' | 'neutral';
    countColor: string;
  }> = [
    {
      key: 'active',
      label: 'Active',
      caption: 'In-progress requests',
      count: buckets.active.length,
      icon: FileText,
      selectedClasses: '!border-[#FDBA74] ring-1 ring-inset ring-[#FED7AA] bg-[#FFF7ED] shadow-xs',
      iconTone: 'orange',
      countColor: 'text-[#111113]',
    },
    {
      key: 'approval',
      label: 'Approval',
      caption: 'Pending sign-off',
      count: buckets.approval.length,
      icon: Clock,
      selectedClasses: '!border-[#FDBA74] ring-1 ring-inset ring-[#FED7AA] bg-[#FFF7ED] shadow-xs',
      iconTone: 'orange',
      countColor: 'text-[#111113]',
    },
    {
      key: 'completed',
      label: 'Completed',
      caption: 'Closed requests',
      count: buckets.completed.length,
      icon: CheckCircle2,
      selectedClasses: '!border-[#86EFAC] ring-1 ring-inset ring-[#BBF7D0] bg-[#F0FDF4] shadow-xs',
      iconTone: 'green',
      countColor: 'text-[#16A34A]',
    },
  ];

  const tableRows = buckets[selectedBox];

  const sectionMeta: Record<
    DashboardFilterKey,
    { title: string; columnTitle: string; emptyTitle: string }
  > = {
    active: {
      title: 'Active Change Requests',
      columnTitle: 'Active Form & Stage',
      emptyTitle: 'No active change requests',
    },
    approval: {
      title: 'Approval Details',
      columnTitle: 'Form Awaiting Approval',
      emptyTitle: 'No pending approvals',
    },
    completed: {
      title: 'Completed Change Requests',
      columnTitle: 'Completed Form & Closure Details',
      emptyTitle: 'No completed change requests',
    },
  };

  const activeSectionMeta = sectionMeta[selectedBox];

  return (
    <div className="space-y-6">
      {/* Compact Sakthi Auto Hero Banner */}
      <section className="relative rounded-lg overflow-hidden bg-[#111113] border border-[#27272A] ux-img-zoom">
        <IndustrialImage
          src={sakthiHeroPartsImg}
          alt="Precision machined ductile iron automotive components by Sakthi Auto"
          className="absolute inset-0 w-full h-full pointer-events-none"
          imgClassName="object-center opacity-30"
          fallbackLabel="Sakthi Auto Component Limited"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(96deg, rgba(16, 18, 22, 0.90) 0%, rgba(16, 18, 22, 0.72) 55%, rgba(16, 18, 22, 0.50) 100%)',
          }}
        />
        <div className="relative z-10 px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl min-w-0">
            <h2 className="text-[22px] sm:text-[24px] leading-tight font-bold text-white tracking-[-0.02em]">
              Welcome, {user.name.replace(/\.+$/, '')}.
            </h2>
            <p className="text-[13px] leading-5 text-neutral-300 truncate">{workspaceSubtitle}</p>
          </div>
        </div>
      </section>

      {/* 3 Interactive Summary Filter Boxes: Active / Approval / Completed */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6" role="group" aria-label="Dashboard Status Filter">
        {filterBoxes.map((box) => {
          const isSelected = selectedBox === box.key;
          return (
            <button
              key={box.key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedBox(box.key)}
              className={`surface-card p-6 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C00] ${
                isSelected
                  ? box.selectedClasses
                  : 'hover:border-[#D4D4D8] hover:bg-[#FAFAFA]'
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

      {/* Filtered Details Table Directly Below the 3 Boxes (Display Only) */}
      <section className="surface-card overflow-hidden">
        <div className="surface-header flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="w-4 h-4 text-[#111113]" />
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#111113]">{activeSectionMeta.title}</h3>
              <span className="text-xs font-mono font-semibold text-[#52525B] tabular-nums">
                ({tableRows.length})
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
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold text-[#52525B] uppercase tracking-[0.06em]">
                <th className="h-10 px-6">PCRF No.</th>
                <th className="h-10 px-4">Part &amp; Customer</th>
                <th className="h-10 px-4">{activeSectionMeta.columnTitle}</th>
                <th className="h-10 px-4">Priority</th>
                <th className="h-10 px-4">Status</th>
                <th className="h-10 px-6">Due Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-0 h-[216px] align-middle">
                    <EmptyState compact icon={CheckCircle2} title={activeSectionMeta.emptyTitle} />
                  </td>
                </tr>
              ) : (
                tableRows.map((p) => {
                  const formInfo = getStageFormDisplay(p.currentStage);
                  const phase = getEffectiveStagePhase(p);
                  const phaseLabel = getDashboardRecordPhaseLabel(p);
                  const isOpen = p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected';
                  const isOverdue = isOpen && Boolean(p.dueDate) && p.dueDate < todayIso;

                  return (
                    <tr key={p.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs font-bold text-[#222222] whitespace-nowrap tabular-nums">
                        {p.pcrfNo}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#222222]">{p.form1.partName}</p>
                        <p className="text-xs text-[#606770] mt-0.5">
                          {p.form1.customer}
                          {p.form1.partNo ? ` · ${p.form1.partNo}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-[#111113]">
                          {formInfo.formName}
                          {formInfo.formCode ? (
                            <span className="ml-1.5 font-mono text-[11px] font-medium text-[#52525B]">
                              ({formInfo.formCode})
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-[#52525B] mt-0.5">
                          {formInfo.stageNumber ? `${formInfo.stageNumber} · ` : ''}
                          {formInfo.stageLabel}
                          <span
                            className={`ml-2 font-medium ${
                              p.overallStatus === 'Closed'
                                ? 'text-[#16A34A]'
                                : p.currentStage === 'CLOSURE' || phase === 'FILLING'
                                  ? 'text-[#D97706]'
                                  : 'text-[#606770]'
                            }`}
                          >
                            · {phaseLabel}
                          </span>
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={p.priority} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={p.overallStatus} />
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className={isOverdue ? 'font-semibold text-[#DC2626]' : 'text-[#606770]'}>
                          {p.dueDate}
                        </span>
                        {isOverdue && (
                          <span className="block text-[11px] font-sans font-semibold text-[#DC2626]">
                            Overdue
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Admin Oversight Row: Customer Companies (Display Only) */}
      {user.role === 'ADMIN' && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0 border border-[#FED7AA]">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#222222]">
                  Customer Companies ({companies.length})
                </h3>
                <p className="text-xs text-[#606770]">One login account per customer company</p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto no-scrollbar max-h-[380px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-[0.06em]">
                  <th className="h-10 px-5">Code</th>
                  <th className="h-10 px-4">Company &amp; Unit</th>
                  <th className="h-10 px-5">Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {companies.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="p-0">
                      <EmptyState
                        compact
                        title="No companies registered"
                        description="Add a customer company in the Companies directory."
                      />
                    </td>
                  </tr>
                ) : (
                  companies.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-3 px-5 font-mono text-xs font-bold text-[#D97706] whitespace-nowrap">
                        {c.code}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#222222] text-xs">{c.name}</p>
                        <p className="text-xs text-[#606770] mt-0.5">{c.location || c.unitName}</p>
                      </td>
                      <td className="py-3 px-5 text-xs text-[#222222] whitespace-nowrap">
                        {c.facilityType}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
