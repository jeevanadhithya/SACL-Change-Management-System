import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { ChangeRequestRecord, CompanyRecord, DepartmentRecord } from '../types/pcms';
import { StatusText } from './ui/StatusBadge';
import { Select } from './ui/Select';
import { PageHeader } from './ui/PageHeader';
import { EmptyState } from './ui/EmptyState';
import { AppTooltip } from './ui/Tooltip';
import {
  getDashboardRecordPhaseLabel,
  getEffectiveStagePhase,
  partitionChangeRequestsActiveAndCompleted,
  WORKFLOW_STAGE_ORDER,
} from '../utils/workflow';
import {
  useJQueryDynamicAlignment,
  type ColumnAlignSpec,
} from '../utils/jqueryDynamicAlign';

interface PCRFListPageProps {
  pcrfs: ChangeRequestRecord[];
  companies?: CompanyRecord[];
  departments?: DepartmentRecord[];
  viewedPcrfIds?: string[];
  searchQuery: string;
  presetFilter?: { stage?: string; department?: string; status?: string } | null;
  canCreatePCRF?: boolean;
  onOpenPCRF: (id: string) => void;
  onCreateNew: () => void;
}

type SortField = 'pcrfNo' | 'partName' | 'currentStage' | 'overallStatus' | 'dueDate';
type SortDir = 'asc' | 'desc';

const PCRF_TABLE_COLUMNS: ColumnAlignSpec[] = [
  { key: 'pcrfNo', weight: 1.0, minPx: 164, maxPx: 194 },
  { key: 'partCustomer', weight: 2.8, minPx: 148 },
  { key: 'typeFacility', weight: 1.1, minPx: 108, maxPx: 162 },
  { key: 'department', weight: 1.0, minPx: 96, maxPx: 146 },
  { key: 'currentStage', weight: 1.4, minPx: 134, maxPx: 205 },
  { key: 'status', weight: 0.9, minPx: 114, maxPx: 146 },
  { key: 'dueDate', weight: 0.7, minPx: 94, maxPx: 118 },
  { key: 'action', weight: 0.45, minPx: 92, maxPx: 108 },
];

