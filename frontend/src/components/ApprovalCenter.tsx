import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, RotateCcw, XCircle } from 'lucide-react';
import type { ChangeRequestRecord, UserAccount } from '../types/pcms';
import {
  canUserApproveFacilityTrack,
  getFacilityApprovalStatus,
  getPendingFacilityTracks,
  getRequiredFacilityTracks,
  getStageDecisionCopy,
  isRecordPendingApprovalForUser,
  resolveDefaultFacilityTrack,
  WORKFLOW_STAGE_ORDER,
} from '../utils/workflow';
import { notifyError, notifySuccess } from '../utils/notify';
import { StatusText } from './ui/StatusBadge';
import { AppTooltip } from './ui/Tooltip';

interface ApprovalCenterProps {
  user: UserAccount;
  pcrfs: ChangeRequestRecord[];
  onOpenPCRF: (id: string) => void;
  onDecision: (
    pcrfId: string,
    decision: 'APPROVE' | 'REJECT' | 'RETURN',
    comments: string,
    facilityTrack?: 'Foundry' | 'Machine Shop',
  ) => Promise<void>;
}

export function ApprovalCenter({
  user,
  pcrfs,
  onOpenPCRF,
  onDecision,
}: ApprovalCenterProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<'Foundry' | 'Machine Shop' | undefined>(
    undefined,
  );
  const [comments, setComments] = useState('');
  const [commentError, setCommentError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const commentRef = useRef<HTMLTextAreaElement>(null);

  // Strict turn-based filter: only show records whose active stage has been submitted (AWAITING_APPROVAL)
  const pendingItems = pcrfs.filter((p) => isRecordPendingApprovalForUser(user, p));

  const selected = pendingItems.find((p) => p.id === selectedId) || pendingItems[0] || null;
  const selectedApprovableTracks =
    selected && selected.currentStage === 'PCRF'
      ? getPendingFacilityTracks(selected.form1).filter((track) =>
          canUserApproveFacilityTrack(user, track),
        )
      : [];

  useEffect(() => {
    if (selected && selected.currentStage === 'PCRF') {
      const fallback =
        selectedApprovableTracks[0] ||
        resolveDefaultFacilityTrack(user, selected.form1) ||
        undefined;
      if (!selectedTrack || !selectedApprovableTracks.includes(selectedTrack)) {
        setSelectedTrack(fallback);
      }
    } else {
      setSelectedTrack(undefined);
    }
  }, [
    selected?.id,
    selected?.currentStage,
    selected?.form1.foundryApprovalStatus,
    selected?.form1.machineShopApprovalStatus,
  ]);

  async function handleAction(decision: 'APPROVE' | 'REJECT' | 'RETURN') {
    if (!selected) return;
    if (!comments.trim()) {
      setCommentError(true);
      commentRef.current?.focus();
      return;
    }
    setCommentError(false);
    const activeTrack =
      selected.currentStage === 'PCRF'
        ? selectedTrack ||
          selectedApprovableTracks[0] ||
          resolveDefaultFacilityTrack(user, selected.form1) ||
          undefined
        : undefined;
    setSubmitting(true);
    try {
      await onDecision(selected.id, decision, comments.trim(), activeTrack);
      setComments('');
      notifySuccess(
        activeTrack
          ? `${selected.pcrfNo}: ${activeTrack} CFT decision recorded on Form 1.`
          : `${selected.pcrfNo}: stage decision recorded.`,
      );
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to record approval decision.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="text-[28px] leading-[34px] font-bold text-[#111318] tracking-tight">
          Approval Center
        </h2>
        <span className="text-xs font-medium text-[#526075] tabular-nums">
          {pendingItems.length} pending review
        </span>
      </div>

      {pendingItems.length === 0 ? (
        <div className="surface-card p-12 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[#156F5C] mx-auto" />
          <p className="text-base font-bold text-[#0F172A]">No Pending Approvals</p>
          <p className="text-sm text-[#526075]">
            No submitted change requests currently require your approval.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Pending Queue Table */}
          <div className="lg:col-span-7 surface-card overflow-hidden">
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E6EE] text-[11px] font-semibold text-[#526075] uppercase tracking-wider">
                    <th className="h-10 px-5">PCRF No.</th>
                    <th className="h-10 px-4">Component / Customer</th>
                    <th className="h-10 px-4">Stage</th>
                    <th className="h-10 px-4">Priority</th>
                    <th className="h-10 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EE]">
                  {pendingItems.map((p) => {
                    const stageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                    const isSelected = selected?.id === p.id;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedId(p.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#FFF6EB]' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="py-3.5 px-5 font-mono text-xs font-bold text-[#111318] whitespace-nowrap">
                          {p.pcrfNo}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#0F172A] text-xs">{p.form1.partName}</p>
                          <p className="text-xs text-[#526075] mt-0.5">{p.form1.customer}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <p className="font-semibold text-[#0F172A]">
                            {stageMeta?.stageNumber} · {stageMeta?.label}
                          </p>
                          <p className="font-mono text-[11px] text-[#526075] mt-0.5">
                            {stageMeta?.formCode || 'Decision Gate'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusText status={p.priority} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <AppTooltip
                            content={`Open ${p.pcrfNo}`}
                            description="Inspect full forms before approving"
                            side="left"
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenPCRF(p.id);
                              }}
                              className="btn-secondary h-8 px-3 text-xs"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Open</span>
                            </button>
                          </AppTooltip>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Decision Panel */}
          {selected &&
            (() => {
              const gateCopy = getStageDecisionCopy(selected.currentStage);
              return (
                <div className="lg:col-span-5 surface-card p-6 space-y-5">
                  <div className="border-b border-[#E2E6EE] pb-4 space-y-1">
                    <p className="font-mono text-xs font-bold text-[#D97700]">{selected.pcrfNo}</p>
                    <h3 className="text-base font-bold text-[#111318]">{selected.title}</h3>
                    <p className="text-xs font-semibold text-[#111318] pt-1">{gateCopy.gateTitle}</p>
                    <p className="text-xs text-[#526075]">{gateCopy.gateDescription}</p>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#0F172A] mb-1">Reason for Change</p>
                      <p className="text-[#334155] leading-5">{selected.form1.reasonForChange}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#E2E6EE]">
                      <div>
                        <span className="text-[#526075] block">Feasibility</span>
                        <span className="font-semibold text-[#0F172A]">{selected.form2.conclusion}</span>
                      </div>
                      <div>
                        <span className="text-[#526075] block">Overall Risk</span>
                        <span className="font-semibold text-[#0F172A]">
                          Level {selected.form3.overallRiskLevel} ({selected.form3.conclusion})
                        </span>
                      </div>
                    </div>
                  </div>

                  {selected.currentStage === 'PCRF' && (
                    <div className="border border-[#E2E6EE] rounded-lg p-4 space-y-3 text-xs bg-[#F8FAFC]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">
                          Facility: {selected.form1.facilityScope}
                        </span>
                        <span className="font-semibold text-[#D97700]">
                          {selected.form1.changeType}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {getRequiredFacilityTracks(selected.form1.facilityScope).map((track) => {
                          const st = getFacilityApprovalStatus(selected.form1, track);
                          return (
                            <div
                              key={track}
                              className="p-2.5 rounded-md border border-[#E2E6EE] bg-white flex items-center justify-between gap-2"
                            >
                              <span className="font-semibold text-[#0F172A]">{track}</span>
                              <StatusText status={st} />
                            </div>
                          );
                        })}
                      </div>
                      {selectedApprovableTracks.length > 1 && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[11px] font-semibold text-[#526075]">
                            Approval Track
                          </span>
                          <div className="flex gap-2">
                            {selectedApprovableTracks.map((track) => (
                              <button
                                key={track}
                                type="button"
                                onClick={() => setSelectedTrack(track)}
                                className={`flex-1 h-8 px-3 rounded-md text-xs font-semibold border cursor-pointer ${
                                  (selectedTrack || selectedApprovableTracks[0]) === track
                                    ? 'bg-[#121417] text-white border-[#121417]'
                                    : 'bg-white text-[#111318] border-[#D4D8E0]'
                                }`}
                              >
                                {track}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="field-label">
                      {selected.currentStage === 'PCRF'
                        ? `${selectedTrack || selectedApprovableTracks[0] || 'CFT'} Review Comments`
                        : 'Review Comments'}{' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      ref={commentRef}
                      rows={3}
                      required
                      value={comments}
                      onChange={(e) => {
                        setComments(e.target.value);
                        if (commentError && e.target.value.trim()) setCommentError(false);
                      }}
                      placeholder="Enter mandatory review remarks before approving, returning, or rejecting..."
                      className={`field-textarea ${
                        commentError ? '!border-red-500 ring-2 ring-red-500/20' : ''
                      }`}
                    />
                    {commentError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-red-600 flex items-center gap-1.5"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Review comments are required before submitting your decision.</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <AppTooltip
                      content="Approve this stage"
                      description="Records your sign-off and advances the workflow"
                      side="top"
                    >
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('APPROVE')}
                        className="flex-1 btn-primary"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {selected.currentStage === 'PCRF' &&
                          (selectedTrack || selectedApprovableTracks[0])
                            ? `Approve ${selectedTrack || selectedApprovableTracks[0]} CFT`
                            : gateCopy.approveLabel}
                        </span>
                      </button>
                    </AppTooltip>
                    {gateCopy.allowReturn && gateCopy.returnLabel && (
                      <AppTooltip
                        content="Return for correction"
                        description="Sends this stage back to the initiator for updates"
                        side="top"
                      >
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleAction('RETURN')}
                          className="btn-secondary"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>{gateCopy.returnLabel}</span>
                        </button>
                      </AppTooltip>
                    )}
                    {gateCopy.allowReject && gateCopy.rejectLabel && (
                      <AppTooltip
                        content="Reject change request"
                        description="Closes the request as rejected with your comments"
                        side="top"
                      >
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleAction('REJECT')}
                          className="inline-flex items-center justify-center gap-2 h-[38px] px-4 rounded-md border border-[#B91C1C] text-[#B91C1C] text-[13px] font-semibold hover:bg-red-50 cursor-pointer disabled:opacity-55 transition-colors"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>{gateCopy.rejectLabel}</span>
                        </button>
                      </AppTooltip>
                    )}
                  </div>
                </div>
              );
            })()}
        </div>
      )}
    </div>
  );
}
