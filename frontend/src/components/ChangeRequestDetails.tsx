import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  ChangeRequestRecord,
  FormIdentifier,
  UserAccount,
} from '../types/pcms';
import type { PrintFormSelection } from './print/OfficialFormsPrintTemplates';
import {
  canUserApproveFacilityTrack,
  canUserApproveStage,
  canUserEditStageForm,
  canUserSubmitStageForApproval,
  computeChecklistProgress,
  computeOverallRisk,
  getEffectiveStagePhase,
  getFacilityApprovalStatus,
  getPendingFacilityTracks,
  getRequiredFacilityTracks,
  getStageApproverLabel,
  getStageDecisionCopy,
  resolveDefaultFacilityTrack,
  WORKFLOW_STAGE_ORDER,
} from '../utils/workflow';
import { notifyError, notifySuccess } from '../utils/notify';
import { StatusText } from './ui/StatusBadge';
import { AppTooltip } from './ui/Tooltip';
import { ProcessChangeRequisitionForm } from './forms/ProcessChangeRequisitionForm';
import { FeasibilityReportForChangeRequest } from './forms/FeasibilityReportForChangeRequest';
import { RiskAnalysisCheckSheet } from './forms/RiskAnalysisCheckSheet';
import { TimingPlan } from './forms/TimingPlan';
import { ChecklistForManagingAndTrackingChange } from './forms/ChecklistForManagingAndTrackingChange';
import { PtrInitiationForm } from './forms/PtrInitiationForm';
import { PpapInitiationFormCumProductionReport } from './forms/PpapInitiationFormCumProductionReport';

export type DetailsTabKey =
  | 'overview'
  | 'form1'
  | 'form2'
  | 'form3'
  | 'form4'
  | 'approval'
  | 'form5'
  | 'form6'
  | 'form7'
  | 'documents'
  | 'history';

interface ChangeRequestDetailsProps {
  record: ChangeRequestRecord;
  user: UserAccount;
  initialTab?: DetailsTabKey;
  onBack: () => void;
  onSaveForm: <K extends FormIdentifier>(
    pcrfId: string,
    formKey: K,
    data: ChangeRequestRecord[K],
  ) => Promise<void>;
  onSubmitStage?: (pcrfId: string, comments?: string) => Promise<void>;
  onDecision: (
    pcrfId: string,
    decision: 'APPROVE' | 'REJECT' | 'RETURN',
    comments: string,
    facilityTrack?: 'Foundry' | 'Machine Shop',
  ) => Promise<void>;
  onOpenPrintModal: (formKey: PrintFormSelection) => void;
}

const BASE_FORM_TABS: Array<{ key: DetailsTabKey; label: string; fullTitle: string }> = [
  { key: 'form1', label: '01 PCRF', fullTitle: 'Process Change Requisition Form (QF/07/MRO-15)' },
  { key: 'form5', label: '02 Tracking', fullTitle: 'Checklist for Managing & Tracking Change (QF/07/MRO-03)' },
  { key: 'form2', label: '03 Feasibility', fullTitle: 'Feasibility Report for Change Request (QF/07/MRO-02)' },
  { key: 'form3', label: '04 Risk', fullTitle: 'Risk Analysis Check Sheet (QF/07/MKT-14)' },
  { key: 'form4', label: '05 Timing', fullTitle: 'Timing Plan — APQP Phase I (QF/07/MKT-08)' },
  { key: 'form6', label: '06 PTR', fullTitle: 'PTR Initiation Form (QF/07/MRO-16)' },
  { key: 'form7', label: '07 PPAP', fullTitle: 'PPAP Initiation & Production Report (QF/07/MRO-05)' },
];

