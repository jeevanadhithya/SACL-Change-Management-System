import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowUpRight, CheckCircle2, Eye, RotateCcw, XCircle } from 'lucide-react';
import type { ChangeRequestRecord, UserAccount } from '../types/pcms';
import {
  canUserApproveFacilityTrack,
  canUserReviewCftTrack,
  getEffectiveStagePhase,
  getFacilityApprovalStatus,
  getPendingCftReviewTracks,
  getPendingFacilityTracks,
  getRequiredFacilityTracks,
  getStageCftReviewProgress,
  getStageDecisionCopy,
  getTrackCftMemberApprovals,
  hasUserApprovedCftEntries,
  isRecordPendingApprovalForUser,
  isRecordPendingCftReviewForUser,
  resolveDefaultCftReviewTrack,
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
  onCftReview?: (
    pcrfId: string,
    decision: 'RECOMMEND' | 'RETURN',
    comments: string,
    facilityTrack?: 'Foundry' | 'Machine Shop',
  ) => Promise<void>;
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
  onCftReview,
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

  const pendingItems = pcrfs.filter(
    (p) =>
      isRecordPendingCftReviewForUser(user, p) ||
      isRecordPendingApprovalForUser(user, p),
  );
  const selected = pendingItems.find((p) => p.id === selectedId) || pendingItems[0] || null;
  const selectedIsCftReview = selected
    ? getEffectiveStagePhase(selected) === 'CFT_MEMBER_REVIEW'
    : false;
  const selectedApprovableTracks =
    selected && selected.currentStage === 'PCRF'
      ? selectedIsCftReview
        ? getPendingCftReviewTracks(selected.form1).filter(
            (track) =>
              canUserReviewCftTrack(user, track) &&
              (user.role === 'ADMIN' ||
                !hasUserApprovedCftEntries(user, getTrackCftMemberApprovals(selected.form1, track))),
          )
        : getPendingFacilityTracks(selected.form1).filter((track) =>
            canUserApproveFacilityTrack(user, track),
          )
      : [];
  const selectedCftProgress = selected
    ? getStageCftReviewProgress(
        selected,
        selected.currentStage === 'PCRF'
          ? selectedTrack || selectedApprovableTracks[0] || undefined
          : undefined,
      )
    : null;

  useEffect(() => {
    if (selected && selected.currentStage === 'PCRF') {
      const fallback = selectedIsCftReview
        ? selectedApprovableTracks[0] ||
          resolveDefaultCftReviewTrack(user, selected.form1) ||
          undefined
        : selectedApprovableTracks[0] ||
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
    selectedIsCftReview,
    selected?.form1.foundryApprovalStatus,
    selected?.form1.machineShopApprovalStatus,
    selected?.form1.foundryCftMemberStatus,
    selected?.form1.machineShopCftMemberStatus,
  ]);

  async function handleCftReviewAction(decision: 'RECOMMEND' | 'RETURN') {
    if (!selected || !onCftReview) return;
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
          resolveDefaultCftReviewTrack(user, selected.form1) ||
          undefined
        : undefined;
    setSubmitting(true);
    try {
      await onCftReview(selected.id, decision, comments.trim(), activeTrack);
      setComments('');
      notifySuccess(
        decision === 'RECOMMEND'
          ? 'CFT review authorised.'
          : 'Returned to initiator for revision.',
      );
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'CFT review failed.');
    } finally {
      setSubmitting(false);
    }
  }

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
                          <p
                            className={`font-mono text-[11px] mt-0.5 ${
                              getEffectiveStagePhase(p) === 'CFT_MEMBER_REVIEW'
                                ? 'text-[#D97706] font-semibold'
                                : 'text-[#606770]'
                            }`}
                          >
                            {getEffectiveStagePhase(p) === 'CFT_MEMBER_REVIEW'
                              ? (() => {
                                  const prog = getStageCftReviewProgress(p);
                                  return `CFT Review (${prog.count}/${prog.required})`;
                                })()
                              : stageMeta?.gateQuestion || stageMeta?.formCode || 'Decision Gate'}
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
                    <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#E5E7EB]">
                      <div>
                        <span className="text-[#606770] block">Feasibility</span>
                        <span className="font-semibold text-[#222222]">
                          {selected.form2.conclusion}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#606770] block">Overall Risk</span>
                        <span className="font-semibold text-[#222222]">
                          Level {selected.form3.overallRiskLevel} ({selected.form3.conclusion})
                        </span>
                      </div>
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
                          const trackProg = getStageCftReviewProgress(selected, track);
                          const st = selectedIsCftReview
                            ? trackProg.status
                            : getFacilityApprovalStatus(selected.form1, track);
                          return (
                            <div
                              key={track}
                              className="p-2.5 rounded-md border border-[#E5E7EB] bg-white flex items-center justify-between gap-2"
                            >
                              <span className="font-semibold text-[#222222]">{track}</span>
                              {selectedIsCftReview ? (
                                <span
                                  className={`text-[11px] font-semibold ${
                                    st === 'Recommended'
                                      ? 'text-[#16A34A]'
                                      : st === 'Returned'
                                        ? 'text-[#EA580C]'
                                        : trackProg.count > 0
                                          ? 'text-[#D97706]'
                                          : 'text-[#606770]'
                                  }`}
                                >
                                  {st === 'Recommended'
                                    ? '2/2 Authorised'
                                    : st === 'Returned'
                                      ? 'Returned'
                                      : `${trackProg.count}/${trackProg.required} Reviewed`}
                                </span>
                              ) : (
                                <StatusText status={st} />
                              )}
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

                  {selectedIsCftReview && selectedCftProgress && (
                    <div className="p-3 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs space-y-1">
                      <p className="font-bold text-[#222222]">
                        2-Member CFT Review ({selectedCftProgress.count}/{selectedCftProgress.required} Authorised)
                      </p>
                      <p className="text-[#606770]">
                        Open Printable Format via <strong className="text-[#222222]">Open Form</strong>, or authorise / return for revision below.
                      </p>
                      {selectedCftProgress.approvals.length > 0 && (
                        <ul className="pt-1 space-y-0.5 text-[11px] text-[#222222]">
                          {selectedCftProgress.approvals.map((entry, idx) => (
                            <li key={`${entry.reviewerId || entry.reviewerName}-${idx}`}>
                              <span className="font-semibold text-[#15803D]">
                                Review {idx + 1}/2: {entry.reviewerName}
                              </span>{' '}
                              <span className="font-mono text-[#606770]">({entry.reviewedAt})</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {selectedIsCftReview ? (
                      <>
                        <button
                          type="button"
                          disabled={submitting || !onCftReview}
                          onClick={() => handleCftReviewAction('RECOMMEND')}
                          className="flex-1 btn-primary"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {selectedCftProgress &&
                            selectedCftProgress.count + 1 >= selectedCftProgress.required
                              ? `Authorise & Forward (${selectedCftProgress.count + 1}/${selectedCftProgress.required})`
                              : `Authorise Review (${(selectedCftProgress?.count ?? 0) + 1}/${selectedCftProgress?.required ?? 2})`}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting || !onCftReview}
                          onClick={() => handleCftReviewAction('RETURN')}
                          className="btn-secondary"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>Return for Revision</span>
                        </button>
                      </>
                    ) : (
                      <>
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
                      </>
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
