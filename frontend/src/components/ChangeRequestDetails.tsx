import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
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
import { OfficialFormRenderer, type PrintFormSelection } from './print/OfficialFormsPrintTemplates';
import {
  canUserApproveFacilityTrack,
  canUserApproveStage,
  canUserEditStageForm,
  canUserReviewCftTrack,
  canUserSubmitStageForApproval,
  computeChecklistProgress,
  computeOverallRisk,
  getDivisionCftMembersLabel,
  getEffectiveStagePhase,
  getFacilityApprovalStatus,
  getPendingCftReviewTracks,
  getPendingFacilityTracks,
  getRequiredFacilityTracks,
  getStageApproverLabel,
  getStageCftReviewProgress,
  getStageDecisionCopy,
  getTrackCftMemberApprovals,
  hasUserApprovedCftEntries,
  REQUIRED_CFT_MEMBER_APPROVALS,
  resolveDefaultCftReviewTrack,
  resolveDefaultFacilityTrack,
  WORKFLOW_STAGE_ORDER,
} from '../utils/workflow';
import { notifyError, notifySuccess } from '../utils/notify';
import { downloadOfficialFormDocument } from '../utils/downloadOfficialForm';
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
  onOpenPrintModal: (formKey: PrintFormSelection) => void;
}

const BASE_FORM_TABS: Array<{ key: DetailsTabKey; label: string; fullTitle: string }> = [
  { key: 'form1', label: '01 Initiation', fullTitle: 'Process Change Requisition Form (QF/07/MRO-15)' },
  { key: 'form2', label: '02 Feasibility', fullTitle: 'Feasibility Report for Change Request (QF/07/MRO-02)' },
  { key: 'form3', label: '03 Risk', fullTitle: 'Risk Analysis Check Sheet (QF/07/MKT-14)' },
  { key: 'form5', label: '04 Tracking', fullTitle: 'Checklist for Managing & Tracking Change (QF/07/MRO-03)' },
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
  onCftReview,
  onDecision,
  onOpenPrintModal,
}: ChangeRequestDetailsProps) {
  const [activeTab, setActiveTab] = useState<DetailsTabKey>(initialTab);
  const [formViewMode, setFormViewMode] = useState<'entry' | 'print'>('entry');
  const [formDrafts, setFormDrafts] = useState<Partial<Pick<ChangeRequestRecord, FormIdentifier>>>({});
  useEffect(() => {
    setFormDrafts({});
  }, [record.id]);
  const recordWithDrafts = useMemo(
    () => ({ ...record, ...formDrafts }),
    [record, formDrafts],
  );
  const [saving, setSaving] = useState(false);
  const [submittingStage, setSubmittingStage] = useState(false);
  const [decisionComments, setDecisionComments] = useState('');
  const [commentError, setCommentError] = useState(false);
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<PrintFormSelection | null>(null);
  const decisionCommentRef = useRef<HTMLTextAreaElement>(null);
  const prevStageKeyRef = useRef<string>(record.currentStage);

  async function handleDownloadForm(formKey: PrintFormSelection) {
    if (downloadingKey) return;
    setDownloadingKey(formKey);
    try {
      await downloadOfficialFormDocument({ record, formKey });
      notifySuccess(
        formKey === 'complete'
          ? 'Complete Change Process Report downloaded.'
          : 'Official form downloaded with dynamic alignment.',
      );
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingKey(null);
    }
  }

  const effectivePhase = getEffectiveStagePhase(record);
  const requiredTracks = getRequiredFacilityTracks(record.form1.facilityScope);
  const pendingTracks = getPendingFacilityTracks(record.form1);
  const approvableTracks = pendingTracks.filter((track) =>
    canUserApproveFacilityTrack(user, track),
  );
  const pendingCftTracks = getPendingCftReviewTracks(record.form1);
  const reviewableCftTracks = pendingCftTracks.filter((track) =>
    canUserReviewCftTrack(user, track),
  );
  const defaultTrack = resolveDefaultFacilityTrack(user, record.form1) || undefined;
  const defaultCftTrack = resolveDefaultCftReviewTrack(user, record.form1) || undefined;
  const [selectedFacilityTrack, setSelectedFacilityTrack] = useState<
    'Foundry' | 'Machine Shop' | undefined
  >(defaultTrack);
  const [selectedCftTrack, setSelectedCftTrack] = useState<
    'Foundry' | 'Machine Shop' | undefined
  >(defaultCftTrack);

  useEffect(() => {
    if (record.currentStage === 'PCRF') {
      if (
        !selectedFacilityTrack ||
        !approvableTracks.includes(selectedFacilityTrack)
      ) {
        setSelectedFacilityTrack(approvableTracks[0] || defaultTrack);
      }
      if (!selectedCftTrack || !reviewableCftTracks.includes(selectedCftTrack)) {
        setSelectedCftTrack(reviewableCftTracks[0] || defaultCftTrack);
      }
    }
  }, [
    record.id,
    record.currentStage,
    record.form1.foundryApprovalStatus,
    record.form1.machineShopApprovalStatus,
    record.form1.foundryCftMemberStatus,
    record.form1.machineShopCftMemberStatus,
    record.form1.foundryCftMemberApprovals?.length,
    record.form1.machineShopCftMemberApprovals?.length,
    defaultTrack,
    defaultCftTrack,
  ]);

  const roleCanApproveStage = canUserApproveStage(user.role, record.currentStage);
  const isActiveStageClosedOrRejected =
    record.overallStatus === 'Closed' || record.overallStatus === 'Rejected';
  const isCftMemberReviewPhase =
    !isActiveStageClosedOrRejected && effectivePhase === 'CFT_MEMBER_REVIEW';
  const isUnderReview =
    !isActiveStageClosedOrRejected && effectivePhase === 'AWAITING_APPROVAL';

  const activeCftTrack =
    record.currentStage === 'PCRF'
      ? selectedCftTrack || reviewableCftTracks[0] || defaultCftTrack
      : undefined;
  const activeCftProgress = getStageCftReviewProgress(record, activeCftTrack);
  const userAlreadyReviewedCft =
    user.role === 'CFT' &&
    isCftMemberReviewPhase &&
    hasUserApprovedCftEntries(user, activeCftProgress.approvals);

  const canCftReviewCurrent =
    Boolean(onCftReview) &&
    isCftMemberReviewPhase &&
    !userAlreadyReviewedCft &&
    (user.role === 'ADMIN' || user.role === 'CFT') &&
    (record.currentStage === 'PCRF'
      ? reviewableCftTracks.some(
          (track) =>
            user.role === 'ADMIN' ||
            !hasUserApprovedCftEntries(user, getTrackCftMemberApprovals(record.form1, track)),
        )
      : user.role === 'ADMIN' ||
        requiredTracks.some((track) => canUserReviewCftTrack(user, track)));

  const canApproveCurrent =
    !isActiveStageClosedOrRejected &&
    effectivePhase === 'AWAITING_APPROVAL' &&
    roleCanApproveStage &&
    (record.currentStage !== 'PCRF' || approvableTracks.length > 0);

  const canSubmitStage =
    Boolean(onSubmitStage) &&
    canUserSubmitStageForApproval(
      { role: user.role, employeeId: user.employeeId, name: user.name, companyId: user.companyId },
      record,
    );

  const currentStageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === record.currentStage);
  const currentApproverLabel = getStageApproverLabel(
    record.currentStage,
    record.form1.facilityScope,
  );
  const currentCftMembersLabel = getDivisionCftMembersLabel(record.form1.facilityScope);
  const decisionCopy = getStageDecisionCopy(record.currentStage);
  const riskStats = computeOverallRisk(record.form3?.riskRows || []);
  const checklistStats = computeChecklistProgress(record.form5?.items || []);

  const stageToTabMap: Record<string, DetailsTabKey> = {
    PCRF: 'form1',
    FEASIBILITY: 'form2',
    RISK_ANALYSIS: 'form3',
    CHANGE_CHECKLIST: 'form5',
    TIMING_PLAN: 'form4',
    PTR: 'form6',
    PPAP: 'form7',
    CLOSEOUT_SOPS: 'form5',
    CLOSURE: 'approval',
  };

  const formToStageMap: Record<FormIdentifier, string> = {
    form1: 'PCRF',
    form2: 'FEASIBILITY',
    form3: 'RISK_ANALYSIS',
    form5: 'CHANGE_CHECKLIST',
    form4: 'TIMING_PLAN',
    form6: 'PTR',
    form7: 'PPAP',
  };

  const isStageVisible = (stageKey: string) => {
    if (stageKey === record.currentStage) return true;
    const step = (record.workflow || []).find((w) => w.key === stageKey);
    return Boolean(step && step.status !== 'PENDING');
  };

  const isFormVisible = (formKey: FormIdentifier) => {
    if (formKey === 'form5') {
      return isStageVisible('CHANGE_CHECKLIST') || isStageVisible('CLOSEOUT_SOPS');
    }
    return isStageVisible(formToStageMap[formKey]);
  };

  const getStageDisplayMeta = (stageKey: string) => {
    const step = (record.workflow || []).find((w) => w.key === stageKey);
    const isCurrent = stageKey === record.currentStage && !isActiveStageClosedOrRejected;

    if (step?.status === 'COMPLETED') {
      return {
        statusText: 'Approved',
        textColor: 'text-[#15803D]',
        pillClass: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
        dotClass: 'bg-[#16A34A] text-white',
        isCompleted: true,
        isCurrent: false,
        isRejected: false,
        isReturned: false,
      };
    }

    if (step?.status === 'REJECTED' || (record.overallStatus === 'Rejected' && stageKey === record.currentStage)) {
      return {
        statusText: 'Rejected',
        textColor: 'text-[#B91C1C]',
        pillClass: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
        dotClass: 'bg-[#DC2626] text-white',
        isCompleted: false,
        isCurrent: false,
        isRejected: true,
        isReturned: false,
      };
    }

    if (
      step?.status === 'RETURNED' ||
      (isCurrent && record.overallStatus === 'Returned' && effectivePhase === 'FILLING')
    ) {
      return {
        statusText: 'Returned',
        textColor: 'text-[#C2410C]',
        pillClass: 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]',
        dotClass: 'bg-[#EA580C] text-white',
        isCompleted: false,
        isCurrent,
        isRejected: false,
        isReturned: true,
      };
    }

    if (isCurrent) {
      if (effectivePhase === 'FILLING') {
        return {
          statusText: 'Currently Processing',
          textColor: 'text-[#1D4ED8]',
          pillClass: 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
          dotClass: 'bg-[#2563EB] text-white',
          isCompleted: false,
          isCurrent: true,
          isRejected: false,
          isReturned: false,
        };
      }
      if (effectivePhase === 'CFT_MEMBER_REVIEW') {
        const progressText =
          record.currentStage === 'PCRF'
            ? `${activeCftProgress.count}/${activeCftProgress.required}`
            : `${activeCftProgress.count}/${activeCftProgress.required}`;
        return {
          statusText: `CFT Review (${progressText})`,
          textColor: 'text-[#B45309]',
          pillClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
          dotClass: 'bg-[#D97706] text-white',
          isCompleted: false,
          isCurrent: true,
          isRejected: false,
          isReturned: false,
        };
      }
      return {
        statusText: stageKey === 'CLOSURE' ? 'For Plant Head' : 'For Approval',
        textColor: 'text-[#B45309]',
        pillClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
        dotClass: 'bg-[#D97706] text-white',
        isCompleted: false,
        isCurrent: true,
        isRejected: false,
        isReturned: false,
      };
    }

    if (step?.status === 'IN_PROGRESS') {
      return {
        statusText: 'Currently Processing',
        textColor: 'text-[#1D4ED8]',
        pillClass: 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
        dotClass: 'bg-[#2563EB] text-white',
        isCompleted: false,
        isCurrent: false,
        isRejected: false,
        isReturned: false,
      };
    }

    return {
      statusText: 'Pending',
      textColor: 'text-[#64748B]',
      pillClass: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
      dotClass: 'bg-[#E2E8F0] text-[#475569]',
      isCompleted: false,
      isCurrent: false,
      isRejected: false,
      isReturned: false,
    };
  };

  const recommendedTab: DetailsTabKey = stageToTabMap[record.currentStage] || 'form1';
  const FORM_SEQUENCE: DetailsTabKey[] = (
    ['form1', 'form2', 'form3', 'form5', 'form4', 'form6', 'form7'] as FormIdentifier[]
  ).filter((fk) => isFormVisible(fk));
  const currentFormIdx = FORM_SEQUENCE.indexOf(activeTab);

  // Open directly on the active form when filling or reviewing a stage
  useEffect(() => {
    if (
      recommendedTab !== 'approval' &&
      ((effectivePhase === 'FILLING' && canSubmitStage) ||
        (isUnderReview && roleCanApproveStage))
    ) {
      setActiveTab(recommendedTab);
    } else {
      setActiveTab('overview');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record.id]);

  // Auto-focus the next stage's form when approval advances the workflow to FILLING
  useEffect(() => {
    if (prevStageKeyRef.current !== record.currentStage) {
      prevStageKeyRef.current = record.currentStage;
      if (effectivePhase === 'FILLING' && canSubmitStage && recommendedTab !== 'approval') {
        setActiveTab(recommendedTab);
      }
    }
  }, [record.currentStage, effectivePhase, canSubmitStage, recommendedTab]);

  // Default to Printable Format when CFT Leader / approving authority reviews a submitted form
  useEffect(() => {
    const isFormTab = /^form[1-7]$/.test(activeTab);
    if (!isFormTab) {
      setFormViewMode('entry');
      return;
    }
    const editable = canUserEditStageForm(
      { role: user.role, employeeId: user.employeeId, name: user.name, companyId: user.companyId },
      record,
      activeTab as FormIdentifier,
    );
    if (!editable && isUnderReview && roleCanApproveStage && activeTab === recommendedTab) {
      setFormViewMode('print');
    } else {
      setFormViewMode('entry');
    }
  }, [record.id, record.currentStage, effectivePhase, activeTab, user.role, roleCanApproveStage, isUnderReview, recommendedTab]);

  // Show only initiated/active/completed/rejected form tabs and place Review & Approve adjacent to active form
  const orderedTabs: Array<{
    key: DetailsTabKey;
    label: string;
    fullTitle?: string;
    highlight?: boolean;
  }> = (() => {
    const visibleFormTabs = BASE_FORM_TABS.filter((tab) =>
      isFormVisible(tab.key as FormIdentifier),
    );
    const approvalTab = {
      key: 'approval' as DetailsTabKey,
      label: isCftMemberReviewPhase
        ? 'CFT Member Review'
        : isUnderReview
          ? 'Review & Approve'
          : 'Approval',
      highlight:
        (isCftMemberReviewPhase && canCftReviewCurrent) ||
        (isUnderReview && canApproveCurrent),
    };
    const result: Array<{
      key: DetailsTabKey;
      label: string;
      fullTitle?: string;
      highlight?: boolean;
    }> = [{ key: 'overview', label: 'Overview' }];
    let insertedApproval = false;
    for (const tab of visibleFormTabs) {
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
    (isUnderReview || isCftMemberReviewPhase) &&
    recommendedTab !== 'approval' &&
    activeTab === recommendedTab;

  function isFormEditable(formKey: FormIdentifier): boolean {
    return canUserEditStageForm(
      { role: user.role, employeeId: user.employeeId, name: user.name, companyId: user.companyId },
      record,
      formKey,
    );
  }

  async function handleSave<K extends FormIdentifier>(key: K, val: ChangeRequestRecord[K]) {
    if (!isFormEditable(key)) {
      notifyError('Form is read-only.');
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

  async function handleSilentSave<K extends FormIdentifier>(key: K, val: ChangeRequestRecord[K]) {
    if (!isFormEditable(key)) return;
    await onSaveForm(record.id, key, val);
  }

  async function handleStageSubmit() {
    if (!onSubmitStage) return;
    if (
      record.currentStage === 'RISK_ANALYSIS' &&
      record.form3.riskRows.some((row) => !row.riskLevel)
    ) {
      setActiveTab('form3');
      notifyError('Select Risk Level for all rows.');
      return;
    }
    setSubmittingStage(true);
    try {
      await onSubmitStage(record.id);
    } finally {
      setSubmittingStage(false);
    }
  }

  async function handleCftReviewSubmit(decision: 'RECOMMEND' | 'RETURN') {
    if (!onCftReview) return;
    if (!decisionComments.trim()) {
      setCommentError(true);
      decisionCommentRef.current?.focus();
      return;
    }
    setCommentError(false);
    setSubmittingDecision(true);
    const activeTrack =
      record.currentStage === 'PCRF'
        ? selectedCftTrack || reviewableCftTracks[0] || defaultCftTrack
        : undefined;
    try {
      await onCftReview(record.id, decision, decisionComments.trim(), activeTrack);
      setDecisionComments('');
      notifySuccess(
        decision === 'RECOMMEND'
          ? 'Recommended and forwarded to CFT Leader for approval.'
          : 'Returned to initiator for revision.',
      );
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'CFT review failed.');
    } finally {
      setSubmittingDecision(false);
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
      notifySuccess('Decision recorded.');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Decision failed.');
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#222222]">{decisionCopy.gateTitle}</h3>
            <p className="text-xs text-[#606770]">{decisionCopy.gateDescription}</p>
          </div>
          <StatusText status={record.overallStatus} />
        </div>

        {/* Stage 1 Facility Routing Status */}
        {record.currentStage === 'PCRF' && (
          <div className="border border-[#E5E7EB] rounded-lg divide-y divide-[#E5E7EB]">
            <div className="px-4 py-3 bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#222222]">
                <ShieldCheck className="w-4 h-4 text-[#F28C00]" />
                <span>Facility Scope: {record.form1.facilityScope}</span>
              </div>
              <span className="text-xs text-[#606770]">
                {requiredTracks.length === 2
                  ? 'Both Foundry and Machine Shop approvals required'
                  : `${requiredTracks[0]} CFT approval required`}
              </span>
            </div>
            <div
              className={`grid grid-cols-1 ${
                requiredTracks.length > 1 ? 'md:grid-cols-2 md:divide-x' : ''
              } divide-y md:divide-y-0 divide-[#E5E7EB] text-xs`}
            >
              {requiredTracks.map((track) => {
                const trackProgress = getStageCftReviewProgress(record, track);
                const memberStatus = trackProgress.status;
                const memberSign =
                  track === 'Foundry'
                    ? record.form1.foundryCftMemberSign
                    : record.form1.machineShopCftMemberSign;
                const memberComment =
                  track === 'Foundry'
                    ? record.form1.foundryCftMemberComments
                    : record.form1.machineShopCftMemberComments;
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
                  <div key={track} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#222222]">{track} CFT Leader</span>
                      <StatusText status={st} />
                    </div>
                    <p className="text-[11px] font-mono text-[#606770]">
                      {signName ? `${signName}${signDate ? ` · ${signDate}` : ''}` : 'Pending'}
                    </p>
                    {commentText && (
                      <p className="text-[11.5px] text-[#606770]">{commentText}</p>
                    )}
                    <div className="pt-2 border-t border-dashed border-[#E5E7EB] space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#606770]">
                          {track} CFT Reviewers ({trackProgress.count}/{trackProgress.required})
                        </span>
                        <span
                          className={`font-semibold ${
                            memberStatus === 'Recommended'
                              ? 'text-[#16A34A]'
                              : memberStatus === 'Returned'
                                ? 'text-[#EA580C]'
                                : trackProgress.count > 0
                                  ? 'text-[#D97706]'
                                  : 'text-[#606770]'
                          }`}
                        >
                          {memberStatus === 'Recommended'
                            ? 'Authorised (2/2)'
                            : memberStatus === 'Returned'
                              ? 'Returned'
                              : `${trackProgress.count}/2 Reviewed`}
                        </span>
                      </div>
                      {trackProgress.approvals.length > 0 ? (
                        <ul className="space-y-0.5 text-[11px] text-[#606770]">
                          {trackProgress.approvals.map((entry, idx) => (
                            <li key={`${entry.reviewerId || entry.reviewerName}-${idx}`}>
                              <span className="font-semibold text-[#222222]">
                                {idx + 1}. {entry.reviewerName}
                              </span>{' '}
                              <span className="font-mono">({entry.reviewedAt})</span>
                              {entry.comments ? ` — ${entry.comments}` : ''}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <>
                          {memberSign && (
                            <p className="text-[11px] font-mono text-[#606770]">{memberSign}</p>
                          )}
                          {memberComment && (
                            <p className="text-[11px] text-[#606770]">{memberComment}</p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {effectivePhase === 'FILLING' && !isActiveStageClosedOrRejected ? (
          <div className="p-5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              <p className="font-bold text-[#222222]">
                Awaiting Form Submission from Initiator
              </p>
              <p className="text-[#606770]">
                {currentStageMeta?.label} is currently open for form entry. Once submitted, it
                routes to {currentCftMembersLabel} for review before leader approval.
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
                  <span>{submittingStage ? 'Submitting...' : 'Submit to CFT Members'}</span>
                </button>
              </div>
            )}
          </div>
        ) : isCftMemberReviewPhase ? (
          canCftReviewCurrent ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[#222222]">
                    2-Member CFT Technical Review ({activeCftProgress.count}/{activeCftProgress.required} Authorised) — {currentCftMembersLabel}
                  </p>
                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-white border border-[#FED7AA] font-mono text-[11px] font-bold text-[#C2410C]">
                    {activeCftProgress.count}/{activeCftProgress.required} Reviewers
                  </span>
                </div>
                <p className="text-[#606770]">
                  Two distinct division CFT Reviewers must authorise this form before it advances in Printable Format to{' '}
                  <strong className="text-[#222222]">{currentApproverLabel}</strong>. If corrections are needed, return it with remarks to the initiator (CFT Reviewers cannot reject requests).
                </p>
                {activeCftProgress.approvals.length > 0 && (
                  <div className="pt-1.5 border-t border-[#FED7AA]/70 space-y-1">
                    {activeCftProgress.approvals.map((entry, idx) => (
                      <p key={`${entry.reviewerId || entry.reviewerName}-${idx}`} className="text-[11.5px] text-[#222222]">
                        <span className="font-semibold text-[#15803D]">
                          Review {idx + 1}/2: {entry.reviewerName}
                        </span>{' '}
                        <span className="font-mono text-[#606770]">({entry.reviewedAt})</span>
                        {entry.comments ? ` — "${entry.comments}"` : ''}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {record.currentStage === 'PCRF' && reviewableCftTracks.length > 0 && (
                <div className="space-y-2">
                  <span className="field-label">Division CFT Review Track</span>
                  <div className="flex flex-wrap gap-2">
                    {reviewableCftTracks.map((track) => (
                      <button
                        key={track}
                        type="button"
                        onClick={() => setSelectedCftTrack(track)}
                        className={`h-9 px-4 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          (selectedCftTrack || reviewableCftTracks[0]) === track
                            ? 'bg-[#171717] text-white border-[#171717]'
                            : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717]'
                        }`}
                      >
                        {track} CFT Reviewers
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="field-label">
                  CFT Reviewer Remarks <span className="text-[#DC2626]">*</span>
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
                  placeholder="Enter technical verification remarks, or describe exact corrections required if returning to initiator..."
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
                    <span>Review comments are required before submitting your CFT review.</span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={submittingDecision}
                  onClick={() => handleCftReviewSubmit('RECOMMEND')}
                  className="btn-primary"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {activeCftProgress.count + 1 >= activeCftProgress.required
                      ? `Authorise & Forward to CFT Leader (${activeCftProgress.count + 1}/${activeCftProgress.required})`
                      : `Authorise Review (${activeCftProgress.count + 1}/${activeCftProgress.required})`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={submittingDecision}
                  onClick={() => handleCftReviewSubmit('RETURN')}
                  className="btn-secondary"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Return for Revision</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs text-[#606770] space-y-1.5">
              <p className="font-bold text-[#222222]">
                {userAlreadyReviewedCft
                  ? `Your CFT Review (${activeCftProgress.count}/${activeCftProgress.required}) Is Recorded — Awaiting Second CFT Reviewer`
                  : `Awaiting ${currentCftMembersLabel} (${activeCftProgress.count}/${activeCftProgress.required} Authorised)`}
              </p>
              <p>
                {userAlreadyReviewedCft
                  ? `A different CFT Reviewer in this division must complete review (${activeCftProgress.required}/${activeCftProgress.required}) before the form advances to ${currentApproverLabel}.`
                  : `Before ${currentApproverLabel} can review and approve this stage in Printable Format, ${REQUIRED_CFT_MEMBER_APPROVALS} division CFT Reviewers must authorise it.`}
              </p>
              {activeCftProgress.approvals.length > 0 && (
                <ul className="pt-1 space-y-0.5 text-[11.5px] text-[#222222]">
                  {activeCftProgress.approvals.map((entry, idx) => (
                    <li key={`${entry.reviewerId || entry.reviewerName}-${idx}`}>
                      Review {idx + 1}/2: <strong>{entry.reviewerName}</strong>{' '}
                      <span className="font-mono text-[#606770]">({entry.reviewedAt})</span>
                      {entry.comments ? ` — "${entry.comments}"` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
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
                      className={`h-9 px-4 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        (selectedFacilityTrack || approvableTracks[0]) === track
                          ? 'bg-[#171717] text-white border-[#171717]'
                          : 'bg-white text-[#222222] border-[#D1D5DB] hover:border-[#171717]'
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
                <span className="text-[#DC2626]">*</span>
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
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-[#DC2626] text-[#DC2626] hover:bg-[#FEF2F2] text-[13px] font-semibold cursor-pointer disabled:opacity-55 transition-colors whitespace-nowrap shrink-0"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{decisionCopy.rejectLabel}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs text-[#606770]">
            {isActiveStageClosedOrRejected ? (
              <span>This change request is {record.overallStatus}.</span>
            ) : record.currentStage === 'PCRF' && roleCanApproveStage && approvableTracks.length === 0 ? (
              <span>
                Your facility track approval has been recorded. Awaiting {pendingTracks.join(', ')} CFT.
              </span>
            ) : (
              <span>
                Awaiting decision from <strong className="text-[#222222]">{currentApproverLabel}</strong>.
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
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#606770] hover:text-[#222222] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Change Requests</span>
        </button>
      </div>

      {/* Executive Summary Header + Clean 9-Step Progress Bar */}
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#606770]">
              <span className="font-mono font-bold text-[#222222]">{record.pcrfNo}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#222222]">{record.form1.customer}</span>
              <span aria-hidden="true">·</span>
              <span>{record.form1.department}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#D97706]">{record.priority} Priority</span>
            </div>
            <h2 className="text-xl leading-7 font-bold text-[#222222] tracking-tight">
              {record.title}
            </h2>
            <p className="text-xs text-[#606770]">
              Component: <strong className="text-[#222222]">{record.form1.partName}</strong> (
              <span className="font-mono">{record.form1.partNo}</span>) · Scope:{' '}
              <strong className="text-[#222222]">
                {record.form1.changeType} · {record.form1.facilityScope}
              </strong>{' '}
              · Initiated by <strong className="text-[#222222]">{record.createdBy}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="lg:text-right">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#606770]">
                Current Stage
              </p>
              <p className="text-xs font-bold text-[#222222] mt-0.5">
                {currentStageMeta?.stageNumber} · {currentStageMeta?.label || record.currentStage}
              </p>
              <div className="flex items-center lg:justify-end gap-2 mt-0.5">
                {isActiveStageClosedOrRejected ? (
                  <span
                    className={`text-[11px] font-semibold ${
                      record.overallStatus === 'Closed' ? 'text-[#15803D]' : 'text-[#DC2626]'
                    }`}
                  >
                    {record.overallStatus === 'Closed' ? 'Approved & Closed' : 'Rejected'}
                  </span>
                ) : (
                  <span
                    className={`text-[11px] font-semibold ${
                      effectivePhase === 'FILLING'
                        ? 'text-[#1D4ED8]'
                        : 'text-[#C2410C]'
                    }`}
                  >
                    {effectivePhase === 'FILLING'
                      ? 'Currently Processing (With Initiator)'
                      : effectivePhase === 'CFT_MEMBER_REVIEW'
                        ? `For CFT Review (${activeCftProgress.count}/${activeCftProgress.required})`
                        : record.currentStage === 'CLOSURE'
                          ? 'For Plant Head Approval'
                          : 'For CFT Leader Approval'}
                  </span>
                )}
              </div>
            </div>
            {record.overallStatus === 'Closed' && (
              <button
                type="button"
                onClick={() => onOpenPrintModal('complete')}
                className="btn-primary"
              >
                <Printer className="w-4 h-4" />
                <span>Print Full Report</span>
              </button>
            )}
          </div>
        </div>

        {/* 7 Stages + 2 Close-Out Steps Horizontal Stepper */}
        <div className="pt-5 border-t border-[#E5E7EB]">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-9 gap-2">
            {WORKFLOW_STAGE_ORDER.map((meta, idx) => {
              const display = getStageDisplayMeta(meta.key);
              const stageReachable = isStageVisible(meta.key);
              const targetTab = stageToTabMap[meta.key] || 'overview';
              return (
                <AppTooltip
                  key={meta.key}
                  content={
                    meta.stageNumber.startsWith('C')
                      ? `Close-Out: ${meta.label}`
                      : `Stage ${meta.stageNumber}: ${meta.label}`
                  }
                  description={[meta.gateQuestion, meta.formCode, display.statusText]
                    .filter(Boolean)
                    .join(' · ')}
                  side="top"
                >
                  <button
                    type="button"
                    disabled={!stageReachable}
                    onClick={() => stageReachable && setActiveTab(targetTab)}
                    className={`flex flex-col text-left group rounded-lg p-2 transition-colors min-w-0 ${
                      stageReachable ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      display.isCurrent
                        ? effectivePhase === 'FILLING'
                          ? 'bg-[#EFF6FF]/70 border border-[#93C5FD]'
                          : 'bg-[#FFF7ED] border border-[#F28C00]/50'
                        : stageReachable
                          ? 'hover:bg-[#F8F9FA] border border-transparent'
                          : 'border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2 w-full">
                      <span
                        className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${display.dotClass}`}
                      >
                        {meta.stageNumber}
                      </span>
                      {idx < WORKFLOW_STAGE_ORDER.length - 1 && (
                        <div
                          className={`h-[2px] flex-1 rounded-full ${
                            display.isCompleted ? 'bg-[#16A34A]' : 'bg-[#E5E7EB]'
                          }`}
                        />
                      )}
                    </div>
                    <p
                      className={`text-[11.5px] font-semibold leading-4 truncate ${
                        display.isCurrent
                          ? effectivePhase === 'FILLING'
                            ? 'text-[#1D4ED8]'
                            : 'text-[#D97706]'
                          : display.isCompleted
                            ? 'text-[#222222]'
                            : 'text-[#606770]'
                      } ${stageReachable ? 'group-hover:text-[#D97706]' : ''}`}
                    >
                      {meta.shortLabel}
                    </p>
                    <p className={`text-[11px] mt-0.5 font-medium ${display.textColor}`}>
                      {display.statusText}
                    </p>
                  </button>
                </AppTooltip>
              );
            })}
          </div>
        </div>
      </div>

      {/* Turn-Based Action Guidance Bar */}
      <div className="surface-card px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {isActiveStageClosedOrRejected ? (
            <>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded border text-[11px] font-semibold ${
                  record.overallStatus === 'Closed'
                    ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                    : 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
                }`}
              >
                {record.overallStatus === 'Closed' ? 'Approved & Closed' : 'Rejected'}
              </span>
              <p className="font-semibold text-[#222222]">
                {record.overallStatus === 'Closed'
                  ? 'All Forms (1–7) and Plant Head Final Approval completed.'
                  : `Rejected at ${currentStageMeta?.label || record.currentStage}.`}
              </p>
            </>
          ) : effectivePhase === 'FILLING' ? (
            <>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded border text-[11px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]">
                Currently Processing
              </span>
              <p className="font-bold text-[#222222]">
                {canSubmitStage
                  ? `Complete ${currentStageMeta?.label} and submit to ${currentCftMembersLabel}`
                  : `With Initiator (${record.createdBy}) — ${currentStageMeta?.label}`}
              </p>
            </>
          ) : effectivePhase === 'CFT_MEMBER_REVIEW' ? (
            <>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded border text-[11px] font-semibold bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]">
                CFT Review ({activeCftProgress.count}/{activeCftProgress.required})
              </span>
              <p className="font-bold text-[#222222]">
                {canCftReviewCurrent
                  ? `Pending Your CFT Review (${activeCftProgress.count}/${activeCftProgress.required}) — ${currentStageMeta?.label}`
                  : userAlreadyReviewedCft
                    ? `You Recorded Review (1/2) — Awaiting Second CFT Reviewer`
                    : `Sent to ${currentCftMembersLabel} (${activeCftProgress.count}/${activeCftProgress.required}) — ${currentStageMeta?.label}`}
              </p>
            </>
          ) : record.currentStage === 'CLOSURE' ? (
            <>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded border text-[11px] font-semibold bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]">
                For Plant Head Approval
              </span>
              <p className="font-bold text-[#222222]">
                {canApproveCurrent
                  ? 'All Forms (1–7) Completed — Pending Your Plant Head Final Approval'
                  : 'All Forms (1–7) Completed — Sent to Plant Head for Final Approval'}
              </p>
            </>
          ) : (
            <>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded border text-[11px] font-semibold bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]">
                For Approval
              </span>
              <p className="font-bold text-[#222222]">
                {canApproveCurrent
                  ? `Pending Your Approval — ${currentStageMeta?.label}`
                  : `Sent to ${currentApproverLabel} — ${currentStageMeta?.label}`}
              </p>
            </>
          )}
        </div>

        {!isActiveStageClosedOrRejected && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {effectivePhase === 'FILLING' && activeTab !== recommendedTab && (
              <button
                type="button"
                onClick={() => setActiveTab(recommendedTab)}
                className="btn-dark"
              >
                {canSubmitStage
                  ? `Fill ${currentStageMeta?.shortLabel}`
                  : `View ${currentStageMeta?.shortLabel}`}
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
                <span>{submittingStage ? 'Submitting...' : 'Submit to CFT Members'}</span>
              </button>
            )}
            {(effectivePhase === 'AWAITING_APPROVAL' || effectivePhase === 'CFT_MEMBER_REVIEW') &&
              activeTab !== recommendedTab &&
              recommendedTab !== 'approval' && (
                <button
                  type="button"
                  onClick={() => setActiveTab(recommendedTab)}
                  className="btn-secondary"
                >
                  Review Form
                </button>
              )}
            {canCftReviewCurrent && activeTab !== 'approval' && (
              <button
                type="button"
                onClick={jumpToReviewPanel}
                className="btn-primary"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>CFT Member Review</span>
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
        )}
      </div>

      {/* Clean Tabs Strip */}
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
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? t.key === 'approval' && t.highlight
                        ? 'bg-[#F28C00] text-white'
                        : 'bg-[#171717] text-white'
                      : t.key === 'approval' && t.highlight
                        ? 'bg-[#FFF7ED] text-[#C2410C] border border-[#F28C00]/50 hover:bg-[#F28C00] hover:text-white'
                        : 'text-[#606770] hover:text-[#222222] hover:bg-[#F5F6F7]'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.key === 'approval' && t.highlight && (
                    <span
                      className={`px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold uppercase tracking-wide leading-none ${
                        isActive ? 'bg-[#171717]/25 text-white' : 'bg-[#F28C00] text-white'
                      }`}
                    >
                      Action
                    </span>
                  )}
                  {t.key === 'approval' && !t.highlight && (isCftMemberReviewPhase || isUnderReview) && (
                    <span
                      className={`px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold leading-none tabular-nums ${
                        isActive ? 'bg-white/15 text-white' : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {isCftMemberReviewPhase
                        ? `${activeCftProgress.count}/${activeCftProgress.required}`
                        : 'Pending'}
                    </span>
                  )}
                </button>
              </AppTooltip>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      {activeTab === 'overview' && (() => {
        const allFormsFlow = [
          {
            fKey: 'form1' as FormIdentifier,
            stepNum: '01',
            title: 'Process Change Requisition Form',
            code: 'QF/07/MRO-15',
            summary: `${(record.form1?.particularsRows || []).length} item(s)`,
          },
          {
            fKey: 'form2' as FormIdentifier,
            stepNum: '02',
            title: 'Feasibility Report',
            code: 'QF/07/MRO-02',
            summary: record.form2?.conclusion || 'Pending',
          },
          {
            fKey: 'form3' as FormIdentifier,
            stepNum: '03',
            title: 'Risk Analysis Check Sheet',
            code: 'QF/07/MKT-14',
            summary: `Risk ${record.form3?.overallRiskLevel || 'L'} · ${riskStats.evaluatedCount} pt(s)`,
          },
          {
            fKey: 'form5' as FormIdentifier,
            stepNum: '04',
            title: 'Change Tracking Sheet',
            code: 'QF/07/MRO-03',
            summary: `${checklistStats.completedAffected}/${checklistStats.affectedYes} completed`,
          },
          {
            fKey: 'form4' as FormIdentifier,
            stepNum: '05',
            title: 'Timing Plan',
            code: 'QF/07/MKT-08',
            summary: `Next Phase: ${record.form4?.goForNextPhase || 'Pending'}`,
          },
          {
            fKey: 'form6' as FormIdentifier,
            stepNum: '06',
            title: 'PTR Initiation Form',
            code: 'QF/07/MRO-16',
            summary: `PTR1: ${record.form6?.ptr1?.sampleStatus || 'Pending'}`,
          },
          {
            fKey: 'form7' as FormIdentifier,
            stepNum: '07',
            title: 'PPAP Initiation Report',
            code: 'QF/07/MRO-05',
            summary: record.form7?.submissionStatus || 'Pending',
          },
        ];

        const renderFlowCard = (
          item: (typeof allFormsFlow)[number],
          showArrow: boolean,
        ) => {
          const stageKey = formToStageMap[item.fKey];
          const stageMeta = getStageDisplayMeta(stageKey);
          const isReachable = isStageVisible(stageKey);

          const cardTheme = stageMeta.isCurrent
            ? 'bg-white border-[#F28C00] hover:border-[#D97706]'
            : stageMeta.isCompleted || isReachable
              ? 'bg-white border-[#E5E7EB] hover:border-[#D1D5DB]'
              : 'bg-white border-[#E5E7EB]';

          const handleCardClick = () => {
            if (stageMeta.isCompleted) {
              onOpenPrintModal(item.fKey);
              return;
            }
            if (isReachable) {
              setActiveTab(item.fKey);
            }
          };

          return (
            <div key={item.fKey} className="relative flex min-w-0 h-full">
              <div
                className={`flex-1 min-w-0 rounded-lg border px-3.5 py-3 flex flex-col justify-between gap-2 transition-colors ${cardTheme}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-[11px] font-mono font-bold tabular-nums shrink-0 ${
                        stageMeta.isCurrent
                          ? 'text-[#D97706]'
                          : stageMeta.isCompleted
                            ? 'text-[#15803D]'
                            : 'text-[#606770]'
                      }`}
                    >
                      {item.stepNum}
                    </span>
                    <span className="text-[10.5px] font-mono text-[#9CA3AF] truncate">
                      {item.code}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold leading-none whitespace-nowrap shrink-0 ${stageMeta.textColor}`}
                  >
                    {stageMeta.statusText}
                  </span>
                </div>

                <div className="min-w-0">
                  {stageMeta.isCompleted ? (
                    <AppTooltip content={`Open Print View — ${item.title}`} side="top">
                      <button
                        type="button"
                        onClick={handleCardClick}
                        className="inline-flex items-center gap-1.5 text-left text-[13px] leading-4 font-bold text-[#222222] hover:text-[#15803D] hover:underline cursor-pointer max-w-full"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                        <span className="truncate">{item.title}</span>
                      </button>
                    </AppTooltip>
                  ) : isReachable ? (
                    <button
                      type="button"
                      onClick={handleCardClick}
                      className="block w-full text-left text-[13px] leading-4 font-bold text-[#222222] hover:text-[#D97706] hover:underline cursor-pointer truncate"
                    >
                      {item.title}
                    </button>
                  ) : (
                    <p className="text-[13px] leading-4 font-semibold text-[#606770] truncate">
                      {item.title}
                    </p>
                  )}
                </div>

                <p className="text-[11px] text-[#606770] truncate">
                  {stageMeta.isCompleted ? 'Click form name to print' : item.summary}
                </p>
              </div>

              {showArrow && (
                <div
                  aria-hidden="true"
                  className="hidden xl:flex items-center justify-center pointer-events-none absolute top-1/2 -translate-y-1/2 -right-3.5 w-3 text-[#D1D5DB]"
                >
                  <ArrowRight className="w-3 h-3" />
                </div>
              )}
            </div>
          );
        };

        const firstRowForms = allFormsFlow.slice(0, 4);
        const secondRowForms = allFormsFlow.slice(4, 7);

        return (
          <div className="space-y-5">
            {/* Compact Uniform 4 : 3 Forms Flow */}
            <div className="surface-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#222222]">
                    Change Management Forms Flow
                  </h3>
                  <p className="text-[11.5px] text-[#606770] mt-0.5">
                    Click an <strong className="text-[#15803D]">Approved</strong> form name to open
                    its Print View, or select an active form to edit or review.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="text-[#15803D]">Approved</span>
                  <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                  <span className="text-[#1D4ED8]">Processing</span>
                  <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                  <span className="text-[#D97706]">For Approval</span>
                  <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                  <span className="text-[#606770]">Pending</span>
                  <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                  <span className="text-[#DC2626]">Rejected</span>
                </div>
              </div>

              <div className="space-y-3">
                {/* Row 1: 4 Equal-Width Forms */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
                  {firstRowForms.map((item, idx) =>
                    renderFlowCard(item, idx < firstRowForms.length - 1),
                  )}
                </div>

                {/* Row 2: 3 Equal-Width Forms Centered to Match Row 1 Geometry */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:flex xl:justify-center gap-4 items-stretch">
                  {secondRowForms.map((item, idx) => (
                    <div key={item.fKey} className="xl:w-[calc((100%-48px)/4)] min-w-0">
                      {renderFlowCard(item, idx < secondRowForms.length - 1)}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Symmetrical Bottom Row: Equal-Height Facility CFT Approvals & Requisition Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              <div className="surface-card p-5 flex flex-col justify-between gap-4 h-full">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
                    <h3 className="text-sm font-bold text-[#222222]">Facility CFT Approvals</h3>
                    <span className="text-xs font-semibold text-[#D97706]">
                      {record.form1.facilityScope}
                    </span>
                  </div>
                  <div className="divide-y divide-[#E5E7EB] text-xs">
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
                        <div key={track} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#222222]">{track} CFT</span>
                            <StatusText status={status} />
                          </div>
                          {signName && (
                            <p className="text-[11px] font-mono text-[#606770]">
                              {signName}
                              {signDate ? ` · ${signDate}` : ''}
                            </p>
                          )}
                          <p
                            className={`text-[11.5px] leading-4 ${
                              cftComment ? 'text-[#606770]' : 'text-[#9CA3AF]'
                            }`}
                          >
                            {cftComment || 'Pending review remarks'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <dl className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E5E7EB] text-xs">
                  <div>
                    <dt className="text-[11px] text-[#606770]">CFT Review</dt>
                    <dd className="font-semibold text-[#222222] mt-0.5 truncate">
                      {(() => {
                        const firstTrackProgress = getStageCftReviewProgress(
                          record,
                          requiredTracks[0],
                        );
                        return firstTrackProgress.status === 'Recommended'
                          ? `Authorised (2/2)`
                          : firstTrackProgress.status === 'Returned'
                            ? 'Returned'
                            : `${firstTrackProgress.count}/${firstTrackProgress.required} Reviewed`;
                      })()}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#606770]">Scope</dt>
                    <dd className="font-semibold text-[#222222] mt-0.5 truncate">
                      {record.form1.facilityScope}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#606770]">Initiator</dt>
                    <dd className="font-semibold text-[#222222] mt-0.5 truncate">
                      {record.createdBy}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="surface-card p-5 flex flex-col justify-between gap-4 h-full">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
                    <h3 className="text-sm font-bold text-[#222222]">Requisition Summary</h3>
                    <span className="text-xs font-semibold text-[#606770]">
                      {record.form1.changeType}
                    </span>
                  </div>
                  <p className="text-xs text-[#222222] leading-5">{record.form1.reasonForChange}</p>
                </div>

                <dl className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E5E7EB] text-xs">
                  <div>
                    <dt className="text-[11px] text-[#606770]">SOP Reflection</dt>
                    <dd className="font-semibold text-[#222222] mt-0.5 truncate">
                      {record.form1.changeReflectionInSOP
                        ? record.form1.sopDocumentRef || 'Updated'
                        : 'Pending'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#606770]">Target Due</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#222222] mt-0.5">
                      {record.dueDate}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#606770]">Last Updated</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#222222] mt-0.5">
                      {record.updatedAt}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        );
      })()}

      {/^form[1-7]$/.test(activeTab) && (
        <div className="surface-card px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
            <span className="font-bold text-[#222222] truncate">
              {BASE_FORM_TABS.find((t) => t.key === activeTab)?.fullTitle}
            </span>
            {formViewMode === 'print' &&
              isUnderReview &&
              roleCanApproveStage &&
              activeTab === recommendedTab && (
                <span className="inline-flex items-center px-2 py-0.5 rounded border text-[10.5px] font-semibold bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]">
                  Printable Approval Review
                </span>
              )}
          </div>
          <div className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9] border border-[#E5E7EB] shrink-0">
            <button
              type="button"
              onClick={() => setFormViewMode('entry')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                formViewMode === 'entry'
                  ? 'bg-white text-[#222222] shadow-xs'
                  : 'text-[#606770] hover:text-[#222222]'
              }`}
            >
              Form Entry View
            </button>
            <button
              type="button"
              onClick={() => setFormViewMode('print')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                formViewMode === 'print'
                  ? 'bg-[#171717] text-white shadow-xs'
                  : 'text-[#606770] hover:text-[#222222]'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Printable Format</span>
            </button>
          </div>
        </div>
      )}

      {/^form[1-7]$/.test(activeTab) && formViewMode === 'print' && (
        <div className="surface-card p-4 sm:p-6 bg-[#F1F5F9] official-inline-preview overflow-x-auto">
          <div className="flex justify-center min-w-fit">
            <OfficialFormRenderer
              record={recordWithDrafts}
              formKey={activeTab as FormIdentifier}
            />
          </div>
        </div>
      )}

      {activeTab === 'form1' && formViewMode === 'entry' && (
        <ProcessChangeRequisitionForm
          data={recordWithDrafts.form1}
          currentUser={user}
          currentStage={record.currentStage}
          overallStatus={record.overallStatus}
          saving={saving}
          readOnly={!isFormEditable('form1')}
          onSave={(val) => handleSave('form1', val)}
          onSilentSave={(val) => handleSilentSave('form1', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form1: val }))}
          onPrintOfficial={() => onOpenPrintModal('form1')}
        />
      )}

      {activeTab === 'form2' && formViewMode === 'entry' && (
        <FeasibilityReportForChangeRequest
          data={recordWithDrafts.form2}
          currentUser={user}
          stagePhase={effectivePhase}
          initiatorName={record.createdBy}
          saving={saving}
          readOnly={!isFormEditable('form2')}
          onSave={(val) => handleSave('form2', val)}
          onSilentSave={(val) => handleSilentSave('form2', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form2: val }))}
          onPrintOfficial={() => onOpenPrintModal('form2')}
        />
      )}

      {activeTab === 'form3' && formViewMode === 'entry' && (
        <RiskAnalysisCheckSheet
          data={recordWithDrafts.form3}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form3')}
          onSave={(val) => handleSave('form3', val)}
          onSilentSave={(val) => handleSilentSave('form3', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form3: val }))}
          onPrintOfficial={() => onOpenPrintModal('form3')}
        />
      )}

      {activeTab === 'form4' && formViewMode === 'entry' && (
        <TimingPlan
          data={recordWithDrafts.form4}
          currentUser={user}
          currentStage={record.currentStage}
          overallStatus={record.overallStatus}
          saving={saving}
          readOnly={!isFormEditable('form4')}
          onSave={(val) => handleSave('form4', val)}
          onSilentSave={(val) => handleSilentSave('form4', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form4: val }))}
          onPrintOfficial={() => onOpenPrintModal('form4')}
        />
      )}

      {activeTab === 'form5' && formViewMode === 'entry' && (
        <ChecklistForManagingAndTrackingChange
          data={recordWithDrafts.form5}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form5')}
          onSave={(val) => handleSave('form5', val)}
          onSilentSave={(val) => handleSilentSave('form5', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form5: val }))}
          onPrintOfficial={() => onOpenPrintModal('form5')}
        />
      )}

      {activeTab === 'form6' && formViewMode === 'entry' && (
        <PtrInitiationForm
          data={recordWithDrafts.form6}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form6')}
          onSave={(val) => handleSave('form6', val)}
          onSilentSave={(val) => handleSilentSave('form6', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form6: val }))}
          onPrintOfficial={() => onOpenPrintModal('form6')}
        />
      )}

      {activeTab === 'form7' && formViewMode === 'entry' && (
        <PpapInitiationFormCumProductionReport
          data={recordWithDrafts.form7}
          currentUser={user}
          saving={saving}
          readOnly={!isFormEditable('form7')}
          onSave={(val) => handleSave('form7', val)}
          onSilentSave={(val) => handleSilentSave('form7', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form7: val }))}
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

          <span className="text-xs font-medium text-[#606770] tabular-nums">
            Form {currentFormIdx + 1} of {FORM_SEQUENCE.length}
          </span>

          <div className="flex items-center gap-2">
            {getStageDisplayMeta(formToStageMap[activeTab as FormIdentifier]).isCompleted && (
              <button
                type="button"
                onClick={() => onOpenPrintModal(activeTab as FormIdentifier)}
                className="btn-secondary"
              >
                <Printer className="w-3.5 h-3.5 text-[#16A34A]" />
                <span>Print Form</span>
              </button>
            )}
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
            <div className="space-y-1">
              <h3 className="text-[15px] font-bold text-[#222222]">
                Change Process Report &amp; Forms
              </h3>
              <p className="text-xs text-[#606770]">
                {record.overallStatus === 'Closed'
                  ? 'All stages are complete. Print any individual form or the complete Change Process Report.'
                  : 'Each form unlocks for printing once its stage is approved; full report printing unlocks upon closure.'}
              </p>
            </div>
            {record.overallStatus === 'Closed' && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={downloadingKey !== null}
                  onClick={() => handleDownloadForm('complete')}
                  className="btn-secondary shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {downloadingKey === 'complete' ? 'Downloading...' : 'Download Full Report'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPrintModal('complete')}
                  className="btn-primary shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Full Report</span>
                </button>
              </div>
            )}
          </div>
          <div className="divide-y divide-[#E5E7EB]">
            {(
              [
                ['form1', 'QF/07/MRO-15', '01 Process Change Requisition Form'],
                ['form2', 'QF/07/MRO-02', '02 Feasibility Report'],
                ['form3', 'QF/07/MKT-14', '03 Risk Analysis Check Sheet'],
                ['form5', 'QF/07/MRO-03', '04 Change Tracking Sheet'],
                ['form4', 'QF/07/MKT-08', '05 Timing Plan'],
                ['form6', 'QF/07/MRO-16', '06 PTR Initiation Form'],
                ['form7', 'QF/07/MRO-05', '07 PPAP Initiation Report'],
              ] as const
            ).map(([fKey, code, title]) => {
              const stageKey = formToStageMap[fKey];
              const stageMeta = getStageDisplayMeta(stageKey);
              const isReachable = isStageVisible(stageKey);
              return (
                <div key={fKey} className="py-3 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-[#D97706] shrink-0">
                      {code}
                    </span>
                    <span className="text-sm font-semibold text-[#222222] truncate">{title}</span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded border text-[10.5px] font-semibold ${stageMeta.pillClass}`}
                    >
                      {stageMeta.statusText}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {stageMeta.isCompleted && (
                      <>
                        <button
                          type="button"
                          disabled={downloadingKey !== null}
                          onClick={() => handleDownloadForm(fKey)}
                          className="btn-secondary h-8 px-3 text-xs shrink-0"
                        >
                          <Download className="w-3.5 h-3.5 text-[#171717]" />
                          <span>
                            {downloadingKey === fKey ? 'Downloading...' : 'Download'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPrintModal(fKey)}
                          className="btn-compact bg-[#16A34A] hover:bg-[#15803D] text-white"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print</span>
                        </button>
                      </>
                    )}
                    {isReachable && (
                      <button
                        type="button"
                        onClick={() => setActiveTab(fKey)}
                        className="btn-secondary h-8 px-3 text-xs shrink-0"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="surface-card p-6 space-y-4">
          <h3 className="text-[15px] font-bold text-[#222222] border-b border-[#E5E7EB] pb-3">
            Activity Log
          </h3>
          <div className="divide-y divide-[#E5E7EB]">
            {(record.activityHistory || []).map((entry) => {
              const ts = entry.timestamp ? new Date(entry.timestamp) : null;
              const tsDisplay =
                ts && !Number.isNaN(ts.getTime()) ? ts.toLocaleString() : entry.timestamp || '—';
              return (
                <div key={entry.id} className="py-3.5 flex items-start gap-3 text-xs">
                  <Clock className="w-4 h-4 text-[#F28C00] shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#222222]">{entry.action}</span>
                      <span className="font-mono tabular-nums text-[#606770]">
                        {tsDisplay}
                      </span>
                    </div>
                    <p className="text-[#606770]">
                      {entry.actorName} ({entry.actorRole}) · {entry.stage}
                    </p>
                    {entry.comments && <p className="text-[#222222] pt-0.5">{entry.comments}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
