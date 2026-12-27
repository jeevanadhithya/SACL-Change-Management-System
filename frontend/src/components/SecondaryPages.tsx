import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Landmark,
  Mail,
  Maximize2,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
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
import { EmptyState } from './ui/EmptyState';
import { PageHeader } from './ui/PageHeader';
import { Select } from './ui/Select';
import { RoleDisplayLabel, StatusText } from './ui/StatusBadge';
import { AppTooltip, NotificationHoverCard } from './ui/Tooltip';
import { IconTile, IndustrialImage } from './ui/IndustrialVisual';
import { notifyError, notifySuccess } from '../utils/notify';
import { downloadOfficialFormDocument } from '../utils/downloadOfficialForm';
import {
  useJQueryDynamicAlignment,
  type ColumnAlignSpec,
} from '../utils/jqueryDynamicAlign';

const TASKS_TABLE_COLUMNS: ColumnAlignSpec[] = [
  { key: 'pcrfNo', weight: 1.0, minPx: 142, maxPx: 184 },
  { key: 'taskStage', weight: 1.9, minPx: 170 },
  { key: 'partDept', weight: 2.1, minPx: 170 },
  { key: 'dueDate', weight: 0.65, minPx: 92, maxPx: 118 },
  { key: 'status', weight: 0.85, minPx: 102, maxPx: 140 },
  { key: 'action', weight: 0.55, minPx: 92, maxPx: 120 },
];

const NOTIFICATIONS_TABLE_COLUMNS: ColumnAlignSpec[] = [
  { key: 'pcrfNo', weight: 0.9, minPx: 136, maxPx: 176 },
  { key: 'notification', weight: 3.0, minPx: 220 },
  { key: 'state', weight: 0.7, minPx: 88, maxPx: 120 },
  { key: 'dateTime', weight: 1.1, minPx: 148, maxPx: 190 },
  { key: 'action', weight: 0.5, minPx: 86, maxPx: 108 },
];

const USERS_TABLE_COLUMNS: ColumnAlignSpec[] = [
  { key: 'loginId', weight: 1.1, minPx: 132, maxPx: 190 },
  { key: 'name', weight: 1.8, minPx: 165 },
  { key: 'organization', weight: 1.3, minPx: 130, maxPx: 210 },
  { key: 'role', weight: 0.9, minPx: 100, maxPx: 145 },
  { key: 'changeAccess', weight: 1.1, minPx: 142, maxPx: 172 },
  { key: 'department', weight: 1.0, minPx: 105, maxPx: 165 },
  { key: 'facility', weight: 0.8, minPx: 90, maxPx: 135 },
  { key: 'password', weight: 0.8, minPx: 126, maxPx: 158 },
];

const COMPANIES_TABLE_COLUMNS: ColumnAlignSpec[] = [
  { key: 'code', weight: 0.65, minPx: 76, maxPx: 104 },
  { key: 'company', weight: 2.2, minPx: 180 },
  { key: 'scope', weight: 1.0, minPx: 112, maxPx: 165 },
  { key: 'location', weight: 0.9, minPx: 100, maxPx: 155 },
  { key: 'login', weight: 1.4, minPx: 145, maxPx: 220 },
  { key: 'parts', weight: 0.8, minPx: 94, maxPx: 140 },
  { key: 'actions', weight: 0.7, minPx: 108, maxPx: 140 },
];

