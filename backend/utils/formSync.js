const STAGE_ORDER = [
  'PCRF',
  'FEASIBILITY',
  'RISK_ANALYSIS',
  'CHANGE_CHECKLIST',
  'TIMING_PLAN',
  'PTR',
  'PPAP',
  'CLOSEOUT_SOPS',
  'CLOSURE',
];

const STAGE_LABELS = {
  PCRF: 'Change Initiation',
  FEASIBILITY: 'Feasibility Report',
  RISK_ANALYSIS: 'Risk Analysis',
  CHANGE_CHECKLIST: 'Change Tracking',
  TIMING_PLAN: 'Timing Plan',
  PTR: 'PTR Initiation',
  PPAP: 'PPAP Initiation',
  CLOSEOUT_SOPS: 'Update SOPs & Controls',
  CLOSURE: 'Plant Head Approval',
};

const STAGE_APPROVER_ROLES = {
  PCRF: ['HOD', 'HOF', 'COF', 'CFT_LEADER', 'ADMIN'],
  FEASIBILITY: ['CFT_LEADER', 'COF', 'ADMIN'],
  RISK_ANALYSIS: ['CFT_LEADER', 'ADMIN'],
  CHANGE_CHECKLIST: ['CFT_LEADER', 'HOD', 'COF', 'ADMIN'],
  TIMING_PLAN: ['CFT_LEADER', 'COF', 'ADMIN'],
  PTR: ['CFT_LEADER', 'HOD', 'ADMIN'],
  PPAP: ['CFT_LEADER', 'HOF', 'ADMIN'],
  CLOSEOUT_SOPS: ['CFT_LEADER', 'HOD', 'ADMIN'],
  CLOSURE: ['PLANT_HEAD', 'ADMIN'],
};

function getStageFillerRole(stageKey) {
  if (stageKey === 'PCRF') return 'INITIATOR';
  if (
    [
      'FEASIBILITY',
      'RISK_ANALYSIS',
      'CHANGE_CHECKLIST',
      'TIMING_PLAN',
      'PTR',
      'PPAP',
      'CLOSEOUT_SOPS',
    ].includes(stageKey)
  ) {
    return 'CFT';
  }
  return null;
}

function doesStageRequireInitiatorInput(stageKey) {
  return getStageFillerRole(stageKey) === 'INITIATOR';
}

function doesStageRequireCftInput(stageKey) {
  return getStageFillerRole(stageKey) === 'CFT';
}

function doesStageRequireFormInput(stageKey) {
  return getStageFillerRole(stageKey) === 'CFT';
}

function doesStageRequireCftMemberReview(_stageKey) {
  return false;
}

function getEffectiveStagePhase(record) {
  if (record?.stagePhase === 'FILLING' || record?.stagePhase === 'AWAITING_APPROVAL') {
    return record.stagePhase;
  }
  if (record?.stagePhase === 'CFT_MEMBER_REVIEW') {
    return 'AWAITING_APPROVAL';
  }
  if (record?.overallStatus === 'Returned' || record?.overallStatus === 'Draft') {
    return 'FILLING';
  }
  return 'AWAITING_APPROVAL';
}

function isInitiatorOwner(user, record) {
  if (!user || !record) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role === 'COMPANY') {
    return Boolean(user.companyId && record.companyId === user.companyId);
  }
  if (user.role === 'EMPLOYEE') {
    const empId = String(user.employeeId || '').trim().toLowerCase();
    const recEmpId = String(record.createdByEmployeeId || '').trim().toLowerCase();
    if (empId && recEmpId && empId === recEmpId) return true;
    const uName = String(user.name || '').trim().toLowerCase();
    const recName = String(record.createdBy || '').trim().toLowerCase();
    if (uName && recName && uName === recName) return true;
    return !recEmpId && !recName;
  }
  return false;
}

function getStageFormKey(stageKey) {
  switch (stageKey) {
    case 'PCRF':
      return 'form1';
    case 'FEASIBILITY':
      return 'form2';
    case 'RISK_ANALYSIS':
      return 'form3';
    case 'CHANGE_CHECKLIST':
    case 'CLOSEOUT_SOPS':
      return 'form5';
    case 'TIMING_PLAN':
      return 'form4';
    case 'PTR':
      return 'form6';
    case 'PPAP':
      return 'form7';
    default:
      return null;
  }
}

