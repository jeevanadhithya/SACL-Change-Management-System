import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Landmark,
  Maximize2,
  Package,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { CreateCompanyPayload } from '../api/client';
import type {
  AuditLogItem,
  ChangeAccessPermission,
  ChangeRequestRecord,
  CompanyRecord,
  CustomerRecord,
  DepartmentRecord,
  FormIdentifier,
  NotificationItem,
  PartMasterRecord,
  UserAccount,
  UserRole,
} from '../types/pcms';
import type { DetailsTabKey } from './ChangeRequestDetails';
import {
  OfficialFormRenderer,
  type PrintFormSelection,
} from './print/OfficialFormsPrintTemplates';
import { RoleDisplayLabel, StatusText } from './ui/StatusBadge';
import { AppTooltip, NotificationHoverCard } from './ui/Tooltip';
import { Select } from './ui/Select';
import { notifyError, notifySuccess } from '../utils/notify';
import {
  createEmptyOfficialFormTemplate,
  getChangeAccessLabel,
  getEffectiveStagePhase,
  normalizeChangeAccess,
  partBelongsToCompany,
  WORKFLOW_STAGE_ORDER,
} from '../utils/workflow';

const FORM_CARDS: Array<{
  formKey: FormIdentifier;
  tabKey: DetailsTabKey;
  stageNo: string;
  code: string;
  title: string;
  purpose: string;
  orientation: 'Portrait' | 'Landscape';
}> = [
  {
    formKey: 'form1',
    tabKey: 'form1',
    stageNo: '01',
    code: 'QF/07/MRO-15',
    title: 'Process Change Requisition Form (PCRF)',
    purpose:
      'Initiates a 4M process or product change request with particulars, reason, Foundry/Machine Shop CFT comments, and Plant Head approval.',
    orientation: 'Portrait',
  },
  {
    formKey: 'form5',
    tabKey: 'form5',
    stageNo: '02',
    code: 'QF/07/MRO-03',
    title: 'Checklist for Managing & Tracking Change',
    purpose:
      'Tracks affected drawings, PFMEA, tooling, gauges, control plans, and SOP revisions across all four change management stages.',
    orientation: 'Landscape',
  },
  {
    formKey: 'form2',
    tabKey: 'form2',
    stageNo: '03',
    code: 'QF/07/MRO-02',
    title: 'Feasibility Report for Change Request',
    purpose:
      'Evaluates manufacturing, quality system, inspection, and resource feasibility with Cross-Functional Team sign-offs.',
    orientation: 'Portrait',
  },
  {
    formKey: 'form3',
    tabKey: 'form3',
    stageNo: '04',
    code: 'QF/07/MKT-14',
    title: 'Risk Analysis Check Sheet',
    purpose:
      'Assesses Man, Method, Machine, Material, Cost, Quality, and Delivery risks to determine overall risk level and mitigation actions.',
    orientation: 'Portrait',
  },
  {
    formKey: 'form4',
    tabKey: 'form4',
    stageNo: '05',
    code: 'QF/07/MKT-08',
    title: 'Timing Plan (APQP Phase I)',
    purpose:
      'Schedules planned and actual weekly milestones across customer, internal engineering, and supplier activities.',
    orientation: 'Landscape',
  },
  {
    formKey: 'form6',
    tabKey: 'form6',
    stageNo: '06',
    code: 'QF/07/MRO-16',
    title: 'PTR Initiation Form',
    purpose:
      'Documents Production Trial Run quantities (PTR 1, PTR 2, PTR 3), sample validation status, and core team approvals.',
    orientation: 'Portrait',
  },
  {
    formKey: 'form7',
    tabKey: 'form7',
    stageNo: '07',
    code: 'QF/07/MRO-05',
    title: 'PPAP Initiation Form Cum Production Report',
    purpose:
      'Records initial production run output, Process Flow and Control Plan verification, PSW approval, and dispatch authorization.',
    orientation: 'Portrait',
  },
];

