import React from 'react';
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
  Users,
} from 'lucide-react';
import type { ChangeRequestRecord, CompanyRecord, ReviewerRecord, UserAccount } from '../types/pcms';
import type { CreateCompanyPayload } from '../api/client';
import {
  canUserSubmitStageForApproval,
  getAllowedProcessLabel,
  getEffectiveStagePhase,
  isRecordPendingApprovalForUser,
  WORKFLOW_STAGE_ORDER,
} from '../utils/workflow';
import { StatusText } from './ui/StatusBadge';
import type { NavSectionKey } from './AppShell';

interface RoleDashboardProps {
  user: UserAccount;
  pcrfs: ChangeRequestRecord[];
  companies?: CompanyRecord[];
  reviewers?: ReviewerRecord[];
  canCreatePCRF?: boolean;
  onCreateCompany?: (payload: CreateCompanyPayload) => Promise<void>;
  onViewCompany?: (companyId: string) => void;
  onOpenPCRF: (id: string) => void;
  onCreateNew: () => void;
  onNavigate: (nav: NavSectionKey) => void;
}

export function RoleDashboard({
  user,
  pcrfs,
  companies = [],
  reviewers = [],
  canCreatePCRF = true,
  onViewCompany,
  onOpenPCRF,
  onCreateNew,
  onNavigate,
}: RoleDashboardProps) {
  const total = pcrfs.length;
  const openCount = pcrfs.filter(
    (p) => p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected',
  ).length;
  const pendingApproval = pcrfs.filter((p) => isRecordPendingApprovalForUser(user, p)).length;
  const closedCount = pcrfs.filter((p) => p.overallStatus === 'Closed').length;
  const criticalCount = pcrfs.filter(
    (p) => p.priority === 'Critical' && p.overallStatus !== 'Closed',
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
    return isRecordPendingApprovalForUser(user, p);
  });

  // Department breakdown from live PCRFs
  const deptCounts: Record<string, number> = {};
  for (const p of pcrfs) {
    const d = p.form1.department || 'Other';
    deptCounts[d] = (deptCounts[d] || 0) + 1;
  }
  const deptEntries = Object.entries(deptCounts);

  // Stage distribution
  const stageCounts = WORKFLOW_STAGE_ORDER.map((st) => ({
    label: st.label,
    count: pcrfs.filter((p) => p.currentStage === st.key && p.overallStatus !== 'Closed').length,
  }));

  const roleWorkspaceSubtitle: Record<string, string> = {
    ADMIN: 'Your plant-wide change management & administration workspace',
    HOF: 'Your foundry change review & approval workspace',
    COF: 'Your facility change coordination & approval workspace',
    HOD: 'Your department review & approval workspace',
    EMPLOYEE: `Your change request workspace · ${getAllowedProcessLabel(user)}`,
    COMPANY: `Your ${user.companyName || 'company'} change management workspace`,
    CFT: 'Your cross-functional engineering & quality workspace',
    CFT_LEADER: 'Your CFT leadership & cross-functional review workspace',
    PLANT_HEAD: 'Your executive plant oversight & approval workspace',
  };

  const isRequisitionerOnly = user.role === 'EMPLOYEE' || user.role === 'COMPANY';
  const workspaceSubtitle =
    roleWorkspaceSubtitle[user.role] || 'Your change management workspace';
  const tableRows =
    user.role === 'COMPANY' ? pcrfs : user.role === 'EMPLOYEE' ? myRequests : actionQueue;

  return (
    <div className="space-y-7">
      {/* Personalized Greeting Header + Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-[26px] sm:text-[28px] leading-[34px] font-bold text-[#111318] tracking-[-0.02em]">
            Welcome, {user.name}.
          </h2>
          <p className="text-[13.5px] leading-5 text-[#5C6470]">
            {workspaceSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!isRequisitionerOnly && (
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="btn-secondary"
            >
              Approvals ({pendingApproval})
            </button>
          )}
          {canCreatePCRF && (
            <button
              type="button"
              onClick={onCreateNew}
              className="btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>New Change Request</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#5C6470] leading-4">
              {user.role === 'COMPANY'
                ? 'Company Requests'
                : user.role === 'EMPLOYEE'
                  ? 'My Total Requests'
                  : 'Total Change Requests'}
            </span>
            <FileText className="w-4 h-4 text-[#5C6470] shrink-0" />
          </div>
          <p className="kpi-value text-[#111318] mt-3">
            {user.role === 'EMPLOYEE' ? myRequests.length : total}
          </p>
          <p className="text-xs text-[#5C6470] mt-1 tabular-nums">
            {openCount} open across plant
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#5C6470] leading-4">
              {user.role === 'EMPLOYEE'
                ? 'Ready for My Form Entry'
                : user.role === 'COMPANY'
                  ? 'In Review / Trial'
                  : 'Pending My Approval'}
            </span>
            <Clock className="w-4 h-4 text-[#F28C00] shrink-0" />
          </div>
          <p className="kpi-value text-[#D97700] mt-3">
            {user.role === 'COMPANY'
              ? pcrfs.filter((r) => r.overallStatus !== 'Closed').length
              : user.role === 'EMPLOYEE'
                ? myPendingForms.length
                : pendingApproval}
          </p>
          <p className="text-xs text-[#5C6470] mt-1">
            {user.role === 'EMPLOYEE'
              ? `${myRequests.filter((r) => r.overallStatus !== 'Closed').length} active in workflow`
              : 'Submitted & awaiting decision'}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#5C6470] leading-4">
              Critical / High Risk
            </span>
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          </div>
          <p className="kpi-value text-[#111318] mt-3">
            {criticalCount}
          </p>
          <p className="text-xs text-[#5C6470] mt-1 tabular-nums">
            {processCount} Process · {productCount} Product · {bothCount} Both
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#5C6470] leading-4">
              Completed &amp; Closed
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="kpi-value text-emerald-700 mt-3">
            {closedCount}
          </p>
          <p className="text-xs text-[#5C6470] mt-1">PPAP &amp; PSW approved</p>
        </div>
      </div>

      {/* Admin-Only Company Management Section */}
      {user.role === 'ADMIN' && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-md bg-[#FFF6EB] text-[#F28C00] flex items-center justify-center shrink-0 border border-[#FDE0B6]">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#111318]">
                  Customer Companies
                </h3>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('companies')}
                className="btn-compact border border-[#D4D8E0] bg-white hover:border-[#121417] text-[#111318]"
              >
                All Companies ({companies.length})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-semibold text-[#5C6470] uppercase tracking-[0.06em]">
                  <th className="h-10 px-6">Code</th>
                  <th className="h-10 px-4">Company &amp; Unit</th>
                  <th className="h-10 px-4">Facility Scope</th>
                  <th className="h-10 px-4">Location</th>
                  <th className="h-10 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0]">
                {companies.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 px-6 text-center text-xs text-[#5C6470]">
                      No customer companies registered. Open the Companies section to add a customer company.
                    </td>
                  </tr>
                ) : (
                  companies.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => onViewCompany?.(c.id)}
                      className="hover:bg-[#F8F9FB] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-bold text-[#D97700] whitespace-nowrap">
                        {c.code}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111318]">{c.name}</p>
                        <p className="text-xs text-[#5C6470] mt-0.5">{c.unitName}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#111318]">{c.facilityType}</td>
                      <td className="py-3.5 px-4 text-xs text-[#5C6470]">{c.location}</td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewCompany?.(c.id);
                          }}
                          className="btn-compact border border-[#D4D8E0] bg-white hover:border-[#121417] text-[#111318]"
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
      )}

      {/* Admin-Only Reviewers Directory (Name & Email ID only — No Login IDs) */}
      {user.role === 'ADMIN' && reviewers.length > 0 && (
        <section className="surface-card overflow-hidden">
          <div className="surface-header flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-md bg-[#FFF6EB] text-[#F28C00] flex items-center justify-center shrink-0 border border-[#FDE0B6]">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#111318]">
                  Reviewers (CFT Team)
                </h3>
              </div>
            </div>
            <span className="text-xs font-mono font-semibold text-[#5C6470] tabular-nums">
              {reviewers.length} Reviewers
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC]">
            {(['Casting process', 'Machining process'] as const).map((area) => {
              const areaReviewers = reviewers.filter((r) => r.processArea === area);
              return (
                <div key={area} className="overflow-x-auto no-scrollbar">
                  <div className="px-6 py-3 bg-[#F8F9FB] border-b border-[#E4E7EC] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#111318]">
                      {area === 'Casting process' ? 'Casting Process' : 'Machining Process'}
                    </span>
                    <span className="text-[11px] font-mono font-semibold text-[#5C6470] tabular-nums">
                      {areaReviewers.length}
                    </span>
                  </div>
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E4E7EC] text-[11px] font-semibold text-[#5C6470] uppercase tracking-[0.06em]">
                        <th className="h-9 px-6">Name</th>
                        <th className="h-9 px-6">Email ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECF0]">
                      {areaReviewers.map((rev) => (
                        <tr key={rev.id} className="hover:bg-[#F8F9FB] transition-colors">
                          <td className="py-2.5 px-6 text-xs font-semibold text-[#111318] whitespace-nowrap">
                            {rev.name}
                          </td>
                          <td className="py-2.5 px-6 font-mono text-xs text-[#5C6470] whitespace-nowrap">
                            {rev.email}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Visualizations Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Workflow Stage Distribution */}
        <div className="lg:col-span-2 surface-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-sm font-bold text-[#111318]">Requests by Stage</h3>
            <button
              type="button"
              onClick={() => onNavigate('pcrfs')}
              className="text-xs font-semibold text-[#D97700] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="space-y-3.5">
            {stageCounts.map((item) => {
              const pct = total === 0 ? 0 : Math.round((item.count / total) * 100);
              return (
                <div
                  key={item.label}
                  className="grid grid-cols-[minmax(120px,168px)_1fr_32px] items-center gap-4 text-xs"
                >
                  <span className="font-medium text-[#344054] truncate">
                    {item.label}
                  </span>
                  <div className="h-2 bg-[#EEF0F4] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#F28C00] rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(pct, item.count > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                  <span
                    className={`text-right font-mono tabular-nums ${
                      item.count > 0 ? 'font-bold text-[#111318]' : 'font-medium text-[#98A2B3]'
                    }`}
                  >
                    {item.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Department & Change Split */}
        <div className="surface-card p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-[#111318]">Requests by Department</h3>
            <div className="space-y-4">
              {deptEntries.length === 0 ? (
                <p className="text-xs text-[#5C6470] py-8 text-center">
                  No department change requests recorded.
                </p>
              ) : (
                deptEntries.map(([dept, cnt]) => {
                  const pct = total === 0 ? 0 : Math.round((cnt / total) * 100);
                  return (
                    <div key={dept} className="space-y-1.5 text-xs">
                      <div className="flex justify-between items-baseline gap-2">
                        <span className="font-semibold text-[#111318] truncate">{dept}</span>
                        <span className="font-mono font-medium tabular-nums text-[#5C6470] shrink-0">
                          {cnt} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-[#EEF0F4] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#121417] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E4E7EC] space-y-2 text-xs">
            <span className="text-[#5C6470] flex items-center gap-2 font-medium">
              <Layers className="w-3.5 h-3.5 text-[#F28C00] shrink-0" /> Change Category Split
            </span>
            <p className="font-mono font-semibold text-[#111318] tabular-nums">
              {processCount} Process · {productCount} Product · {bothCount} Both
            </p>
          </div>
        </div>
      </div>

      {/* Role Action Queue Table */}
      <section className="surface-card overflow-hidden">
        <div className="surface-header flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#F28C00]" />
            <h3 className="text-sm font-bold text-[#111318]">
              {user.role === 'COMPANY'
                ? 'Company Change Requests'
                : user.role === 'EMPLOYEE'
                  ? 'My Change Requests'
                  : 'Pending Approval Queue'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pcrfs')}
            className="text-xs font-semibold text-[#D97700] hover:underline cursor-pointer"
          >
            View All
          </button>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-semibold text-[#5C6470] uppercase tracking-[0.06em]">
                <th className="h-10 px-6">PCRF No.</th>
                <th className="h-10 px-4">Part &amp; Customer</th>
                <th className="h-10 px-4">Current Stage</th>
                <th className="h-10 px-4">Priority</th>
                <th className="h-10 px-4">Status</th>
                <th className="h-10 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECF0]">
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-6 text-center text-xs text-[#5C6470]">
                    {isRequisitionerOnly
                      ? 'No active change requests yet.'
                      : 'No submitted change requests are pending your approval.'}
                  </td>
                </tr>
              ) : (
                tableRows.map((p) => {
                  const stObj = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                  const phase = getEffectiveStagePhase(p);
                  const isOpen = p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected';
                  const needsMyFormFill =
                    isOpen && phase === 'FILLING' && canUserSubmitStageForApproval(user, p);

                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPCRF(p.id)}
                      className="hover:bg-[#F8F9FB] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-bold text-[#111318] whitespace-nowrap">
                        {p.pcrfNo}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111318]">{p.form1.partName}</p>
                        <p className="text-xs text-[#5C6470] mt-0.5">{p.form1.customer}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-[#111318]">
                          {stObj?.label || p.currentStage}
                        </p>
                        {isOpen && (
                          <p
                            className={`text-[11px] font-medium mt-0.5 ${
                              phase === 'FILLING' ? 'text-[#D97700]' : 'text-[#5C6470]'
                            }`}
                          >
                            {phase === 'FILLING' ? 'Form Filling' : 'Awaiting Approval'}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={p.priority} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={p.overallStatus} />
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
                              ? 'bg-[#F28C00] hover:bg-[#D97700] text-white'
                              : 'bg-[#121417] hover:bg-[#F28C00] text-white'
                          }`}
                        >
                          <span>{needsMyFormFill ? 'Fill Form' : 'Review'}</span>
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
    </div>
  );
}