function getStageApproverLabel(stageKey, facilityScope) {
  switch (stageKey) {
    case 'PCRF':
      if (facilityScope === 'Foundry') return 'Foundry CFT Leader';
      if (facilityScope === 'Machine Shop') return 'Machine Shop CFT Leader';
      return 'Foundry & Machine Shop CFT Leaders';
    case 'FEASIBILITY':
      return 'CFT Leader (Feasibility Gate)';
    case 'RISK_ANALYSIS':
      return 'CFT Leader (Risk Review)';
    case 'CHANGE_CHECKLIST':
      return 'CFT Leader';
    case 'TIMING_PLAN':
      return 'CFT Leader';
    case 'PTR':
      return 'CFT Leader (PTR Gate)';
    case 'PPAP':
      return 'CFT Leader (PPAP Gate)';
    case 'CLOSEOUT_SOPS':
      return 'CFT Leader Verification';
    case 'CLOSURE':
      return 'Plant Head (Final Approval)';
    default:
      return 'Approving Authority';
  }
}

function canUserApproveFacilityTrack(user, track) {
  if (!user) return false;
  if (user.role === 'ADMIN' || user.role === 'COF') {
    return true;
  }
  if (user.role === 'HOF') {
    return track === 'Foundry' || user.facility === 'Foundry';
  }
  if (user.role === 'HOD' || user.role === 'CFT_LEADER') {
    if (user.facility === 'Foundry') return track === 'Foundry';
    if (user.facility === 'Machine Shop') return track === 'Machine Shop';
    return true;
  }
  return false;
}

function getRequiredTracksFromForm1(form1) {
  const scope = form1?.facilityScope;
  if (scope === 'Foundry') return ['Foundry'];
  if (scope === 'Machine Shop') return ['Machine Shop'];
  return ['Foundry', 'Machine Shop'];
}

function getTrackApprovalStatusFromForm1(form1, track) {
  if (!form1) return 'Pending';
  if (track === 'Foundry') {
    if (form1.foundryApprovalStatus) return form1.foundryApprovalStatus;
    if (form1.cftFoundryFeasibility === 'Feasible' && form1.cftLeaderFoundrySign) return 'Approved';
    if (form1.cftFoundryFeasibility === 'Not Feasible') return 'Rejected';
    return 'Pending';
  }
  if (form1.machineShopApprovalStatus) return form1.machineShopApprovalStatus;
  if (form1.cftMachineShopFeasibility === 'Feasible' && form1.cftLeaderMachineShopSign) return 'Approved';
  if (form1.cftMachineShopFeasibility === 'Not Feasible') return 'Rejected';
  return 'Pending';
}

function canUserEditStageForm(user, record, formKey) {
  if (!user || !record) return false;
  if (record.overallStatus === 'Closed' || record.overallStatus === 'Rejected') {
    return user.role === 'ADMIN';
  }
  if (user.role === 'ADMIN') return true;
  const phase = getEffectiveStagePhase(record);
  const activeFormKey = getStageFormKey(record.currentStage);
  if (!activeFormKey || activeFormKey !== formKey) return false;

  if (phase === 'FILLING') {
    const fillerRole = getStageFillerRole(record.currentStage);
    if (fillerRole === 'INITIATOR') {
      return isInitiatorOwner(user, record);
    }
    if (fillerRole === 'CFT') {
      return user.role === 'CFT';
    }
    return false;
  }

  if (phase === 'AWAITING_APPROVAL') {
    const allowedRoles = STAGE_APPROVER_ROLES[record.currentStage] || ['ADMIN'];
    if (!allowedRoles.includes(user.role)) return false;
    if (record.currentStage === 'PCRF') {
      const pendingTracks = getRequiredTracksFromForm1(record.form1).filter(
        (t) => getTrackApprovalStatusFromForm1(record.form1, t) !== 'Approved',
      );
      if (pendingTracks.length === 0) {
        return (
          canUserApproveFacilityTrack(user, 'Foundry') ||
          canUserApproveFacilityTrack(user, 'Machine Shop')
        );
      }
      return pendingTracks.some((t) => canUserApproveFacilityTrack(user, t));
    }
    return true;
  }

  return false;
}

