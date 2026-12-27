import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowUpRight, CheckCircle2, Eye, RotateCcw, XCircle } from 'lucide-react';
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
import { PageHeader } from './ui/PageHeader';
import { EmptyState } from './ui/EmptyState';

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
      notifySuccess('Decision recorded.');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Center"
        subtitle={`${pendingItems.length} submitted change request(s) awaiting your decision`}
      />

      {pendingItems.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={CheckCircle2}
            title="No Pending Approvals"
            description="No submitted change requests currently require your approval or sign-off."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Pending Queue Table */}
          <div className="lg:col-span-7 surface-card overflow-hidden">
            <div className="surface-header flex items-center justify-between gap-4">
              <h3 className="text-[15px] font-bold text-[#222222]">
                Pending Decision Queue ({pendingItems.length})
              </h3>
            </div>
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#606770] uppercase tracking-wider">
                    <th className="h-10 px-5">PCRF No.</th>
                    <th className="h-10 px-4">Component / Customer</th>
                    <th className="h-10 px-4">Stage &amp; Gate</th>
                    <th className="h-10 px-4">Priority</th>
                    <th className="h-10 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {pendingItems.map((p) => {
                    const stageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage);
                    const isSelected = selected?.id === p.id;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedId(p.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#FFF7ED]' : 'hover:bg-[#F8F9FA]'
                        }`}
                      >
                        <td className="py-3.5 px-5 font-mono text-xs font-bold text-[#222222] whitespace-nowrap tabular-nums">
                          {p.pcrfNo}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#222222] text-xs">{p.form1.partName}</p>
                          <p className="text-xs text-[#606770] mt-0.5">{p.form1.customer}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <p className="font-semibold text-[#222222]">
                            {stageMeta?.stageNumber} · {stageMeta?.shortLabel || stageMeta?.label}
                          </p>
                          <p className="font-mono text-[11px] mt-0.5 text-[#606770]">
                            {stageMeta?.gateQuestion || stageMeta?.formCode || 'Decision Gate'}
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
                            className="btn-compact border border-[#D1D5DB] bg-white hover:border-[#171717] text-[#222222]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Open</span>
                          </button>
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
              const stageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === selected.currentStage);
              return (
                <div className="lg:col-span-5 surface-card p-6 space-y-5 lg:sticky lg:top-24">
                  <div className="border-b border-[#E5E7EB] pb-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#D97706]">
                        {selected.pcrfNo}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenPCRF(selected.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#222222] hover:text-[#D97706] cursor-pointer"
                      >
                        <span>Open Form</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <h3 className="text-base font-bold text-[#222222]">{selected.title}</h3>
                    <p className="text-xs font-semibold text-[#222222] pt-1">
                      {stageMeta?.stageNumber} · {gateCopy.gateTitle}
                    </p>
                    <p className="text-xs text-[#606770] leading-5">{gateCopy.gateDescription}</p>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#222222] mb-1">Reason for Change</p>
                      <p className="text-[#606770] leading-5">{selected.form1.reasonForChange}</p>
                    </div>

                    {/* Submitted Stage Data Summary (visible immediately in Approval Center) */}
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
                        <span className="font-bold text-[#222222]">
                          Submitted {stageMeta?.shortLabel || selected.currentStage} Details
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenPCRF(selected.id)}
                          className="text-[11px] font-semibold text-[#D97706] hover:underline cursor-pointer"
                        >
                          View / Edit Full Form
                        </button>
                      </div>

                      {selected.currentStage === 'PCRF' && (
                        <div className="space-y-1.5 text-[#374151]">
                          <p>
                            <span className="font-semibold">Part:</span> {selected.form1.partNo} —{' '}
                            {selected.form1.partName} ({selected.form1.changeType})
                          </p>
                          {(selected.form1.particularsRows || []).map((row) => (
                            <div
                              key={row.id}
                              className="p-2 rounded bg-white border border-[#E5E7EB] space-y-0.5"
                            >
                              <p className="font-semibold text-[#222222]">
                                {row.particulars === 'Any Other' && row.customParticular
                                  ? row.customParticular
                                  : row.particulars}
                              </p>
                              <p className="text-[11px] text-[#606770]">
                                Current: {row.currentStatus || '—'} → Required:{' '}
                                {row.changeRequired || '—'}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {selected.currentStage === 'FEASIBILITY' && (
                        <div className="space-y-2 text-[#374151]">
                          <div className="flex items-center justify-between gap-2">
                            <span>Conclusion:</span>
                            <span className="font-bold text-[#222222]">
                              {selected.form2.conclusion || 'PENDING'}
                            </span>
                          </div>
                          {selected.form2.requirements.length === 0 ? (
                            <p className="text-[#606770]">No requirement lines entered.</p>
                          ) : (
                            <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                              {selected.form2.requirements.map((req) => (
                                <div
                                  key={req.id}
                                  className="p-2 rounded bg-white border border-[#E5E7EB] flex items-start justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[10.5px] font-semibold text-[#606770]">
                                      {req.section}
                                    </p>
                                    <p className="text-[#222222] break-words">
                                      {req.description || '—'}
                                    </p>
                                  </div>
                                  <span
                                    className={`text-[11px] font-bold shrink-0 ${
                                      req.decision === 'Feasible'
                                        ? 'text-emerald-700'
                                        : req.decision === 'Not Feasible'
                                          ? 'text-red-600'
                                          : 'text-[#606770]'
                                    }`}
                                  >
                                    {req.decision}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          {selected.form2.additionalResourceRequirement && (
                            <p>
                              <span className="font-semibold">Additional Resource:</span>{' '}
                              {selected.form2.additionalResourceRequirement}
                            </p>
                          )}
                          {selected.form2.comments && (
                            <p>
                              <span className="font-semibold">CFT Comments:</span>{' '}
                              {selected.form2.comments}
                            </p>
                          )}
                          {(() => {
                            const signedMembers = (selected.form2.cftSignatures || []).filter(
                              (s) => s.signed && s.name,
                            );
                            return (
                              <div>
                                <span className="font-semibold block mb-1">
                                  CFT Members Approved ({signedMembers.length}/6):
                                </span>
                                {signedMembers.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {signedMembers.map((s) => (
                                      <span
                                        key={s.slot}
                                        className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium"
                                      >
                                        {s.slot}. {s.name}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-[#606770]">None recorded</span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {selected.currentStage === 'RISK_ANALYSIS' && (
                        <div className="space-y-2 text-[#374151]">
                          <div className="flex items-center justify-between gap-2">
                            <span>Overall Risk / Conclusion:</span>
                            <span className="font-bold text-[#222222]">
                              Level {selected.form3.overallRiskLevel} ({selected.form3.conclusion})
                            </span>
                          </div>
                          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                            {(selected.form3.riskRows || []).map((row) => (
                              <div
                                key={row.id}
                                className="p-2 rounded bg-white border border-[#E5E7EB] flex items-start justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-[10.5px] font-semibold text-[#606770]">
                                    {row.category}
                                  </p>
                                  <p className="text-[#222222]">{row.riskPoint}</p>
                                  {row.controlMethod && (
                                    <p className="text-[11px] text-[#606770]">
                                      Control: {row.controlMethod}
                                    </p>
                                  )}
                                </div>
                                <span className="font-bold text-[11px] shrink-0">
                                  {row.riskLevel || 'Pending'}
                                </span>
                              </div>
                            ))}
                          </div>
                          {(() => {
                            const signedMembers = (selected.form3.cftSignatures || []).filter(
                              (s) => s.signed && s.name,
                            );
                            return (
                              <p>
                                <span className="font-semibold">
                                  CFT Members ({signedMembers.length}/6):
                                </span>{' '}
                                {signedMembers.map((s) => s.name).join(', ') || 'Pending'}
                              </p>
                            );
                          })()}
                        </div>
                      )}

                      {(selected.currentStage === 'CHANGE_CHECKLIST' ||
                        selected.currentStage === 'CLOSEOUT_SOPS') && (
                        <div className="space-y-1.5 text-[#374151]">
                          <p>
                            <span className="font-semibold">Affected Items:</span>{' '}
                            {selected.form5.items.filter((i) => i.isAffected === 'Yes').length} item(s)
                            {selected.form5.actualImplementationDate
                              ? ` · Impl Date: ${selected.form5.actualImplementationDate}`
                              : ''}
                          </p>
                          {selected.form5.otherRemarks && (
                            <p>
                              <span className="font-semibold">Remarks:</span>{' '}
                              {selected.form5.otherRemarks}
                            </p>
                          )}
                          <p>
                            <span className="font-semibold">Core Team Signs:</span>{' '}
                            {selected.form5.signOffs
                              .filter((s) => s.name)
                              .map((s) => s.name)
                              .join(', ') || 'Pending'}
                          </p>
                        </div>
                      )}

                      {selected.currentStage === 'TIMING_PLAN' && (
                        <div className="space-y-1.5 text-[#374151]">
                          <p>
                            <span className="font-semibold">Project:</span>{' '}
                            {selected.form4.projectName || selected.form4.productName} ·{' '}
                            <span className="font-semibold">Go Next Phase:</span>{' '}
                            {selected.form4.goForNextPhase}
                          </p>
                          {selected.form4.remarks && (
                            <p>
                              <span className="font-semibold">Remarks:</span>{' '}
                              {selected.form4.remarks}
                            </p>
                          )}
                          <p>
                            <span className="font-semibold">CFT Members:</span>{' '}
                            {(selected.form4.cftMembers || []).filter(Boolean).join(', ') ||
                              'Pending'}
                          </p>
                        </div>
                      )}

                      {selected.currentStage === 'PTR' && (
                        <div className="space-y-1.5 text-[#374151]">
                          <p>
                            <span className="font-semibold">PTR 1:</span> Qty{' '}
                            {selected.form6.ptr1.quantityProduced || '—'} · Sample Status:{' '}
                            {selected.form6.ptr1.sampleStatus}
                          </p>
                          {selected.form6.cftComments && (
                            <p>
                              <span className="font-semibold">CFT Comments:</span>{' '}
                              {selected.form6.cftComments}
                            </p>
                          )}
                        </div>
                      )}

                      {selected.currentStage === 'PPAP' && (
                        <div className="space-y-1.5 text-[#374151]">
                          <p>
                            <span className="font-semibold">First Production Qty:</span>{' '}
                            {selected.form7.quantityProduced || '—'} ·{' '}
                            <span className="font-semibold">Submission Status:</span>{' '}
                            {selected.form7.submissionStatus}
                          </p>
                          <p>
                            <span className="font-semibold">Core Team Signs:</span>{' '}
                            {(selected.form7.coreTeamSignOffs || [])
                              .filter((s) => s.name)
                              .map((s) => s.name)
                              .join(', ') || 'Pending'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {selected.currentStage === 'CLOSURE' && (
                    <div className="p-3.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs text-[#9A3412] space-y-1">
                      <p className="font-bold text-[#222222]">
                        All Forms (1–7) Completed — Final Plant Head Sign-Off
                      </p>
                      <p className="leading-5">
                        Granting final approval records the Plant Head signature on Form 1 &amp;
                        Form 4 and closes this change request.
                      </p>
                    </div>
                  )}

                  {selected.currentStage === 'PCRF' && (
                    <div className="border border-[#E5E7EB] rounded-lg p-4 space-y-3 text-xs bg-[#F8F9FA]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#222222]">
                          Facility: {selected.form1.facilityScope}
                        </span>
                        <span className="font-semibold text-[#D97706]">
                          {selected.form1.changeType}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {getRequiredFacilityTracks(selected.form1.facilityScope).map((track) => {
                          const st = getFacilityApprovalStatus(selected.form1, track);
                          return (
                            <div
                              key={track}
                              className="p-2.5 rounded-md border border-[#E5E7EB] bg-white flex items-center justify-between gap-2"
                            >
                              <span className="font-semibold text-[#222222]">{track}</span>
                              <StatusText status={st} />
                            </div>
                          );
                        })}
                      </div>
                      {selectedApprovableTracks.length > 1 && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[11px] font-semibold text-[#606770]">
                            Approval Track
                          </span>
                          <div className="flex gap-2">
                            {selectedApprovableTracks.map((track) => (
                              <button
                                key={track}
                                type="button"
                                onClick={() => setSelectedTrack(track)}
                                className={`flex-1 h-9 px-3 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                                  (selectedTrack || selectedApprovableTracks[0]) === track
                                    ? 'bg-[#171717] text-white border-[#171717]'
                                    : 'bg-white text-[#222222] border-[#D1D5DB]'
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
                    <label htmlFor="ac-review-comments" className="field-label">
                      {selected.currentStage === 'PCRF'
                        ? `${selectedTrack || selectedApprovableTracks[0] || 'CFT'} Review Comments`
                        : 'Review Comments'}{' '}
                      <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                      id="ac-review-comments"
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
                        commentError ? '!border-[#DC2626] ring-2 ring-[#DC2626]/20' : ''
                      }`}
                    />
                    {commentError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-[#DC2626] flex items-center gap-1.5"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Review comments are required before submitting your decision.</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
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
                    {gateCopy.allowReturn && gateCopy.returnLabel && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('RETURN')}
                        className="btn-secondary"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>{gateCopy.returnLabel}</span>
                      </button>
                    )}
                    {gateCopy.allowReject && gateCopy.rejectLabel && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('REJECT')}
                        className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-[#DC2626] text-[#DC2626] text-[13px] font-semibold hover:bg-[#FEF2F2] cursor-pointer disabled:opacity-55 transition-colors whitespace-nowrap shrink-0"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>{gateCopy.rejectLabel}</span>
                      </button>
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
