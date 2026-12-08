const STAGE_ORDER = [
  'PCRF',
  'CHANGE_CHECKLIST',
  'FEASIBILITY',
  'RISK_ANALYSIS',
  'INTERNAL_APPROVAL',
  'TIMING_PLAN',
  'PTR',
  'PPAP',
  'CLOSEOUT_SOPS',
  'CLOSURE',
];

const STAGE_LABELS = {
  PCRF: 'Change Initiation',
  CHANGE_CHECKLIST: 'Change Tracking',
  FEASIBILITY: 'Feasibility Report',
  RISK_ANALYSIS: 'Risk Analysis',
  INTERNAL_APPROVAL: 'Unit Head Approval',
  TIMING_PLAN: 'Timing Plan',
  PTR: 'PTR Initiation',
  PPAP: 'PPAP Initiation',
  CLOSEOUT_SOPS: 'SOP & Control Update',
  CLOSURE: 'Final Closure',
};

const STAGE_APPROVER_ROLES = {
  PCRF: ['HOD', 'HOF', 'COF', 'CFT', 'CFT_LEADER', 'ADMIN'],
  CHANGE_CHECKLIST: ['CFT', 'CFT_LEADER', 'HOD', 'COF', 'ADMIN'],
  FEASIBILITY: ['CFT', 'CFT_LEADER', 'COF', 'ADMIN'],
  RISK_ANALYSIS: ['CFT', 'CFT_LEADER', 'ADMIN'],
  INTERNAL_APPROVAL: ['PLANT_HEAD', 'HOF', 'COF', 'ADMIN'],
  TIMING_PLAN: ['CFT_LEADER', 'PLANT_HEAD', 'COF', 'ADMIN'],
  PTR: ['CFT', 'CFT_LEADER', 'HOD', 'ADMIN'],
  PPAP: ['CFT_LEADER', 'PLANT_HEAD', 'HOF', 'CFT', 'ADMIN'],
  CLOSEOUT_SOPS: ['CFT', 'CFT_LEADER', 'HOD', 'PLANT_HEAD', 'ADMIN'],
  CLOSURE: ['PLANT_HEAD', 'CFT_LEADER', 'ADMIN'],
};

function doesStageRequireInitiatorInput(stageKey) {
  return [
    'CHANGE_CHECKLIST',
    'FEASIBILITY',
    'RISK_ANALYSIS',
    'TIMING_PLAN',
    'PTR',
    'PPAP',
    'CLOSEOUT_SOPS',
  ].includes(stageKey);
}

function getEffectiveStagePhase(record) {
  if (record?.stagePhase === 'FILLING' || record?.stagePhase === 'AWAITING_APPROVAL') {
    return record.stagePhase;
  }
  if (record?.overallStatus === 'Returned' || record?.overallStatus === 'Draft') {
    return 'FILLING';
  }
  return 'AWAITING_APPROVAL';
}

function getStageFormKey(stageKey) {
  switch (stageKey) {
    case 'PCRF':
    case 'INTERNAL_APPROVAL':
      return 'form1';
    case 'CHANGE_CHECKLIST':
    case 'CLOSEOUT_SOPS':
      return 'form5';
    case 'FEASIBILITY':
      return 'form2';
    case 'RISK_ANALYSIS':
      return 'form3';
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
      if (facilityScope === 'Foundry') return 'Foundry CFT';
      if (facilityScope === 'Machine Shop') return 'Machine Shop CFT';
      return 'Foundry & Machine Shop CFT';
    case 'CHANGE_CHECKLIST':
      return 'CFT / HOD';
    case 'FEASIBILITY':
      return 'CFT Feasibility Gate';
    case 'RISK_ANALYSIS':
      return 'CFT Risk Review';
    case 'INTERNAL_APPROVAL':
      return 'Unit Head / Plant Head';
    case 'TIMING_PLAN':
      return 'CFT Leader / Plant Head';
    case 'PTR':
      return 'CFT PTR Gate';
    case 'PPAP':
      return 'CFT / Plant Head PPAP Gate';
    case 'CLOSEOUT_SOPS':
      return 'CFT / HOD Verification';
    case 'CLOSURE':
      return 'Plant Head / CFT Leader';
    default:
      return 'Approving Authority';
  }
}

function canUserEditStageForm(user, record, formKey) {
  if (!user || !record) return false;
  if (record.overallStatus === 'Closed' || record.overallStatus === 'Rejected') {
    return user.role === 'ADMIN';
  }
  if (user.role === 'ADMIN') return true;
  const phase = getEffectiveStagePhase(record);
  const activeFormKey = getStageFormKey(record.currentStage);

  if (user.role === 'EMPLOYEE') {
    return phase === 'FILLING' && activeFormKey === formKey;
  }
  if (user.role === 'COMPANY') {
    if (!user.companyId || record.companyId !== user.companyId) return false;
    return phase === 'FILLING' && activeFormKey === formKey;
  }
  return true;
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
  if (user.role === 'COMPANY') {
    return Boolean(user.companyId && record.companyId === user.companyId);
  }
  if (user.role === 'EMPLOYEE') return true;
  return ['CFT', 'CFT_LEADER', 'HOD', 'COF', 'HOF'].includes(user.role);
}

function canUserApproveFacilityTrack(user, track) {
  if (!user) return false;
  if (user.role === 'ADMIN' || user.role === 'CFT_LEADER' || user.role === 'COF') {
    return true;
  }
  if (user.role === 'HOF') {
    return track === 'Foundry' || user.facility === 'Foundry';
  }
  if (user.role === 'HOD' || user.role === 'CFT') {
    if (user.facility === 'Foundry') return track === 'Foundry';
    if (user.facility === 'Machine Shop') return track === 'Machine Shop';
    return true;
  }
  return false;
}

function hydrateChangeRequest(row, forms = {}) {
  const safeParse = (raw, fallback) => {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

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
    overallStatus: row.overallStatus,
    workflow: safeParse(row.workflowJson, []),
    documents: safeParse(row.documentsJson, []),
    activityHistory: safeParse(row.activityHistoryJson, []),
    form1: forms.form1 || {},
    form2: forms.form2 || {},
    form3: forms.form3 || {},
    form4: forms.form4 || {},
    form5: forms.form5 || {},
    form6: forms.form6 || {},
    form7: forms.form7 || {},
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
          : form1.changeType === 'Process & Product'
          ? 'Proc. & Prod. Change'
          : existingForms.form5?.changeCategoryType || 'Proc. Change',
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
  doesStageRequireInitiatorInput,
  getEffectiveStagePhase,
  getStageFormKey,
  getStageApproverLabel,
  canUserEditStageForm,
  canUserSubmitStageForApproval,
  canUserApproveFacilityTrack,
  hydrateChangeRequest,
  syncDownstreamFromPCRF,
};
