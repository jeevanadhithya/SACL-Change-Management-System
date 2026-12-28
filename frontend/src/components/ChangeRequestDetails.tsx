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
  ReviewerRecord,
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
  reviewers?: ReviewerRecord[];
  initialTab?: DetailsTabKey;
  onBack: () => void;
  onSaveForm: <K extends FormIdentifier>(
    pcrfId: string,
    formKey: K,
    data: ChangeRequestRecord[K],
    options?: { silent?: boolean },
  ) => Promise<void>;
  onSubmitStage?: (pcrfId: string, comments?: string) => Promise<void>;
  onDecision: (
    pcrfId: string,
    decision: 'APPROVE' | 'REJECT' | 'RETURN',
    comments: string,
    facilityTrack?: 'Foundry' | 'Machine Shop',
  ) => Promise<void>;
  onOpenPrintModal: (formKey: PrintFormSelection, draftRecord?: ChangeRequestRecord) => void;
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
  reviewers = [],
  initialTab = 'overview',
  onBack,
  onSaveForm,
  onSubmitStage,
  onDecision,
  onOpenPrintModal,
}: ChangeRequestDetailsProps) {
  const [activeTab, setActiveTab] = useState<DetailsTabKey>(initialTab);
  const [formDrafts, setFormDrafts] = useState<Partial<Pick<ChangeRequestRecord, FormIdentifier>>>({});
  useEffect(() => {
    setFormDrafts({});
  }, [record.id]);
  const recordWithDrafts = useMemo(() => {
    const editableDrafts: Partial<Pick<ChangeRequestRecord, FormIdentifier>> = {};
    for (const key of Object.keys(formDrafts) as FormIdentifier[]) {
      if (
        formDrafts[key] !== undefined &&
        canUserEditStageForm(
          {
            role: user.role,
            employeeId: user.employeeId,
            name: user.name,
            companyId: user.companyId,
            facility: user.facility,
          },
          record,
          key,
        )
      ) {
        (editableDrafts as Record<string, unknown>)[key] = formDrafts[key];
      }
    }
    return { ...record, ...editableDrafts };
  }, [record, formDrafts, user.role, user.employeeId, user.name, user.companyId, user.facility]);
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
  const isActiveStageClosedOrRejected =
    record.overallStatus === 'Closed' || record.overallStatus === 'Rejected';
  const isUnderReview =
    !isActiveStageClosedOrRejected && effectivePhase === 'AWAITING_APPROVAL';

  const canApproveCurrent =
    !isActiveStageClosedOrRejected &&
    effectivePhase === 'AWAITING_APPROVAL' &&
    roleCanApproveStage &&
    (record.currentStage !== 'PCRF' || approvableTracks.length > 0);

  const canSubmitStage =
    Boolean(onSubmitStage) &&
    canUserSubmitStageForApproval(
      {
        role: user.role,
        employeeId: user.employeeId,
        name: user.name,
        companyId: user.companyId,
      },
      record,
    );

  const currentStageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === record.currentStage);
  const currentApproverLabel = getStageApproverLabel(
    record.currentStage,
    record.form1.facilityScope,
  );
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
        statusText: 'Returned for Edit',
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
          statusText: 'In Progress',
          textColor: 'text-[#1D4ED8]',
          pillClass: 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
          dotClass: 'bg-[#2563EB] text-white',
          isCompleted: false,
          isCurrent: true,
          isRejected: false,
          isReturned: false,
        };
      }
      return {
        statusText: stageKey === 'CLOSURE' ? 'Waiting for Plant Head' : 'Waiting for Approval',
        textColor: 'text-[#B45309]',
        pillClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
        dotClass: 'bg-[#F28C00] text-white',
        isCompleted: false,
        isCurrent: true,
        isRejected: false,
        isReturned: false,
      };
    }

    if (step?.status === 'IN_PROGRESS') {
      return {
        statusText: 'In Progress',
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
      statusText: 'Not Started',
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
    isUnderReview &&
    recommendedTab !== 'approval' &&
    activeTab === recommendedTab;

  function isFormEditable(formKey: FormIdentifier): boolean {
    return canUserEditStageForm(
      {
        role: user.role,
        employeeId: user.employeeId,
        name: user.name,
        companyId: user.companyId,
        facility: user.facility,
      },
      record,
      formKey,
    );
  }

  async function flushEditableDrafts(targetKey?: FormIdentifier, options?: { silent?: boolean }) {
    const keysToFlush = (
      targetKey ? [targetKey] : (Object.keys(formDrafts) as FormIdentifier[])
    ).filter((key) => formDrafts[key] !== undefined && isFormEditable(key));

    for (const key of keysToFlush) {
      const draft = formDrafts[key];
      if (draft !== undefined) {
        await onSaveForm(record.id, key, draft as ChangeRequestRecord[typeof key], options);
      }
    }

    if (keysToFlush.length > 0) {
      setFormDrafts((prev) => {
        const next = { ...prev };
        for (const key of keysToFlush) {
          delete next[key];
        }
        return next;
      });
    }
  }

  async function handleOpenPrintView(formKey: PrintFormSelection) {
    if (formKey !== 'complete') {
      try {
        await flushEditableDrafts(formKey, { silent: true });
      } catch {
        // Still open Print View with live in-memory draft if partial edits are not yet submittable
      }
    }
    onOpenPrintModal(formKey, recordWithDrafts);
  }

  async function handleSave<K extends FormIdentifier>(key: K, val: ChangeRequestRecord[K]) {
    if (!isFormEditable(key)) {
      notifyError('Form is read-only.');
      return;
    }
    setSaving(true);
    try {
      await onSaveForm(record.id, key, val);
      setFormDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      notifySuccess('Form saved.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSilentSave<K extends FormIdentifier>(key: K, val: ChangeRequestRecord[K]) {
    if (!isFormEditable(key)) return;
    await onSaveForm(record.id, key, val, { silent: true });
  }

  async function handleStageSubmit() {
    if (!onSubmitStage) return;
    if (
      record.currentStage === 'RISK_ANALYSIS' &&
      recordWithDrafts.form3.riskRows.some((row) => !row.riskLevel)
    ) {
      setActiveTab('form3');
      notifyError('Select Risk Level for all rows.');
      return;
    }

    if (user.role === 'CFT') {
      if (record.currentStage === 'FEASIBILITY') {
        const approvedCft = (recordWithDrafts.form2.cftSignatures || []).filter(
          (s) => s.signed && s.name.trim(),
        ).length;
        if (approvedCft < 6) {
          setActiveTab('form2');
          requestAnimationFrame(() => {
            document
              .getElementById('cft-members-approval-section')
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
          notifyError(
            'Please select all 6 CFT Members and click Approve as CFT Members before submitting to the CFT Leader.',
          );
          return;
        }
      } else if (record.currentStage === 'RISK_ANALYSIS') {
        const approvedCft = (recordWithDrafts.form3.cftSignatures || []).filter(
          (s) => s.signed && s.name.trim(),
        ).length;
        if (approvedCft < 6) {
          setActiveTab('form3');
          requestAnimationFrame(() => {
            document
              .getElementById('cft-members-approval-section')
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
          notifyError(
            'Please select all 6 CFT Members and click Approve as CFT Members before submitting to the CFT Leader.',
          );
          return;
        }
      } else if (record.currentStage === 'TIMING_PLAN') {
        const selectedMembers = (recordWithDrafts.form4.cftMembers || []).filter((m) =>
          m.trim(),
        ).length;
        if (!recordWithDrafts.form4.cftMembersApproved || selectedMembers < 6) {
          setActiveTab('form4');
          requestAnimationFrame(() => {
            document
              .getElementById('cft-members-approval-section')
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
          notifyError(
            'Please select all 6 CFT Members and click Approve as CFT Members before submitting to the CFT Leader.',
          );
          return;
        }
      }
    }

    setSubmittingStage(true);
    try {
      await flushEditableDrafts();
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
      await flushEditableDrafts();
      await onDecision(record.id, decision, decisionComments.trim(), activeTrack);
      setFormDrafts({});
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
                {record.currentStage === 'PCRF'
                  ? 'Awaiting Form 1 Resubmission from Initiator'
                  : 'Awaiting Form Entry from CFT Team'}
              </p>
              <p className="text-[#606770]">
                {record.currentStage === 'PCRF'
                  ? `${currentStageMeta?.label} is open for ${record.createdBy} to revise and resubmit directly to ${currentApproverLabel}.`
                  : `${currentStageMeta?.label} is open for the CFT Team (cft_team@sakthiauto.com) to fill, confirm 6 CFT Members meeting approval, and submit directly to ${currentApproverLabel} for review and approval.`}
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
                  <span>{submittingStage ? 'Submitting...' : 'Submit to CFT Leader'}</span>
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

  const currentStepNumber =
    WORKFLOW_STAGE_ORDER.findIndex((s) => s.key === record.currentStage) + 1 || 1;

  return (
    <div className="space-y-5">
      {/* Top Return Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#52525B] hover:text-[#111113] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Change Requests</span>
        </button>
      </div>

      {/* Clear Request Summary Card + High-Contrast Step Progress */}
      <div className="surface-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
              <span className="font-mono font-bold text-[#111113] bg-[#F4F4F5] px-2.5 py-0.5 rounded border border-[#E4E4E7]">
                {record.pcrfNo}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold border ${
                  record.priority === 'Critical'
                    ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                    : 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]'
                }`}
              >
                {record.priority} Priority
              </span>
            </div>
            <h2 className="text-2xl leading-8 font-bold text-[#111113] tracking-tight">
              {record.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="lg:text-right space-y-1">
              <p className="text-xs font-semibold text-[#52525B]">
                Current Step ({currentStepNumber} of {WORKFLOW_STAGE_ORDER.length})
              </p>
              <p className="text-[15px] font-bold text-[#111113]">
                {currentStageMeta?.label || record.currentStage}
              </p>
              <div className="flex items-center lg:justify-end">
                {isActiveStageClosedOrRejected ? (
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${
                      record.overallStatus === 'Closed'
                        ? 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]'
                        : 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]'
                    }`}
                  >
                    {record.overallStatus === 'Closed' ? 'Approved & Closed' : 'Rejected'}
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${
                      effectivePhase === 'FILLING'
                        ? 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]'
                        : 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
                    }`}
                  >
                    {effectivePhase === 'FILLING'
                      ? record.currentStage === 'PCRF'
                        ? 'Waiting for Initiator Edit'
                        : 'With CFT Team (Form Entry)'
                      : record.currentStage === 'CLOSURE'
                        ? 'Waiting for Plant Head Approval'
                        : 'Waiting for CFT Leader Approval'}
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

        {/* 4 Clean Key-Value Tiles for Instant Reading */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3.5">
          <div className="min-w-0">
            <dt className="text-xs font-medium text-[#52525B]">Part / Component</dt>
            <dd className="text-[13.5px] font-bold text-[#111113] mt-0.5 leading-snug">
              {record.form1.partName}
              <span className="block text-xs font-mono font-semibold text-[#52525B] mt-0.5">
                {record.form1.partNo}
              </span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-medium text-[#52525B]">Customer</dt>
            <dd className="text-[13.5px] font-bold text-[#111113] mt-0.5 leading-snug">
              {record.form1.customer}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-medium text-[#52525B]">Department &amp; Plant</dt>
            <dd className="text-[13.5px] font-bold text-[#111113] mt-0.5 leading-snug">
              {record.form1.department} · {record.form1.facilityScope}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-medium text-[#52525B]">Requested By</dt>
            <dd className="text-[13.5px] font-bold text-[#111113] mt-0.5 leading-snug">
              {record.createdBy}
            </dd>
          </div>
        </dl>

        {/* High-Contrast 9-Step Progress Tracker */}
        <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-bold text-[#111113]">
              Progress Tracker
            </h3>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#52525B]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                Approved
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F28C00]" />
                Current Step
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#CBD5E1]" />
                Not Started
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-9 gap-2.5">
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
                      : `Step ${meta.stageNumber}: ${meta.label}`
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
                    className={`flex flex-col text-left group rounded-lg p-2.5 transition-all min-w-0 ${
                      stageReachable ? 'cursor-pointer' : 'cursor-default opacity-75'
                    } ${
                      display.isCurrent
                        ? effectivePhase === 'FILLING'
                          ? 'bg-[#EFF6FF] border-2 border-[#2563EB] shadow-xs'
                          : 'bg-[#FFF7ED] border-2 border-[#F28C00] shadow-xs'
                        : display.isCompleted
                          ? 'bg-[#F0FDF4]/60 border border-[#BBF7D0] hover:border-[#16A34A]'
                          : stageReachable
                            ? 'bg-white border border-[#E5E7EB] hover:bg-[#F8F9FA]'
                            : 'bg-[#FAFAFA] border border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2 w-full">
                      <span
                        className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${display.dotClass}`}
                      >
                        {display.isCompleted ? '✓' : meta.stageNumber}
                      </span>
                      {idx < WORKFLOW_STAGE_ORDER.length - 1 && (
                        <div
                          className={`h-[3px] flex-1 rounded-full ${
                            display.isCompleted
                              ? 'bg-[#16A34A]'
                              : display.isCurrent
                                ? 'bg-[#FDBA74]'
                                : 'bg-[#E2E8F0]'
                          }`}
                        />
                      )}
                    </div>
                    <p
                      className={`text-[12px] font-bold leading-4 ${
                        display.isCurrent
                          ? effectivePhase === 'FILLING'
                            ? 'text-[#1E40AF]'
                            : 'text-[#B45309]'
                          : display.isCompleted
                            ? 'text-[#111113]'
                            : 'text-[#52525B]'
                      } ${stageReachable ? 'group-hover:text-[#D97706]' : ''}`}
                    >
                      {meta.shortLabel}
                    </p>
                    <p className={`text-[11px] mt-1 font-semibold leading-tight ${display.textColor}`}>
                      {display.statusText}
                    </p>
                  </button>
                </AppTooltip>
              );
            })}
          </div>
        </div>
      </div>

      {/* Clear Guided "What's Happening Now" Banner */}
      {(() => {
        const userMustAct = canApproveCurrent || canSubmitStage;
        const bannerStyle = isActiveStageClosedOrRejected
          ? record.overallStatus === 'Closed'
            ? 'border-[#BBF7D0] border-l-4 border-l-[#16A34A] bg-[#F0FDF4]/60'
            : 'border-[#FECACA] border-l-4 border-l-[#DC2626] bg-[#FEF2F2]/60'
          : userMustAct
            ? 'border-[#FED7AA] border-l-4 border-l-[#F28C00] bg-[#FFF7ED]'
            : 'border-[#CBD5E1] border-l-4 border-l-[#2563EB] bg-[#F8FAFC]';

        return (
          <div
            className={`surface-card px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${bannerStyle}`}
          >
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#52525B]">
                {isActiveStageClosedOrRejected
                  ? 'Final Status'
                  : userMustAct
                    ? 'Your Action Needed'
                    : "What's Happening Now"}
              </p>

              {isActiveStageClosedOrRejected ? (
                <>
                  <p className="text-[15px] font-bold text-[#111113]">
                    {record.overallStatus === 'Closed'
                      ? 'Completed: All 7 Forms and Plant Head Approval are finished.'
                      : `Request Rejected at ${currentStageMeta?.label || record.currentStage}.`}
                  </p>
                  <p className="text-[13px] text-[#52525B]">
                    {record.overallStatus === 'Closed'
                      ? 'You can view, download, or print any form from the Overview or Documents tab.'
                      : 'Check the History tab or Review section to read the rejection remarks.'}
                  </p>
                </>
              ) : effectivePhase === 'FILLING' ? (
                <>
                  <p className="text-[15px] font-bold text-[#111113]">
                    {canSubmitStage
                      ? `Please fill ${currentStageMeta?.label} and submit it for approval`
                      : record.currentStage === 'PCRF'
                        ? `Waiting for ${record.createdBy} (Initiator) to update ${currentStageMeta?.label}`
                        : `CFT Team is currently filling ${currentStageMeta?.label}`}
                  </p>
                  <p className="text-[13px] text-[#52525B]">
                    {canSubmitStage
                      ? `Fill in the required fields, then click "Submit to CFT Leader" when ready.`
                      : `Once filled and submitted, it will move to ${currentApproverLabel} for approval.`}
                  </p>
                </>
              ) : record.currentStage === 'CLOSURE' ? (
                <>
                  <p className="text-[15px] font-bold text-[#111113]">
                    {canApproveCurrent
                      ? 'All 7 Forms are Complete — Please give Plant Head Final Approval'
                      : 'Waiting for Plant Head Final Approval'}
                  </p>
                  <p className="text-[13px] text-[#52525B]">
                    {canApproveCurrent
                      ? 'Review the completed forms and record your final sign-off to close this change request.'
                      : 'All engineering and quality forms (1–7) are finished and awaiting Plant Head sign-off.'}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[15px] font-bold text-[#111113]">
                    {canApproveCurrent
                      ? `Please review and approve ${currentStageMeta?.label}`
                      : `Waiting for ${currentApproverLabel} to approve ${currentStageMeta?.label}`}
                  </p>
                  <p className="text-[13px] text-[#52525B]">
                    {canApproveCurrent
                      ? 'Check the form details below, make edits if needed, and choose Approve, Return, or Reject.'
                      : `Form ${currentStageMeta?.stageNumber} (${currentStageMeta?.label}) has been submitted. You can view the submitted form while waiting.`}
                  </p>
                </>
              )}
            </div>

            {!isActiveStageClosedOrRejected && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {effectivePhase === 'FILLING' && activeTab !== recommendedTab && (
                  <button
                    type="button"
                    onClick={() => setActiveTab(recommendedTab)}
                    className={canSubmitStage ? 'btn-dark' : 'btn-secondary'}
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
                    <Send className="w-4 h-4" />
                    <span>{submittingStage ? 'Submitting...' : 'Submit to CFT Leader'}</span>
                  </button>
                )}
                {effectivePhase === 'AWAITING_APPROVAL' &&
                  activeTab !== recommendedTab &&
                  recommendedTab !== 'approval' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab(recommendedTab)}
                      className={canApproveCurrent ? 'btn-secondary' : 'btn-dark'}
                    >
                      {canApproveCurrent ? 'Inspect Form' : 'View Submitted Form'}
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
        );
      })()}

      {/* Clean, Easy-to-Read Tabs Strip */}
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
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? t.key === 'approval' && t.highlight
                        ? 'bg-[#F28C00] text-white'
                        : 'bg-[#171717] text-white'
                      : t.key === 'approval' && t.highlight
                        ? 'bg-[#FFF7ED] text-[#C2410C] border border-[#F28C00]/50 hover:bg-[#F28C00] hover:text-white'
                        : 'text-[#52525B] hover:text-[#111113] hover:bg-[#F5F6F7]'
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
                  {t.key === 'approval' && !t.highlight && isUnderReview && (
                    <span
                      className={`px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-semibold leading-none tabular-nums ${
                        isActive ? 'bg-white/15 text-white' : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      Waiting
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
            stepNum: '1',
            title: 'Change Initiation',
            code: 'QF/07/MRO-15',
            ownerHint: `By ${record.createdBy}`,
            summary: `${(record.form1?.particularsRows || []).length} change item(s) listed`,
          },
          {
            fKey: 'form2' as FormIdentifier,
            stepNum: '2',
            title: 'Feasibility Report',
            code: 'QF/07/MRO-02',
            ownerHint: 'By CFT Team',
            summary:
              record.form2?.conclusion && record.form2.conclusion !== 'PENDING'
                ? `Result: ${record.form2.conclusion}`
                : 'Checks technical & resource feasibility',
          },
          {
            fKey: 'form3' as FormIdentifier,
            stepNum: '3',
            title: 'Risk Analysis',
            code: 'QF/07/MKT-14',
            ownerHint: 'By CFT Team',
            summary:
              riskStats.evaluatedCount > 0
                ? `Risk Level ${record.form3?.overallRiskLevel} · ${riskStats.evaluatedCount} checked`
                : 'Evaluates Man, Machine, Material & Method risks',
          },
          {
            fKey: 'form5' as FormIdentifier,
            stepNum: '4',
            title: 'Change Tracking',
            code: 'QF/07/MRO-03',
            ownerHint: 'By CFT Team',
            summary:
              checklistStats.affectedYes > 0
                ? `${checklistStats.completedAffected} of ${checklistStats.affectedYes} actions done`
                : 'Tracks drawing, process & document updates',
          },
          {
            fKey: 'form4' as FormIdentifier,
            stepNum: '5',
            title: 'Timing Plan',
            code: 'QF/07/MKT-08',
            ownerHint: 'By CFT Team',
            summary:
              record.form4?.goForNextPhase && record.form4.goForNextPhase !== 'Pending'
                ? `Go for Next Phase: ${record.form4.goForNextPhase}`
                : 'Weekly APQP schedule & milestone dates',
          },
          {
            fKey: 'form6' as FormIdentifier,
            stepNum: '6',
            title: 'PTR Trial Run',
            code: 'QF/07/MRO-16',
            ownerHint: 'By CFT Team',
            summary:
              record.form6?.ptr1?.sampleStatus && record.form6.ptr1.sampleStatus !== 'Pending'
                ? `Trial 1 Status: ${record.form6.ptr1.sampleStatus}`
                : 'Production trial run & sample verification',
          },
          {
            fKey: 'form7' as FormIdentifier,
            stepNum: '7',
            title: 'PPAP Production Report',
            code: 'QF/07/MRO-05',
            ownerHint: 'By CFT Team',
            summary:
              record.form7?.submissionStatus && record.form7.submissionStatus !== 'Pending'
                ? `Status: ${record.form7.submissionStatus}`
                : 'Final production run & despatch clearance',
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
            ? 'bg-white border-2 border-[#F28C00] shadow-xs'
            : stageMeta.isCompleted
              ? 'bg-[#F0FDF4]/35 border border-[#BBF7D0] hover:border-[#16A34A]'
              : isReachable
                ? 'bg-white border border-[#D4D4D8] hover:border-[#111113]'
                : 'bg-[#FAFAFA] border border-[#E5E7EB] opacity-80';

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
                className={`flex-1 min-w-0 rounded-lg p-4 flex flex-col justify-between gap-3 transition-colors ${cardTheme}`}
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-[#52525B]">
                      Step {item.stepNum} · {item.ownerHint}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap shrink-0 ${stageMeta.pillClass}`}
                    >
                      {stageMeta.statusText}
                    </span>
                  </div>

                  <div className="min-w-0">
                    {stageMeta.isCompleted || isReachable ? (
                      <button
                        type="button"
                        onClick={handleCardClick}
                        className="block w-full text-left text-[15px] leading-5 font-bold text-[#111113] hover:text-[#D97706] cursor-pointer"
                      >
                        {item.title}
                      </button>
                    ) : (
                      <p className="text-[15px] leading-5 font-bold text-[#52525B]">
                        {item.title}
                      </p>
                    )}
                    <p className="text-[12.5px] text-[#52525B] mt-1 leading-4">
                      {item.summary}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#E5E7EB]/80 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#71717A]">{item.code}</span>
                  {stageMeta.isCompleted ? (
                    <button
                      type="button"
                      onClick={handleCardClick}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D] hover:underline cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>View / Print</span>
                    </button>
                  ) : isReachable ? (
                    <button
                      type="button"
                      onClick={handleCardClick}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#D97706] hover:underline cursor-pointer"
                    >
                      <span>Open Form</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="text-[11.5px] font-medium text-[#71717A]">
                      Unlocks later
                    </span>
                  )}
                </div>
              </div>

              {showArrow && (
                <div
                  aria-hidden="true"
                  className="hidden xl:flex items-center justify-center pointer-events-none absolute top-1/2 -translate-y-1/2 -right-3.5 w-3 text-[#CBD5E1]"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
          );
        };

        const firstRowForms = allFormsFlow.slice(0, 4);
        const secondRowForms = allFormsFlow.slice(4, 7);

        return (
          <div className="space-y-5">
            {/* Step-by-Step Forms Checklist (1 to 7) */}
            <div className="surface-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3.5">
                <div>
                  <h3 className="text-base font-bold text-[#111113]">
                    Step-by-Step Forms (Forms 1 to 7)
                  </h3>
                  <p className="text-[13px] text-[#52525B] mt-0.5">
                    Click <strong className="text-[#111113]">Open Form</strong> on the active step to
                    view or edit, or click <strong className="text-[#15803D]">View / Print</strong>{' '}
                    on completed forms.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {/* Row 1: Forms 1 to 4 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
                  {firstRowForms.map((item, idx) =>
                    renderFlowCard(item, idx < firstRowForms.length - 1),
                  )}
                </div>

                {/* Row 2: Forms 5 to 7 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:flex xl:justify-center gap-4 items-stretch">
                  {secondRowForms.map((item, idx) => (
                    <div key={item.fKey} className="xl:w-[calc((100%-48px)/4)] min-w-0">
                      {renderFlowCard(item, idx < secondRowForms.length - 1)}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Symmetrical Bottom Row: Clear Facility Approvals & Reason for Change */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              <div className="surface-card p-5 sm:p-6 flex flex-col justify-between gap-4 h-full">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                    <h3 className="text-[15px] font-bold text-[#111113]">
                      CFT Leader Approvals
                    </h3>
                    <span className="text-xs font-bold text-[#D97706]">
                      {record.form1.facilityScope}
                    </span>
                  </div>
                  <div className="divide-y divide-[#E5E7EB] text-[13px]">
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
                        <div key={track} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#111113]">{track} CFT Leader</span>
                            <StatusText status={status} />
                          </div>
                          {signName && (
                            <p className="text-xs font-mono text-[#52525B]">
                              Signed by {signName}
                              {signDate ? ` on ${signDate}` : ''}
                            </p>
                          )}
                          <p
                            className={`text-[12.5px] leading-5 ${
                              cftComment ? 'text-[#222222]' : 'text-[#71717A]'
                            }`}
                          >
                            {cftComment || 'No remarks recorded yet.'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <dl className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E5E7EB] text-xs">
                  <div>
                    <dt className="text-xs text-[#52525B]">Approval Status</dt>
                    <dd className="text-[13px] font-bold text-[#111113] mt-0.5 truncate">
                      {requiredTracks.every((t) => getFacilityApprovalStatus(record.form1, t) === 'Approved')
                        ? 'Approved'
                        : record.overallStatus === 'Returned' && record.currentStage === 'PCRF'
                          ? 'Returned'
                          : 'Waiting'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Plant Scope</dt>
                    <dd className="text-[13px] font-bold text-[#111113] mt-0.5 truncate">
                      {record.form1.facilityScope}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Initiator</dt>
                    <dd className="text-[13px] font-bold text-[#111113] mt-0.5 truncate">
                      {record.createdBy}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="surface-card p-5 sm:p-6 flex flex-col justify-between gap-4 h-full">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                    <h3 className="text-[15px] font-bold text-[#111113]">
                      Reason for Change &amp; Key Dates
                    </h3>
                    <span className="text-xs font-bold text-[#52525B]">
                      {record.form1.changeType}
                    </span>
                  </div>
                  <p className="text-[13.5px] text-[#111113] leading-6">
                    {record.form1.reasonForChange || 'No reason specified.'}
                  </p>
                </div>

                <dl className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E5E7EB] text-xs">
                  <div>
                    <dt className="text-xs text-[#52525B]">SOP Update</dt>
                    <dd className="text-[13px] font-bold text-[#111113] mt-0.5 break-words leading-snug">
                      {record.form1.changeReflectionInSOP
                        ? record.form1.sopDocumentRef || 'Updated'
                        : 'Pending'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Target Date</dt>
                    <dd className="text-[13px] font-mono font-bold tabular-nums text-[#111113] mt-0.5">
                      {record.dueDate}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Last Updated</dt>
                    <dd className="text-[13px] font-mono font-bold tabular-nums text-[#111113] mt-0.5">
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
            {isUnderReview &&
              roleCanApproveStage &&
              activeTab === recommendedTab && (
                <span className="inline-flex items-center px-2 py-0.5 rounded border text-[10.5px] font-semibold bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]">
                  Approval Edit Mode · Review or update entries below before deciding
                </span>
              )}
          </div>
          <button
            type="button"
            onClick={() => void handleOpenPrintView(activeTab as FormIdentifier)}
            className="btn-secondary h-8 px-3 text-xs shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-[#D97706]" />
            <span>Print View</span>
          </button>
        </div>
      )}

      {activeTab === 'form1' && (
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
          onPrintOfficial={() => void handleOpenPrintView('form1')}
        />
      )}

      {activeTab === 'form2' && (
        <FeasibilityReportForChangeRequest
          data={recordWithDrafts.form2}
          currentUser={user}
          stagePhase={effectivePhase}
          initiatorName={record.createdBy}
          reviewers={reviewers}
          saving={saving}
          readOnly={!isFormEditable('form2')}
          onSave={(val) => handleSave('form2', val)}
          onSilentSave={(val) => handleSilentSave('form2', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form2: val }))}
          onPrintOfficial={() => void handleOpenPrintView('form2')}
        />
      )}

      {activeTab === 'form3' && (
        <RiskAnalysisCheckSheet
          data={recordWithDrafts.form3}
          currentUser={user}
          stagePhase={effectivePhase}
          reviewers={reviewers}
          saving={saving}
          readOnly={!isFormEditable('form3')}
          onSave={(val) => handleSave('form3', val)}
          onSilentSave={(val) => handleSilentSave('form3', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form3: val }))}
          onPrintOfficial={() => void handleOpenPrintView('form3')}
        />
      )}

      {activeTab === 'form4' && (
        <TimingPlan
          data={recordWithDrafts.form4}
          currentUser={user}
          currentStage={record.currentStage}
          overallStatus={record.overallStatus}
          reviewers={reviewers}
          saving={saving}
          readOnly={!isFormEditable('form4')}
          onSave={(val) => handleSave('form4', val)}
          onSilentSave={(val) => handleSilentSave('form4', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form4: val }))}
          onPrintOfficial={() => void handleOpenPrintView('form4')}
        />
      )}

      {activeTab === 'form5' && (
        <ChecklistForManagingAndTrackingChange
          data={recordWithDrafts.form5}
          currentUser={user}
          reviewers={reviewers}
          saving={saving}
          readOnly={!isFormEditable('form5')}
          onSave={(val) => handleSave('form5', val)}
          onSilentSave={(val) => handleSilentSave('form5', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form5: val }))}
          onPrintOfficial={() => void handleOpenPrintView('form5')}
        />
      )}

      {activeTab === 'form6' && (
        <PtrInitiationForm
          data={recordWithDrafts.form6}
          currentUser={user}
          reviewers={reviewers}
          saving={saving}
          readOnly={!isFormEditable('form6')}
          onSave={(val) => handleSave('form6', val)}
          onSilentSave={(val) => handleSilentSave('form6', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form6: val }))}
          onPrintOfficial={() => void handleOpenPrintView('form6')}
        />
      )}

      {activeTab === 'form7' && (
        <PpapInitiationFormCumProductionReport
          data={recordWithDrafts.form7}
          currentUser={user}
          reviewers={reviewers}
          saving={saving}
          readOnly={!isFormEditable('form7')}
          onSave={(val) => handleSave('form7', val)}
          onSilentSave={(val) => handleSilentSave('form7', val)}
          onDraftChange={(val) => setFormDrafts((prev) => ({ ...prev, form7: val }))}
          onPrintOfficial={() => void handleOpenPrintView('form7')}
        />
      )}

      {/* CFT Meeting Workflow Step Guide (FILLING stage for CFT Team) */}
      {user.role === 'CFT' &&
        effectivePhase === 'FILLING' &&
        activeTab === recommendedTab &&
        /^form[2-7]$/.test(activeTab) && (
          <div className="surface-card px-5 py-3.5 bg-[#FFFBF5] border-[#FED7AA] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 font-semibold text-[#222222]">
              <span className="text-[#D97706]">CFT Meeting Flow:</span>
              <span className="px-2 py-0.5 rounded bg-white border border-[#E5E7EB]">
                1. Fill Form Details
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF]" />
              <span className="px-2 py-0.5 rounded bg-white border border-[#E5E7EB]">
                2. Select &amp; Approve CFT Members
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF]" />
              <span className="px-2 py-0.5 rounded bg-white border border-[#E5E7EB]">
                3. Submit to CFT Leader
              </span>
            </div>
            <span className="text-[#606770]">
              After CFT Leader approval, the next form unlocks automatically.
            </span>
          </div>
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
                onClick={() => void handleOpenPrintView(activeTab as FormIdentifier)}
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
