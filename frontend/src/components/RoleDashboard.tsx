import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Layers,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import type { ChangeRequestRecord, CompanyRecord, ReviewerRecord, UserAccount } from '../types/pcms';
import type { CreateCompanyPayload } from '../api/client';
import {
  canUserSubmitStageForApproval,
  getAllowedProcessLabel,
  getEffectiveStagePhase,
  isRecordPendingApprovalForUser,
  isRecordPendingCftReviewForUser,
  WORKFLOW_STAGE_ORDER,
} from '../utils/workflow';
import { StatusText } from './ui/StatusBadge';
import { EmptyState } from './ui/EmptyState';
import { IconTile, IndustrialImage } from './ui/IndustrialVisual';
import type { NavSectionKey } from './AppShell';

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
  onNavigateFilteredPcrfs,
}: RoleDashboardProps) {
  const [directoryTab, setDirectoryTab] = useState<'initiators' | 'cft'>('cft');
  const [processAreaFilter, setProcessAreaFilter] = useState<
    'Casting process' | 'Machining process' | 'General'
  >('Casting process');
  const [directorySearch, setDirectorySearch] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);

  const total = pcrfs.length;
  const openCount = pcrfs.filter(
    (p) => p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected',
  ).length;
  const pendingApproval = pcrfs.filter(
    (p) =>
      isRecordPendingCftReviewForUser(user, p) ||
      isRecordPendingApprovalForUser(user, p),
  ).length;
  const closedCount = pcrfs.filter((p) => p.overallStatus === 'Closed').length;
  const criticalCount = pcrfs.filter(
    (p) => p.priority === 'Critical' && p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected',
  ).length;
  const processCount = pcrfs.filter((p) => p.form1.changeType === 'Process').length;
  const productCount = pcrfs.filter((p) => p.form1.changeType === 'Product').length;
  const bothCount = pcrfs.filter((p) => p.form1.changeType === 'Process & Product').length;

  const myRequests = pcrfs.filter(
    (p) => p.createdByEmployeeId === user.employeeId || p.createdBy === user.name,
  );
  const myPendingForms = myRequests.filter(
    (p) =>
      p.overallStatus !== 'Closed' &&
      p.overallStatus !== 'Rejected' &&
      getEffectiveStagePhase(p) === 'FILLING' &&
      canUserSubmitStageForApproval(user, p),
  );
  const actionQueue = pcrfs.filter((p) => {
    if (p.overallStatus === 'Closed' || p.overallStatus === 'Rejected') return false;
    if (user.role === 'ADMIN') return true;
    return (
      isRecordPendingCftReviewForUser(user, p) ||
      isRecordPendingApprovalForUser(user, p)
    );
  });

  // Department breakdown from live PCRFs
  const deptCounts: Record<string, number> = {};
  for (const p of pcrfs) {
    const d = p.form1.department || 'Other';
    deptCounts[d] = (deptCounts[d] || 0) + 1;
  }
  const deptEntries = Object.entries(deptCounts).sort((a, b) => b[1] - a[1]);

  // Stage distribution
  const stageCounts = WORKFLOW_STAGE_ORDER.map((st) => ({
    key: st.key,
    stageNumber: st.stageNumber,
    label: st.label,
    count: pcrfs.filter(
      (p) =>
        p.currentStage === st.key &&
        p.overallStatus !== 'Closed' &&
        p.overallStatus !== 'Rejected',
    ).length,
  }));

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

  const isRequisitionerOnly = user.role === 'EMPLOYEE' || user.role === 'COMPANY';
  const workspaceSubtitle = roleWorkspaceSubtitle[user.role] || 'Change management workspace';
  const tableRows =
    user.role === 'COMPANY' ? pcrfs : user.role === 'EMPLOYEE' ? myRequests : actionQueue;

  const initiatorAccounts = useMemo(
    () => users.filter((u) => u.active && u.role === 'EMPLOYEE'),
    [users],
  );
  const cftTeamAccounts = useMemo(
    () => users.filter((u) => u.active && (u.role === 'CFT' || u.role === 'CFT_LEADER')),
    [users],
  );

  const mapUserArea = (u: UserAccount): 'Casting process' | 'Machining process' | 'General' => {
    if (u.facility === 'Foundry') return 'Casting process';
    if (u.facility === 'Machine Shop') return 'Machining process';
    return 'General';
  };

  const filteredDirectoryRows = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    if (directoryTab === 'initiators') {
      return initiatorAccounts
        .filter((u) => mapUserArea(u) === processAreaFilter)
        .filter(
          (u) =>
            !q ||
            u.name.toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q) ||
            (u.title || '').toLowerCase().includes(q),
        )
        .map((u) => ({
          id: u.id,
          name: u.name,
          subtitle: (u.title || '').replace(/^Initiator\s*[—-]\s*/i, '').trim() || u.department,
          email: u.email,
        }));
    }
    if (cftTeamAccounts.length > 0) {
      const targetArea = processAreaFilter === 'General' ? 'Casting process' : processAreaFilter;
      return cftTeamAccounts
        .filter((u) => mapUserArea(u) === targetArea)
        .filter(
          (u) =>
            !q ||
            u.name.toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q) ||
            u.role.toLowerCase().includes(q),
        )
        .map((u) => ({
          id: u.id,
          name: u.name,
          subtitle: u.role === 'CFT_LEADER' ? 'CFT Leader (Approver)' : 'CFT Reviewer',
          email: u.email,
        }));
    }
    const targetArea = processAreaFilter === 'General' ? 'Casting process' : processAreaFilter;
    return reviewers
      .filter((r) => r.processArea === targetArea)
      .filter(
        (r) =>
          !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q),
      )
      .map((r) => ({
        id: r.id,
        name: r.name,
        subtitle: 'CFT Reviewer',
        email: r.email,
      }));
  }, [directoryTab, processAreaFilter, directorySearch, initiatorAccounts, cftTeamAccounts, reviewers]);

  const castingCount =
    directoryTab === 'initiators'
      ? initiatorAccounts.filter((u) => mapUserArea(u) === 'Casting process').length
      : cftTeamAccounts.length > 0
        ? cftTeamAccounts.filter((u) => mapUserArea(u) === 'Casting process').length
        : reviewers.filter((r) => r.processArea === 'Casting process').length;
  const machiningCount =
    directoryTab === 'initiators'
      ? initiatorAccounts.filter((u) => mapUserArea(u) === 'Machining process').length
      : cftTeamAccounts.length > 0
        ? cftTeamAccounts.filter((u) => mapUserArea(u) === 'Machining process').length
        : reviewers.filter((r) => r.processArea === 'Machining process').length;
  const generalInitiatorCount = initiatorAccounts.filter((u) => mapUserArea(u) === 'General').length;

  return (
    <div className="space-y-6">
      {/* Compact Sakthi Auto Hero Banner */}
      <section className="relative rounded-xl overflow-hidden bg-[#121417] border border-[#262626] shadow-sm ux-img-zoom">
        <IndustrialImage
          src="/assets/images/sakthi-hero-parts.jpg"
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
        <div className="relative z-10 px-6 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl min-w-0">
            <h2 className="text-[22px] sm:text-[24px] leading-tight font-bold text-white tracking-[-0.02em]">
              Welcome, {user.name}.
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
                <CheckCircle2 className="w-4 h-4 text-[#F28C00]" />
                <span>Approvals ({pendingApproval})</span>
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

      {/* 4-Card KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 ux-stagger">
        <button
          type="button"
          onClick={() => onNavigate('pcrfs')}
          className="group surface-card-interactive p-5 text-left cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-semibold text-[#606770] leading-4">
              {user.role === 'COMPANY'
                ? 'Company Requests'
                : user.role === 'EMPLOYEE'
                  ? 'My Total Requests'
                  : 'Total Change Requests'}
            </span>
            <IconTile icon={FileText} tone="neutral" size="sm" />
          </div>
          <p className="kpi-value text-[#222222] mt-3 tabular-nums">
            {user.role === 'EMPLOYEE' ? myRequests.length : total}
          </p>
          <p className="text-xs text-[#606770] mt-1.5 tabular-nums flex items-center justify-between gap-2">
            <span>{openCount} active in workflow</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#F28C00] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(isRequisitionerOnly ? 'tasks' : 'approvals')}
          className="group surface-card-interactive p-5 text-left cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-semibold text-[#606770] leading-4">
              {user.role === 'EMPLOYEE'
                ? 'Ready for My Form Entry'
                : user.role === 'COMPANY'
                  ? 'In Review / Trial'
                  : user.role === 'CFT'
                    ? 'Pending CFT Member Review'
                    : 'Pending My Approval'}
            </span>
            <IconTile icon={Clock} tone="orange" size="sm" />
          </div>
          <p className="kpi-value text-[#D97706] mt-3 tabular-nums">
            {user.role === 'COMPANY'
              ? pcrfs.filter((r) => r.overallStatus !== 'Closed').length
              : user.role === 'EMPLOYEE'
                ? myPendingForms.length
                : pendingApproval}
          </p>
          <p className="text-xs text-[#606770] mt-1.5 tabular-nums flex items-center justify-between gap-2">
            <span>
              {user.role === 'EMPLOYEE'
                ? `${myRequests.filter((r) => r.overallStatus !== 'Closed').length} open requests`
                : user.role === 'PLANT_HEAD'
                  ? pendingApproval > 0
                    ? 'Forms 1–7 complete · ready for sign-off'
                    : 'Unlocks after Forms 1–7 completion'
                  : 'Submitted & awaiting decision'}
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#F28C00] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigateFilteredPcrfs
              ? onNavigateFilteredPcrfs({ status: 'ALL' })
              : onNavigate('pcrfs')
          }
          className="group surface-card-interactive p-5 text-left cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-semibold text-[#606770] leading-4">
              Critical Priority Open
            </span>
            <IconTile icon={AlertTriangle} tone="red" size="sm" />
          </div>
          <p className="kpi-value text-[#222222] mt-3 tabular-nums">{criticalCount}</p>
          <p className="text-xs text-[#606770] mt-1.5 tabular-nums flex items-center justify-between gap-2">
            <span>
              {processCount} Process · {productCount} Product · {bothCount} Both
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#DC2626] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigateFilteredPcrfs
              ? onNavigateFilteredPcrfs({ status: 'Closed' })
              : onNavigate('pcrfs')
          }
          className="group surface-card-interactive p-5 text-left cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-semibold text-[#606770] leading-4">
              Completed &amp; Closed
            </span>
            <IconTile icon={CheckCircle2} tone="green" size="sm" />
          </div>
          <p className="kpi-value text-[#16A34A] mt-3 tabular-nums">{closedCount}</p>
          <p className="text-xs text-[#606770] mt-1.5 flex items-center justify-between gap-2">
            <span>PPAP &amp; Plant Head signed off</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#16A34A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </p>
        </button>
      </div>

      {/* Interactive Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Workflow Stage Distribution */}
        <div className="lg:col-span-2 surface-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-[15px] font-bold text-[#222222]">Active Requests by Stage</h3>
              <p className="text-xs text-[#606770] mt-0.5">
                Select any stage to filter matching change requests
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pcrfs')}
              className="text-xs font-semibold text-[#D97706] hover:underline cursor-pointer whitespace-nowrap"
            >
              View All
            </button>
          </div>

          <div className="space-y-1.5">
            {stageCounts.map((item) => {
              const pct = total === 0 ? 0 : Math.round((item.count / total) * 100);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (onNavigateFilteredPcrfs) {
                      onNavigateFilteredPcrfs({ stage: item.key });
                    } else {
                      onNavigate('pcrfs');
                    }
                  }}
                  className="w-full grid grid-cols-[36px_minmax(120px,176px)_1fr_36px] items-center gap-3 px-2 py-1.5 rounded-md text-xs text-left hover:bg-[#F8F9FA] transition-colors cursor-pointer group"
                >
                  <span className="font-mono text-[11px] font-semibold text-[#606770] tabular-nums">
                    {item.stageNumber}
                  </span>
                  <span className="font-medium text-[#222222] group-hover:text-[#D97706] truncate transition-colors">
                    {item.label}
                  </span>
                  <div className="h-2 bg-[#F5F6F7] border border-[#E5E7EB]/60 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#F28C00] rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(pct, item.count > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                  <span
                    className={`text-right font-mono tabular-nums ${
                      item.count > 0 ? 'font-bold text-[#222222]' : 'font-medium text-[#9CA3AF]'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Department & Change Split */}
        <div className="surface-card p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div>
              <h3 className="text-[15px] font-bold text-[#222222]">Requests by Department</h3>
              <p className="text-xs text-[#606770] mt-0.5">Distribution across process owners</p>
            </div>
            <div className="space-y-2.5">
              {deptEntries.length === 0 ? (
                <EmptyState
                  compact
                  title="No department records"
                  description="Department distribution appears once change requests are raised."
                />
              ) : (
                deptEntries.slice(0, 6).map(([dept, cnt]) => {
                  const pct = total === 0 ? 0 : Math.round((cnt / total) * 100);
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => {
                        if (onNavigateFilteredPcrfs) {
                          onNavigateFilteredPcrfs({ department: dept });
                        } else {
                          onNavigate('pcrfs');
                        }
                      }}
                      className="w-full text-left space-y-1.5 p-1.5 -mx-1.5 rounded-md hover:bg-[#F8F9FA] transition-colors text-xs cursor-pointer group"
                    >
                      <div className="flex justify-between items-baseline gap-2">
                        <span className="font-semibold text-[#222222] group-hover:text-[#D97706] truncate transition-colors">
                          {dept}
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#606770] shrink-0">
                          {cnt} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-[#F5F6F7] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#171717] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] space-y-1.5 text-xs">
            <span className="text-[#606770] flex items-center gap-2 font-medium">
              <Layers className="w-3.5 h-3.5 text-[#F28C00] shrink-0" /> Change Category Split
            </span>
            <p className="font-mono font-semibold text-[#222222] tabular-nums">
              {processCount} Process · {productCount} Product · {bothCount} Both
            </p>
          </div>
        </div>
      </div>

      {/* Role Action Queue Table */}
      <section className="surface-card overflow-hidden">
        <div className="surface-header flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="w-4 h-4 text-[#F28C00]" />
            <h3 className="text-[15px] font-bold text-[#222222]">
              {user.role === 'COMPANY'
                ? 'Company Change Requests'
                : user.role === 'EMPLOYEE'
                  ? 'My Change Requests'
                  : 'Action Queue'}
            </h3>
            <span className="text-xs font-mono font-semibold text-[#606770] tabular-nums">
              ({tableRows.length})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pcrfs')}
            className="text-xs font-semibold text-[#D97706] hover:underline cursor-pointer whitespace-nowrap"
          >
            View All
          </button>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-[0.06em]">
                <th className="h-10 px-6">PCRF No.</th>
                <th className="h-10 px-4">Part &amp; Customer</th>
                <th className="h-10 px-4">Current Stage</th>
                <th className="h-10 px-4">Priority</th>
                <th className="h-10 px-4">Status</th>
                <th className="h-10 px-4">Due Date</th>
                <th className="h-10 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    <EmptyState
                      icon={CheckCircle2}
                      title={isRequisitionerOnly ? 'No change requests yet' : 'Queue is clear'}
                      description={
                        isRequisitionerOnly
                          ? 'Raise a new change request to start tracking a process or product change.'
                          : 'No submitted change requests currently require your action.'
                      }
                      action={
                        canCreatePCRF ? (
                          <button type="button" onClick={onCreateNew} className="btn-primary">
                            <Plus className="w-4 h-4" />
                            <span>New Change Request</span>
                          </button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                tableRows.slice(0, 10).map((p) => {
                  const stObj = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                  const phase = getEffectiveStagePhase(p);
                  const isOpen = p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected';
                  const isOverdue = isOpen && Boolean(p.dueDate) && p.dueDate < todayIso;
                  const needsMyFormFill =
                    isOpen && phase === 'FILLING' && canUserSubmitStageForApproval(user, p);

                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPCRF(p.id)}
                      className="ux-row-hover cursor-pointer group"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-bold text-[#222222] whitespace-nowrap tabular-nums">
                        {p.pcrfNo}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#222222]">{p.form1.partName}</p>
                        <p className="text-xs text-[#606770] mt-0.5">{p.form1.customer}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-[#222222]">
                          {stObj?.stageNumber ? `${stObj.stageNumber} · ` : ''}
                          {stObj?.label || p.currentStage}
                        </p>
                        {isOpen && (
                          <p
                            className={`text-[11px] font-medium mt-0.5 ${
                              p.currentStage === 'CLOSURE' ||
                              phase === 'FILLING' ||
                              phase === 'CFT_MEMBER_REVIEW'
                                ? 'text-[#D97706]'
                                : 'text-[#606770]'
                            }`}
                          >
                            {p.currentStage === 'CLOSURE'
                              ? 'Awaiting Plant Head Approval'
                              : phase === 'FILLING'
                                ? 'Form Filling'
                                : phase === 'CFT_MEMBER_REVIEW'
                                  ? 'CFT Member Review'
                                  : 'Awaiting Approval'}
                          </p>
                        )}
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPCRF(p.id);
                          }}
                          className={`btn-compact ${
                            needsMyFormFill
                              ? 'bg-[#F28C00] hover:bg-[#D97706] text-white'
                              : 'bg-[#171717] hover:bg-[#F28C00] text-white'
                          }`}
                        >
                          <span>{needsMyFormFill ? 'Fill Form' : 'Review'}</span>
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

      {/* Admin Oversight Row: Customer Companies & Reviewers (CFT Team) */}
      {user.role === 'ADMIN' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          {/* Customer Companies */}
          <section className="surface-card overflow-hidden">
            <div className="surface-header flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0 border border-[#FED7AA]">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-[#222222]">Customer Companies</h3>
                  <p className="text-xs text-[#606770]">One login account per customer company</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('companies')}
                className="btn-compact border border-[#D1D5DB] bg-white hover:border-[#171717] text-[#222222]"
              >
                All ({companies.length})
              </button>
            </div>

            <div className="overflow-x-auto no-scrollbar max-h-[380px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-[0.06em]">
                    <th className="h-10 px-5">Code</th>
                    <th className="h-10 px-4">Company &amp; Unit</th>
                    <th className="h-10 px-4">Scope</th>
                    <th className="h-10 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {companies.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-0">
                        <EmptyState
                          compact
                          title="No companies registered"
                          description="Add a customer company in the Companies directory."
                        />
                      </td>
                    </tr>
                  ) : (
                    companies.map((c) => (
                      <tr
                        key={c.id}
                        onClick={() => onViewCompany?.(c.id)}
                        className="hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-5 font-mono text-xs font-bold text-[#D97706] whitespace-nowrap">
                          {c.code}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#222222] text-xs">{c.name}</p>
                          <p className="text-xs text-[#606770] mt-0.5">{c.location || c.unitName}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#222222] whitespace-nowrap">
                          {c.facilityType}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewCompany?.(c.id);
                            }}
                            className="btn-compact border border-[#D1D5DB] bg-white hover:border-[#171717] text-[#222222]"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Initiators (Process Owners) & CFT Team Directory */}
          {(reviewers.length > 0 || initiatorAccounts.length > 0 || cftTeamAccounts.length > 0) && (
            <section className="surface-card overflow-hidden">
              <div className="surface-header flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0 border border-[#FED7AA]">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-bold text-[#222222]">
                      {directoryTab === 'cft'
                        ? 'CFT Team Reviewers & Approvers'
                        : 'Initiators (Process Owners)'}
                    </h3>
                    <p className="text-xs text-[#606770]">
                      {directoryTab === 'cft'
                        ? `${cftTeamAccounts.length || reviewers.length} active CFT team accounts`
                        : `${initiatorAccounts.length} process owner accounts`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setDirectoryTab('cft');
                      if (processAreaFilter === 'General') {
                        setProcessAreaFilter('Casting process');
                      }
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      directoryTab === 'cft'
                        ? 'bg-[#171717] text-white'
                        : 'text-[#606770] hover:text-[#222222]'
                    }`}
                  >
                    CFT Team ({cftTeamAccounts.length || reviewers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectoryTab('initiators')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      directoryTab === 'initiators'
                        ? 'bg-[#171717] text-white'
                        : 'text-[#606770] hover:text-[#222222]'
                    }`}
                  >
                    Initiators ({initiatorAccounts.length})
                  </button>
                </div>
              </div>

              <div className="px-5 py-3 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E7EB] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setProcessAreaFilter('Casting process')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      processAreaFilter === 'Casting process'
                        ? 'bg-[#171717] text-white'
                        : 'text-[#606770] hover:text-[#222222]'
                    }`}
                  >
                    Casting ({castingCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setProcessAreaFilter('Machining process')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      processAreaFilter === 'Machining process'
                        ? 'bg-[#171717] text-white'
                        : 'text-[#606770] hover:text-[#222222]'
                    }`}
                  >
                    Machining ({machiningCount})
                  </button>
                  {directoryTab === 'initiators' && (
                    <button
                      type="button"
                      onClick={() => setProcessAreaFilter('General')}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        processAreaFilter === 'General'
                          ? 'bg-[#171717] text-white'
                          : 'text-[#606770] hover:text-[#222222]'
                      }`}
                    >
                      General ({generalInitiatorCount})
                    </button>
                  )}
                </div>

                <div className="relative flex-1 min-w-[180px] max-w-[240px]">
                  <Search className="w-3.5 h-3.5 text-[#606770] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={directorySearch}
                    onChange={(e) => setDirectorySearch(e.target.value)}
                    placeholder={
                      directoryTab === 'cft' ? 'Filter CFT team...' : 'Filter initiators...'
                    }
                    aria-label="Filter directory by name or email"
                    className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-[#D1D5DB] rounded-md text-[#222222] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#F28C00]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto no-scrollbar max-h-[324px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-white border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-[0.06em]">
                      <th className="h-9 px-5">Name &amp; Role</th>
                      <th className="h-9 px-5">Email ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredDirectoryRows.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="p-0">
                          <EmptyState
                            compact
                            title="No matching records"
                            description="Try adjusting your directory filter."
                          />
                        </td>
                      </tr>
                    ) : (
                      filteredDirectoryRows.map((row) => (
                        <tr key={row.id} className="hover:bg-[#F8F9FA] transition-colors">
                          <td className="py-2.5 px-5 text-xs whitespace-nowrap">
                            <p className="font-semibold text-[#222222]">{row.name}</p>
                            <p className="text-[11px] text-[#606770]">{row.subtitle}</p>
                          </td>
                          <td className="py-2.5 px-5 font-mono text-xs text-[#606770] whitespace-nowrap">
                            {row.email}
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
      )}
    </div>
  );
}