function canUserSubmitStageForApproval(user, record) {
  if (!user || !record) return false;
  if (record.overallStatus === 'Closed' || record.overallStatus === 'Rejected') {
    return false;
  }
  if (getEffectiveStagePhase(record) !== 'FILLING') {
    return false;
  }
  if (user.role === 'ADMIN') return true;
  const fillerRole = getStageFillerRole(record.currentStage);
  if (fillerRole === 'INITIATOR') {
    return (user.role === 'COMPANY' || user.role === 'EMPLOYEE') && isInitiatorOwner(user, record);
  }
  if (fillerRole === 'CFT') {
    return user.role === 'CFT';
  }
  return false;
}

function hasCftMembersApprovalForStage(record) {
  if (!record) return { approved: false, reason: 'Change request is required.' };
  const stage = record.currentStage;
  if (stage === 'FEASIBILITY') {
    const selected = (record.form2?.cftSignatures || []).filter((s) => Boolean(s?.name?.trim()));
    const approvedCount = selected.filter((s) => Boolean(s.signed)).length;
    return selected.length >= 1 && approvedCount === selected.length
      ? { approved: true, reason: '' }
      : {
          approved: false,
          reason:
            selected.length === 0
              ? 'Please add and approve at least one CFT Member before submitting to the CFT Leader.'
              : 'Please approve all added CFT Members before submitting to the CFT Leader.',
        };
  }
  if (stage === 'RISK_ANALYSIS') {
    const selected = (record.form3?.cftSignatures || []).filter((s) => Boolean(s?.name?.trim()));
    const approvedCount = selected.filter((s) => Boolean(s.signed)).length;
    return selected.length >= 1 && approvedCount === selected.length
      ? { approved: true, reason: '' }
      : {
          approved: false,
          reason:
            selected.length === 0
              ? 'Please add and approve at least one CFT Member before submitting to the CFT Leader.'
              : 'Please approve all added CFT Members before submitting to the CFT Leader.',
        };
  }
  if (stage === 'CHANGE_CHECKLIST' || stage === 'CLOSEOUT_SOPS') {
    const signOffs = record.form5?.signOffs || [];
    const selectedCount = signOffs.filter((s) => Boolean(s?.name?.trim())).length;
    const approvedCount = signOffs.filter(
      (s) => Boolean(s?.name?.trim() && s?.sign?.trim()),
    ).length;
    return approvedCount >= 1 && approvedCount === selectedCount
      ? { approved: true, reason: '' }
      : {
          approved: false,
          reason:
            'Please add and approve CFT Members before submitting to the CFT Leader.',
        };
  }
  if (stage === 'TIMING_PLAN') {
    const selectedMembers = (record.form4?.cftMembers || []).filter((m) =>
      Boolean(m && m.trim()),
    ).length;
    return Boolean(record.form4?.cftMembersApproved) && selectedMembers >= 1
      ? { approved: true, reason: '' }
      : {
          approved: false,
          reason:
            'Please add and approve at least one CFT Member before submitting to the CFT Leader.',
        };
  }
  if (stage === 'PTR') {
    const approvals = record.form6?.coreTeamApprovals || [];
    const signedCount = approvals.filter(
      (row) =>
        Boolean(row.ptr1Sign?.trim() && row.ptr1Status && row.ptr1Status !== 'Pending') ||
        Boolean(row.ptr2Sign?.trim() && row.ptr2Status && row.ptr2Status !== 'Pending') ||
        Boolean(row.ptr3Sign?.trim() && row.ptr3Status && row.ptr3Status !== 'Pending'),
    ).length;
    return signedCount >= 1
      ? { approved: true, reason: '' }
      : {
          approved: false,
          reason:
            'Please record CFT Member approvals in the Core Team table before submitting to the CFT Leader.',
        };
  }
  if (stage === 'PPAP') {
    const signOffs = record.form7?.coreTeamSignOffs || [];
    const selectedCount = signOffs.filter((s) => Boolean(s?.name?.trim())).length;
    const approvedCount = signOffs.filter(
      (s) => Boolean(s?.name?.trim() && s?.date?.trim()),
    ).length;
    return approvedCount >= 1 && approvedCount === selectedCount
      ? { approved: true, reason: '' }
      : {
          approved: false,
          reason:
            'Please add and approve CFT Members before submitting to the CFT Leader.',
        };
  }
  return { approved: true, reason: '' };
}

