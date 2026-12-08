import React, { useState } from 'react';
import { ArrowUpRight, Filter, Plus } from 'lucide-react';
import type { ChangeRequestRecord, CompanyRecord } from '../types/pcms';
import { StatusText } from './ui/StatusBadge';
import { AppTooltip } from './ui/Tooltip';
import { getEffectiveStagePhase, WORKFLOW_STAGE_ORDER } from '../utils/workflow';

interface PCRFListPageProps {
  pcrfs: ChangeRequestRecord[];
  companies?: CompanyRecord[];
  searchQuery: string;
  canCreatePCRF?: boolean;
  onOpenPCRF: (id: string) => void;
  onCreateNew: () => void;
}

export function PCRFListPage({
  pcrfs,
  companies = [],
  searchQuery,
  canCreatePCRF = true,
  onOpenPCRF,
  onCreateNew,
}: PCRFListPageProps) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [facilityFilter, setFacilityFilter] = useState<string>('ALL');
  const [companyFilter, setCompanyFilter] = useState<string>('ALL');

  const filtered = pcrfs.filter((p) => {
    const matchesSearch =
      !searchQuery.trim() ||
      p.pcrfNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.form1.partName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.form1.partNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.form1.customer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.companyName || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || p.overallStatus === statusFilter;
    const matchesFacility =
      facilityFilter === 'ALL' || p.form1.facilityScope.includes(facilityFilter);
    const matchesCompany = companyFilter === 'ALL' || p.companyId === companyFilter;
    return matchesSearch && matchesStatus && matchesFacility && matchesCompany;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">
          Change Requests
        </h2>
        {canCreatePCRF && (
          <button
            type="button"
            onClick={onCreateNew}
            className="btn-primary shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Change Request</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="surface-card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
            {['ALL', 'In Review', 'In Implementation', 'Returned', 'Closed', 'Rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#121417] text-white'
                    : 'text-[#5C6470] hover:text-[#111318] hover:bg-[#F4F5F7]'
                }`}
              >
                {st === 'ALL' ? 'All Requests' : st}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <AppTooltip content="Filters" side="top">
              <Filter className="w-4 h-4 text-[#5C6470] shrink-0" />
            </AppTooltip>
            {companies.length > 0 && (
              <select
                aria-label="Filter by company or plant unit"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="h-9 px-3 text-xs font-semibold text-[#111318] border border-[#D4D8E0] rounded-md bg-white hover:border-[#121417] focus:outline-none focus:border-[#F28C00] cursor-pointer"
              >
                <option value="ALL">All Companies / Units</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.unitName || c.name}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Filter by facility"
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              className="h-9 px-3 text-xs font-semibold text-[#111318] border border-[#D4D8E0] rounded-md bg-white hover:border-[#121417] focus:outline-none focus:border-[#F28C00] cursor-pointer"
            >
              <option value="ALL">All Facilities</option>
              <option value="Foundry">Foundry</option>
              <option value="Machine Shop">Machine Shop</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E6EE] text-[11px] font-semibold text-[#526075] uppercase tracking-wider">
                <th className="h-10 px-6">PCRF No.</th>
                <th className="h-10 px-4">Part &amp; Customer</th>
                <th className="h-10 px-4">Type / Facility</th>
                <th className="h-10 px-4">Department</th>
                <th className="h-10 px-4">Current Stage</th>
                <th className="h-10 px-4">Status</th>
                <th className="h-10 px-4">Due Date</th>
                <th className="h-10 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EE] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center text-xs text-[#526075]">
                    No Change Requests match your filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const stageObj = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                  const phase = getEffectiveStagePhase(p);
                  const isOpen = p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected';
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPCRF(p.id)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-6 font-mono text-xs font-bold text-[#0F172A] whitespace-nowrap">
                        <AppTooltip
                          content="Product Code / Sequence / Iteration"
                          side="right"
                        >
                          <span>{p.pcrfNo}</span>
                        </AppTooltip>
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#0F172A]">{p.form1.partName}</p>
                        <p className="text-xs text-[#526075] mt-0.5">
                          <span className="font-mono">{p.form1.partNo}</span> · {p.form1.customer}
                          {p.companyName ? ` · ${p.companyName}` : ''}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#0F172A]">
                        <span>{p.form1.changeType}</span>
                        <span className="text-[#526075]"> · {p.form1.facilityScope}</span>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#526075]">{p.form1.department}</td>
                      <td className="py-4 px-4">
                        <p className="text-xs font-semibold text-[#0F172A]">
                          {stageObj?.label || p.currentStage}
                        </p>
                        {isOpen && (
                          <p
                            className={`text-[11px] font-medium mt-0.5 ${
                              phase === 'FILLING' ? 'text-[#D97700]' : 'text-[#5C6470]'
                            }`}
                          >
                            {phase === 'FILLING' ? 'Filling Form' : 'Awaiting Approval'}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <StatusText status={p.overallStatus} />
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-[#5C6470] tabular-nums whitespace-nowrap">
                        {p.dueDate}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPCRF(p.id);
                          }}
                          className="btn-compact border border-[#D4D8E0] bg-white hover:border-[#F28C00] hover:text-[#D97700] text-[#111318]"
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
      </div>
    </div>
  );
}
