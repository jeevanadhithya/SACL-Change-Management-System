import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Plus,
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
  void onViewCompany;
  const isRequisitionerOnly = user.role === 'EMPLOYEE' || user.role === 'COMPANY';

  const [selectedBox, setSelectedBox] = useState<DashboardFilterKey>('approval');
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
      key: 'approval',
      label: 'For Approval',
      caption: 'Pending sign-off',
      count: buckets.approval.length,
      icon: Clock,
      selectedClasses: '!border-[#FDBA74] ring-1 ring-inset ring-[#FED7AA] bg-[#FFF7ED] shadow-xs',
      iconTone: 'orange',
      countColor: 'text-[#111113]',
    },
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
      columnTitle: 'Active Form',
      emptyTitle: 'No active change requests',
    },
    approval: {
      title: 'Approval Details',
      columnTitle: 'Form Awaiting Approval',
      emptyTitle: 'No pending approvals',
    },
    completed: {
      title: 'Completed Change Requests',
      columnTitle: 'Completed Form',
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

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!isRequisitionerOnly && (
              <button
                type="button"
                onClick={() => onNavigate('approvals')}
                className="h-10 px-4 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-[13px] font-semibold inline-flex items-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap backdrop-blur-[2px] active:scale-[0.98]"
              >
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>Approvals ({buckets.approval.length})</span>
              </button>
            )}
            {canCreatePCRF && (
              <button type="button" onClick={onCreateNew} className="btn-primary">
                <Plus className="w-4 h-4" />
                <span>New Change Request</span>
              </button>
            )}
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
              <col className="w-[14%]" />
              <col className="w-[17%]" />
              <col className="w-[19%]" />
              <col className="w-[15%]" />
              <col className="w-[7%]" />
              <col className="w-[10%]" />
              <col className="w-[9%]" />
              <col className="w-[9%]" />
            </colgroup>
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold text-[#52525B] uppercase tracking-[0.06em]">
                <th className="h-10 px-6">PCRF No.</th>
                <th className="h-10 px-4">Part &amp; Customer</th>
                <th className="h-10 px-4">{activeSectionMeta.columnTitle}</th>
                <th className="h-10 px-4">Stage</th>
                <th className="h-10 px-4">Priority</th>
                <th className="h-10 px-4">Status</th>
                <th className="h-10 px-4">Due Date</th>
                <th className="h-10 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-0 h-[216px] align-middle">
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
                        <p className="text-xs font-semibold text-[#111113] leading-snug">
                          {formInfo.formName}
                        </p>
                        {formInfo.formCode ? (
                          <p className="font-mono text-[11px] font-medium text-[#52525B] mt-0.5">
                            {formInfo.formCode}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-[#111113] leading-snug">
                          {formInfo.stageNumber ? `${formInfo.stageNumber} · ` : ''}
                          {formInfo.stageLabel}
                        </p>
                        <p
                          className={`text-[11px] font-medium mt-0.5 ${
                            p.overallStatus === 'Closed'
                              ? 'text-[#16A34A]'
                              : p.currentStage === 'CLOSURE' || phase === 'FILLING'
                                ? 'text-[#D97706]'
                                : 'text-[#52525B]'
                          }`}
                        >
                          {phaseLabel}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={p.priority} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={p.overallStatus} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className={isOverdue ? 'font-semibold text-[#DC2626]' : 'text-[#606770]'}>
                          {p.dueDate}
                        </span>
                        {isOverdue && (
                          <span className="block text-[11px] font-sans font-semibold text-[#DC2626]">
                            Overdue
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenPCRF(p.id)}
                          className="btn-compact bg-[#111113] hover:bg-[#18181B] text-white inline-flex items-center gap-1"
                        >
                          <span>View</span>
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
    </div>
  );
}