function canUserReviewCftTrack(_user, _track) {
  return false;
}

function normWeeks(arr) {
  if (Array.isArray(arr)) return Array.from({ length: 24 }, (_, i) => Boolean(arr[i]));
  return Array.from({ length: 24 }, () => false);
}

function hydrateChangeRequest(row, forms = {}) {
  const safeParse = (raw, fallback) => {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const f1 = forms.form1 || {};
  const f2 = forms.form2 || {};
  const f3 = forms.form3 || {};
  const f4 = forms.form4 || {};
  const f5 = forms.form5 || {};
  const f6 = forms.form6 || {};
  const f7 = forms.form7 || {};

  return {
    id: row.id,
    pcrfNo: row.pcrfNo,
    companyId: row.companyId || '',
    companyName: row.companyName || 'Sakthi Auto Component Limited',
    title: row.title,
    priority: row.priority,
    createdBy: row.createdBy,
    createdByEmployeeId: row.createdByEmployeeId,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString().slice(0, 10) : '',
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString().slice(0, 10) : '',
    dueDate: row.dueDate,
    currentStage: row.currentStage,
    stagePhase: getEffectiveStagePhase(row),
    cftMemberReview: safeParse(row.cftMemberReviewJson, { status: 'Pending' }),
    overallStatus: row.overallStatus,
    workflow: safeParse(row.workflowJson, []),
    documents: safeParse(row.documentsJson, []),
    activityHistory: safeParse(row.activityHistoryJson, []),
    form1: {
      ...f1,
      classifications: Array.isArray(f1.classifications) ? f1.classifications : ['Method'],
      particularsRows: Array.isArray(f1.particularsRows) ? f1.particularsRows : [],
    },
    form2: {
      ...f2,
      requirements: Array.isArray(f2.requirements) ? f2.requirements : [],
      cftSignatures: Array.isArray(f2.cftSignatures) ? f2.cftSignatures : [],
      conclusion: f2.conclusion || 'PENDING',
    },
    form3: {
      ...f3,
      riskRows: Array.isArray(f3.riskRows) ? f3.riskRows : [],
      cftSignatures: Array.isArray(f3.cftSignatures) ? f3.cftSignatures : [],
      conclusion: f3.conclusion || 'Pending',
      overallRiskLevel: f3.overallRiskLevel || 'L',
    },
    form4: {
      ...f4,
      productTypeFlags: Array.isArray(f4.productTypeFlags) ? f4.productTypeFlags : [],
      monthLabels:
        Array.isArray(f4.monthLabels) && f4.monthLabels.length === 6
          ? f4.monthLabels
          : ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'],
      customerTimelineWeeks: normWeeks(f4.customerTimelineWeeks),
      internalTimelineWeeks: normWeeks(f4.internalTimelineWeeks),
      tier2TimelineWeeks: normWeeks(f4.tier2TimelineWeeks),
      activities: Array.isArray(f4.activities)
        ? f4.activities.map((a, i) => ({
            ...a,
            id: a?.id || `tp-act-${i + 1}`,
            plannedWeeks: normWeeks(a?.plannedWeeks),
            actualWeeks: normWeeks(a?.actualWeeks),
          }))
        : [],
      reviewMode: Array.isArray(f4.reviewMode) ? f4.reviewMode : [],
      cftMembers: Array.from({ length: 6 }, (_, i) =>
        Array.isArray(f4.cftMembers) ? String(f4.cftMembers[i] ?? '') : '',
      ),
      goForNextPhase: f4.goForNextPhase || 'Pending',
    },
    form5: {
      ...f5,
      items: Array.isArray(f5.items) ? f5.items : [],
      informedTo: {
        customer: Boolean(f5.informedTo?.customer),
        marketing: Boolean(f5.informedTo?.marketing),
        planning: Boolean(f5.informedTo?.planning),
        production: Boolean(f5.informedTo?.production),
        qa: Boolean(f5.informedTo?.qa),
        qc: Boolean(f5.informedTo?.qc),
      },
      signOffs: Array.isArray(f5.signOffs) ? f5.signOffs : [],
    },
    form6: {
      ...f6,
      ptr1: { required: 'Yes', meetsDrawingReq: 'Pending', sampleSubmissionReq: 'No', sampleStatus: 'Pending', ...(f6.ptr1 || {}) },
      ptr2: { required: 'No', meetsDrawingReq: 'Pending', sampleSubmissionReq: 'No', sampleStatus: 'Pending', ...(f6.ptr2 || {}) },
      ptr3: { required: 'No', meetsDrawingReq: 'Pending', sampleSubmissionReq: 'No', sampleStatus: 'Pending', ...(f6.ptr3 || {}) },
      coreTeamApprovals: Array.isArray(f6.coreTeamApprovals) ? f6.coreTeamApprovals : [],
    },
    form7: {
      ...f7,
      coreTeamSignOffs: Array.isArray(f7.coreTeamSignOffs) ? f7.coreTeamSignOffs : [],
    },
  };
}

function syncDownstreamFromPCRF(form1, existingForms) {
  const partDisplay =
    form1.partName && form1.partNo
      ? `${form1.partName} / ${form1.partNo}`
      : form1.partName || form1.partNo || '';

  return {
    form2: {
      ...existingForms.form2,
      slNo: form1.pcrfNo,
      from: form1.department || existingForms.form2?.from || '',
      partName: form1.partName,
      partNo: form1.partNo,
      customer: form1.customer,
      categoryOfChange:
        existingForms.form2?.categoryOfChange ||
        `${form1.changeType || 'Process'} — ${form1.facilityScope || 'Machine Shop'}`,
    },
    form3: {
      ...existingForms.form3,
      partName: form1.partName,
      partNo: form1.partNo,
      customer: form1.customer,
    },
    form4: {
      ...existingForms.form4,
      drawingPartNo: form1.partNo,
      productName: form1.partName,
      customer: form1.customer,
    },
    form5: {
      ...existingForms.form5,
      productCode: form1.partNo,
      productDescription: form1.partName,
      customerName: form1.customer,
      customerPartNo: form1.partNo,
      changeCategoryType:
        form1.changeType === 'Product'
          ? 'Prod. Change'
          : form1.changeType === 'Design' || form1.changeType === 'Process & Product'
          ? 'Desg. Change'
          : existingForms.form5?.changeCategoryType &&
            existingForms.form5.changeCategoryType !== 'Proc. & Prod. Change'
          ? existingForms.form5.changeCategoryType
          : 'Proc. Change',
    },
    form6: {
      ...existingForms.form6,
      from: form1.requisitionBy || existingForms.form6?.from || '',
      department: form1.department || existingForms.form6?.department || '',
      customer: form1.customer,
      partNameNumber: partDisplay,
      reason: form1.reasonForChange || existingForms.form6?.reason || '',
    },
    form7: {
      ...existingForms.form7,
      from: form1.requisitionBy || existingForms.form7?.from || '',
      department: form1.department || existingForms.form7?.department || '',
      customer: form1.customer,
      partNameNumber: partDisplay,
      reason: form1.reasonForChange || existingForms.form7?.reason || '',
    },
  };
}

module.exports = {
  STAGE_ORDER,
  STAGE_LABELS,
  STAGE_APPROVER_ROLES,
  getStageFillerRole,
  doesStageRequireInitiatorInput,
  doesStageRequireCftInput,
  doesStageRequireFormInput,
  doesStageRequireCftMemberReview,
  getEffectiveStagePhase,
  getStageFormKey,
  getStageApproverLabel,
  isInitiatorOwner,
  canUserEditStageForm,
  canUserSubmitStageForApproval,
  hasCftMembersApprovalForStage,
  canUserReviewCftTrack,
  canUserApproveFacilityTrack,
  hydrateChangeRequest,
  syncDownstreamFromPCRF,
};