export function PCRFListPage({
  pcrfs,
  departments = [],
  viewedPcrfIds = [],
  searchQuery,
  presetFilter,
  canCreatePCRF = true,
  onOpenPCRF,
  onCreateNew,
}: PCRFListPageProps) {
  const tableWrapperRef = useRef<HTMLDivElement>(null);
  const completedTableWrapperRef = useRef<HTMLDivElement>(null);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [notViewedOnly, setNotViewedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [facilityFilter, setFacilityFilter] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [changeTypeFilter, setChangeTypeFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<SortField>('pcrfNo');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const viewedSet = useMemo(() => new Set(viewedPcrfIds), [viewedPcrfIds]);

  // Sync external search query
  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  // Apply dashboard drill-down presets when provided
  useEffect(() => {
    if (!presetFilter) return;
    setStatusFilter(presetFilter.status || 'ALL');
    setStageFilter(presetFilter.stage || 'ALL');
    setDepartmentFilter(presetFilter.department || 'ALL');
    setFacilityFilter('ALL');
    setChangeTypeFilter('ALL');
    setPriorityFilter('ALL');
    setNotViewedOnly(false);
  }, [presetFilter]);

  const departmentOptions = useMemo(() => {
    const names = new Set<string>();
    for (const d of departments) if (d.name) names.add(d.name);
    for (const p of pcrfs) if (p.form1.department) names.add(p.form1.department);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [departments, pcrfs]);

  const todayIso = new Date().toISOString().slice(0, 10);

  const activeSubFilterCount = [
    statusFilter !== 'ALL',
    facilityFilter !== 'ALL',
    stageFilter !== 'ALL',
    departmentFilter !== 'ALL',
    changeTypeFilter !== 'ALL',
    priorityFilter !== 'ALL',
  ].filter(Boolean).length;

  const hasActiveFilters = localSearch.trim() !== '' || notViewedOnly || activeSubFilterCount > 0;

  const notViewedCount = useMemo(
    () => pcrfs.filter((p) => !viewedSet.has(p.id)).length,
    [pcrfs, viewedSet],
  );

  function resetFilters() {
    setLocalSearch('');
    setNotViewedOnly(false);
    setStatusFilter('ALL');
    setFacilityFilter('ALL');
    setStageFilter('ALL');
    setDepartmentFilter('ALL');
    setChangeTypeFilter('ALL');
    setPriorityFilter('ALL');
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  }

  const filteredAndSorted = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    const list = pcrfs.filter((p) => {
      if (notViewedOnly && viewedSet.has(p.id)) return false;
      const matchesSearch =
        !q ||
        p.pcrfNo.toLowerCase().includes(q) ||
        p.form1.partName.toLowerCase().includes(q) ||
        p.form1.partNo.toLowerCase().includes(q) ||
        p.form1.customer.toLowerCase().includes(q) ||
        p.form1.department.toLowerCase().includes(q) ||
        (p.companyName || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || p.overallStatus === statusFilter;
      const matchesFacility =
        facilityFilter === 'ALL' || p.form1.facilityScope.includes(facilityFilter);
      const matchesStage = stageFilter === 'ALL' || p.currentStage === stageFilter;
      const matchesDept = departmentFilter === 'ALL' || p.form1.department === departmentFilter;
      const matchesType = changeTypeFilter === 'ALL' || p.form1.changeType === changeTypeFilter;
      const matchesPriority = priorityFilter === 'ALL' || p.priority === priorityFilter;
      return (
        matchesSearch &&
        matchesStatus &&
        matchesFacility &&
        matchesStage &&
        matchesDept &&
        matchesType &&
        matchesPriority
      );
    });

    const stageIdx = (key: string) => {
      const i = WORKFLOW_STAGE_ORDER.findIndex((s) => s.key === key);
      return i === -1 ? 999 : i;
    };

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'pcrfNo') cmp = a.pcrfNo.localeCompare(b.pcrfNo);
      else if (sortField === 'partName') cmp = a.form1.partName.localeCompare(b.form1.partName);
      else if (sortField === 'currentStage') cmp = stageIdx(a.currentStage) - stageIdx(b.currentStage);
      else if (sortField === 'overallStatus') cmp = a.overallStatus.localeCompare(b.overallStatus);
      else if (sortField === 'dueDate') cmp = (a.dueDate || '').localeCompare(b.dueDate || '');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [
    pcrfs,
    viewedSet,
    notViewedOnly,
    localSearch,
    statusFilter,
    facilityFilter,
    stageFilter,
    departmentFilter,
    changeTypeFilter,
    priorityFilter,
    sortField,
    sortDir,
  ]);

  function renderSortIcon(field: SortField) {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-[#9CA3AF] shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#F28C00] shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#F28C00] shrink-0" />
    );
  }

  const { active: activeRequests, completed: completedRequests } = useMemo(
    () => partitionChangeRequestsActiveAndCompleted(filteredAndSorted),
    [filteredAndSorted],
  );

  useJQueryDynamicAlignment(tableWrapperRef, PCRF_TABLE_COLUMNS, [
    activeRequests.length,
    sortField,
    sortDir,
  ]);

  useJQueryDynamicAlignment(completedTableWrapperRef, PCRF_TABLE_COLUMNS, [
    completedRequests.length,
    sortField,
    sortDir,
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Change Requests"
        subtitle="Manage and track manufacturing change requests across the workflow"
        actions={
          canCreatePCRF ? (
            <button type="button" onClick={onCreateNew} className="btn-primary">
              <Plus className="w-4 h-4" />
              <span>New Change Request</span>
            </button>
          ) : undefined
        }
      />

      {/* Minimal Toolbar: Search + Not Viewed + Filters Button */}
      <div className="surface-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#606770] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search PCRF no, part, customer..."
              aria-label="Filter change requests"
              className="w-full h-10 pl-9 pr-8 text-xs bg-[#F8F9FA] border border-[#D1D5DB] rounded-lg text-[#222222] placeholder:text-[#606770] focus:outline-none focus:bg-white focus:border-[#F28C00]"
            />
            {localSearch && (
              <button
                type="button"
                aria-label="Clear search filter"
                onClick={() => setLocalSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-[#606770] hover:text-[#222222] hover:bg-[#E5E7EB] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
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
              filtersOpen || activeSubFilterCount > 0
                ? 'bg-[#FFF7ED] text-[#D97706] border-[#F28C00]'
                : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeSubFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#F28C00] text-white text-[10px] font-mono tabular-nums">
                {activeSubFilterCount}
              </span>
            )}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-semibold text-[#606770] hover:text-[#222222] hover:bg-[#F5F6F7] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Collapsible Other Filters Panel */}
        {filtersOpen && (
          <div className="pt-3 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#606770] mb-1">
                Status
              </span>
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
              >
                <option value="ALL">All Requests</option>
                <option value="In Review">In Review</option>
                <option value="In Implementation">In Implementation</option>
                <option value="Returned">Returned</option>
                <option value="Closed">Closed</option>
                <option value="Rejected">Rejected</option>
              </Select>
            </div>

            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#606770] mb-1">
                Stage
              </span>
              <Select
                aria-label="Filter by stage"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="h-9 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
              >
                <option value="ALL">All Stages</option>
                {WORKFLOW_STAGE_ORDER.map((st) => (
                  <option key={st.key} value={st.key}>
                    {st.stageNumber} · {st.shortLabel}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#606770] mb-1">
                Facility
              </span>
              <Select
                aria-label="Filter by facility"
                value={facilityFilter}
                onChange={(e) => setFacilityFilter(e.target.value)}
                className="h-9 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
              >
                <option value="ALL">All Facilities</option>
                <option value="Foundry">Foundry</option>
                <option value="Machine Shop">Machine Shop</option>
              </Select>
            </div>

            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#606770] mb-1">
                Department
              </span>
              <Select
                aria-label="Filter by department"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="h-9 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
              >
                <option value="ALL">All Departments</option>
                {departmentOptions.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#606770] mb-1">
                Type
              </span>
              <Select
                aria-label="Filter by change type"
                value={changeTypeFilter}
                onChange={(e) => setChangeTypeFilter(e.target.value)}
                className="h-9 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
              >
                <option value="ALL">All Types</option>
                <option value="Process">Process</option>
                <option value="Product">Product</option>
                <option value="Design">Design</option>
              </Select>
            </div>

            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#606770] mb-1">
                Priority
              </span>
              <Select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-9 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
              >
                <option value="ALL">All Priority</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Normal">Normal</option>
              </Select>
            </div>
          </div>
        )}
      </div>

      {/* Active / In-Progress Change Requests Box */}
      <div className="surface-card overflow-hidden">
        <div className="surface-header flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="w-4 h-4 text-[#F28C00]" />
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#111113]">Active Change Requests</h3>
              <span className="text-xs font-mono font-semibold text-[#52525B] tabular-nums">
                ({activeRequests.length})
              </span>
            </div>
          </div>
        </div>
        <div ref={tableWrapperRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider whitespace-nowrap">
                <th className="h-11 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('pcrfNo')}
                    className="inline-flex items-center gap-2 hover:text-[#222222] cursor-pointer uppercase whitespace-nowrap max-w-full"
                  >
                    <span className="truncate">PCRF No.</span>
                    {renderSortIcon('pcrfNo')}
                  </button>
                </th>
                <th className="h-11 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('partName')}
                    className="inline-flex items-center gap-2 hover:text-[#222222] cursor-pointer uppercase whitespace-nowrap max-w-full"
                  >
                    <span className="truncate">Part &amp; Customer</span>
                    {renderSortIcon('partName')}
                  </button>
                </th>
                <th className="h-11 px-4 whitespace-nowrap truncate">Type / Facility</th>
                <th className="h-11 px-4 whitespace-nowrap truncate">Department</th>
                <th className="h-11 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('currentStage')}
                    className="inline-flex items-center gap-2 hover:text-[#222222] cursor-pointer uppercase whitespace-nowrap max-w-full"
                  >
                    <span className="truncate">Current Stage</span>
                    {renderSortIcon('currentStage')}
                  </button>
                </th>
                <th className="h-11 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('overallStatus')}
                    className="inline-flex items-center gap-2 hover:text-[#222222] cursor-pointer uppercase whitespace-nowrap max-w-full"
                  >
                    <span className="truncate">Status</span>
                    {renderSortIcon('overallStatus')}
                  </button>
                </th>
                <th className="h-11 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('dueDate')}
                    className="inline-flex items-center gap-2 hover:text-[#222222] cursor-pointer uppercase whitespace-nowrap max-w-full"
                  >
                    <span className="truncate">Due Date</span>
                    {renderSortIcon('dueDate')}
                  </button>
                </th>
                <th className="h-11 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {activeRequests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-0">
                    <EmptyState
                      compact
                      icon={FileText}
                      title={
                        hasActiveFilters
                          ? 'No matching active change requests'
                          : 'No active change requests'
                      }
                      description={
                        hasActiveFilters
                          ? 'Adjust your search query or filters to view matching PCRF records.'
                          : 'In-progress and under-review change requests appear here.'
                      }
                      action={
                        hasActiveFilters ? (
                          <button type="button" onClick={resetFilters} className="btn-secondary">
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset Filters</span>
                          </button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                activeRequests.map((p) => {
                  const stageObj = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                  const phase = getEffectiveStagePhase(p);
                  const isOpen = p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected';
                  const isOverdue = isOpen && Boolean(p.dueDate) && p.dueDate < todayIso;
                  const customerDisplay =
                    p.companyName &&
                    p.companyName.toLowerCase().includes(p.form1.customer.toLowerCase())
                      ? p.companyName
                      : p.companyName
                        ? `${p.form1.customer} · ${p.companyName}`
                        : p.form1.customer;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPCRF(p.id)}
                      className="group ux-row-hover cursor-pointer"
                    >
                      <td className="py-4 px-4 font-mono text-xs font-bold text-[#222222] whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-2 max-w-full">
                          {!viewedSet.has(p.id) && (
                            <span
                              title="Not Viewed"
                              className="w-2 h-2 rounded-full bg-[#F28C00] shrink-0"
                            />
                          )}
                          <span className="truncate">{p.pcrfNo}</span>
                        </span>
                      </td>
                      <td className="py-4 px-4 min-w-0">
                        <p
                          title={p.form1.partName}
                          className="font-semibold text-[#222222] group-hover:text-[#D97706] transition-colors truncate"
                        >
                          {p.form1.partName}
                        </p>
                        <p
                          title={`${p.form1.partNo} · ${customerDisplay}`}
                          className="text-xs text-[#606770] mt-0.5 truncate"
                        >
                          <span className="font-mono">{p.form1.partNo}</span> · {customerDisplay}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-xs min-w-0">
                        <p className="font-medium text-[#222222] leading-snug" title={p.form1.changeType}>
                          {p.form1.changeType}
                        </p>
                        <p className="text-[11px] text-[#606770] mt-0.5 truncate" title={p.form1.facilityScope}>
                          {p.form1.facilityScope}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#606770] min-w-0">
                        <span className="block leading-snug" title={p.form1.department}>
                          {p.form1.department}
                        </span>
                      </td>
                      <td className="py-4 px-4 min-w-0">
                        <p
                          title={`${stageObj?.stageNumber ? `${stageObj.stageNumber} · ` : ''}${stageObj?.label || p.currentStage}`}
                          className="text-xs font-semibold text-[#222222] truncate"
                        >
                          {stageObj?.stageNumber ? `${stageObj.stageNumber} · ` : ''}
                          {stageObj?.label || p.currentStage}
                        </p>
                        {isOpen && (
                          <p
                            className={`text-[11px] font-medium mt-0.5 truncate ${
                              p.currentStage === 'CLOSURE' || phase === 'FILLING'
                                ? 'text-[#D97706]'
                                : 'text-[#606770]'
                            }`}
                          >
                            {p.currentStage === 'CLOSURE'
                              ? 'Awaiting Plant Head Approval'
                              : phase === 'FILLING'
                                ? p.currentStage === 'PCRF'
                                  ? 'With Initiator (Revision)'
                                  : 'With CFT Team (Form Entry)'
                                : 'Awaiting CFT Leader Approval'}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <StatusText status={p.overallStatus} />
                      </td>
                      <td className="py-4 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className={isOverdue ? 'font-semibold text-[#DC2626]' : 'text-[#606770]'}>
                          {p.dueDate}
                        </span>
                        {isOverdue && (
                          <span className="block text-[11px] font-sans font-semibold text-[#DC2626]">
                            Overdue
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPCRF(p.id);
                          }}
                          className="btn-compact border border-[#D1D5DB] bg-white hover:border-[#F28C00] hover:text-[#D97706] text-[#222222]"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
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

      {/* Completed Change Requests Box */}
      <section aria-label="Completed Change Requests" className="surface-card overflow-hidden">
        <div className="surface-header flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#111113]">Completed Change Requests</h3>
              <span className="text-xs font-mono font-semibold text-[#52525B] tabular-nums">
                ({completedRequests.length})
              </span>
            </div>
          </div>
        </div>

        <div ref={completedTableWrapperRef} className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider whitespace-nowrap">
                <th className="h-11 px-4">PCRF No.</th>
                <th className="h-11 px-4">Part &amp; Customer</th>
                <th className="h-11 px-4 whitespace-nowrap truncate">Type / Facility</th>
                <th className="h-11 px-4 whitespace-nowrap truncate">Department</th>
                <th className="h-11 px-4 whitespace-nowrap">Completion Stage</th>
                <th className="h-11 px-4 whitespace-nowrap">Status</th>
                <th className="h-11 px-4 whitespace-nowrap">Due Date</th>
                <th className="h-11 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {completedRequests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-0">
                    <EmptyState
                      compact
                      icon={CheckCircle2}
                      title="No completed change requests"
                      description="Closed change requests appear here once Plant Head final closure is approved."
                    />
                  </td>
                </tr>
              ) : (
                completedRequests.map((p) => {
                  const stageObj = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                  const closureLabel = getDashboardRecordPhaseLabel(p);
                  const customerDisplay =
                    p.companyName &&
                    p.companyName.toLowerCase().includes(p.form1.customer.toLowerCase())
                      ? p.companyName
                      : p.companyName
                        ? `${p.form1.customer} · ${p.companyName}`
                        : p.form1.customer;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPCRF(p.id)}
                      className="group ux-row-hover cursor-pointer"
                    >
                      <td className="py-4 px-4 font-mono text-xs font-bold text-[#222222] whitespace-nowrap tabular-nums">
                        <span className="truncate block">{p.pcrfNo}</span>
                      </td>
                      <td className="py-4 px-4 min-w-0">
                        <p
                          title={p.form1.partName}
                          className="font-semibold text-[#222222] group-hover:text-[#16A34A] transition-colors truncate"
                        >
                          {p.form1.partName}
                        </p>
                        <p
                          title={`${p.form1.partNo} · ${customerDisplay}`}
                          className="text-xs text-[#606770] mt-0.5 truncate"
                        >
                          <span className="font-mono">{p.form1.partNo}</span> · {customerDisplay}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-xs min-w-0">
                        <p className="font-medium text-[#222222] leading-snug" title={p.form1.changeType}>
                          {p.form1.changeType}
                        </p>
                        <p className="text-[11px] text-[#606770] mt-0.5 truncate" title={p.form1.facilityScope}>
                          {p.form1.facilityScope}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#606770] min-w-0">
                        <span className="block leading-snug" title={p.form1.department}>
                          {p.form1.department}
                        </span>
                      </td>
                      <td className="py-4 px-4 min-w-0">
                        <p className="text-xs font-semibold text-[#222222] truncate">
                          {stageObj?.stageNumber ? `${stageObj.stageNumber} · ` : ''}
                          {stageObj?.label || p.currentStage}
                        </p>
                        <p className="text-[11px] font-medium text-[#16A34A] mt-0.5 truncate">
                          {closureLabel}
                        </p>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <StatusText status={p.overallStatus} />
                      </td>
                      <td className="py-4 px-4 font-mono text-xs tabular-nums text-[#606770] whitespace-nowrap">
                        {p.dueDate}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPCRF(p.id);
                          }}
                          className="btn-compact border border-[#D1D5DB] bg-white hover:border-[#16A34A] hover:text-[#16A34A] text-[#222222]"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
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