const AUDIT_TABLE_COLUMNS: ColumnAlignSpec[] = [
  { key: 'timestamp', weight: 1.1, minPx: 152, maxPx: 195 },
  { key: 'actor', weight: 1.2, minPx: 140, maxPx: 210 },
  { key: 'entity', weight: 0.9, minPx: 124, maxPx: 175 },
  { key: 'action', weight: 1.1, minPx: 130, maxPx: 205 },
  { key: 'details', weight: 2.4, minPx: 200 },
];
import {
  canUserSubmitStageForApproval,
  createEmptyOfficialFormTemplate,
  getChangeAccessLabel,
  getEffectiveStagePhase,
  getStageApproverLabel,
  isRecordPendingApprovalForUser,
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
    formKey: 'form2',
    tabKey: 'form2',
    stageNo: '02',
    code: 'QF/07/MRO-02',
    title: 'Feasibility Report for Change Request',
    purpose:
      'Evaluates manufacturing, quality system, inspection, and resource feasibility with Cross-Functional Team sign-offs.',
    orientation: 'Portrait',
  },
  {
    formKey: 'form3',
    tabKey: 'form3',
    stageNo: '03',
    code: 'QF/07/MKT-14',
    title: 'Risk Analysis Check Sheet',
    purpose:
      'Assesses Man, Method, Machine, Material, Cost, Quality, and Delivery risks to determine overall risk level and mitigation actions.',
    orientation: 'Portrait',
  },
  {
    formKey: 'form5',
    tabKey: 'form5',
    stageNo: '04',
    code: 'QF/07/MRO-03',
    title: 'Checklist for Managing & Tracking Change',
    purpose:
      'Tracks affected drawings, PFMEA, tooling, gauges, control plans, and SOP revisions across change management stages and close-out.',
    orientation: 'Landscape',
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

/* ==========================================================================
   1. Quality Forms Hub (ISO Template Library)
   ========================================================================== */

export function ConsultancyFormsHub({
  currentUser,
  onPreviewBlankForm,
}: {
  currentUser: UserAccount;
  onPreviewBlankForm: (formKey: PrintFormSelection) => void;
}) {
  const [openedForm, setOpenedForm] = useState<FormIdentifier | null>(null);
  const [search, setSearch] = useState('');
  const [orientationFilter, setOrientationFilter] = useState<'ALL' | 'Portrait' | 'Landscape'>('ALL');
  const blankTemplate = useMemo(() => createEmptyOfficialFormTemplate(), []);

  if (currentUser.role !== 'ADMIN') {
    return null;
  }

  if (openedForm) {
    const activeCard = FORM_CARDS.find((c) => c.formKey === openedForm) || FORM_CARDS[0];
    return (
      <div className="space-y-6">
        <PageHeader
          title={activeCard.title}
          subtitle={`Form ${activeCard.stageNo} · ${activeCard.code} · ${activeCard.orientation} A4`}
          backLabel="Back to Quality Forms"
          onBack={() => setOpenedForm(null)}
          actions={
            <button
              type="button"
              onClick={() => onPreviewBlankForm(openedForm)}
              className="btn-primary whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Print Preview</span>
            </button>
          }
        />

        <div className="surface-card overflow-hidden">
          <div className="bg-white p-5 sm:p-8 overflow-x-auto [&_.official-paper-sheet]:shadow-sm [&_.official-paper-sheet]:border [&_.official-paper-sheet]:border-[#E5E7EB]">
            <OfficialFormRenderer record={blankTemplate} formKey={openedForm} isBlankTemplate />
          </div>
        </div>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const filteredCards = FORM_CARDS.filter((card) => {
    if (orientationFilter !== 'ALL' && card.orientation !== orientationFilter) return false;
    if (!q) return true;
    return (
      card.code.toLowerCase().includes(q) ||
      card.title.toLowerCase().includes(q) ||
      card.purpose.toLowerCase().includes(q) ||
      card.stageNo.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Quality Lab Showcase Banner */}
      <section className="relative rounded-xl overflow-hidden bg-[#121417] border border-[#262626] shadow-sm ux-img-zoom">
        <IndustrialImage
          src="/assets/images/sakthi-quality-lab.jpg"
          alt="Sakthi Auto CMM metrology and quality engineering laboratory"
          className="absolute inset-0 w-full h-full pointer-events-none"
          imgClassName="opacity-30"
          fallbackLabel="Quality Engineering"
          fallbackIcon={ShieldCheck}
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
          <div className="space-y-1 max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#F28C00]">
              IATF 16949 · Controlled Formats
            </p>
            <h2 className="text-[22px] sm:text-[24px] leading-tight font-bold text-white tracking-[-0.02em]">
              Quality Forms
            </h2>
            <p className="text-[13px] text-neutral-300">
              Controlled ISO / IATF 16949 blank form templates for Sakthi Auto MCMS stages
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPreviewBlankForm('complete')}
            className="btn-primary whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>Preview All Forms</span>
          </button>
        </div>
      </section>

      {/* Toolbar: Search & Orientation Filter */}
      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#606770] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="search"
            aria-label="Search quality forms"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by document code (QF/07/...) or form title..."
            className="field-input !pl-10"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F5F6F7] border border-[#E5E7EB] w-fit shrink-0">
          {(['ALL', 'Portrait', 'Landscape'] as const).map((orient) => {
            const active = orientationFilter === orient;
            return (
              <button
                key={orient}
                type="button"
                onClick={() => setOrientationFilter(orient)}
                className={`h-8 px-3.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#171717] text-white'
                    : 'text-[#606770] hover:text-[#222222] hover:bg-white'
                }`}
              >
                {orient === 'ALL' ? 'All Forms (7)' : orient}
              </button>
            );
          })}
        </div>
      </div>

      {filteredCards.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={FileText}
            title="No Matching Quality Forms"
            description="Adjust your search query or orientation filter to view available ISO templates."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setOrientationFilter('ALL');
                }}
                className="btn-secondary"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Filters</span>
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 ux-stagger">
          {filteredCards.map((card) => (
            <div
              key={card.formKey}
              className="group surface-card-interactive p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-mono text-[11px] font-bold text-[#D97706] tabular-nums block">
                      {card.code}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#606770] tabular-nums block">
                      Form {card.stageNo} · {card.orientation}
                    </span>
                  </div>
                  <IconTile icon={FileText} tone="orange" size="sm" />
                </div>
                <h3 className="text-base font-bold text-[#222222] leading-6">{card.title}</h3>
                <p className="text-xs text-[#606770] leading-5">{card.purpose}</p>
              </div>

              <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between gap-3">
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
      )}
    </div>
  );
}

/* ==========================================================================
   2. My Tasks & Milestones
   ========================================================================== */

export function MyTasksPage({
  pcrfs,
  user,
  viewedPcrfIds = [],
  onOpenPCRF,
}: {
  pcrfs: ChangeRequestRecord[];
  user: UserAccount;
  viewedPcrfIds?: string[];
  onOpenPCRF: (id: string) => void;
}) {
  const [filter, setFilter] = useState<'ALL' | 'ACTION' | 'OVERDUE' | 'COMPLETED'>('ALL');
  const [search, setSearch] = useState('');
  const [notViewedOnly, setNotViewedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const tasksTableRef = useRef<HTMLDivElement>(null);

  const viewedSet = useMemo(() => new Set(viewedPcrfIds), [viewedPcrfIds]);
  const todayIso = new Date().toISOString().slice(0, 10);

  const allTaskRows = useMemo(() => {
    return pcrfs.flatMap((p) => {
      const isClosedOrRejected =
        p.overallStatus === 'Closed' || p.overallStatus === 'Rejected';
      const isOverdue = !isClosedOrRejected && Boolean(p.dueDate && p.dueDate < todayIso);
      const needsApproval = isRecordPendingApprovalForUser(user, p);
      const needsFill = canUserSubmitStageForApproval(user, p);
      const isActionForUser = needsApproval || needsFill;

      return p.workflow
        .filter((w) => w.status !== 'PENDING')
        .map((w) => {
          const isCurrentActive = !isClosedOrRejected && w.key === p.currentStage;
          const phase = isCurrentActive ? getEffectiveStagePhase(p) : null;
          const stageActionRequired =
            isCurrentActive && (isActionForUser || w.status === 'RETURNED');
          return {
            pcrf: p,
            stage: w,
            isCurrentActive,
            phase,
            isOverdue: isCurrentActive && isOverdue,
            stageActionRequired,
            needsApproval: isCurrentActive && needsApproval,
            needsFill: isCurrentActive && needsFill,
          };
        });
    });
  }, [pcrfs, user, todayIso]);

  const counts = useMemo(
    () => ({
      ALL: allTaskRows.filter((r) => r.stage.status !== 'COMPLETED').length,
      ACTION: allTaskRows.filter((r) => r.stageActionRequired).length,
      OVERDUE: allTaskRows.filter((r) => r.isOverdue).length,
      COMPLETED: allTaskRows.filter((r) => r.stage.status === 'COMPLETED').length,
    }),
    [allTaskRows],
  );

  const notViewedTaskCount = useMemo(
    () => allTaskRows.filter((r) => r.stage.status !== 'COMPLETED' && !viewedSet.has(r.pcrf.id)).length,
    [allTaskRows, viewedSet],
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allTaskRows
      .filter((r) => {
        if (notViewedOnly && viewedSet.has(r.pcrf.id)) return false;
        if (filter === 'ALL' && r.stage.status === 'COMPLETED') return false;
        if (filter === 'ACTION' && !r.stageActionRequired) return false;
        if (filter === 'OVERDUE' && !r.isOverdue) return false;
        if (filter === 'COMPLETED' && r.stage.status !== 'COMPLETED') return false;

        if (!q) return true;
        return (
          r.pcrf.pcrfNo.toLowerCase().includes(q) ||
          r.stage.label.toLowerCase().includes(q) ||
          r.pcrf.form1.partName.toLowerCase().includes(q) ||
          r.pcrf.form1.partNo.toLowerCase().includes(q) ||
          r.pcrf.form1.customer.toLowerCase().includes(q) ||
          r.pcrf.form1.department.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.stageActionRequired !== b.stageActionRequired) {
          return a.stageActionRequired ? -1 : 1;
        }
        if (a.isOverdue !== b.isOverdue) {
          return a.isOverdue ? -1 : 1;
        }
        return (a.pcrf.dueDate || '').localeCompare(b.pcrf.dueDate || '');
      });
  }, [allTaskRows, filter, search, notViewedOnly, viewedSet]);

  const tabs: Array<{ key: typeof filter; label: string; count: number }> = [
    { key: 'ALL', label: 'Active Tasks', count: counts.ALL },
    { key: 'ACTION', label: 'Action Required', count: counts.ACTION },
    { key: 'OVERDUE', label: 'Overdue', count: counts.OVERDUE },
    { key: 'COMPLETED', label: 'Completed', count: counts.COMPLETED },
  ];

  const hasFilters = filter !== 'ALL' || notViewedOnly || search.trim() !== '';

  useJQueryDynamicAlignment(tasksTableRef, TASKS_TABLE_COLUMNS, [filteredRows.length, filter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Tasks & Milestones"
        subtitle="Track workflow stages requiring engineering form entry, review, or sign-off"
      />

      <div className="surface-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#606770] absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="search"
              aria-label="Search workflow tasks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PCRF, part, customer..."
              className="field-input !pl-10"
            />
          </div>

          <AppTooltip
            content={
              notViewedOnly
                ? 'Showing Not Viewed only — click to show all'
                : `Not Viewed (${notViewedTaskCount})`
            }
            side="top"
          >
            <button
              type="button"
              aria-label="Filter Not Viewed"
              aria-pressed={notViewedOnly}
              onClick={() => setNotViewedOnly((prev) => !prev)}
              className={`relative inline-flex items-center justify-center w-10 h-10 rounded-lg border cursor-pointer transition-colors shrink-0 ${
                notViewedOnly
                  ? 'bg-[#171717] text-white border-[#171717]'
                  : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717]'
              }`}
            >
              <Eye className="w-4 h-4" />
              {notViewedTaskCount > 0 && !notViewedOnly && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F28C00]"
                />
              )}
            </button>
          </AppTooltip>

          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((prev) => !prev)}
            className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              filtersOpen || filter !== 'ALL'
                ? 'bg-[#FFF7ED] text-[#D97706] border-[#F28C00]'
                : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {filter !== 'ALL' && (
              <span className="px-1.5 py-0.5 rounded bg-[#F28C00] text-white text-[10px] font-mono">
                1
              </span>
            )}
          </button>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilter('ALL');
                setNotViewedOnly(false);
              }}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-semibold text-[#606770] hover:text-[#222222] hover:bg-[#F5F6F7] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {filtersOpen && (
          <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center gap-2">
            {tabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`h-8 px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 border ${
                    active
                      ? 'bg-[#171717] text-white border-[#171717]'
                      : 'bg-white text-[#606770] border-[#D1D5DB] hover:text-[#222222] hover:border-[#171717]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-white/75' : 'text-[#606770]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="surface-card overflow-hidden">
        <div ref={tasksTableRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider whitespace-nowrap">
                <th className="h-10 px-4 whitespace-nowrap">PCRF No.</th>
                <th className="h-10 px-4">Task / Stage</th>
                <th className="h-10 px-4">Part &amp; Department</th>
                <th className="h-10 px-4 whitespace-nowrap">Due Date</th>
                <th className="h-10 px-4 whitespace-nowrap">Status</th>
                <th className="h-10 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon={ClipboardList}
                      title="No Workflow Tasks Found"
                      description={
                        hasFilters
                          ? 'Try clearing your search or adjusting active filters.'
                          : 'Active workflow stages will appear here when change requests are initiated.'
                      }
                      action={
                        hasFilters && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearch('');
                              setFilter('ALL');
                              setNotViewedOnly(false);
                            }}
                            className="btn-secondary"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset Filters</span>
                          </button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const { pcrf, stage, phase, isOverdue, needsApproval, needsFill } = row;
                  const ctaLabel = needsFill
                    ? 'Fill Form'
                    : needsApproval
                      ? 'Review'
                      : 'Open';
                  return (
                    <tr
                      key={`${pcrf.id}-${stage.key}-${idx}`}
                      onClick={() => onOpenPCRF(pcrf.id)}
                      className="hover:bg-[#FFF7ED]/50 transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#D97706] whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-2">
                          {!viewedSet.has(pcrf.id) && (
                            <span
                              title="Not Viewed"
                              className="w-2 h-2 rounded-full bg-[#F28C00] shrink-0"
                            />
                          )}
                          <span>{pcrf.pcrfNo}</span>
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#222222]">{stage.label}</p>
                        {phase && (
                          <p
                            className={`text-[11px] font-medium mt-0.5 ${
                              phase === 'FILLING' ? 'text-[#D97706]' : 'text-[#606770]'
                            }`}
                          >
                            {phase === 'FILLING'
                              ? pcrf.currentStage === 'PCRF'
                                ? 'Action: Initiator Revision Required'
                                : 'Action: CFT Team Entry — Fill & Submit to CFT Leader'
                              : `Awaiting ${getStageApproverLabel(stage.key, pcrf.form1.facilityScope)}`}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <p className="text-xs font-semibold text-[#222222]">
                          {pcrf.form1.partName}
                        </p>
                        <p className="text-[11px] text-[#606770] mt-0.5">
                          {pcrf.form1.customer} · {pcrf.form1.department}
                        </p>
                      </td>
                      <td className="py-4 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        <span
                          className={
                            isOverdue
                              ? 'font-semibold text-[#DC2626]'
                              : 'text-[#606770]'
                          }
                        >
                          {pcrf.dueDate}
                        </span>
                        {isOverdue && (
                          <span className="block text-[10px] font-sans font-semibold text-[#DC2626] mt-0.5">
                            Overdue
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <StatusText status={stage.status} />
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPCRF(pcrf.id);
                          }}
                          className={`btn-compact ${
                            needsFill || needsApproval
                              ? 'bg-[#171717] text-white hover:bg-[#F28C00]'
                              : 'border border-[#D1D5DB] bg-white text-[#222222] hover:border-[#F28C00] hover:text-[#D97706]'
                          }`}
                        >
                          <span>{ctaLabel}</span>
                          <ArrowUpRightIcon />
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

function ArrowUpRightIcon() {
  return (
    <svg
      className="w-3.5 h-3.5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </svg>
  );
}

/* ==========================================================================
   3. Notifications
   ========================================================================== */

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
  const notificationsTableRef = useRef<HTMLDivElement>(null);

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

  useJQueryDynamicAlignment(notificationsTableRef, NOTIFICATIONS_TABLE_COLUMNS, [
    filteredNotifications.length,
    statusFilter,
  ]);

  const filterTabs: Array<{ key: 'ALL' | 'UNREAD' | 'READ'; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: notifications.length },
    { key: 'UNREAD', label: 'Unread', count: unreadCount },
    { key: 'READ', label: 'Viewed', count: readCount },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Workflow stage transitions, returns, and approval alerts"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white border border-[#E5E7EB]">
              {filterTabs.map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`h-8 px-3.5 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#171717] text-white'
                        : 'text-[#606770] hover:text-[#222222] hover:bg-[#F5F6F7]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-white/75' : 'text-[#606770]'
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
                className="btn-secondary whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4" />
                <span>Mark All Viewed</span>
              </button>
            )}
          </div>
        }
      />

      <div className="surface-card overflow-hidden">
        <div ref={notificationsTableRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                <th className="h-10 px-6 whitespace-nowrap">PCRF No.</th>
                <th className="h-10 px-4">Notification</th>
                <th className="h-10 px-4 whitespace-nowrap">State</th>
                <th className="h-10 px-4 whitespace-nowrap">Date &amp; Time</th>
                <th className="h-10 px-6 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredNotifications.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      icon={Mail}
                      title={
                        notifications.length === 0
                          ? 'No Notifications Yet'
                          : statusFilter === 'UNREAD'
                            ? 'All Caught Up'
                            : 'No Viewed Notifications'
                      }
                      description={
                        notifications.length === 0
                          ? 'Alerts for change request submissions, approvals, and returns will appear here.'
                          : statusFilter === 'UNREAD'
                            ? 'Every notification in your inbox has already been viewed.'
                            : 'Notifications you mark as viewed will be listed here.'
                      }
                    />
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
                        ? 'bg-white hover:bg-[#F8F9FA]'
                        : 'bg-[#FFF7ED]/55 hover:bg-[#FFF7ED]'
                    }`}
                  >
                    <td className="py-4 px-6 font-mono text-xs whitespace-nowrap tabular-nums">
                      <span
                        className={
                          n.read
                            ? 'font-medium text-[#606770]'
                            : 'font-bold text-[#D97706]'
                        }
                      >
                        {n.pcrfNo}
                      </span>
                    </td>

                    <td className="py-4 px-4 max-w-[520px]">
                      <NotificationHoverCard notification={n} side="top" align="start">
                        <div className="min-w-0">
                          <p
                            className={`text-[13px] leading-5 truncate ${
                              n.read
                                ? 'font-normal text-[#606770]'
                                : 'font-semibold text-[#222222]'
                            }`}
                          >
                            {n.title}
                          </p>
                          {n.message && (
                            <p
                              className={`text-xs mt-0.5 truncate ${
                                n.read ? 'text-[#606770]/80' : 'text-[#606770]'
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
                            ? 'font-medium text-[#606770]'
                            : 'font-semibold text-[#D97706]'
                        }`}
                      >
                        {n.read ? (
                          <Check className="w-3.5 h-3.5 text-[#606770] shrink-0" />
                        ) : (
                          <Mail className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        )}
                        <span>{n.read ? 'Viewed' : 'New'}</span>
                      </span>
                    </td>

                    <td
                      className={`py-4 px-4 font-mono text-xs tabular-nums whitespace-nowrap ${
                        n.read ? 'text-[#606770]' : 'text-[#222222]'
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
                              className="w-8 h-8 rounded-md border border-[#E5E7EB] bg-white hover:border-[#171717] text-[#606770] hover:text-[#222222] inline-flex items-center justify-center transition-colors cursor-pointer"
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
                          className={`btn-compact border bg-white hover:border-[#F28C00] hover:text-[#D97706] ${
                            n.read
                              ? 'border-[#E5E7EB] text-[#606770]'
                              : 'border-[#D1D5DB] text-[#222222]'
                          }`}
                        >
                          <span>Open</span>
                          <ArrowUpRightIcon />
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

/* ==========================================================================
   4. Document Center
   ========================================================================== */

export function DocumentCenterPage({
  pcrfs,
  viewedPcrfIds = [],
  onPrintForm,
}: {
  pcrfs: ChangeRequestRecord[];
  viewedPcrfIds?: string[];
  onPrintForm: (pcrfId: string, formKey: PrintFormSelection) => void;
}) {
  const [search, setSearch] = useState('');
  const [notViewedOnly, setNotViewedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_PROGRESS' | 'CLOSED' | 'REJECTED'>(
    'ALL',
  );
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  async function handleDownload(record: ChangeRequestRecord, formKey: PrintFormSelection) {
    const key = `${record.id}:${formKey}`;
    if (downloadingId) return;
    setDownloadingId(key);
    try {
      await downloadOfficialFormDocument({ record, formKey });
      notifySuccess(
        formKey === 'complete'
          ? `Downloaded complete Change Process Report for ${record.pcrfNo}.`
          : `Downloaded ${formKey.toUpperCase()} for ${record.pcrfNo} with dynamic alignment.`,
      );
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  }

  const viewedSet = useMemo(() => new Set(viewedPcrfIds), [viewedPcrfIds]);
  const notViewedCount = useMemo(
    () => pcrfs.filter((p) => !viewedSet.has(p.id)).length,
    [pcrfs, viewedSet],
  );

  const filteredPcrfs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pcrfs.filter((p) => {
      if (notViewedOnly && viewedSet.has(p.id)) return false;
      if (
        statusFilter === 'IN_PROGRESS' &&
        (p.overallStatus === 'Closed' || p.overallStatus === 'Rejected')
      ) {
        return false;
      }
      if (statusFilter === 'CLOSED' && p.overallStatus !== 'Closed') return false;
      if (statusFilter === 'REJECTED' && p.overallStatus !== 'Rejected') return false;

      if (!q) return true;
      return (
        p.pcrfNo.toLowerCase().includes(q) ||
        p.form1.partName.toLowerCase().includes(q) ||
        p.form1.partNo.toLowerCase().includes(q) ||
        p.form1.customer.toLowerCase().includes(q)
      );
    });
  }, [pcrfs, search, statusFilter, notViewedOnly, viewedSet]);

  return (
    <div className="space-y-6">
      <section className="relative rounded-xl overflow-hidden bg-[#121417] border border-[#262626] shadow-sm ux-img-zoom">
        <IndustrialImage
          src="/assets/images/sakthi-quality-lab.jpg"
          alt="Sakthi Auto controlled quality dossier archive"
          className="absolute inset-0 w-full h-full pointer-events-none"
          imgClassName="opacity-30 object-center"
          fallbackLabel="Document Center"
          fallbackIcon={FileText}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(96deg, rgba(16, 18, 22, 0.90) 0%, rgba(16, 18, 22, 0.72) 56%, rgba(16, 18, 22, 0.50) 100%)',
          }}
        />
        <div className="relative z-10 px-6 sm:px-7 py-5 space-y-1 max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#F28C00]">
            ISO A4 Controlled Printouts
          </p>
          <h2 className="text-[22px] sm:text-[24px] leading-tight font-bold text-white tracking-[-0.02em]">
            Document Center
          </h2>
          <p className="text-[13px] text-neutral-300">
            Generate official ISO A4 change request dossiers and individual form printouts
          </p>
        </div>
      </section>

      <div className="surface-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#606770] absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="search"
              aria-label="Search change request documents"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PCRF No., part number, or customer..."
              className="field-input !pl-10"
            />
          </div>

          <AppTooltip
            content={
              notViewedOnly
                ? 'Showing Not Viewed only — click to show all'
                : `Not Viewed (${notViewedCount})`
            }
            side="top"
          >
            <button
              type="button"
              aria-label="Filter Not Viewed"
              aria-pressed={notViewedOnly}
              onClick={() => setNotViewedOnly((prev) => !prev)}
              className={`relative inline-flex items-center justify-center w-10 h-10 rounded-lg border cursor-pointer transition-colors shrink-0 ${
                notViewedOnly
                  ? 'bg-[#171717] text-white border-[#171717]'
                  : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717]'
              }`}
            >
              <Eye className="w-4 h-4" />
              {notViewedCount > 0 && !notViewedOnly && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F28C00]"
                />
              )}
            </button>
          </AppTooltip>

          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((prev) => !prev)}
            className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              filtersOpen || statusFilter !== 'ALL'
                ? 'bg-[#FFF7ED] text-[#D97706] border-[#F28C00]'
                : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {statusFilter !== 'ALL' && (
              <span className="px-1.5 py-0.5 rounded bg-[#F28C00] text-white text-[10px] font-mono">
                1
              </span>
            )}
          </button>

          {(search.trim() !== '' || notViewedOnly || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setNotViewedOnly(false);
                setStatusFilter('ALL');
              }}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-semibold text-[#606770] hover:text-[#222222] hover:bg-[#F5F6F7] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {filtersOpen && (
          <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'ALL', label: 'All' },
                { key: 'IN_PROGRESS', label: 'In Progress' },
                { key: 'CLOSED', label: 'Closed' },
                { key: 'REJECTED', label: 'Rejected' },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`h-8 px-3.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#171717] text-white border-[#171717]'
                      : 'bg-white text-[#606770] border-[#D1D5DB] hover:text-[#222222] hover:border-[#171717]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {filteredPcrfs.length === 0 ? (
          <div className="surface-card">
            <EmptyState
              icon={FileText}
              title="No Documents Available"
              description={
                pcrfs.length === 0
                  ? 'Change request forms and supporting documents will appear here once a change request is raised.'
                  : 'No change requests match your current search or status filter.'
              }
              action={
                pcrfs.length > 0 &&
                (search.trim() !== '' || notViewedOnly || statusFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setNotViewedOnly(false);
                      setStatusFilter('ALL');
                    }}
                    className="btn-secondary"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear Filters</span>
                  </button>
                )
              }
            />
          </div>
        ) : (
          filteredPcrfs.map((p) => (
            <div key={p.id} className="surface-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {!viewedSet.has(p.id) && (
                      <span
                        title="Not Viewed"
                        className="w-2 h-2 rounded-full bg-[#F28C00] shrink-0"
                      />
                    )}
                    <span className="font-mono text-xs font-bold text-[#D97706] tabular-nums">
                      {p.pcrfNo}
                    </span>
                    <span className="text-[#D1D5DB]">·</span>
                    <span className="text-xs text-[#606770]">{p.form1.department}</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#222222]">
                    {p.form1.partName} (<span className="font-mono">{p.form1.partNo}</span>) —{' '}
                    {p.form1.customer}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusText status={p.overallStatus} />
                  {p.overallStatus === 'Closed' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={downloadingId !== null}
                        onClick={() => handleDownload(p, 'complete')}
                        className="btn-secondary whitespace-nowrap shrink-0"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {downloadingId === `${p.id}:complete`
                            ? 'Downloading...'
                            : 'Download Full Report'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintForm(p.id, 'complete')}
                        className="btn-primary whitespace-nowrap shrink-0"
                      >
                        <Printer className="w-4 h-4" />
                        <span>Print Full Report</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-[#606770]">
                {FORM_CARDS.map((fc) => {
                  const stageKeyMap: Record<FormIdentifier, string> = {
                    form1: 'PCRF',
                    form2: 'FEASIBILITY',
                    form3: 'RISK_ANALYSIS',
                    form5: 'CHANGE_CHECKLIST',
                    form4: 'TIMING_PLAN',
                    form6: 'PTR',
                    form7: 'PPAP',
                  };
                  const isApproved =
                    p.overallStatus === 'Closed' ||
                    Boolean(
                      p.workflow?.some(
                        (w) => w.key === stageKeyMap[fc.formKey] && w.status === 'COMPLETED',
                      ),
                    );
                  const isDownloadingThis = downloadingId === `${p.id}:${fc.formKey}`;
                  return isApproved ? (
                    <div
                      key={fc.formKey}
                      className="inline-flex items-stretch rounded-md border border-[#86EFAC] bg-[#F0FDF4] overflow-hidden shrink-0"
                    >
                      <AppTooltip content={`Print Form ${fc.stageNo}: ${fc.title}`} side="top">
                        <button
                          type="button"
                          onClick={() => onPrintForm(p.id, fc.formKey)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[11px] text-[#166534] hover:bg-[#DCFCE7] cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#16A34A]" />
                          <span>{fc.code}</span>
                        </button>
                      </AppTooltip>
                      <AppTooltip
                        content={`Download Form ${fc.stageNo}: ${fc.title} (Dynamic Alignment)`}
                        side="top"
                      >
                        <button
                          type="button"
                          aria-label={`Download ${fc.code}`}
                          disabled={downloadingId !== null}
                          onClick={() => handleDownload(p, fc.formKey)}
                          className="inline-flex items-center justify-center px-2 py-1.5 border-l border-[#86EFAC] text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-50 cursor-pointer transition-colors"
                        >
                          <Download className={`w-3.5 h-3.5 ${isDownloadingThis ? 'animate-pulse' : ''}`} />
                        </button>
                      </AppTooltip>
                    </div>
                  ) : (
                    <AppTooltip
                      key={fc.formKey}
                      content={`Form ${fc.stageNo}: ${fc.title} (Print & download unlock after approval)`}
                      side="top"
                    >
                      <button
                        type="button"
                        disabled
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-mono text-[11px] whitespace-nowrap shrink-0 bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed opacity-70"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#94A3B8]" />
                        <span>{fc.code}</span>
                      </button>
                    </AppTooltip>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ==========================================================================
   5. Reports & Analytics
   ========================================================================== */

export function ReportsAnalyticsPage({ pcrfs }: { pcrfs: ChangeRequestRecord[] }) {
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const departments = useMemo(
    () => Array.from(new Set(pcrfs.map((p) => p.form1.department).filter(Boolean))).sort(),
    [pcrfs],
  );
  const facilities = useMemo(
    () => Array.from(new Set(pcrfs.map((p) => p.form1.facilityScope).filter(Boolean))).sort(),
    [pcrfs],
  );

  const filtered = useMemo(
    () =>
      pcrfs.filter((p) => {
        if (deptFilter !== 'ALL' && p.form1.department !== deptFilter) return false;
        if (facilityFilter !== 'ALL' && p.form1.facilityScope !== facilityFilter) return false;
        if (typeFilter !== 'ALL' && p.form1.changeType !== typeFilter) return false;
        return true;
      }),
    [pcrfs, deptFilter, facilityFilter, typeFilter],
  );

  const activeFilterCount = [
    deptFilter !== 'ALL',
    facilityFilter !== 'ALL',
    typeFilter !== 'ALL',
  ].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0;
  const ptrCompleted = filtered.filter((p) => p.form6.ptr1.sampleStatus === 'OK').length;
  const ppapCompleted = filtered.filter((p) => p.form7.submissionStatus === 'Yes').length;
  const closed = filtered.filter((p) => p.overallStatus === 'Closed').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        subtitle="MCMS throughput, validation progress, and workflow stage distribution"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((prev) => !prev)}
              className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                filtersOpen || hasFilters
                  ? 'bg-[#FFF7ED] text-[#D97706] border-[#F28C00]'
                  : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#F28C00] text-white text-[10px] font-mono tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setDeptFilter('ALL');
                  setFacilityFilter('ALL');
                  setTypeFilter('ALL');
                }}
                className="btn-secondary h-10 text-xs whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        }
      />

      {filtersOpen && (
        <div className="surface-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select
            aria-label="Filter analytics by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 px-3.5 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white hover:border-[#606770]"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter analytics by facility"
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="h-10 px-3.5 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white hover:border-[#606770]"
          >
            <option value="ALL">All Facilities</option>
            {facilities.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter analytics by change type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 px-3.5 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white hover:border-[#606770]"
          >
            <option value="ALL">All Change Types</option>
            <option value="Process">Process Change</option>
            <option value="Product">Product Change</option>
            <option value="Design">Design Change</option>
          </Select>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ux-stagger">
        <div className="group surface-card-interactive p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-[#606770]">Filtered PCRFs</p>
            <IconTile icon={FileText} tone="neutral" size="sm" />
          </div>
          <p className="kpi-value text-[#222222] mt-3 tabular-nums">{filtered.length}</p>
        </div>
        <div className="group surface-card-interactive p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-[#606770]">PTR 1+ Passed</p>
            <IconTile icon={ClipboardList} tone="orange" size="sm" />
          </div>
          <p className="kpi-value text-[#D97706] mt-3 tabular-nums">{ptrCompleted}</p>
        </div>
        <div className="group surface-card-interactive p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-[#606770]">PPAP Submitted</p>
            <IconTile icon={ShieldCheck} tone="blue" size="sm" />
          </div>
          <p className="kpi-value text-[#222222] mt-3 tabular-nums">{ppapCompleted}</p>
        </div>
        <div className="group surface-card-interactive p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-[#606770]">Closure Rate</p>
            <IconTile icon={CheckCircle2} tone="green" size="sm" />
          </div>
          <p className="kpi-value text-[#16A34A] mt-3 tabular-nums">
            {filtered.length ? Math.round((closed / filtered.length) * 100) : 0}%
          </p>
        </div>
      </div>

      <div className="surface-card p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E5E7EB]">
          <h3 className="text-sm font-bold text-[#222222]">Stage Distribution Breakdown</h3>
          <span className="text-xs text-[#606770] tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'request' : 'requests'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            compact
            icon={FileText}
            title="No Matching Requests"
            description="No change requests match the selected department, facility, or change type filters."
          />
        ) : (
          <div className="space-y-4">
            {WORKFLOW_STAGE_ORDER.map((st) => {
              const cnt = filtered.filter((p) => p.currentStage === st.key).length;
              const pct = filtered.length ? Math.round((cnt / filtered.length) * 100) : 0;
              return (
                <div key={st.key} className="grid grid-cols-12 items-center gap-4 text-xs">
                  <span className="col-span-5 sm:col-span-4 font-semibold text-[#222222] truncate">
                    {st.label}
                  </span>
                  <div className="col-span-5 sm:col-span-6 h-2 bg-[#F5F6F7] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#F28C00] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-right font-mono font-bold text-[#222222] tabular-nums">
                    {cnt} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==========================================================================
   6. Users & Roles (Admin)
   ========================================================================== */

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
  const [showAddForm, setShowAddForm] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<
    'ALL' | 'EMPLOYEE' | 'CFT' | 'CFT_LEADER' | 'PLANT_HEAD' | 'ADMIN' | 'COMPANY'
  >('ALL');

  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>('EMPLOYEE');
  const [changeAccess, setChangeAccess] = useState<ChangeAccessPermission>('Both');
  const [dept, setDept] = useState('Machine Shop');
  const [facility, setFacility] = useState<UserAccount['facility']>('Machine Shop');
  const [submitting, setSubmitting] = useState(false);
  const [updatingAccessUserId, setUpdatingAccessUserId] = useState<string | null>(null);

  const [passwordUserId, setPasswordUserId] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  if (!isAdmin) {
    return null;
  }

  const loginUsers = users;

  const roleCounts = useMemo(
    () => ({
      ALL: loginUsers.length,
      EMPLOYEE: loginUsers.filter((u) => u.role === 'EMPLOYEE').length,
      CFT: loginUsers.filter((u) => u.role === 'CFT').length,
      CFT_LEADER: loginUsers.filter((u) => u.role === 'CFT_LEADER').length,
      PLANT_HEAD: loginUsers.filter((u) => u.role === 'PLANT_HEAD').length,
      ADMIN: loginUsers.filter((u) => u.role === 'ADMIN').length,
      COMPANY: loginUsers.filter((u) => u.role === 'COMPANY').length,
    }),
    [loginUsers],
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loginUsers.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        u.employeeId.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q) ||
        (u.companyName || '').toLowerCase().includes(q)
      );
    });
  }, [loginUsers, roleFilter, search]);

  function startPasswordReset(u: UserAccount) {
    setPasswordUserId(u.id);
    setResetPasswordVal('');
    setResetPasswordConfirm('');
    setShowResetPassword(false);
  }

  async function handleSaveUserPassword(userId: string) {
    if (!onChangeUserPassword) return;
    if (resetPasswordVal.trim().length < 4) {
      notifyError('Password min 4 characters.');
      return;
    }
    if (resetPasswordConfirm && resetPasswordVal !== resetPasswordConfirm) {
      notifyError('Passwords do not match.');
      return;
    }
    setPasswordSaving(true);
    try {
      await onChangeUserPassword(userId, resetPasswordVal.trim());
      notifySuccess('Password updated.');
      setPasswordUserId(null);
      setResetPasswordVal('');
      setResetPasswordConfirm('');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Password update failed.');
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const loginInput = username.trim() || email.trim();
    if (!loginInput || !name.trim() || !password.trim()) {
      notifyError('ID or Email, name, and password required.');
      return;
    }
    if (password.trim().length < 4) {
      notifyError('Password min 4 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateUser({
        employeeId: loginInput,
        username: loginInput,
        name: name.trim(),
        email: email.trim() || (loginInput.includes('@') ? loginInput : undefined),
        password: password.trim(),
        role,
        changeAccess,
        department: dept.trim() || 'Machine Shop',
        facility,
        companyId: null,
      });
      notifySuccess('Account created.');
      setUsername('');
      setName('');
      setEmail('');
      setPassword('');
      setChangeAccess('Both');
      setShowAddForm(false);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Account creation failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateChangeAccess(u: UserAccount, nextAccess: ChangeAccessPermission) {
    if (!onUpdateUser) return;
    setUpdatingAccessUserId(u.id);
    try {
      await onUpdateUser(u.id, { changeAccess: nextAccess });
      notifySuccess('Access updated.');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setUpdatingAccessUserId(null);
    }
  }

  const roleTabs: Array<{ key: typeof roleFilter; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: roleCounts.ALL },
    { key: 'EMPLOYEE', label: 'Initiators', count: roleCounts.EMPLOYEE },
    { key: 'CFT', label: 'CFT Team', count: roleCounts.CFT },
    { key: 'CFT_LEADER', label: 'Approvers', count: roleCounts.CFT_LEADER },
    { key: 'PLANT_HEAD', label: 'Authoriser', count: roleCounts.PLANT_HEAD },
    { key: 'ADMIN', label: 'Admin', count: roleCounts.ADMIN },
    { key: 'COMPANY', label: 'Companies', count: roleCounts.COMPANY },
  ];

  const usersTableRef = useRef<HTMLDivElement>(null);

  useJQueryDynamicAlignment(usersTableRef, USERS_TABLE_COLUMNS, [
    filteredUsers.length,
    roleFilter,
    Boolean(onChangeUserPassword),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users & Roles"
        subtitle="Manage initiator logins, approver scopes, authoriser access, and credentials"
        actions={
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="btn-primary whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>{showAddForm ? 'Close Add User' : 'Add User Account'}</span>
          </button>
        }
      />

      {showAddForm && (
        <form onSubmit={handleAdd} className="surface-card p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-sm font-bold text-[#222222]">Add User Account</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs font-semibold text-[#606770] hover:text-[#222222] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="user-username" className="field-label">
                User ID / E-mail *
              </label>
              <input
                id="user-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., name@sakthiauto.com"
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
              <label htmlFor="user-email" className="field-label">
                Email ID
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
            <div>
              <label htmlFor="user-password" className="field-label">
                Password *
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
                    className="absolute right-2 w-8 h-8 flex items-center justify-center text-[#606770] hover:text-[#222222] cursor-pointer"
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
              <Select
                id="user-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="field-input"
              >
                {(['EMPLOYEE', 'CFT', 'CFT_LEADER', 'PLANT_HEAD', 'ADMIN'] as const).map((r) => (
                  <option key={r} value={r}>
                    {RoleDisplayLabel(r)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="user-change-access" className="field-label">
                Change Request Access
              </label>
              <Select
                id="user-change-access"
                value={changeAccess}
                onChange={(e) => setChangeAccess(e.target.value as ChangeAccessPermission)}
                className="field-input"
              >
                <option value="Process">Process Change Only</option>
                <option value="Product">Product Change Only</option>
                <option value="Design">Design Change Only</option>
                <option value="Both">All (Process, Product &amp; Design)</option>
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
              <label htmlFor="user-facility" className="field-label">
                Facility
              </label>
              <Select
                id="user-facility"
                value={facility}
                onChange={(e) => setFacility(e.target.value as UserAccount['facility'])}
                className="field-input"
              >
                <option value="Foundry">Foundry</option>
                <option value="Machine Shop">Machine Shop</option>
                <option value="Quality">Quality</option>
                <option value="Corporate">Corporate</option>
              </Select>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-[#E5E7EB]">
            <button type="submit" disabled={submitting} className="btn-primary">
              <UserPlus className="w-4 h-4" />
              <span>{submitting ? 'Creating...' : 'Create Account'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search + Role Tabs Toolbar */}
      <div className="surface-card p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F5F6F7] border border-[#E5E7EB] w-fit">
          {roleTabs.map((tab) => {
            const active = roleFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setRoleFilter(tab.key)}
                className={`h-8 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#171717] text-white'
                    : 'text-[#606770] hover:text-[#222222] hover:bg-white'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-white/75' : 'text-[#606770]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full xl:w-72">
          <Search className="w-4 h-4 text-[#606770] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="search"
            aria-label="Search user accounts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or department..."
            className="field-input !pl-10"
          />
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="surface-header flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#F28C00] shrink-0" />
            <h3 className="text-sm font-bold text-[#222222] tabular-nums">
              User Accounts ({filteredUsers.length})
            </h3>
          </div>
        </div>

        <div ref={usersTableRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                <th className="h-10 px-6">User ID / E-mail</th>
                <th className="h-10 px-4">Name</th>
                <th className="h-10 px-4">Organization</th>
                <th className="h-10 px-4">Role</th>
                <th className="h-10 px-4">Change Access</th>
                <th className="h-10 px-4">Department</th>
                <th className="h-10 px-4">Facility</th>
                {onChangeUserPassword && <th className="h-10 px-6 text-right">Password</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={onChangeUserPassword ? 8 : 7}>
                    <EmptyState
                      icon={Users}
                      title="No Matching User Accounts"
                      description="Try clearing your search or switching role tabs to view accounts."
                    />
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const matchedCompany = u.companyId
                    ? companies.find((c) => c.id === u.companyId)
                    : undefined;
                  const loginLabel = u.username || u.employeeId;
                  const isResettingThis = passwordUserId === u.id;
                  const currentAccess = normalizeChangeAccess(u.changeAccess);
                  return (
                    <React.Fragment key={u.id}>
                      <tr className="hover:bg-[#F8F9FA] transition-colors">
                        <td className="py-4 px-6 font-mono text-xs font-bold text-[#222222] whitespace-nowrap">
                          {loginLabel}
                        </td>
                        <td className="py-4 px-4">
                          <p className="font-semibold text-[#222222]">{u.name}</p>
                          <p className="text-xs text-[#606770] mt-0.5">{u.email}</p>
                        </td>
                        <td className="py-4 px-4 text-xs text-[#222222]">
                          {matchedCompany ? (
                            <div>
                              <span className="font-mono font-bold text-[#D97706]">
                                {matchedCompany.code}
                              </span>
                              <p className="text-xs text-[#606770] mt-0.5">{matchedCompany.name}</p>
                            </div>
                          ) : u.companyCode ? (
                            <span className="font-mono font-bold text-[#D97706]">
                              {u.companyCode}
                            </span>
                          ) : (
                            <span className="text-[#606770]">Sakthi Auto Component Limited</span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-xs font-bold text-[#D97706] whitespace-nowrap">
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
                              className="h-8 min-w-[144px] px-2.5 text-xs font-semibold border border-[#D1D5DB] rounded-md bg-white text-[#222222] hover:border-[#606770]"
                            >
                              <option value="Process">Process Only</option>
                              <option value="Product">Product Only</option>
                              <option value="Design">Design Only</option>
                              <option value="Both">All (Proc, Prod &amp; Design)</option>
                            </Select>
                          ) : (
                            <span className="font-semibold text-[#222222]">
                              {getChangeAccessLabel(currentAccess)}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-xs text-[#606770]">{u.department}</td>
                        <td className="py-4 px-4 text-xs text-[#606770]">{u.facility}</td>
                        {onChangeUserPassword && (
                          <td className="py-4 px-6 text-right whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Change password for ${loginLabel}`}
                              onClick={() =>
                                isResettingThis ? setPasswordUserId(null) : startPasswordReset(u)
                              }
                              className="btn-compact border border-[#D1D5DB] bg-white hover:border-[#F28C00] hover:text-[#D97706] text-[#222222]"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>{isResettingThis ? 'Close' : 'Change Password'}</span>
                            </button>
                          </td>
                        )}
                      </tr>

                      {onChangeUserPassword && isResettingThis && (
                        <tr className="bg-[#FFF7ED]/70">
                          <td colSpan={8} className="p-6">
                            <div className="flex flex-wrap items-end gap-4">
                              <div className="flex-1 min-w-[200px]">
                                <label
                                  htmlFor={`users-reset-pw-${u.id}`}
                                  className="field-label"
                                >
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
                                      aria-label={
                                        showResetPassword
                                          ? 'Hide reset password'
                                          : 'Show reset password'
                                      }
                                      onClick={() => setShowResetPassword((p) => !p)}
                                      className="absolute right-2 w-8 h-8 flex items-center justify-center text-[#606770] hover:text-[#222222] cursor-pointer"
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
                                <label
                                  htmlFor={`users-reset-pw-confirm-${u.id}`}
                                  className="field-label"
                                >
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
                                  onClick={() => void handleSaveUserPassword(u.id)}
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
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   7. Companies Directory & Add Company
   ========================================================================== */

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
  const [facilityFilter, setFacilityFilter] = useState<string>('ALL');
  const companiesTableRef = useRef<HTMLDivElement>(null);

  if (currentUser.role !== 'ADMIN') {
    return (
      <div className="surface-card">
        <EmptyState
          icon={Building2}
          title="Administrator Access Required"
          description="Companies can only be added or managed from the System Administrator workspace."
        />
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const filteredCompanies = companies.filter((c) => {
    if (facilityFilter !== 'ALL' && c.facilityType !== facilityFilter) return false;
    if (!q) return true;
    return (
      c.code.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.unitName.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q)
    );
  });

  const companyScopedUsersCount = users.filter((u) => Boolean(u.companyId)).length;

  useJQueryDynamicAlignment(companiesTableRef, COMPANIES_TABLE_COLUMNS, [
    filteredCompanies.length,
    facilityFilter,
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        subtitle="OEM customer portals, single-login access, and supplied part links"
        actions={
          <button
            type="button"
            onClick={onOpenAddCompany}
            className="btn-primary whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Company</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-6">
          <div className="flex items-center justify-between text-xs font-medium text-[#606770]">
            <span>Registered Companies</span>
            <Landmark className="w-4 h-4 text-[#F28C00]" />
          </div>
          <p className="kpi-value text-[#222222] mt-3">{companies.length}</p>
        </div>
        <div className="surface-card p-6">
          <div className="flex items-center justify-between text-xs font-medium text-[#606770]">
            <span>Active Company Logins</span>
            <Users className="w-4 h-4 text-[#222222]" />
          </div>
          <p className="kpi-value text-[#D97706] mt-3">{companyScopedUsersCount}</p>
        </div>
        <div className="surface-card p-6">
          <div className="flex items-center justify-between text-xs font-medium text-[#606770]">
            <span>Manufactured Parts</span>
            <Package className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="kpi-value text-[#16A34A] mt-3">{parts.length}</p>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="surface-header flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span className="text-sm font-bold text-[#222222] tabular-nums">
            All Registered Companies ({filteredCompanies.length})
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <Select
              aria-label="Filter companies by facility"
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              className="h-10 min-w-[170px] px-3 text-xs font-semibold border border-[#D1D5DB] rounded-lg bg-white text-[#222222]"
            >
              <option value="ALL">All Facilities</option>
              <option value="Machine Shop">Machine Shop</option>
              <option value="Foundry">Foundry</option>
              <option value="Foundry & Machine Shop">Foundry &amp; Machine Shop</option>
              <option value="Corporate">Corporate</option>
            </Select>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#606770] absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="search"
                aria-label="Search companies"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code, name, or city..."
                className="field-input !pl-10"
              />
            </div>
          </div>
        </div>

        <div ref={companiesTableRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                <th className="h-10 px-6">Code</th>
                <th className="h-10 px-4">Company / Customer Name</th>
                <th className="h-10 px-4">Facility Scope</th>
                <th className="h-10 px-4">Location</th>
                <th className="h-10 px-4">Company Login</th>
                <th className="h-10 px-4">Manufactured Parts</th>
                <th className="h-10 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredCompanies.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Building2}
                      title="No Companies Found"
                      description={
                        companies.length === 0
                          ? 'Click "Add Company" to register a customer company and its single login account.'
                          : 'No registered companies match your search or facility filter.'
                      }
                      action={
                        companies.length === 0 ? (
                          <button type="button" onClick={onOpenAddCompany} className="btn-primary">
                            <Plus className="w-4 h-4" />
                            <span>Add Company</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSearch('');
                              setFacilityFilter('ALL');
                            }}
                            className="btn-secondary"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset Filters</span>
                          </button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((c) => {
                  const companyAccounts = users.filter((u) => u.companyId === c.id);
                  const companyPartsCount = parts.filter((pt) =>
                    partBelongsToCompany(pt, c.id),
                  ).length;
                  const primaryLogin =
                    companyAccounts.find((u) => u.role === 'COMPANY') || companyAccounts[0];
                  return (
                    <tr
                      key={c.id}
                      onClick={() => onViewCompany(c.id)}
                      className="hover:bg-[#FFF7ED]/50 cursor-pointer transition-colors"
                    >
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#D97706] whitespace-nowrap">
                        {c.code}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#222222]">{c.name}</p>
                        <p className="text-xs text-[#606770] mt-0.5">{c.unitName}</p>
                      </td>
                      <td className="py-4 px-4 text-xs font-medium text-[#222222]">
                        {c.facilityType}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#606770]">{c.location}</td>
                      <td className="py-4 px-4">
                        {primaryLogin ? (
                          <div className="text-xs flex items-center gap-2">
                            <span className="font-mono font-bold text-[#222222]">
                              {primaryLogin.username || primaryLogin.employeeId}
                            </span>
                            <span className="text-[11px] text-[#606770]">
                              · {primaryLogin.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-[#606770]">No login assigned</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs font-mono tabular-nums text-[#222222]">
                        <span className="font-bold text-[#D97706]">{companyPartsCount}</span>{' '}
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
                          className="btn-compact bg-[#171717] text-white hover:bg-[#F28C00]"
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

  const [initUsername, setInitUsername] = useState('');
  const [initFullName, setInitFullName] = useState('');
  const [initPassword, setInitPassword] = useState('');
  const [showInitPassword, setShowInitPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (currentUser.role !== 'ADMIN') {
    return (
      <div className="surface-card">
        <EmptyState
          icon={Building2}
          title="Administrator Access Required"
          description="Only the System Administrator can register new customer companies and provision company logins."
        />
      </div>
    );
  }

  function clearError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!code.trim()) nextErrors.code = 'Company code is required.';
    if (!name.trim()) nextErrors.name = 'Company name is required.';
    if (!location.trim()) nextErrors.location = 'Location is required.';
    if (!initUsername.trim()) nextErrors.initUsername = 'Login username is required.';
    if (!initFullName.trim()) nextErrors.initFullName = 'Account holder name is required.';
    if (!initPassword.trim() || initPassword.trim().length < 4) {
      nextErrors.initPassword = 'Password must be at least 4 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      notifyError('Check highlighted required fields.');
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
      notifySuccess('Company registered.');
      onCompanyCreated(created ? created.id : undefined);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to add company.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full space-y-6">
      <PageHeader
        title="Add Customer Company"
        subtitle="Create a customer record with its single dedicated portal login account"
        backLabel="Back to Companies"
        onBack={onCancel}
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          <section className="surface-card p-6 space-y-6">
            <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-4">
              <Building2 className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-sm font-bold text-[#222222]">1. Customer Company Details</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="comp-code" className="field-label">
                  Company Code *
                </label>
                <input
                  id="comp-code"
                  type="text"
                  aria-invalid={Boolean(fieldErrors.code)}
                  value={code}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCode(next);
                    clearError('code');
                    if (!initUsername && next.trim()) {
                      setInitUsername(next.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_'));
                      clearError('initUsername');
                    }
                  }}
                  placeholder="e.g., TML-CV"
                  className={`field-input font-mono ${fieldErrors.code ? 'border-[#DC2626]' : ''}`}
                />
                {fieldErrors.code && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {fieldErrors.code}
                  </p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="comp-name" className="field-label">
                  Company Name *
                </label>
                <input
                  id="comp-name"
                  type="text"
                  aria-invalid={Boolean(fieldErrors.name)}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearError('name');
                  }}
                  placeholder="e.g., Ashok Leyland Ltd."
                  className={`field-input ${fieldErrors.name ? 'border-[#DC2626]' : ''}`}
                />
                {fieldErrors.name && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {fieldErrors.name}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="comp-facility" className="field-label">
                  Supplied Facility Scope
                </label>
                <Select
                  id="comp-facility"
                  value={facilityType}
                  onChange={(e) =>
                    setFacilityType(e.target.value as CompanyRecord['facilityType'])
                  }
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
                  Plant / Unit
                </label>
                <input
                  id="comp-unit"
                  type="text"
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  placeholder="e.g., Commercial Vehicles Plant"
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
                  aria-invalid={Boolean(fieldErrors.location)}
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    clearError('location');
                  }}
                  placeholder="e.g., Hosur, Tamil Nadu"
                  className={`field-input ${fieldErrors.location ? 'border-[#DC2626]' : ''}`}
                />
                {fieldErrors.location && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {fieldErrors.location}
                  </p>
                )}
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

          <section className="surface-card p-6 space-y-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#F28C00]" />
                <h3 className="text-sm font-bold text-[#222222]">2. Company Login Account</h3>
              </div>
              <span className="text-[11px] font-semibold text-[#606770]">
                1 portal login per company
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="comp-acc-username" className="field-label">
                  Company Login Username *
                </label>
                <input
                  id="comp-acc-username"
                  type="text"
                  aria-invalid={Boolean(fieldErrors.initUsername)}
                  value={initUsername}
                  onChange={(e) => {
                    setInitUsername(e.target.value);
                    clearError('initUsername');
                  }}
                  placeholder="e.g., OEM_PORTAL"
                  className={`field-input font-mono ${
                    fieldErrors.initUsername ? 'border-[#DC2626]' : ''
                  }`}
                />
                {fieldErrors.initUsername && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {fieldErrors.initUsername}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="comp-acc-name" className="field-label">
                  Account Holder Name *
                </label>
                <input
                  id="comp-acc-name"
                  type="text"
                  aria-invalid={Boolean(fieldErrors.initFullName)}
                  value={initFullName}
                  onChange={(e) => {
                    setInitFullName(e.target.value);
                    clearError('initFullName');
                  }}
                  placeholder="e.g., S. Ramesh"
                  className={`field-input ${fieldErrors.initFullName ? 'border-[#DC2626]' : ''}`}
                />
                {fieldErrors.initFullName && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {fieldErrors.initFullName}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="comp-acc-password" className="field-label">
                  Login Password (min 4 chars) *
                </label>
                <div className="relative flex items-center">
                  <input
                    id="comp-acc-password"
                    type={showInitPassword ? 'text' : 'password'}
                    aria-invalid={Boolean(fieldErrors.initPassword)}
                    value={initPassword}
                    onChange={(e) => {
                      setInitPassword(e.target.value);
                      clearError('initPassword');
                    }}
                    placeholder="Set company password"
                    className={`field-input !pr-10 ${
                      fieldErrors.initPassword ? 'border-[#DC2626]' : ''
                    }`}
                  />
                  <AppTooltip
                    content={showInitPassword ? 'Hide password' : 'Show password'}
                    side="top"
                  >
                    <button
                      type="button"
                      aria-label={
                        showInitPassword ? 'Hide initial password' : 'Show initial password'
                      }
                      onClick={() => setShowInitPassword((prev) => !prev)}
                      className="absolute right-2 w-8 h-8 flex items-center justify-center text-[#606770] hover:text-[#222222] cursor-pointer"
                    >
                      {showInitPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </AppTooltip>
                </div>
                {fieldErrors.initPassword && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {fieldErrors.initPassword}
                  </p>
                )}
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
                  className="field-input bg-[#F8F9FA] text-xs font-bold text-[#D97706] cursor-not-allowed"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-end gap-3">
              <button type="button" onClick={onCancel} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary px-6">
                <Plus className="w-4 h-4" />
                <span>
                  {submitting ? 'Registering Company...' : 'Register Company & Create Login'}
                </span>
              </button>
            </div>
          </section>
        </div>

        <aside className="xl:col-span-4 space-y-6 xl:sticky xl:top-24">
          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#F28C00]" />
                <h3 className="text-sm font-bold text-[#222222]">Registered Companies</h3>
              </div>
              <span className="font-mono text-xs font-bold text-[#606770] tabular-nums">
                {companies.length}
              </span>
            </div>

            {companies.length === 0 ? (
              <p className="text-xs text-[#606770]">No customer companies registered yet.</p>
            ) : (
              <ul className="space-y-2 max-h-72 overflow-y-auto no-scrollbar">
                {companies.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onViewCompany?.(c.id)}
                      className="w-full text-left p-3 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] hover:border-[#F28C00] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#D97706]">
                          {c.code}
                        </span>
                        <span className="text-[11px] text-[#606770]">{c.facilityType}</span>
                      </div>
                      <p className="text-xs font-semibold text-[#222222] mt-0.5 truncate">
                        {c.name}
                      </p>
                      <p className="text-[11px] text-[#606770] truncate">{c.location}</p>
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

/* ==========================================================================
   8. Departments
   ========================================================================== */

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
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('ALL');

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
      notifyError('Code and name required.');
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
      notifySuccess('Department added.');
      setCode('');
      setName('');
      setHodName('');
      setMemberCount('0');
      setShowAdd(false);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to save department.');
    } finally {
      setSubmitting(false);
    }
  }

  const q = search.trim().toLowerCase();
  const filteredDepartments = departments.filter((d) => {
    if (facilityFilter !== 'ALL' && d.facility !== facilityFilter) return false;
    if (!q) return true;
    return (
      d.code.toLowerCase().includes(q) ||
      d.name.toLowerCase().includes(q) ||
      (d.hodName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        subtitle="Plant process owners and functional units across Foundry and Machine Shop"
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="btn-primary whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{showAdd ? 'Close Form' : 'Add Department'}</span>
            </button>
          ) : undefined
        }
      />

      {canManage && showAdd && (
        <form onSubmit={handleAddDepartment} className="surface-card p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#F28C00]" />
              <h3 className="text-sm font-bold text-[#222222]">Add Department / CFT Unit</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-xs font-semibold text-[#606770] hover:text-[#222222] cursor-pointer"
            >
              Cancel
            </button>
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

      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F5F6F7] border border-[#E5E7EB] w-fit">
          {(['ALL', 'Foundry', 'Machine Shop', 'Quality', 'Corporate'] as const).map((f) => {
            const active = facilityFilter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFacilityFilter(f)}
                className={`h-8 px-3.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#171717] text-white'
                    : 'text-[#606770] hover:text-[#222222] hover:bg-white'
                }`}
              >
                {f === 'ALL' ? 'All Facilities' : f}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#606770] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="search"
            aria-label="Search departments"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, name, or HOD..."
            className="field-input !pl-10"
          />
        </div>
      </div>

      {filteredDepartments.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={Building2}
            title="No Departments Found"
            description="No departments match your current search or facility filter."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredDepartments.map((d) => (
            <div key={d.id} className="surface-card p-6 space-y-2.5">
              <div className="flex justify-between items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#D97706]">{d.code}</span>
                <span className="text-xs font-medium text-[#606770]">{d.facility}</span>
              </div>
              <h3 className="text-base font-bold text-[#222222]">{d.name}</h3>
              <p className="text-xs text-[#606770] tabular-nums pt-1 border-t border-[#E5E7EB]">
                HOD: <strong className="text-[#222222]">{d.hodName || 'Unassigned'}</strong> ·{' '}
                {d.memberCount} members
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   9. Customers & Parts Master
   ========================================================================== */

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
  const customersTableRef = useRef<HTMLDivElement>(null);
  const partsMasterTableRef = useRef<HTMLDivElement>(null);

  useJQueryDynamicAlignment(customersTableRef, undefined, [customers.length]);
  useJQueryDynamicAlignment(partsMasterTableRef, undefined, [parts.length]);

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCustomer) return;
    if (!custCode.trim() || !custName.trim()) {
      notifyError('Code and name required.');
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
      notifySuccess('Customer added.');
      setCustCode('');
      setCustName('');
      setCustLocation('');
      setCustContact('');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to save customer.');
    } finally {
      setCustSaving(false);
    }
  }

  async function handleAddPart(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePart) return;
    if (!partNo.trim() || !partName.trim()) {
      notifyError('Part number and name required.');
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
      notifySuccess('Part added.');
      setPartNo('');
      setPartName('');
      setPartCustomer('');
      setPartRev('Rev 01');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to save part.');
    } finally {
      setPartSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers & Parts Master"
        subtitle="OEM customer records and controlled component revisions"
      />

      {canManage && onCreateCustomer && onCreatePart && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleAddCustomer} className="surface-card p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#222222] pb-4 border-b border-[#E5E7EB]">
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
            <h3 className="text-sm font-bold text-[#222222] pb-4 border-b border-[#E5E7EB]">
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
          <div className="surface-header text-xs font-bold uppercase tracking-wider text-[#222222] tabular-nums">
            OEM Customers ({customers.length})
          </div>
          <div ref={customersTableRef} className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-[#E5E7EB]">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState compact title="No Customers Found" />
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-4 px-6 font-mono font-bold text-[#D97706] whitespace-nowrap">
                        {c.code}
                      </td>
                      <td className="py-4 px-4 font-bold text-[#222222]">{c.name}</td>
                      <td className="py-4 px-4 text-[#606770]">{c.location}</td>
                      <td className="py-4 px-6 text-[#222222]">{c.contactPerson}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="surface-card overflow-hidden">
          <div className="surface-header text-xs font-bold uppercase tracking-wider text-[#222222] tabular-nums">
            Parts Master ({parts.length})
          </div>
          <div ref={partsMasterTableRef} className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-[#E5E7EB]">
                {parts.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState compact title="No Parts Found" />
                    </td>
                  </tr>
                ) : (
                  parts.map((pt) => (
                    <tr key={pt.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-4 px-6 font-mono font-bold text-[#222222] whitespace-nowrap">
                        <div>{pt.partNumber}</div>
                        {pt.drawingNumber && (
                          <div className="text-[11px] font-normal text-[#606770] mt-0.5">
                            Drg: {pt.drawingNumber}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-semibold text-[#222222]">{pt.partName}</div>
                        {(pt.materialGrade || pt.processType) && (
                          <div className="text-[11px] text-[#606770] mt-0.5">
                            {[pt.materialGrade, pt.processType].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-[#606770]">{pt.customer}</td>
                      <td className="py-4 px-6 font-mono text-[#D97706] whitespace-nowrap">
                        {pt.currentRevision}
                      </td>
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

/* ==========================================================================
   10. System Audit Logs
   ========================================================================== */

export function AuditLogsPage({ auditLogs }: { auditLogs: AuditLogItem[] }) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const auditTableRef = useRef<HTMLDivElement>(null);

  const actionTypes = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.action).filter(Boolean))).sort(),
    [auditLogs],
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (!q) return true;
      return (
        log.actorName.toLowerCase().includes(q) ||
        log.actorRole.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, search, actionFilter]);

  useJQueryDynamicAlignment(auditTableRef, AUDIT_TABLE_COLUMNS, [filteredLogs.length, actionFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Audit Logs"
        subtitle="Immutable chronological record of approvals, form updates, and account changes"
      />

      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#606770] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="search"
            aria-label="Search audit logs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor, PCRF / entity ID, or details..."
            className="field-input !pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select
            aria-label="Filter audit logs by action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-10 min-w-[190px] px-3 text-xs font-semibold border border-[#D1D5DB] rounded-lg bg-white text-[#222222]"
          >
            <option value="ALL">All Actions ({auditLogs.length})</option>
            {actionTypes.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </Select>

          {(search || actionFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActionFilter('ALL');
              }}
              className="btn-secondary h-10 text-xs whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div ref={auditTableRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-bold text-[#606770] uppercase tracking-wider">
                <th className="h-10 px-6 whitespace-nowrap">Timestamp</th>
                <th className="h-10 px-4">Actor</th>
                <th className="h-10 px-4">Entity</th>
                <th className="h-10 px-4">Action</th>
                <th className="h-10 px-6">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      icon={Activity}
                      title="No Audit Events Found"
                      description={
                        auditLogs.length === 0
                          ? 'System activity events will be recorded here.'
                          : 'No audit log entries match your current search or action filter.'
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8F9FA] transition-colors">
                    <td className="py-4 px-6 font-mono text-[#606770] whitespace-nowrap tabular-nums">
                      {log.timestamp && !Number.isNaN(new Date(log.timestamp).getTime())
                        ? new Date(log.timestamp).toLocaleString()
                        : log.timestamp || '—'}
                    </td>
                    <td className="py-4 px-4 font-semibold text-[#222222]">
                      <span>{log.actorName}</span>{' '}
                      <span className="text-[11px] font-normal text-[#606770]">
                        ({log.actorRole})
                      </span>
                    </td>
                    <td className="py-4 px-4 font-mono font-bold text-[#D97706] whitespace-nowrap">
                      {log.entityId}
                    </td>
                    <td className="py-4 px-4 font-mono font-semibold text-[#222222] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-4 px-6 text-[#606770]">{log.details}</td>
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