export function ConsultancyFormsHub({
  currentUser,
  onPreviewBlankForm,
}: {
  currentUser: UserAccount;
  onPreviewBlankForm: (formKey: PrintFormSelection) => void;
}) {
  const [openedForm, setOpenedForm] = useState<FormIdentifier | null>(null);
  const blankTemplate = useMemo(() => createEmptyOfficialFormTemplate(), []);

  if (currentUser.role !== 'ADMIN') {
    return null;
  }

  // Individual Form View when "View Form" is clicked
  if (openedForm) {
    const activeCard = FORM_CARDS.find((c) => c.formKey === openedForm) || FORM_CARDS[0];

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-start gap-3">
            <AppTooltip content="Back to Quality Forms" side="bottom">
              <button
                type="button"
                onClick={() => setOpenedForm(null)}
                aria-label="Back to Quality Forms"
                className="w-9 h-9 rounded-md border border-[#D4D8E0] bg-white hover:bg-[#F8FAFC] hover:border-[#121417] text-[#111318] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            </AppTooltip>
            <div className="space-y-0.5">
              <p className="text-[11px] font-mono font-bold uppercase tracking-[0.08em] text-[#D97700]">
                Form {activeCard.stageNo} · {activeCard.code}
              </p>
              <h2 className="text-2xl leading-8 font-bold text-[#111318] tracking-tight">
                {activeCard.title}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOpenedForm(null)}
              className="btn-secondary"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Forms</span>
            </button>
            <button
              type="button"
              onClick={() => onPreviewBlankForm(openedForm)}
              className="btn-primary"
            >
              <Printer className="w-4 h-4" />
              <span>Print Preview</span>
            </button>
          </div>
        </div>

        {/* Full-Size Official Blank Form A4 Sheet Preview */}
        <div className="surface-card overflow-hidden">
          <div className="bg-white p-5 sm:p-8 overflow-x-auto [&_.official-paper-sheet]:shadow-sm [&_.official-paper-sheet]:border [&_.official-paper-sheet]:border-[#E4E7EC]">
            <OfficialFormRenderer
              record={blankTemplate}
              formKey={openedForm}
              isBlankTemplate
            />
          </div>
        </div>
      </div>
    );
  }

  // Default View: Clean Cards with Form Name, Small Purpose Description & "View Form" Button
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">
          Quality Forms
        </h2>

        <button
          type="button"
          onClick={() => onPreviewBlankForm('complete')}
          className="btn-primary shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>Preview All Forms</span>
        </button>
      </div>

      {/* 7 Official Blank Form Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {FORM_CARDS.map((card) => (
          <div
            key={card.formKey}
            className="surface-card p-6 flex flex-col justify-between gap-5 hover:border-[#F28C00] transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-[#D97700]">
                  {card.code}
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#5C6470] uppercase">
                  Form {card.stageNo}
                </span>
              </div>
              <h3 className="text-base font-bold text-[#111318] leading-6">
                {card.title}
              </h3>
              <p className="text-xs text-[#5C6470] leading-5">
                {card.purpose}
              </p>
            </div>

            <div className="pt-4 border-t border-[#E4E7EC] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setOpenedForm(card.formKey)}
                className="flex-1 btn-dark h-9 text-xs"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View Form</span>
              </button>
              <AppTooltip content="Fullscreen Print Preview" side="top">
                <button
                  type="button"
                  onClick={() => onPreviewBlankForm(card.formKey)}
                  aria-label={`Fullscreen Print Preview: ${card.title}`}
                  className="btn-secondary h-9 px-3 text-xs shrink-0"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </AppTooltip>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MyTasksPage({
  pcrfs,
  user: _user,
  onOpenPCRF,
}: {
  pcrfs: ChangeRequestRecord[];
  user: UserAccount;
  onOpenPCRF: (id: string) => void;
}) {
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'COMPLETED'>('ALL');
  const rows = pcrfs.flatMap((p) =>
    p.workflow
      .filter((w) =>
        filter === 'ALL'
          ? w.status !== 'PENDING'
          : filter === 'PENDING'
            ? w.status === 'IN_PROGRESS' || w.status === 'RETURNED'
            : w.status === 'COMPLETED',
      )
      .map((w) => ({
        pcrf: p,
        stage: w,
      })),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-[28px] leading-[34px] font-bold text-[#0F172A] tracking-tight">
          My Tasks &amp; Milestones
        </h2>
        <div className="surface-card flex items-center gap-1 p-1 w-fit">
          {(['ALL', 'PENDING', 'COMPLETED'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`h-8 px-4 rounded text-xs font-semibold cursor-pointer transition-colors ${
                filter === f ? 'bg-[#121417] text-white' : 'text-[#5C6470] hover:text-[#111318]'
              }`}
            >
              {f === 'ALL' ? 'All Tasks' : f === 'PENDING' ? 'In Progress' : 'Completed'}
            </button>
          ))}
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E6EE] text-[11px] font-semibold text-[#526075] uppercase tracking-wider">
                <th className="h-10 px-6">PCRF No.</th>
                <th className="h-10 px-4">Task / Stage</th>
                <th className="h-10 px-4">Part</th>
                <th className="h-10 px-4">Due Date</th>
                <th className="h-10 px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EE]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-6 text-center text-xs text-[#526075]">
                    No workflow tasks found.
                  </td>
                </tr>
              ) : (
                rows.map(({ pcrf, stage }, idx) => {
                  const isActiveStage =
                    stage.key === pcrf.currentStage &&
                    pcrf.overallStatus !== 'Closed' &&
                    pcrf.overallStatus !== 'Rejected';
                  const phase = isActiveStage ? getEffectiveStagePhase(pcrf) : null;
                  return (
                    <tr
                      key={`${pcrf.id}-${stage.key}-${idx}`}
                      onClick={() => onOpenPCRF(pcrf.id)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#D97700] whitespace-nowrap">
                        {pcrf.pcrfNo}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#111318]">{stage.label}</p>
                        {phase && (
                          <p
                            className={`text-[11px] font-medium mt-0.5 ${
                              phase === 'FILLING' ? 'text-[#D97700]' : 'text-[#5C6470]'
                            }`}
                          >
                            {phase === 'FILLING' ? 'Action: Fill & Submit' : 'Awaiting Approval'}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#526075]">{pcrf.form1.partName}</td>
                      <td className="py-4 px-4 font-mono text-xs tabular-nums text-[#526075]">
                        {pcrf.dueDate}
                      </td>
                      <td className="py-4 px-6">
                        <StatusText status={stage.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function formatNotificationTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const datePart = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart}, ${timePart}`;
  } catch {
    return iso;
  }
}

export function NotificationsPage({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onOpenPCRF,
}: {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenPCRF: (id: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );
  const readCount = notifications.length - unreadCount;

  const filteredNotifications = useMemo(
    () =>
      notifications.filter((n) => {
        if (statusFilter === 'UNREAD') return !n.read;
        if (statusFilter === 'READ') return n.read;
        return true;
      }),
    [notifications, statusFilter],
  );

  const filterTabs: Array<{ key: 'ALL' | 'UNREAD' | 'READ'; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: notifications.length },
    { key: 'UNREAD', label: 'Unread', count: unreadCount },
    { key: 'READ', label: 'Viewed', count: readCount },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-[28px] leading-[34px] font-bold text-[#0F172A] tracking-tight">
          Notifications
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <div className="surface-card flex items-center gap-1 p-1 w-fit">
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`h-8 px-3.5 rounded text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#121417] text-white'
                      : 'text-[#5C6470] hover:text-[#111318] hover:bg-[#F4F5F7]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-white/75' : 'text-[#8A94A6]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="btn-secondary"
            >
              <Check className="w-4 h-4" />
              <span>Mark All Viewed</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications Table — aligned with Change Requests & My Tasks */}
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E6EE] text-[11px] font-semibold text-[#526075] uppercase tracking-wider">
                <th className="h-10 px-6 whitespace-nowrap">PCRF No.</th>
                <th className="h-10 px-4">Notification</th>
                <th className="h-10 px-4 whitespace-nowrap">Status</th>
                <th className="h-10 px-4 whitespace-nowrap">Date &amp; Time</th>
                <th className="h-10 px-6 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EE]">
              {filteredNotifications.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-6 text-center text-xs text-[#526075]">
                    {notifications.length === 0
                      ? 'No notifications yet.'
                      : statusFilter === 'UNREAD'
                        ? 'All notifications have been viewed.'
                        : 'No viewed notifications yet.'}
                  </td>
                </tr>
              ) : (
                filteredNotifications.map((n) => (
                  <tr
                    key={n.id}
                    onClick={() => {
                      onMarkRead(n.id);
                      onOpenPCRF(n.pcrfId);
                    }}
                    className={`transition-colors cursor-pointer ${
                      n.read
                        ? 'bg-[#F8FAFC] hover:bg-[#F1F5F9]/80'
                        : 'bg-white hover:bg-[#FFF9F2] shadow-[inset_3px_0_0_#F28C00]'
                    }`}
                  >
                    <td className="py-4 px-6 font-mono text-xs whitespace-nowrap">
                      <div className="inline-flex items-center gap-2.5">
                        {n.read ? (
                          <Check className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
                        ) : (
                          <span
                            className="w-2 h-2 rounded-full bg-[#F28C00] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={
                            n.read
                              ? 'font-medium text-[#64748B]'
                              : 'font-semibold text-[#0F172A]'
                          }
                        >
                          {n.pcrfNo}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 max-w-[520px]">
                      <NotificationHoverCard notification={n} side="top" align="start">
                        <div className="min-w-0">
                          <p
                            className={`text-[13px] leading-5 truncate ${
                              n.read
                                ? 'font-normal text-[#64748B]'
                                : 'font-semibold text-[#0F172A]'
                            }`}
                          >
                            {n.title}
                          </p>
                          {n.message && (
                            <p
                              className={`text-xs mt-0.5 truncate ${
                                n.read ? 'text-[#94A3B8]' : 'text-[#526075]'
                              }`}
                            >
                              {n.message}
                            </p>
                          )}
                        </div>
                      </NotificationHoverCard>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs ${
                          n.read
                            ? 'font-medium text-[#94A3B8]'
                            : 'font-semibold text-[#D97700]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            n.read ? 'bg-[#CBD5E1]' : 'bg-[#F28C00]'
                          }`}
                          aria-hidden="true"
                        />
                        {n.read ? 'Viewed' : 'Unread'}
                      </span>
                    </td>

                    <td
                      className={`py-4 px-4 font-mono text-xs tabular-nums whitespace-nowrap ${
                        n.read ? 'text-[#94A3B8]' : 'text-[#334155]'
                      }`}
                    >
                      {formatNotificationTimestamp(n.createdAt)}
                    </td>

                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {!n.read && (
                          <AppTooltip content="Mark as viewed" side="top">
                            <button
                              type="button"
                              aria-label="Mark as viewed"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMarkRead(n.id);
                              }}
                              className="w-8 h-8 rounded-md border border-transparent hover:border-[#E2E6EE] bg-transparent hover:bg-white text-[#64748B] hover:text-[#0F172A] inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </AppTooltip>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkRead(n.id);
                            onOpenPCRF(n.pcrfId);
                          }}
                          className={`btn-compact border bg-white hover:border-[#F28C00] hover:text-[#D97700] ${
                            n.read
                              ? 'border-[#E2E6EE] text-[#64748B]'
                              : 'border-[#D4D8E0] text-[#111318]'
                          }`}
                        >
                          <span>Open</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function DocumentCenterPage({
  pcrfs,
  onPrintForm,
}: {
  pcrfs: ChangeRequestRecord[];
  onPrintForm: (pcrfId: string, formKey: PrintFormSelection) => void;
}) {
  return (
    <div className="space-y-6">
      <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">
        Document Center
      </h2>

      <div className="space-y-4">
        {pcrfs.length === 0 ? (
          <div className="surface-card p-12 text-center space-y-2">
            <FileText className="w-8 h-8 text-[#D5DAE1] mx-auto" />
            <p className="text-sm font-bold text-[#111318]">No Documents Available</p>
            <p className="text-xs text-[#5C6470]">
              Change request forms and supporting documents will appear here once a change request is raised.
            </p>
          </div>
        ) : (
          pcrfs.map((p) => (
            <div key={p.id} className="surface-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-4">
                <div className="space-y-1">
                  <span className="font-mono text-xs font-bold text-[#D97700]">{p.pcrfNo}</span>
                  <h3 className="text-sm font-bold text-[#111318]">
                    {p.form1.partName} ({p.form1.partNo}) — {p.form1.customer}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusText status={p.overallStatus} />
                  {p.overallStatus === 'Closed' ? (
                    <button
                      type="button"
                      onClick={() => onPrintForm(p.id, 'complete')}
                      className="btn-primary"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Print Full Report</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPrintForm(p.id, 'complete')}
                      className="btn-secondary"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Print Preview</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-[#5C6470]">
                {FORM_CARDS.map((fc) => (
                  <AppTooltip
                    key={fc.formKey}
                    content={`Form ${fc.stageNo}: ${fc.title}`}
                    side="top"
                  >
                    <button
                      type="button"
                      onClick={() => onPrintForm(p.id, fc.formKey)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F8F9FB] border border-[#E4E7EC] hover:border-[#F28C00] hover:text-[#111318] font-mono text-[11px] text-[#344054] transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#F28C00]" />
                      <span>{fc.code}</span>
                    </button>
                  </AppTooltip>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ReportsAnalyticsPage({ pcrfs }: { pcrfs: ChangeRequestRecord[] }) {
  const [deptFilter, setDeptFilter] = useState('ALL');
  const filtered = pcrfs.filter(
    (p) => deptFilter === 'ALL' || p.form1.department === deptFilter,
  );
  const departments = Array.from(new Set(pcrfs.map((p) => p.form1.department)));

  const ptrCompleted = filtered.filter((p) => p.form6.ptr1.sampleStatus === 'OK').length;
  const ppapCompleted = filtered.filter((p) => p.form7.submissionStatus === 'Yes').length;
  const closed = filtered.filter((p) => p.overallStatus === 'Closed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">
          Reports
        </h2>
        <Select
          aria-label="Filter analytics by department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="h-10 min-w-[180px] px-3.5 text-xs font-semibold text-[#111318] border border-[#D4D8E0] rounded-md bg-white hover:border-[#98A2B3]"
        >
          <option value="ALL">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-6">
          <p className="text-xs font-medium text-[#5C6470]">Filtered PCRFs</p>
          <p className="kpi-value text-[#111318] mt-2">
            {filtered.length}
          </p>
        </div>
        <div className="surface-card p-6">
          <p className="text-xs font-medium text-[#5C6470]">PTR 1+ Passed</p>
          <p className="kpi-value text-[#D97700] mt-2">
            {ptrCompleted}
          </p>
        </div>
        <div className="surface-card p-6">
          <p className="text-xs font-medium text-[#5C6470]">PPAP Submitted</p>
          <p className="kpi-value text-[#111318] mt-2">
            {ppapCompleted}
          </p>
        </div>
        <div className="surface-card p-6">
          <p className="text-xs font-medium text-[#5C6470]">Closure Rate</p>
          <p className="kpi-value text-emerald-700 mt-2">
            {filtered.length ? Math.round((closed / filtered.length) * 100) : 0}%
          </p>
        </div>
      </div>

      <div className="surface-card p-6 space-y-6">
        <h3 className="text-sm font-bold text-[#111318]">Stage Distribution Breakdown</h3>
        <div className="space-y-4">
          {WORKFLOW_STAGE_ORDER.map((st) => {
            const cnt = filtered.filter((p) => p.currentStage === st.key).length;
            const pct = filtered.length ? Math.round((cnt / filtered.length) * 100) : 0;
            return (
              <div key={st.key} className="grid grid-cols-12 items-center gap-4 text-xs">
                <span className="col-span-4 font-semibold text-[#111318] truncate">{st.label}</span>
                <div className="col-span-6 h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                  <div className="h-full bg-[#F28C00] rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <span className="col-span-2 text-right font-mono font-bold text-[#111318] tabular-nums">
                  {cnt} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function UsersRolesPage({
  currentUser,
  users,
  companies,
  onCreateUser,
  onUpdateUser,
  onChangeUserPassword,
}: {
  currentUser?: UserAccount;
  users: UserAccount[];
  companies: CompanyRecord[];
  onCreateUser: (payload: Partial<UserAccount> & { password?: string }) => Promise<void>;
  onUpdateUser?: (id: string, payload: Partial<UserAccount>) => Promise<void>;
  onChangeUserPassword?: (id: string, password: string) => Promise<void>;
}) {
  const isAdmin = !currentUser || currentUser.role === 'ADMIN';
  const [companyId, setCompanyId] = useState('');
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>('EMPLOYEE');
  const [changeAccess, setChangeAccess] = useState<ChangeAccessPermission>('Both');
  const [dept, setDept] = useState('Machine Shop');
  const [submitting, setSubmitting] = useState(false);
  const [updatingAccessUserId, setUpdatingAccessUserId] = useState<string | null>(null);

  // Admin inline password management for all accounts
  const [passwordUserId, setPasswordUserId] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  if (!isAdmin) {
    return null;
  }

  function startPasswordReset(u: UserAccount) {
    setPasswordUserId(u.id);
    setResetPasswordVal('');
    setResetPasswordConfirm('');
    setShowResetPassword(false);
  }

  async function handleSaveUserPassword(userId: string, label: string) {
    if (!onChangeUserPassword) return;
    if (resetPasswordVal.trim().length < 4) {
      notifyError('New password must be at least 4 characters long.');
      return;
    }
    if (resetPasswordConfirm && resetPasswordVal !== resetPasswordConfirm) {
      notifyError('New password and confirmation do not match.');
      return;
    }
    setPasswordSaving(true);
    try {
      await onChangeUserPassword(userId, resetPasswordVal.trim());
      notifySuccess(
        `Password updated for "${label}". They can sign in with the new password immediately.`,
      );
      setPasswordUserId(null);
      setResetPasswordVal('');
      setResetPasswordConfirm('');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to update user password.');
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !name.trim() || !password.trim()) {
      notifyError('Username / Employee ID, Full Name, and Password are required.');
      return;
    }
    if (password.trim().length < 4) {
      notifyError('Password must be at least 4 characters long.');
      return;
    }
    setSubmitting(true);
    const effectiveRole: UserRole = companyId ? 'COMPANY' : role;
    try {
      await onCreateUser({
        employeeId: username.trim(),
        username: username.trim(),
        name: name.trim(),
        email: email.trim() || undefined,
        password: password.trim(),
        role: effectiveRole,
        changeAccess: companyId ? 'Both' : changeAccess,
        department: dept.trim() || (companyId ? 'Customer Portal' : 'Machine Shop'),
        companyId: companyId || null,
      });
      notifySuccess(
        `Created account "${username.trim()}" (${RoleDisplayLabel(effectiveRole)} · ${getChangeAccessLabel(companyId ? 'Both' : changeAccess)}).`,
      );
      setUsername('');
      setName('');
      setEmail('');
      setPassword('');
      setChangeAccess('Both');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateChangeAccess(u: UserAccount, nextAccess: ChangeAccessPermission) {
    if (!onUpdateUser) return;
    setUpdatingAccessUserId(u.id);
    try {
      await onUpdateUser(u.id, { changeAccess: nextAccess });
      notifySuccess(
        `Updated change request access for "${u.name}" to ${getChangeAccessLabel(nextAccess)}.`,
      );
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to update change access.');
    } finally {
      setUpdatingAccessUserId(null);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">
        Users &amp; Roles
      </h2>

      <form onSubmit={handleAdd} className="surface-card p-6 space-y-6">
        <div className="flex items-center gap-2 pb-4 border-b border-[#E4E7EC]">
          <UserPlus className="w-4 h-4 text-[#F28C00]" />
          <h3 className="text-sm font-bold text-[#111318]">Add User Account</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="user-company" className="field-label">
              Account Scope / Customer Company
            </label>
            <Select
              id="user-company"
              value={companyId}
              onChange={(e) => {
                const nextCompanyId = e.target.value;
                setCompanyId(nextCompanyId);
                if (nextCompanyId) {
                  setRole('COMPANY');
                } else if (role === 'COMPANY') {
                  setRole('EMPLOYEE');
                }
              }}
              className="field-input"
            >
              <option value="">Internal Staff</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name} (Customer)
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="user-username" className="field-label">
              Username / Employee ID *
            </label>
            <input
              id="user-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g., sacl_unit2_hod"
              className="field-input font-mono"
            />
          </div>
          <div>
            <label htmlFor="user-fullname" className="field-label">
              Full Name *
            </label>
            <input
              id="user-fullname"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Account Holder Name"
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="user-password" className="field-label">
              Account Password *
            </label>
            <div className="relative flex items-center">
              <input
                id="user-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 4 characters"
                className="field-input !pr-10"
              />
              <AppTooltip content={showPassword ? 'Hide password' : 'Show password'} side="top">
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 w-8 h-8 flex items-center justify-center text-[#5C6470] hover:text-[#111318] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </AppTooltip>
            </div>
          </div>
          <div>
            <label htmlFor="user-role" className="field-label">
              Role
            </label>
            {companyId ? (
              <input
                id="user-role"
                type="text"
                readOnly
                value="Company"
                className="field-input bg-[#F4F5F7] text-xs font-bold text-[#D97700] cursor-not-allowed"
              />
            ) : (
              <Select
                id="user-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="field-input"
              >
                {(
                  [
                    'EMPLOYEE',
                    'HOD',
                    'HOF',
                    'COF',
                    'CFT',
                    'CFT_LEADER',
                    'PLANT_HEAD',
                    'ADMIN',
                  ] as const
                ).map((r) => (
                  <option key={r} value={r}>
                    {RoleDisplayLabel(r)}
                  </option>
                ))}
              </Select>
            )}
          </div>
          <div>
            <label htmlFor="user-change-access" className="field-label">
              Change Request Access
            </label>
            <Select
              id="user-change-access"
              disabled={Boolean(companyId)}
              value={companyId ? 'Both' : changeAccess}
              onChange={(e) => setChangeAccess(e.target.value as ChangeAccessPermission)}
              className="field-input"
            >
              <option value="Process">Process Change Only</option>
              <option value="Product">Product Change Only</option>
              <option value="Both">Process, Product &amp; Both</option>
            </Select>
          </div>
          <div>
            <label htmlFor="user-dept" className="field-label">
              Department
            </label>
            <input
              id="user-dept"
              type="text"
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="user-email" className="field-label">
              Email (Optional)
            </label>
            <input
              id="user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@sakthiauto.com"
              className="field-input"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full btn-primary"
            >
              <UserPlus className="w-4 h-4" />
              <span>{submitting ? 'Creating...' : 'Create Account'}</span>
            </button>
          </div>
        </div>
      </form>

      <div className="surface-card overflow-hidden">
        <div className="surface-header flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#F28C00] shrink-0" />
            <h3 className="text-sm font-bold text-[#111318]">
              User Accounts ({users.length})
            </h3>
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-semibold text-[#5C6470] uppercase tracking-wider">
                <th className="h-10 px-6">Username / ID</th>
                <th className="h-10 px-4">Name</th>
                <th className="h-10 px-4">Company / Unit</th>
                <th className="h-10 px-4">Role</th>
                <th className="h-10 px-4">Change Access</th>
                <th className="h-10 px-4">Department</th>
                <th className="h-10 px-4">Facility</th>
                {onChangeUserPassword && <th className="h-10 px-6 text-right">Password Access</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {users.map((u) => {
                const matchedCompany = u.companyId
                  ? companies.find((c) => c.id === u.companyId)
                  : undefined;
                const loginLabel = u.username || u.employeeId;
                const isResettingThis = passwordUserId === u.id;
                const currentAccess = normalizeChangeAccess(u.changeAccess);
                return (
                  <React.Fragment key={u.id}>
                    <tr className="hover:bg-[#F8F9FB] transition-colors">
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#111318] whitespace-nowrap">
                        {loginLabel}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#111318]">{u.name}</p>
                        <p className="text-xs text-[#5C6470] mt-1">{u.email}</p>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#111318]">
                        {matchedCompany ? (
                          <div>
                            <span className="font-mono font-bold text-[#D97700]">{matchedCompany.code}</span>
                            <p className="text-xs text-[#5C6470] mt-1">{matchedCompany.name}</p>
                          </div>
                        ) : u.companyCode ? (
                          <span className="font-mono font-bold text-[#D97700]">{u.companyCode}</span>
                        ) : (
                          <span className="text-[#5C6470]">Sakthi Auto Component Limited</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs font-bold text-[#D97700] whitespace-nowrap">
                        {RoleDisplayLabel(u.role)}
                      </td>
                      <td className="py-4 px-4 text-xs whitespace-nowrap">
                        {onUpdateUser && u.role !== 'ADMIN' && u.role !== 'COMPANY' ? (
                          <Select
                            aria-label={`Change request access for ${loginLabel}`}
                            disabled={updatingAccessUserId === u.id}
                            value={currentAccess}
                            onChange={(e) =>
                              void handleUpdateChangeAccess(
                                u,
                                e.target.value as ChangeAccessPermission,
                              )
                            }
                            className="h-8 min-w-[144px] px-2.5 text-xs font-semibold border border-[#D4D8E0] rounded-md bg-white text-[#111318] hover:border-[#98A2B3]"
                          >
                            <option value="Process">Process Only</option>
                            <option value="Product">Product Only</option>
                            <option value="Both">Process &amp; Product</option>
                          </Select>
                        ) : (
                          <span className="font-semibold text-[#111318]">
                            {getChangeAccessLabel(currentAccess)}
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#5C6470]">{u.department}</td>
                      <td className="py-4 px-4 text-xs text-[#5C6470]">{u.facility}</td>
                      {onChangeUserPassword && (
                        <td className="py-4 px-6 text-right whitespace-nowrap">
                          <button
                            type="button"
                            aria-label={`Change password for ${loginLabel}`}
                            onClick={() =>
                              isResettingThis ? setPasswordUserId(null) : startPasswordReset(u)
                            }
                            className="btn-compact border border-[#D5DAE1] bg-white hover:border-[#F28C00] hover:text-[#D97700] text-[#111318]"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{isResettingThis ? 'Close' : 'Change Password'}</span>
                          </button>
                        </td>
                      )}
                    </tr>

                    {onChangeUserPassword && isResettingThis && (
                      <tr className="bg-[#FFF6EB]/60">
                        <td colSpan={8} className="p-6">
                          <div className="flex flex-wrap items-end gap-4">
                            <div className="flex-1 min-w-[200px]">
                              <label htmlFor={`users-reset-pw-${u.id}`} className="field-label">
                                New Password for {loginLabel} (min 4 chars) *
                              </label>
                              <div className="relative flex items-center">
                                <input
                                  id={`users-reset-pw-${u.id}`}
                                  type={showResetPassword ? 'text' : 'password'}
                                  value={resetPasswordVal}
                                  onChange={(e) => setResetPasswordVal(e.target.value)}
                                  placeholder="Enter new password"
                                  className="field-input !pr-10"
                                />
                                <AppTooltip
                                  content={showResetPassword ? 'Hide password' : 'Show password'}
                                  side="top"
                                >
                                  <button
                                    type="button"
                                    aria-label={showResetPassword ? 'Hide reset password' : 'Show reset password'}
                                    onClick={() => setShowResetPassword((p) => !p)}
                                    className="absolute right-2 w-8 h-8 flex items-center justify-center text-[#5C6470] hover:text-[#111318] cursor-pointer"
                                  >
                                    {showResetPassword ? (
                                      <EyeOff className="w-4 h-4" />
                                    ) : (
                                      <Eye className="w-4 h-4" />
                                    )}
                                  </button>
                                </AppTooltip>
                              </div>
                            </div>
                            <div className="flex-1 min-w-[200px]">
                              <label htmlFor={`users-reset-pw-confirm-${u.id}`} className="field-label">
                                Confirm New Password
                              </label>
                              <input
                                id={`users-reset-pw-confirm-${u.id}`}
                                type={showResetPassword ? 'text' : 'password'}
                                value={resetPasswordConfirm}
                                onChange={(e) => setResetPasswordConfirm(e.target.value)}
                                placeholder="Re-enter new password"
                                className="field-input"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={passwordSaving}
                                onClick={() => void handleSaveUserPassword(u.id, loginLabel)}
                                className="btn-primary"
                              >
                                <KeyRound className="w-4 h-4" />
                                <span>{passwordSaving ? 'Updating...' : 'Update Password'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPasswordUserId(null)}
                                className="btn-secondary"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function CompaniesPage({
  companies,
  users,
  parts,
  currentUser,
  onOpenAddCompany,
  onViewCompany,
}: {
  companies: CompanyRecord[];
  users: UserAccount[];
  parts: PartMasterRecord[];
  currentUser: UserAccount;
  onOpenAddCompany: () => void;
  onViewCompany: (companyId: string) => void;
}) {
  const [search, setSearch] = useState('');

  if (currentUser.role !== 'ADMIN') {
    return (
      <div className="surface-card p-8 text-center space-y-2">
        <Building2 className="w-8 h-8 text-[#F28C00] mx-auto" />
        <h2 className="text-lg font-bold text-[#111318]">Administrator Access Required</h2>
        <p className="text-sm text-[#5C6470]">
          Companies can only be added or managed from the System Administrator workspace.
        </p>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const filteredCompanies = companies.filter((c) => {
    if (!q) return true;
    return (
      c.code.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.unitName.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q)
    );
  });

  const companyScopedUsersCount = users.filter((u) => Boolean(u.companyId)).length;

  return (
    <div className="space-y-6">
      {/* Page Header with Top-Right Add Company CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">
          Companies
        </h2>

        <button
          type="button"
          onClick={onOpenAddCompany}
          className="btn-primary self-start sm:self-auto shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Company</span>
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-6">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6470]">
            <span>Registered Companies</span>
            <Landmark className="w-4 h-4 text-[#F28C00]" />
          </div>
          <p className="kpi-value text-[#111318] mt-3">
            {companies.length}
          </p>
        </div>
        <div className="surface-card p-6">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6470]">
            <span>Company Accounts &amp; Users</span>
            <Users className="w-4 h-4 text-[#111318]" />
          </div>
          <p className="kpi-value text-[#D97700] mt-3">
            {companyScopedUsersCount}
          </p>
        </div>
        <div className="surface-card p-6">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6470]">
            <span>Manufactured Parts</span>
            <Package className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="kpi-value text-emerald-700 mt-3">
            {parts.length}
          </p>
        </div>
      </div>

      {/* Registered Companies Directory Table */}
      <div className="surface-card overflow-hidden">
        <div className="surface-header flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span className="text-sm font-bold text-[#111318] tabular-nums">
            All Registered Companies ({filteredCompanies.length})
          </span>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#8A94A6] absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="search"
              aria-label="Search companies"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by code, name, or location..."
              className="w-full h-10 pl-10 pr-4 text-xs bg-[#F8F9FB] border border-[#D5DAE1] rounded-lg text-[#111318] focus:outline-none focus:bg-white focus:border-[#F28C00]"
            />
          </div>
        </div>
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-bold text-[#5C6470] uppercase tracking-wider">
                <th className="h-10 px-6">Code</th>
                <th className="h-10 px-4">Company / Customer Name</th>
                <th className="h-10 px-4">Facility Scope</th>
                <th className="h-10 px-4">Location</th>
                <th className="h-10 px-4">Company Login &amp; Users</th>
                <th className="h-10 px-4">Manufactured Parts</th>
                <th className="h-10 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {filteredCompanies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center space-y-3">
                    <p className="text-sm font-bold text-[#111318]">No Companies Found</p>
                    <p className="text-xs text-[#5C6470]">
                      Click &ldquo;Add Company&rdquo; at the top right to register a company and its dedicated company login.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((c) => {
                  const companyAccounts = users.filter((u) => u.companyId === c.id);
                  const companyPartsCount = parts.filter((pt) => partBelongsToCompany(pt, c.id)).length;
                  const primaryLogin =
                    companyAccounts.find((u) => u.role === 'COMPANY') || companyAccounts[0];
                  return (
                    <tr
                      key={c.id}
                      onClick={() => onViewCompany(c.id)}
                      className="hover:bg-[#FFF6EB]/50 cursor-pointer transition-colors"
                    >
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#D97700] whitespace-nowrap">
                        {c.code}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#111318]">{c.name}</p>
                        <p className="text-xs text-[#5C6470] mt-0.5">{c.unitName}</p>
                      </td>
                      <td className="py-4 px-4 text-xs font-medium text-[#111318]">
                        {c.facilityType}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#5C6470]">{c.location}</td>
                      <td className="py-4 px-4">
                        {primaryLogin ? (
                          <div className="space-y-0.5">
                            <div className="text-xs flex items-center gap-2">
                              <span className="font-mono font-bold text-[#111318]">
                                {primaryLogin.username || primaryLogin.employeeId}
                              </span>
                              <span className="text-[11px] text-[#D97700] font-semibold">
                                ({primaryLogin.name})
                              </span>
                            </div>
                            <p className="text-[11px] text-[#5C6470] font-mono tabular-nums">
                              {companyAccounts.length}{' '}
                              {companyAccounts.length === 1 ? 'user account' : 'user accounts'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-[#8C95A4]">No login assigned</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs font-mono tabular-nums text-[#111318]">
                        <span className="font-bold text-[#D97700]">{companyPartsCount}</span>{' '}
                        {companyPartsCount === 1 ? 'part' : 'parts'}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Manage company ${c.code}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewCompany(c.id);
                          }}
                          className="btn-compact bg-[#121417] text-white hover:bg-[#F28C00]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Manage</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AddCompanyPage({
  currentUser,
  companies = [],
  onCreateCompany,
  onViewCompany,
  onCancel,
  onCompanyCreated,
}: {
  currentUser: UserAccount;
  companies?: CompanyRecord[];
  onCreateCompany: (payload: CreateCompanyPayload) => Promise<CompanyRecord | void>;
  onViewCompany?: (companyId: string) => void;
  onCancel: () => void;
  onCompanyCreated: (companyId?: string) => void;
}) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [unitName, setUnitName] = useState('');
  const [facilityType, setFacilityType] = useState<CompanyRecord['facilityType']>('Machine Shop');
  const [location, setLocation] = useState('');
  const [gstOrRegNo, setGstOrRegNo] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  // Mandatory Company Login Credentials asked when a new customer company is added (strictly JWT role COMPANY)
  const [initUsername, setInitUsername] = useState('');
  const [initFullName, setInitFullName] = useState('');
  const [initPassword, setInitPassword] = useState('');
  const [showInitPassword, setShowInitPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  if (currentUser.role !== 'ADMIN') {
    return (
      <div className="surface-card p-8 text-center space-y-2">
        <Building2 className="w-8 h-8 text-[#F28C00] mx-auto" />
        <h2 className="text-lg font-bold text-[#111318]">Administrator Access Required</h2>
        <p className="text-sm text-[#526075]">
          Only the System Administrator can register new customer companies and provision company logins.
        </p>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !location.trim()) {
      notifyError('Company Code, Customer Company Name, and Location are required.');
      return;
    }
    if (!initUsername.trim() || !initFullName.trim() || !initPassword.trim()) {
      notifyError(
        'Company Login Username, Account Holder Name, and Password are required to add a new company.',
      );
      return;
    }
    if (initPassword.trim().length < 4) {
      notifyError('Company Login Password must be at least 4 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onCreateCompany({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        unitName: unitName.trim() || 'OEM Customer Division',
        facilityType,
        location: location.trim(),
        gstOrRegNo: gstOrRegNo.trim(),
        contactEmail: contactEmail.trim(),
        initialAccount: {
          username: initUsername.trim(),
          name: initFullName.trim(),
          email: contactEmail.trim() || undefined,
          password: initPassword.trim(),
          role: 'COMPANY',
          department: unitName.trim() || 'Customer Portal',
        },
      });
      notifySuccess(
        `Registered customer company ${name.trim()} (${code.trim().toUpperCase()}) with login "${initUsername.trim()}".`,
      );
      onCompanyCreated(created ? created.id : undefined);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to add company');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <AppTooltip content="Back to Companies" side="bottom">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Back to Companies"
              className="w-9 h-9 rounded-md border border-[#D4D8E0] bg-white hover:bg-[#F8FAFC] hover:border-[#121417] text-[#111318] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          </AppTooltip>
          <h2 className="text-2xl leading-8 font-bold text-[#111318] tracking-tight">
            Add Customer Company
          </h2>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="btn-secondary self-start sm:self-auto shrink-0"
        >
          Back to Companies
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: Company Registration & Primary Login */}
        <div className="xl:col-span-8 space-y-6">
          {/* Step 1: Customer Company Details */}
          <section className="surface-card p-6 space-y-6">
            <div className="flex items-center gap-2 border-b border-[#E4E7EC] pb-4">
              <Building2 className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-sm font-bold text-[#111318]">
                1. Customer Company Details
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="comp-code" className="field-label">
                  Company Code *
                </label>
                <input
                  id="comp-code"
                  type="text"
                  value={code}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCode(next);
                    if (!initUsername && next.trim()) {
                      setInitUsername(next.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_'));
                    }
                  }}
                  placeholder="e.g., TML-CV"
                  className="field-input font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="comp-name" className="field-label">
                  Company Name *
                </label>
                <input
                  id="comp-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Ashok Leyland Ltd."
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="comp-facility" className="field-label">
                  Supplied Facility Scope
                </label>
                <Select
                  id="comp-facility"
                  value={facilityType}
                  onChange={(e) => setFacilityType(e.target.value as CompanyRecord['facilityType'])}
                  className="field-input"
                >
                  <option value="Machine Shop">Machine Shop</option>
                  <option value="Foundry">Foundry</option>
                  <option value="Foundry & Machine Shop">Foundry &amp; Machine Shop</option>
                  <option value="Corporate">Corporate</option>
                </Select>
              </div>
              <div>
                <label htmlFor="comp-unit" className="field-label">
                  Division / Business Unit
                </label>
                <input
                  id="comp-unit"
                  type="text"
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  placeholder="e.g., Commercial Vehicles Division"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="comp-location" className="field-label">
                  Location *
                </label>
                <input
                  id="comp-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Hosur, Tamil Nadu"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="comp-gst" className="field-label">
                  GST / Reg. No.
                </label>
                <input
                  id="comp-gst"
                  type="text"
                  value={gstOrRegNo}
                  onChange={(e) => setGstOrRegNo(e.target.value)}
                  placeholder="33AAACS8812N1Z4"
                  className="field-input font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="comp-email" className="field-label">
                  Contact Email
                </label>
                <input
                  id="comp-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="sqa@company.com"
                  className="field-input"
                />
              </div>
            </div>
          </section>

          {/* Step 2: Mandatory Company Login Credentials */}
          <section className="surface-card p-6 space-y-6">
            <div className="flex items-center gap-2 border-b border-[#E2E6EE] pb-4">
              <KeyRound className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-sm font-bold text-[#111318]">
                2. Primary Company Login Account
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="comp-acc-username" className="field-label">
                  Company Login Username *
                </label>
                <input
                  id="comp-acc-username"
                  type="text"
                  value={initUsername}
                  onChange={(e) => setInitUsername(e.target.value)}
                  placeholder="e.g., OEM_PORTAL"
                  className="field-input font-mono"
                />
              </div>
              <div>
                <label htmlFor="comp-acc-name" className="field-label">
                  Account Holder Name *
                </label>
                <input
                  id="comp-acc-name"
                  type="text"
                  value={initFullName}
                  onChange={(e) => setInitFullName(e.target.value)}
                  placeholder="e.g., S. Ramesh"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="comp-acc-password" className="field-label">
                  Login Password (min 4 chars) *
                </label>
                <div className="relative flex items-center">
                  <input
                    id="comp-acc-password"
                    type={showInitPassword ? 'text' : 'password'}
                    value={initPassword}
                    onChange={(e) => setInitPassword(e.target.value)}
                    placeholder="Set company password"
                    className="field-input !pr-10"
                  />
                  <AppTooltip
                    content={showInitPassword ? 'Hide password' : 'Show password'}
                    side="top"
                  >
                    <button
                      type="button"
                      aria-label={showInitPassword ? 'Hide initial password' : 'Show initial password'}
                      onClick={() => setShowInitPassword((prev) => !prev)}
                      className="absolute right-2 w-8 h-8 flex items-center justify-center text-[#526075] hover:text-[#0F172A] cursor-pointer"
                    >
                      {showInitPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </AppTooltip>
                </div>
              </div>
              <div>
                <label htmlFor="comp-acc-role" className="field-label">
                  Assigned Role
                </label>
                <input
                  id="comp-acc-role"
                  type="text"
                  readOnly
                  value="Company"
                  className="field-input bg-[#F8FAFC] text-xs font-bold text-[#D97700] cursor-not-allowed"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E6EE] flex flex-wrap items-center justify-end gap-3">
              <button type="button" onClick={onCancel} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary px-6">
                <Plus className="w-4 h-4" />
                <span>{submitting ? 'Registering Company...' : 'Register Company & Create Login'}</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Live Onboarding Summary & Registered Directory */}
        <aside className="xl:col-span-4 space-y-6 xl:sticky xl:top-24">
          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E2E6EE]">
              <ShieldCheck className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-sm font-bold text-[#111318]">Onboarding Summary</h3>
            </div>
            <dl className="space-y-3.5 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-[#5C6470]">Company Code</dt>
                <dd className="font-mono font-bold text-[#D97700] text-right">
                  {code.trim() ? code.trim().toUpperCase() : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#526075]">Company Name</dt>
                <dd className="font-semibold text-[#0F172A] text-right">
                  {name.trim() || 'Not entered'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#526075]">Division / Unit</dt>
                <dd className="font-semibold text-[#0F172A] text-right">
                  {unitName.trim() || 'OEM Customer Division'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#526075]">Supplied Facility</dt>
                <dd className="font-semibold text-[#0F172A] text-right">{facilityType}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#526075]">Location</dt>
                <dd className="font-semibold text-[#0F172A] text-right">
                  {location.trim() || 'Not entered'}
                </dd>
              </div>
              <div className="pt-3 border-t border-[#E2E6EE] flex justify-between gap-4">
                <dt className="text-[#526075]">Portal Username</dt>
                <dd className="font-mono font-bold text-[#0F172A] text-right">
                  {initUsername.trim() || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#526075]">Access Scope</dt>
                <dd className="font-semibold text-[#156F5C] text-right">
                  Isolated Customer Portal
                </dd>
              </div>
            </dl>
          </div>

          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E2E6EE]">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#F28C00]" />
                <h3 className="text-sm font-bold text-[#111318]">Registered Companies</h3>
              </div>
              <span className="font-mono text-xs font-bold text-[#5C6470]">{companies.length}</span>
            </div>

            {companies.length === 0 ? (
              <p className="text-xs text-[#5C6470]">No customer companies registered yet.</p>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
                {companies.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onViewCompany?.(c.id)}
                      className="w-full text-left p-2.5 rounded-md bg-[#F8FAFC] border border-[#E4E7EC] hover:border-[#121417]/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#D97700]">{c.code}</span>
                        <span className="text-[11px] text-[#5C6470]">{c.facilityType}</span>
                      </div>
                      <p className="text-xs font-semibold text-[#111318] mt-0.5 truncate">
                        {c.name}
                      </p>
                      <p className="text-[11px] text-[#526075] truncate">{c.location}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}

export function DepartmentsPage({
  departments,
  currentUser,
  onCreateDepartment,
}: {
  departments: DepartmentRecord[];
  currentUser?: UserAccount;
  onCreateDepartment?: (payload: {
    code: string;
    name: string;
    facility: DepartmentRecord['facility'];
    hodName: string;
    memberCount: number;
  }) => Promise<void>;
}) {
  const canManage =
    !!onCreateDepartment &&
    !!currentUser &&
    ['ADMIN', 'COF', 'PLANT_HEAD'].includes(currentUser.role);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [facility, setFacility] = useState<DepartmentRecord['facility']>('Machine Shop');
  const [hodName, setHodName] = useState('');
  const [memberCount, setMemberCount] = useState('0');
  const [submitting, setSubmitting] = useState(false);

  async function handleAddDepartment(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateDepartment) return;
    if (!code.trim() || !name.trim()) {
      notifyError('Department Code and Department Name are required.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateDepartment({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        facility,
        hodName: hodName.trim(),
        memberCount: Math.max(0, Number(memberCount) || 0),
      });
      notifySuccess(`Added department "${name.trim()}" (${code.trim().toUpperCase()}).`);
      setCode('');
      setName('');
      setHodName('');
      setMemberCount('0');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to save department');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">Departments</h2>

      {canManage && (
        <form onSubmit={handleAddDepartment} className="surface-card p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E4E7EC]">
            <Plus className="w-4 h-4 text-[#F28C00]" />
            <h3 className="text-sm font-bold text-[#111318]">Add Department / CFT Unit</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label htmlFor="dept-code" className="field-label">
                Dept Code *
              </label>
              <input
                id="dept-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., MSH"
                className="field-input font-mono"
              />
            </div>
            <div>
              <label htmlFor="dept-name" className="field-label">
                Department Name *
              </label>
              <input
                id="dept-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Department Name"
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="dept-facility" className="field-label">
                Facility
              </label>
              <Select
                id="dept-facility"
                value={facility}
                onChange={(e) => setFacility(e.target.value as DepartmentRecord['facility'])}
                className="field-input"
              >
                <option value="Machine Shop">Machine Shop</option>
                <option value="Foundry">Foundry</option>
                <option value="Quality">Quality</option>
                <option value="Corporate">Corporate</option>
              </Select>
            </div>
            <div>
              <label htmlFor="dept-hod" className="field-label">
                HOD Name
              </label>
              <input
                id="dept-hod"
                type="text"
                value={hodName}
                onChange={(e) => setHodName(e.target.value)}
                placeholder="Head of Department"
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="dept-members" className="field-label">
                Members
              </label>
              <input
                id="dept-members"
                type="number"
                min={0}
                value={memberCount}
                onChange={(e) => setMemberCount(e.target.value)}
                className="field-input font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={submitting} className="btn-primary">
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Saving...' : 'Add Department'}</span>
            </button>
          </div>
        </form>
      )}

      {departments.length === 0 ? (
        <div className="surface-card p-12 text-center space-y-2">
          <p className="text-sm font-bold text-[#111318]">No Departments Found</p>
          <p className="text-xs text-[#5C6470]">
            Add a department above to assign it to change requests.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {departments.map((d) => (
            <div key={d.id} className="surface-card p-6 space-y-2">
              <div className="flex justify-between items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#D97700]">{d.code}</span>
                <span className="text-xs text-[#5C6470]">{d.facility}</span>
              </div>
              <h3 className="text-base font-bold text-[#111318]">{d.name}</h3>
              <p className="text-xs text-[#5C6470] tabular-nums">
                HOD: <strong className="text-[#111318]">{d.hodName || 'Unassigned'}</strong> · {d.memberCount} members
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CustomersPartsPage({
  customers,
  parts,
  currentUser,
  onCreateCustomer,
  onCreatePart,
}: {
  customers: CustomerRecord[];
  parts: PartMasterRecord[];
  currentUser?: UserAccount;
  onCreateCustomer?: (payload: {
    code: string;
    name: string;
    location: string;
    contactPerson: string;
  }) => Promise<void>;
  onCreatePart?: (payload: {
    partNumber: string;
    partName: string;
    customer: string;
    facility: PartMasterRecord['facility'];
    currentRevision: string;
  }) => Promise<void>;
}) {
  const canManage =
    !!currentUser && ['ADMIN', 'CFT_LEADER', 'COF'].includes(currentUser.role);

  const [custCode, setCustCode] = useState('');
  const [custName, setCustName] = useState('');
  const [custLocation, setCustLocation] = useState('');
  const [custContact, setCustContact] = useState('');
  const [custSaving, setCustSaving] = useState(false);

  const [partNo, setPartNo] = useState('');
  const [partName, setPartName] = useState('');
  const [partCustomer, setPartCustomer] = useState('');
  const [partFacility, setPartFacility] = useState<PartMasterRecord['facility']>('Machine Shop');
  const [partRev, setPartRev] = useState('Rev 01');
  const [partSaving, setPartSaving] = useState(false);

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCustomer) return;
    if (!custCode.trim() || !custName.trim()) {
      notifyError('Customer Code and Customer Name are required.');
      return;
    }
    setCustSaving(true);
    try {
      await onCreateCustomer({
        code: custCode.trim().toUpperCase(),
        name: custName.trim(),
        location: custLocation.trim(),
        contactPerson: custContact.trim(),
      });
      notifySuccess(`Added customer "${custName.trim()}".`);
      setCustCode('');
      setCustName('');
      setCustLocation('');
      setCustContact('');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to save customer');
    } finally {
      setCustSaving(false);
    }
  }

  async function handleAddPart(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePart) return;
    if (!partNo.trim() || !partName.trim()) {
      notifyError('Part Number and Part Name are required.');
      return;
    }
    setPartSaving(true);
    try {
      await onCreatePart({
        partNumber: partNo.trim(),
        partName: partName.trim(),
        customer: partCustomer.trim(),
        facility: partFacility,
        currentRevision: partRev.trim() || 'Rev 01',
      });
      notifySuccess(`Added part "${partNo.trim()}".`);
      setPartNo('');
      setPartName('');
      setPartCustomer('');
      setPartRev('Rev 01');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to save part');
    } finally {
      setPartSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">Customers &amp; Parts Master</h2>

      {canManage && onCreateCustomer && onCreatePart && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleAddCustomer} className="surface-card p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#111318] pb-4 border-b border-[#E4E7EC]">
              Add OEM Customer
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cust-code" className="field-label">
                  Customer Code *
                </label>
                <input
                  id="cust-code"
                  type="text"
                  value={custCode}
                  onChange={(e) => setCustCode(e.target.value)}
                  placeholder="e.g., OEM01"
                  className="field-input font-mono"
                />
              </div>
              <div>
                <label htmlFor="cust-name" className="field-label">
                  Customer Name *
                </label>
                <input
                  id="cust-name"
                  type="text"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="OEM Customer Name"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="cust-loc" className="field-label">
                  Location
                </label>
                <input
                  id="cust-loc"
                  type="text"
                  value={custLocation}
                  onChange={(e) => setCustLocation(e.target.value)}
                  placeholder="City / Plant"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="cust-contact" className="field-label">
                  Contact Person
                </label>
                <input
                  id="cust-contact"
                  type="text"
                  value={custContact}
                  onChange={(e) => setCustContact(e.target.value)}
                  placeholder="SQA / Buyer Contact"
                  className="field-input"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button type="submit" disabled={custSaving} className="btn-primary">
                <Plus className="w-4 h-4" />
                <span>{custSaving ? 'Saving...' : 'Add Customer'}</span>
              </button>
            </div>
          </form>

          <form onSubmit={handleAddPart} className="surface-card p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#111318] pb-4 border-b border-[#E4E7EC]">
              Add Part to Master
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="part-no" className="field-label">
                  Part Number *
                </label>
                <input
                  id="part-no"
                  type="text"
                  value={partNo}
                  onChange={(e) => setPartNo(e.target.value)}
                  placeholder="e.g., PT-1001"
                  className="field-input font-mono"
                />
              </div>
              <div>
                <label htmlFor="part-name" className="field-label">
                  Part Name *
                </label>
                <input
                  id="part-name"
                  type="text"
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  placeholder="Component Description"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="part-cust" className="field-label">
                  Customer
                </label>
                {customers.length > 0 ? (
                  <Select
                    id="part-cust"
                    value={partCustomer}
                    onChange={(e) => setPartCustomer(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Select customer (optional)</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <input
                    id="part-cust"
                    type="text"
                    value={partCustomer}
                    onChange={(e) => setPartCustomer(e.target.value)}
                    placeholder="OEM Customer Name"
                    className="field-input"
                  />
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="part-facility" className="field-label">
                    Facility
                  </label>
                  <Select
                    id="part-facility"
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
                  <label htmlFor="part-rev" className="field-label">
                    Revision
                  </label>
                  <input
                    id="part-rev"
                    type="text"
                    value={partRev}
                    onChange={(e) => setPartRev(e.target.value)}
                    placeholder="Rev 01"
                    className="field-input font-mono"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button type="submit" disabled={partSaving} className="btn-dark">
                <Plus className="w-4 h-4" />
                <span>{partSaving ? 'Saving...' : 'Add Part'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card overflow-hidden">
          <div className="surface-header text-xs font-bold uppercase tracking-wider text-[#111318] tabular-nums">
            OEM Customers ({customers.length})
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-[#E4E7EC]">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-[#5C6470]">
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8F9FB] transition-colors">
                      <td className="py-4 px-6 font-mono font-bold text-[#D97700] whitespace-nowrap">{c.code}</td>
                      <td className="py-4 px-4 font-bold text-[#111318]">{c.name}</td>
                      <td className="py-4 px-4 text-[#5C6470]">{c.location}</td>
                      <td className="py-4 px-6 text-[#111318]">{c.contactPerson}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="surface-card overflow-hidden">
          <div className="surface-header text-xs font-bold uppercase tracking-wider text-[#111318] tabular-nums">
            Parts Master ({parts.length})
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-[#E4E7EC]">
                {parts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-[#5C6470]">
                      No parts found.
                    </td>
                  </tr>
                ) : (
                  parts.map((pt) => (
                    <tr key={pt.id} className="hover:bg-[#F8F9FB] transition-colors">
                      <td className="py-4 px-6 font-mono font-bold text-[#111318] whitespace-nowrap">
                        <div>{pt.partNumber}</div>
                        {pt.drawingNumber && (
                          <div className="text-[11px] font-normal text-[#5C6470] mt-0.5">
                            Drg: {pt.drawingNumber}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-semibold text-[#111318]">{pt.partName}</div>
                        {(pt.materialGrade || pt.processType) && (
                          <div className="text-[11px] text-[#5C6470] mt-0.5">
                            {[pt.materialGrade, pt.processType].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-[#5C6470]">{pt.customer}</td>
                      <td className="py-4 px-6 font-mono text-[#D97700] whitespace-nowrap">{pt.currentRevision}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuditLogsPage({ auditLogs }: { auditLogs: AuditLogItem[] }) {
  return (
    <div className="space-y-6">
      <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">System Audit Logs</h2>
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F9FB] border-b border-[#E4E7EC] text-[11px] font-bold text-[#5C6470] uppercase tracking-wider">
                <th className="h-10 px-6">Timestamp</th>
                <th className="h-10 px-4">Actor</th>
                <th className="h-10 px-4">Entity</th>
                <th className="h-10 px-4">Action</th>
                <th className="h-10 px-6">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-6 text-center text-[#5C6470]">
                    No audit events recorded.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8F9FB] transition-colors">
                    <td className="py-4 px-6 font-mono text-[#5C6470] whitespace-nowrap tabular-nums">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-4 px-4 font-semibold text-[#111318]">
                      {log.actorName} ({log.actorRole})
                    </td>
                    <td className="py-4 px-4 font-mono font-bold text-[#D97700] whitespace-nowrap">
                      {log.entityId}
                    </td>
                    <td className="py-4 px-4 font-mono text-[#111318]">{log.action}</td>
                    <td className="py-4 px-6 text-[#5C6470]">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

