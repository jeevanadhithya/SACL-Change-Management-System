import React from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type { ChangeRequestRecord, UserAccount } from '../types/pcms';
import {
  dedupeChangeRequests,
  isRecordPendingApprovalForUser,
  WORKFLOW_STAGE_ORDER,
} from '../utils/workflow';
import { StatusText } from './ui/StatusBadge';
import { PageHeader } from './ui/PageHeader';
import { EmptyState } from './ui/EmptyState';

interface ApprovalCenterProps {
  user: UserAccount;
  pcrfs: ChangeRequestRecord[];
  onOpenPCRF: (id: string) => void;
}

export function ApprovalCenter({
  user,
  pcrfs,
  onOpenPCRF,
}: ApprovalCenterProps) {
  const pendingItems = dedupeChangeRequests(
    pcrfs.filter((p) => isRecordPendingApprovalForUser(user, p)),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Approval Center"
        subtitle={`${pendingItems.length} pending ${pendingItems.length === 1 ? 'request' : 'requests'}`}
      />

      {pendingItems.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={CheckCircle2}
            title="No Pending Approvals"
            description="No change requests currently require your approval."
          />
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                  <th className="h-10 px-5">PCRF No.</th>
                  <th className="h-10 px-4">Request &amp; Part</th>
                  <th className="h-10 px-4">Stage</th>
                  <th className="h-10 px-4">Priority</th>
                  <th className="h-10 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {pendingItems.map((p) => {
                  const stageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPCRF(p.id)}
                      className="cursor-pointer transition-colors hover:bg-[#FFFBF5]"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="font-mono text-xs font-bold text-[#111113] tabular-nums">
                          {p.pcrfNo}
                        </p>
                        <p className="text-[11px] text-[#606770] mt-0.5">{p.createdBy}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111113] text-xs">{p.title}</p>
                        <p className="text-xs text-[#606770] mt-0.5">{p.form1.customer}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <p className="font-semibold text-[#111113]">
                          {stageMeta?.stageNumber} · {stageMeta?.shortLabel || stageMeta?.label}
                        </p>
                        <p className="font-mono text-[11px] mt-0.5 text-[#606770]">
                          {stageMeta?.formCode || 'Decision Gate'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={p.priority} />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPCRF(p.id);
                          }}
                          className="btn-dark h-8 px-3.5 text-xs whitespace-nowrap shrink-0"
                        >
                          <span>Review</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