export function ChangeRequestDetails({
  record,
  user,
  initialTab = 'overview',
  onBack,
  onSaveForm,
  onSubmitStage,
  onDecision,
  onOpenPrintModal,
}: ChangeRequestDetailsProps) {
  const [activeTab, setActiveTab] = useState<DetailsTabKey>(initialTab);
  const [saving, setSaving] = useState(false);
  const [submittingStage, setSubmittingStage] = useState(false);
  const [decisionComments, setDecisionComments] = useState('');
  const [commentError, setCommentError] = useState(false);
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const decisionCommentRef = useRef<HTMLTextAreaElement>(null);

  const effectivePhase = getEffectiveStagePhase(record);
  const requiredTracks = getRequiredFacilityTracks(record.form1.facilityScope);
  const pendingTracks = getPendingFacilityTracks(record.form1);
  const approvableTracks = pendingTracks.filter((track) =>
    canUserApproveFacilityTrack(user, track),
  );
  const defaultTrack = resolveDefaultFacilityTrack(user, record.form1) || undefined;
  const [selectedFacilityTrack, setSelectedFacilityTrack] = useState<
    'Foundry' | 'Machine Shop' | undefined
  >(defaultTrack);

  useEffect(() => {
    if (record.currentStage === 'PCRF') {
      if (
        !selectedFacilityTrack ||
        !approvableTracks.includes(selectedFacilityTrack)
      ) {
        setSelectedFacilityTrack(approvableTracks[0] || defaultTrack);
      }
    }
  }, [
    record.id,
    record.currentStage,
    record.form1.foundryApprovalStatus,
    record.form1.machineShopApprovalStatus,
    defaultTrack,
  ]);

  const roleCanApproveStage = canUserApproveStage(user.role, record.currentStage);
  const canApproveCurrent =
    record.overallStatus !== 'Closed' &&
    record.overallStatus !== 'Rejected' &&
    effectivePhase === 'AWAITING_APPROVAL' &&
    roleCanApproveStage &&
    (record.currentStage !== 'PCRF' || approvableTracks.length > 0);

  const canSubmitStage =
    Boolean(onSubmitStage) &&
    canUserSubmitStageForApproval(
      { role: user.role, employeeId: user.employeeId, companyId: user.companyId },
      record,
    );

  const currentStageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === record.currentStage);
  const currentApproverLabel = getStageApproverLabel(
    record.currentStage,
    record.form1.facilityScope,
  );
  const decisionCopy = getStageDecisionCopy(record.currentStage);
  const riskStats = computeOverallRisk(record.form3.riskRows);
  const checklistStats = computeChecklistProgress(record.form5.items);

  const stageToTabMap: Record<string, DetailsTabKey> = {
    PCRF: 'form1',
    CHANGE_CHECKLIST: 'form5',
    FEASIBILITY: 'form2',
    RISK_ANALYSIS: 'form3',
    INTERNAL_APPROVAL: 'form1',
    TIMING_PLAN: 'form4',
    PTR: 'form6',
    PPAP: 'form7',
    CLOSEOUT_SOPS: 'form5',
    CLOSURE: 'approval',
  };

  const recommendedTab: DetailsTabKey = stageToTabMap[record.currentStage] || 'form1';
  const FORM_SEQUENCE: DetailsTabKey[] = [
    'form1',
    'form5',
    'form2',
    'form3',
    'form4',
    'form6',
    'form7',
  ];
  const currentFormIdx = FORM_SEQUENCE.indexOf(activeTab);

  const isActiveStageClosedOrRejected =
    record.overallStatus === 'Closed' || record.overallStatus === 'Rejected';
  const isUnderReview =
    !isActiveStageClosedOrRejected && effectivePhase === 'AWAITING_APPROVAL';

  // Position the Review & Approve tab directly adjacent to the form currently under review
  const orderedTabs: Array<{
    key: DetailsTabKey;
    label: string;
    fullTitle?: string;
    highlight?: boolean;
  }> = (() => {
    const approvalTab = {
      key: 'approval' as DetailsTabKey,
      label: isUnderReview ? 'Review & Approve' : 'Approval',
      highlight: isUnderReview && canApproveCurrent,
    };
    const result: Array<{
      key: DetailsTabKey;
      label: string;
      fullTitle?: string;
      highlight?: boolean;
    }> = [{ key: 'overview', label: 'Overview' }];
    let insertedApproval = false;
    for (const tab of BASE_FORM_TABS) {
      result.push(tab);
      if (recommendedTab === tab.key) {
        result.push(approvalTab);
        insertedApproval = true;
      }
    }
    if (!insertedApproval) {
      result.push(approvalTab);
    }
    result.push({ key: 'documents', label: 'Documents' });
    result.push({ key: 'history', label: 'History' });
    return result;
  })();

  const showInlineReviewPanel =
    isUnderReview &&
    recommendedTab !== 'approval' &&
    activeTab === recommendedTab;

  function isFormEditable(formKey: FormIdentifier): boolean {
    return canUserEditStageForm(
      { role: user.role, employeeId: user.employeeId, companyId: user.companyId },
      record,
      formKey,
    );
  }

  async function handleSave<K extends FormIdentifier>(key: K, val: ChangeRequestRecord[K]) {
    if (!isFormEditable(key)) {
      notifyError('This form is read-only in its current workflow phase.');
      return;
    }
    setSaving(true);
    try {
      await onSaveForm(record.id, key, val);
      notifySuccess('Form saved.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStageSubmit() {
    if (!onSubmitStage) return;
    if (
      record.currentStage === 'RISK_ANALYSIS' &&
      record.form3.riskRows.some((row) => !row.riskLevel)
    ) {
      setActiveTab('form3');
      notifyError(
        'Please select a Risk Level (High, Med, or Low) for every added risk point and save Form 3 before submitting.',
      );
      return;
    }
    setSubmittingStage(true);
    try {
      await onSubmitStage(record.id);
    } finally {
      setSubmittingStage(false);
    }
  }

  async function handleDecisionSubmit(decision: 'APPROVE' | 'REJECT' | 'RETURN') {
    if (!decisionComments.trim()) {
      setCommentError(true);
      decisionCommentRef.current?.focus();
      return;
    }
    setCommentError(false);
    setSubmittingDecision(true);
    const activeTrack =
      record.currentStage === 'PCRF'
        ? selectedFacilityTrack || approvableTracks[0] || defaultTrack
        : undefined;
    try {
      await onDecision(record.id, decision, decisionComments.trim(), activeTrack);
      setDecisionComments('');
      notifySuccess(
        activeTrack
          ? `${activeTrack} CFT decision recorded on Form 1.`
          : 'Stage decision recorded.',
      );
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Unable to submit decision.');
    } finally {
      setSubmittingDecision(false);
    }
  }

  function jumpToReviewPanel() {
    if (activeTab === recommendedTab && showInlineReviewPanel) {
      const el = document.getElementById('inline-review-approve-panel');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    setActiveTab('approval');
  }

  function renderReviewAndApprovePanel(panelId?: string) {
    return (
      <div id={panelId} className="surface-card p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E6EE] pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#0F172A]">{decisionCopy.gateTitle}</h3>
            <p className="text-xs text-[#526075]">{decisionCopy.gateDescription}</p>
          </div>
          <StatusText status={record.overallStatus} />
        </div>

        {/* Stage 1 Facility Routing Status */}
        {record.currentStage === 'PCRF' && (
          <div className="border border-[#E2E6EE] rounded-lg divide-y divide-[#E2E6EE]">
            <div className="px-4 py-3 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                <ShieldCheck className="w-4 h-4 text-[#F28C00]" />
                <span>Facility Scope: {record.form1.facilityScope}</span>
              </div>
              <span className="text-xs text-[#526075]">
                {requiredTracks.length === 2
                  ? 'Both Foundry and Machine Shop approvals required'
                  : `${requiredTracks[0]} CFT approval required`}
              </span>
            </div>
            <div
              className={`grid grid-cols-1 ${
                requiredTracks.length > 1 ? 'md:grid-cols-2 md:divide-x' : ''
              } divide-y md:divide-y-0 divide-[#E2E6EE] text-xs`}
            >
              {requiredTracks.map((track) => {
                const st = getFacilityApprovalStatus(record.form1, track);
                const signName =
                  track === 'Foundry'
                    ? record.form1.cftLeaderFoundrySign
                    : record.form1.cftLeaderMachineShopSign;
                const signDate =
                  track === 'Foundry'
                    ? record.form1.cftLeaderFoundryDate
                    : record.form1.cftLeaderMachineShopDate;
                const commentText =
                  track === 'Foundry'
                    ? record.form1.cftCommentsFoundry
                    : record.form1.cftCommentsMachineShop;
                return (
                  <div key={track} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111318]">{track} CFT</span>
                      <StatusText status={st} />
                    </div>
                    <p className="text-[11px] font-mono text-[#334155]">
                      {signName ? `${signName}${signDate ? ` · ${signDate}` : ''}` : 'Pending'}
                    </p>
                    {commentText && (
                      <p className="text-[11px] text-[#5C6470]">{commentText}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {effectivePhase === 'FILLING' && !isActiveStageClosedOrRejected ? (
          <div className="p-5 rounded-lg bg-[#F8FAFC] border border-[#E2E6EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              <p className="font-bold text-[#0F172A]">
                Awaiting Form Submission from Initiator
              </p>
              <p className="text-[#526075]">
                {currentStageMeta?.label} is currently open for form entry. Approval controls
                will become active once the form is submitted.
              </p>
            </div>
            {canSubmitStage && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab(recommendedTab)}
                  className="btn-secondary"
                >
                  Open Form
                </button>
                <button
                  type="button"
                  disabled={submittingStage}
                  onClick={handleStageSubmit}
                  className="btn-primary"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingStage ? 'Submitting...' : 'Submit for Approval'}</span>
                </button>
              </div>
            )}
          </div>
        ) : canApproveCurrent ? (
          <div className="space-y-4">
            {record.currentStage === 'PCRF' && approvableTracks.length > 0 && (
              <div className="space-y-2">
                <span className="field-label">Facility Approval Track</span>
                <div className="flex flex-wrap gap-2">
                  {approvableTracks.map((track) => (
                    <button
                      key={track}
                      type="button"
                      onClick={() => setSelectedFacilityTrack(track)}
                      className={`h-9 px-4 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                        (selectedFacilityTrack || approvableTracks[0]) === track
                          ? 'bg-[#121417] text-white border-[#121417]'
                          : 'bg-white text-[#111318] border-[#D4D8E0] hover:border-[#121417]'
                      }`}
                    >
                      {track} CFT
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="field-label">
                {record.currentStage === 'PCRF'
                  ? `${selectedFacilityTrack || approvableTracks[0] || 'CFT'} Review Comments`
                  : 'Review Comments'}{' '}
                <span className="text-red-600">*</span>
              </label>
              <textarea
                ref={decisionCommentRef}
                rows={3}
                required
                value={decisionComments}
                onChange={(e) => {
                  setDecisionComments(e.target.value);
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

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => handleDecisionSubmit('APPROVE')}
                className="btn-primary"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {record.currentStage === 'PCRF' && (selectedFacilityTrack || approvableTracks[0])
                    ? `Approve ${selectedFacilityTrack || approvableTracks[0]} CFT`
                    : decisionCopy.approveLabel}
                </span>
              </button>
              {decisionCopy.allowReturn && decisionCopy.returnLabel && (
                <button
                  type="button"
                  disabled={submittingDecision}
                  onClick={() => handleDecisionSubmit('RETURN')}
                  className="btn-secondary"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{decisionCopy.returnLabel}</span>
                </button>
              )}
              {decisionCopy.allowReject && decisionCopy.rejectLabel && (
                <button
                  type="button"
                  disabled={submittingDecision}
                  onClick={() => handleDecisionSubmit('REJECT')}
                  className="inline-flex items-center justify-center gap-2 h-[38px] px-4 rounded-md border border-[#B91C1C] text-[#B91C1C] hover:bg-red-50 text-[13px] font-semibold cursor-pointer disabled:opacity-55 transition-colors"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{decisionCopy.rejectLabel}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EE] text-xs text-[#526075]">
            {isActiveStageClosedOrRejected ? (
              <span>This change request is {record.overallStatus}.</span>
            ) : record.currentStage === 'PCRF' && roleCanApproveStage && approvableTracks.length === 0 ? (
              <span>
                Your facility track approval has been recorded. Awaiting {pendingTracks.join(', ')} CFT.
              </span>
            ) : (
              <span>
                Awaiting decision from <strong className="text-[#0F172A]">{currentApproverLabel}</strong>.
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Return Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#526075] hover:text-[#0F172A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Change Requests</span>
        </button>
      </div>

      {/* Executive Summary Header + Clean 10-Stage Progress Bar */}
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C6470]">
              <span className="font-mono font-bold text-[#111318]">{record.pcrfNo}</span>
              <span>·</span>
              <span className="font-medium text-[#111318]">{record.form1.customer}</span>
              <span>·</span>
              <span>{record.form1.department}</span>
              <span>·</span>
              <span className="font-semibold text-[#D97700]">{record.priority} Priority</span>
            </div>
            <h2 className="text-xl leading-7 font-bold text-[#0F172A] tracking-tight">
              {record.title}
            </h2>
            <p className="text-xs text-[#526075]">
              Component: <strong className="text-[#0F172A]">{record.form1.partName}</strong> (
              <span className="font-mono">{record.form1.partNo}</span>) · Scope:{' '}
              <strong className="text-[#0F172A]">
                {record.form1.changeType} · {record.form1.facilityScope}
              </strong>{' '}
              · Initiated by <strong className="text-[#0F172A]">{record.createdBy}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="lg:text-right">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#526075]">
                Current Stage
              </p>
              <p className="text-xs font-bold text-[#0F172A] mt-0.5">
                {currentStageMeta?.stageNumber} · {currentStageMeta?.label || record.currentStage}
              </p>
              <div className="flex items-center lg:justify-end gap-2 mt-0.5">
                <StatusText status={record.overallStatus} />
                {!isActiveStageClosedOrRejected && (
                  <span className="text-[11px] font-medium text-[#526075]">
                    · {effectivePhase === 'FILLING' ? 'With Initiator' : 'Awaiting Approval'}
                  </span>
                )}
              </div>
            </div>
            {record.overallStatus === 'Closed' ? (
              <button
                type="button"
                onClick={() => onOpenPrintModal('complete')}
                className="btn-primary"
              >
                <Printer className="w-4 h-4" />
                <span>Print Full Report</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenPrintModal('complete')}
                className="btn-secondary"
              >
                <Eye className="w-4 h-4" />
                <span>Print Preview</span>
              </button>
            )}
          </div>
        </div>

        {/* 10-Stage Horizontal Stepper */}
        <div className="pt-5 border-t border-[#E4E7EC]">
          <div className="grid grid-cols-2 sm:grid-cols-5 xl:grid-cols-10 gap-2">
            {WORKFLOW_STAGE_ORDER.map((meta, idx) => {
              const st = record.workflow.find((w) => w.key === meta.key) || {
                key: meta.key,
                label: meta.label,
                status: meta.key === record.currentStage ? 'IN_PROGRESS' : 'PENDING',
              };
              const isCompleted = st.status === 'COMPLETED';
              const isCurrent = meta.key === record.currentStage && !isActiveStageClosedOrRejected;
              const isRejected = st.status === 'REJECTED';
              const isReturned = st.status === 'RETURNED';
              const targetTab = stageToTabMap[meta.key] || 'overview';
              const stageStatusLabel = isCompleted
                ? 'Completed'
                : isCurrent
                  ? effectivePhase === 'FILLING'
                    ? 'Filling'
                    : 'In Review'
                  : isRejected
                    ? 'Rejected'
                    : isReturned
                      ? 'Returned'
                      : 'Pending';
              return (
                <AppTooltip
                  key={meta.key}
                  content={`Stage ${meta.stageNumber}: ${meta.label}`}
                  description={meta.formCode ? `${meta.formCode} · ${stageStatusLabel}` : stageStatusLabel}
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab(targetTab)}
                    className={`flex flex-col text-left group cursor-pointer rounded-lg p-2 transition-colors min-w-0 ${
                      isCurrent
                        ? 'bg-[#FFF6EB] border border-[#F28C00]/40'
                        : 'hover:bg-[#F8F9FB] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2 w-full">
                      <span
                        className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                          isCompleted
                            ? 'bg-emerald-600 text-white'
                            : isCurrent
                              ? 'bg-[#F28C00] text-white'
                              : isRejected
                                ? 'bg-red-600 text-white'
                                : isReturned
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-[#ECEEF2] text-[#5C6470]'
                        }`}
                      >
                        {meta.stageNumber}
                      </span>
                      {idx < WORKFLOW_STAGE_ORDER.length - 1 && (
                        <div
                          className={`h-[2px] flex-1 rounded-full ${
                            isCompleted ? 'bg-emerald-600' : 'bg-[#E5E7EB]'
                          }`}
                        />
                      )}
                    </div>
                    <p
                      className={`text-[11.5px] font-semibold leading-4 truncate ${
                        isCurrent
                          ? 'text-[#D97700]'
                          : isCompleted
                            ? 'text-[#111318]'
                            : 'text-[#5C6470]'
                      } group-hover:text-[#D97700]`}
                    >
                      {meta.shortLabel}
                    </p>
                    <p className="text-[10.5px] mt-0.5 font-medium text-[#6B7280]">
                      {stageStatusLabel}
                    </p>
                  </button>
                </AppTooltip>
              );
            })}
          </div>
        </div>
      </div>

      {/* Turn-Based Action Guidance Bar (Filling <-> Awaiting Approval) */}
      {!isActiveStageClosedOrRejected && (
        <div className="surface-card px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            {effectivePhase === 'FILLING' ? (
              <>
                <p className="font-bold text-[#111318]">
                  {canSubmitStage
                    ? `Action Required — Complete ${currentStageMeta?.label}`
                    : `In Progress — ${currentStageMeta?.label}`}
                </p>
                <p className="text-[#5C6470]">
                  {canSubmitStage
                    ? `Fill and save the ${currentStageMeta?.label} form, then submit it for ${currentApproverLabel} approval.`
                    : `Currently with the initiator for form entry. Approval will open once submitted.`}
                </p>
              </>
            ) : (
              <>
                <p className="font-bold text-[#111318]">
                  {canApproveCurrent
                    ? `Pending Your Approval — ${currentStageMeta?.label}`
                    : `Awaiting Approval — ${currentStageMeta?.label}`}
                </p>
                <p className="text-[#526075]">
                  {canApproveCurrent
                    ? record.currentStage === 'PCRF'
                      ? `Record ${approvableTracks.join(' / ')} CFT remarks and approval on Form 1.`
                      : `Review the submitted form and record your decision.`
                    : `Submitted to ${currentApproverLabel}. Control will return to the initiator once approved.`}
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {effectivePhase === 'FILLING' && activeTab !== recommendedTab && (
              <button
                type="button"
                onClick={() => setActiveTab(recommendedTab)}
                className="btn-dark"
              >
                {canSubmitStage ? `Fill ${currentStageMeta?.shortLabel}` : `View ${currentStageMeta?.shortLabel}`}
              </button>
            )}
            {effectivePhase === 'FILLING' && canSubmitStage && (
              <button
                type="button"
                disabled={submittingStage}
                onClick={handleStageSubmit}
                className="btn-primary"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingStage ? 'Submitting...' : 'Submit for Approval'}</span>
              </button>
            )}
            {effectivePhase === 'AWAITING_APPROVAL' && activeTab !== recommendedTab && recommendedTab !== 'approval' && (
              <button
                type="button"
                onClick={() => setActiveTab(recommendedTab)}
                className="btn-secondary"
              >
                Review Form
              </button>
            )}
            {canApproveCurrent && activeTab !== 'approval' && (
              <button
                type="button"
                onClick={jumpToReviewPanel}
                className="btn-primary"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Review &amp; Approve</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clean Tabs Strip (Review & Approve placed directly beside the form under review) */}
      <div className="surface-card p-1.5 overflow-hidden">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {orderedTabs.map((t) => {
            const isActive = activeTab === t.key;
            return (
              <AppTooltip
                key={t.key}
                content={t.fullTitle || t.label}
                side="bottom"
                disabled={!t.fullTitle}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? t.key === 'approval' && t.highlight
                        ? 'bg-[#F28C00] text-white'
                        : 'bg-[#121417] text-white'
                      : t.key === 'approval' && t.highlight
                        ? 'bg-[#FFF6EB] text-[#D97700] border border-[#F28C00]/40 hover:bg-[#F28C00] hover:text-white'
                        : 'text-[#5C6470] hover:text-[#111318] hover:bg-[#F4F5F7]'
                  }`}
                >
                  <span>{t.label}</span>
                </button>
              </AppTooltip>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 surface-card p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E6EE] pb-3">
              Change Management Forms
            </h3>
            <div className="divide-y divide-[#E2E6EE]">
              {(
                [
                  [
                    'form1',
                    '01 Process Change Requisition Form',
                    'QF/07/MRO-15',
                    `${record.form1.particularsRows.length} item(s)`,
                  ],
                  [
                    'form5',
                    '02 Change Tracking Sheet',
                    'QF/07/MRO-03',
                    `${checklistStats.affectedYes} change(s) added · ${checklistStats.completedAffected} completed`,
                  ],
                  [
                    'form2',
                    '03 Feasibility Report',
                    'QF/07/MRO-02',
                    record.form2.conclusion,
                  ],
                  [
                    'form3',
                    '04 Risk Analysis Check Sheet',
                    'QF/07/MKT-14',
                    `Risk Level ${record.form3.overallRiskLevel} · ${riskStats.evaluatedCount} risk point(s) added`,
                  ],
                  [
                    'form4',
                    '05 Timing Plan',
                    'QF/07/MKT-08',
                    `Go Next Phase: ${record.form4.goForNextPhase}`,
                  ],
                  [
                    'form6',
                    '06 PTR Initiation Form',
                    'QF/07/MRO-16',
                    `PTR1: ${record.form6.ptr1.sampleStatus} · PTR2: ${record.form6.ptr2.sampleStatus}`,
                  ],
                  [
                    'form7',
                    '07 PPAP Initiation Report',
                    'QF/07/MRO-05',
                    `Submission: ${record.form7.submissionStatus}`,
                  ],
                ] as const
              ).map(([fKey, label, code, summary]) => {
                const editable = isFormEditable(fKey);
                return (
                  <div key={fKey} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[#0F172A]">{label}</p>
                      <p className="text-xs text-[#526075]">
                        <span className="font-mono">{code}</span> · {summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab(fKey)}
                      className={editable ? 'btn-dark h-8 px-3 text-xs' : 'btn-secondary h-8 px-3 text-xs'}
                    >
                      {editable ? 'Open Form' : 'View'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6">
            {/* Stage 1 Facility Approvals */}
            <div className="surface-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E6EE] pb-3">
                <h3 className="text-sm font-bold text-[#0F172A]">Facility CFT Approvals</h3>
                <span className="text-xs font-semibold text-[#D97700]">
                  {record.form1.facilityScope}
                </span>
              </div>
              <div className="divide-y divide-[#E2E6EE] text-xs">
                {requiredTracks.map((track) => {
                  const status = getFacilityApprovalStatus(record.form1, track);
                  const signName =
                    track === 'Foundry'
                      ? record.form1.cftLeaderFoundrySign
                      : record.form1.cftLeaderMachineShopSign;
                  const signDate =
                    track === 'Foundry'
                      ? record.form1.cftLeaderFoundryDate
                      : record.form1.cftLeaderMachineShopDate;
                  const cftComment =
                    track === 'Foundry'
                      ? record.form1.cftCommentsFoundry
                      : record.form1.cftCommentsMachineShop;
                  return (
                    <div key={track} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">{track} CFT</span>
                        <StatusText status={status} />
                      </div>
                      {signName && (
                        <p className="text-[11px] font-mono text-[#334155]">
                          {signName}
                          {signDate ? ` · ${signDate}` : ''}
                        </p>
                      )}
                      {cftComment ? (
                        <p className="text-[11px] text-[#526075] leading-4">{cftComment}</p>
                      ) : (
                        <p className="text-[11px] text-[#94A3B8]">Pending review remarks</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="surface-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E6EE] pb-3">
                Requisition Summary
              </h3>
              <p className="text-sm text-[#334155] leading-6">{record.form1.reasonForChange}</p>
              <dl className="space-y-2.5 pt-3 border-t border-[#E2E6EE] text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#526075]">Change Type</dt>
                  <dd className="font-semibold text-[#0F172A]">{record.form1.changeType}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#526075]">SOP Reflection</dt>
                  <dd className="font-semibold text-[#0F172A]">
                    {record.form1.changeReflectionInSOP
                      ? record.form1.sopDocumentRef || 'Updated'
                      : 'Pending'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#526075]">Target Due Date</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[#0F172A]">
                    {record.dueDate}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#526075]">Last Updated</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[#0F172A]">
                    {record.updatedAt}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'form1' && (
        <ProcessChangeRequisitionForm
          data={record.form1}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form1')}
          onSave={(val) => handleSave('form1', val)}
          onPrintOfficial={() => onOpenPrintModal('form1')}
        />
      )}

      {activeTab === 'form2' && (
        <FeasibilityReportForChangeRequest
          data={record.form2}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form2')}
          onSave={(val) => handleSave('form2', val)}
          onPrintOfficial={() => onOpenPrintModal('form2')}
        />
      )}

      {activeTab === 'form3' && (
        <RiskAnalysisCheckSheet
          data={record.form3}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form3')}
          onSave={(val) => handleSave('form3', val)}
          onPrintOfficial={() => onOpenPrintModal('form3')}
        />
      )}

      {activeTab === 'form4' && (
        <TimingPlan
          data={record.form4}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form4')}
          onSave={(val) => handleSave('form4', val)}
          onPrintOfficial={() => onOpenPrintModal('form4')}
        />
      )}

      {activeTab === 'form5' && (
        <ChecklistForManagingAndTrackingChange
          data={record.form5}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form5')}
          onSave={(val) => handleSave('form5', val)}
          onPrintOfficial={() => onOpenPrintModal('form5')}
        />
      )}

      {activeTab === 'form6' && (
        <PtrInitiationForm
          data={record.form6}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form6')}
          onSave={(val) => handleSave('form6', val)}
          onPrintOfficial={() => onOpenPrintModal('form6')}
        />
      )}

      {activeTab === 'form7' && (
        <PpapInitiationFormCumProductionReport
          data={record.form7}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form7')}
          onSave={(val) => handleSave('form7', val)}
          onPrintOfficial={() => onOpenPrintModal('form7')}
        />
      )}

      {/* Active Stage Submit Bar + Sequential Form Navigation */}
      {currentFormIdx !== -1 && (
        <div className="surface-card px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            disabled={currentFormIdx === 0}
            onClick={() => setActiveTab(FORM_SEQUENCE[currentFormIdx - 1])}
            className="btn-secondary disabled:pointer-events-none"
          >
            Previous Form
          </button>

          <span className="text-xs font-medium text-[#526075] tabular-nums">
            Form {currentFormIdx + 1} of {FORM_SEQUENCE.length}
          </span>

          <div className="flex items-center gap-2">
            {effectivePhase === 'FILLING' &&
              activeTab === recommendedTab &&
              canSubmitStage && (
                <button
                  type="button"
                  disabled={submittingStage}
                  onClick={handleStageSubmit}
                  className="btn-primary"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {submittingStage
                      ? 'Submitting...'
                      : `Submit ${currentStageMeta?.shortLabel} for Approval`}
                  </span>
                </button>
              )}
            <button
              type="button"
              onClick={() =>
                setActiveTab(
                  currentFormIdx < FORM_SEQUENCE.length - 1
                    ? FORM_SEQUENCE[currentFormIdx + 1]
                    : 'approval',
                )
              }
              className="btn-dark"
            >
              {currentFormIdx < FORM_SEQUENCE.length - 1 ? 'Next Form' : 'Approval Gate'}
            </button>
          </div>
        </div>
      )}

      {/* Inline Review & Approve Panel directly beneath the active form currently under review */}
      {showInlineReviewPanel && renderReviewAndApprovePanel('inline-review-approve-panel')}

      {activeTab === 'approval' && renderReviewAndApprovePanel()}

      {activeTab === 'documents' && (
        <div className="surface-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E6EE] pb-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Change Process Report &amp; Forms
              </h3>
              <p className="text-xs text-[#526075]">
                {record.overallStatus === 'Closed'
                  ? 'All stages are complete. Print the complete Change Process Report.'
                  : 'Complete report printing unlocks upon Final Closure. Preview format verification is available below.'}
              </p>
            </div>
            {record.overallStatus === 'Closed' ? (
              <button
                type="button"
                onClick={() => onOpenPrintModal('complete')}
                className="btn-primary shrink-0"
              >
                <Printer className="w-4 h-4" />
                <span>Print Full Report</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenPrintModal('complete')}
                className="btn-secondary shrink-0"
              >
                <Eye className="w-4 h-4" />
                <span>Print Preview</span>
              </button>
            )}
          </div>
          <div className="divide-y divide-[#E2E6EE]">
            {(
              [
                ['form1', 'QF/07/MRO-15', '01 Process Change Requisition Form'],
                ['form5', 'QF/07/MRO-03', '02 Change Tracking Sheet'],
                ['form2', 'QF/07/MRO-02', '03 Feasibility Report'],
                ['form3', 'QF/07/MKT-14', '04 Risk Analysis Check Sheet'],
                ['form4', 'QF/07/MKT-08', '05 Timing Plan'],
                ['form6', 'QF/07/MRO-16', '06 PTR Initiation Form'],
                ['form7', 'QF/07/MRO-05', '07 PPAP Initiation Report'],
              ] as const
            ).map(([fKey, code, title]) => (
              <div key={fKey} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-semibold text-[#D97700] shrink-0">
                    {code}
                  </span>
                  <span className="text-sm font-semibold text-[#111318] truncate">{title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab(fKey)}
                  className="btn-secondary h-8 px-3 text-xs shrink-0"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Open</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="surface-card p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#111318] border-b border-[#E4E7EC] pb-3">
            Activity Log
          </h3>
          <div className="divide-y divide-[#E4E7EC]">
            {record.activityHistory.map((entry) => (
              <div key={entry.id} className="py-3.5 flex items-start gap-3 text-xs">
                <Clock className="w-4 h-4 text-[#F28C00] shrink-0 mt-0.5" />
                <div className="flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A]">{entry.action}</span>
                    <span className="font-mono tabular-nums text-[#526075]">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[#526075]">
                    {entry.actorName} ({entry.actorRole}) · {entry.stage}
                  </p>
                  {entry.comments && <p className="text-[#334155] pt-0.5">{entry.comments}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
