import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, FileText, Plus, RotateCcw, Search, X } from 'lucide-react';
import type { ChangeRequestRecord, CompanyRecord, DepartmentRecord } from '../types/pcms';
import { StatusText } from './ui/StatusBadge';
import { Select } from './ui/Select';
import { PageHeader } from './ui/PageHeader';
import { EmptyState } from './ui/EmptyState';
import { getEffectiveStagePhase, WORKFLOW_STAGE_ORDER } from '../utils/workflow';

interface PCRFListPageProps {
  pcrfs: ChangeRequestRecord[];
  companies?: CompanyRecord[];
  departments?: DepartmentRecord[];
  searchQuery: string;
  presetFilter?: { stage?: string; department?: string; status?: string } | null;
  canCreatePCRF?: boolean;
  onOpenPCRF: (id: string) => void;
  onCreateNew: () => void;
}

type SortField = 'pcrfNo' | 'partName' | 'currentStage' | 'overallStatus' | 'dueDate';
type SortDir = 'asc' | 'desc';

export function PCRFListPage({
  pcrfs,
  departments = [],
  searchQuery,
  presetFilter,
  canCreatePCRF = true,
  onOpenPCRF,
  onCreateNew,
}: PCRFListPageProps) {
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [facilityFilter, setFacilityFilter] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [changeTypeFilter, setChangeTypeFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<SortField>('pcrfNo');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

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
  }, [presetFilter]);

  const departmentOptions = useMemo(() => {
    const names = new Set<string>();
    for (const d of departments) if (d.name) names.add(d.name);
    for (const p of pcrfs) if (p.form1.department) names.add(p.form1.department);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [departments, pcrfs]);

  const todayIso = new Date().toISOString().slice(0, 10);

  const hasActiveFilters =
    localSearch.trim() !== '' ||
    statusFilter !== 'ALL' ||
    facilityFilter !== 'ALL' ||
    stageFilter !== 'ALL' ||
    departmentFilter !== 'ALL' ||
    changeTypeFilter !== 'ALL' ||
    priorityFilter !== 'ALL';

  function resetFilters() {
    setLocalSearch('');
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
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-[#9CA3AF]" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#F28C00]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#F28C00]" />
    );
  }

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

      {/* Filter & Search Toolbar */}
      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Segmented Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
            {['ALL', 'In Review', 'In Implementation', 'Returned', 'Closed', 'Rejected'].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#171717] text-white'
                      : 'text-[#606770] hover:text-[#222222] hover:bg-[#F5F6F7]'
                  }`}
                >
                  {st === 'ALL' ? 'All Requests' : st}
                </button>
              ),
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="btn-compact border border-[#D1D5DB] bg-white hover:border-[#171717] text-[#222222]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        <div className="pt-3 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {/* Inline Search */}
          <div className="relative sm:col-span-2">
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

          <Select
            aria-label="Filter by stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="h-10 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
          >
            <option value="ALL">All Stages</option>
            {WORKFLOW_STAGE_ORDER.map((st) => (
              <option key={st.key} value={st.key}>
                {st.stageNumber} · {st.shortLabel}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by facility"
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="h-10 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
          >
            <option value="ALL">All Facilities</option>
            <option value="Foundry">Foundry</option>
            <option value="Machine Shop">Machine Shop</option>
          </Select>

          <Select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-10 px-3 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
          >
            <option value="ALL">All Departments</option>
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-2">
            <Select
              aria-label="Filter by change type"
              value={changeTypeFilter}
              onChange={(e) => setChangeTypeFilter(e.target.value)}
              className="h-10 px-2.5 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
            >
              <option value="ALL">All Types</option>
              <option value="Process">Process</option>
              <option value="Product">Product</option>
              <option value="Process & Product">Both</option>
            </Select>

            <Select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-10 px-2.5 text-xs font-semibold text-[#222222] border border-[#D1D5DB] rounded-lg bg-white"
            >
              <option value="ALL">All Priority</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Normal">Normal</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                <th className="h-11 px-6">
                  <button
                    type="button"
                    onClick={() => toggleSort('pcrfNo')}
                    className="inline-flex items-center gap-1.5 hover:text-[#222222] cursor-pointer uppercase"
                  >
                    <span>PCRF No.</span>
                    {renderSortIcon('pcrfNo')}
                  </button>
                </th>
                <th className="h-11 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('partName')}
                    className="inline-flex items-center gap-1.5 hover:text-[#222222] cursor-pointer uppercase"
                  >
                    <span>Part &amp; Customer</span>
                    {renderSortIcon('partName')}
                  </button>
                </th>
                <th className="h-11 px-4">Type / Facility</th>
                <th className="h-11 px-4">Department</th>
                <th className="h-11 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('currentStage')}
                    className="inline-flex items-center gap-1.5 hover:text-[#222222] cursor-pointer uppercase"
                  >
                    <span>Current Stage</span>
                    {renderSortIcon('currentStage')}
                  </button>
                </th>
                <th className="h-11 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('overallStatus')}
                    className="inline-flex items-center gap-1.5 hover:text-[#222222] cursor-pointer uppercase"
                  >
                    <span>Status</span>
                    {renderSortIcon('overallStatus')}
                  </button>
                </th>
                <th className="h-11 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('dueDate')}
                    className="inline-flex items-center gap-1.5 hover:text-[#222222] cursor-pointer uppercase"
                  >
                    <span>Due Date</span>
                    {renderSortIcon('dueDate')}
                  </button>
                </th>
                <th className="h-11 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-0">
                    <EmptyState
                      icon={FileText}
                      title="No matching change requests"
                      description="Adjust your search query or filters to view matching PCRF records."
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
                filteredAndSorted.map((p) => {
                  const stageObj = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                  const phase = getEffectiveStagePhase(p);
                  const isOpen = p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected';
                  const isOverdue = isOpen && Boolean(p.dueDate) && p.dueDate < todayIso;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPCRF(p.id)}
                      className="group ux-row-hover cursor-pointer"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-bold text-[#222222] whitespace-nowrap tabular-nums">
                        {p.pcrfNo}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#222222] group-hover:text-[#D97706] transition-colors">
                          {p.form1.partName}
                        </p>
                        <p className="text-xs text-[#606770] mt-0.5">
                          <span className="font-mono">{p.form1.partNo}</span> · {p.form1.customer}
                          {p.companyName ? ` · ${p.companyName}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#222222]">
                        <span>{p.form1.changeType}</span>
                        <span className="text-[#606770]"> · {p.form1.facilityScope}</span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#606770]">{p.form1.department}</td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-[#222222]">
                          {stageObj?.stageNumber ? `${stageObj.stageNumber} · ` : ''}
                          {stageObj?.label || p.currentStage}
                        </p>
                        {isOpen && (
                          <p
                            className={`text-[11px] font-medium mt-0.5 ${
                              phase === 'FILLING' ? 'text-[#D97706]' : 'text-[#606770]'
                            }`}
                          >
                            {phase === 'FILLING' ? 'Filling Form' : 'Awaiting Approval'}
                          </p>
                        )}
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
    </div>
  );
}
