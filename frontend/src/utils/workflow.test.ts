import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWorkflowDecision,
  canAdvancePTRStage,
  canUserApproveFacilityTrack,
  canUserApproveStage,
  canUserEditStageForm,
  canUserRaiseChangeType,
  canUserRaiseFacilityScope,
  canUserSubmitStageForApproval,
  computeChecklistProgress,
  computeOverallRisk,
  createDefaultChecklistItems,
  createDefaultFeasibilityRequirements,
  createDefaultRiskPoints,
  createDefaultTimingActivities,
  createEmptyOfficialFormTemplate,
  createEmptyWeeks,
  createInitialWorkflow,
  dedupeChangeRequests,
  doesStageRequireCftMemberReview,
  filterReviewersForProcess,
  formatNotificationForDisplay,
  generateChangeRequestNumber,
  getAllowedChangeTypes,
  getFacilityTrackDisplayText,
  getAllowedFacilityScopes,
  getAvailableFormsForDocumentCenter,
  getChangeRequestsListForUser,
  getDashboardBuckets,
  getDashboardRecordPhaseLabel,
  getDocumentRecordDate,
  getEffectiveStagePhase,
  getPendingCftReviewTracks,
  getPendingFacilityTracks,
  getStageFormDisplay,
  hasCftMembersApprovalForStage,
  isInitiatorOwner,
  isRecordPendingApprovalForUser,
  isRecordPendingCftReviewForUser,
  matchesDocumentDateFilter,
  normalizeChangeRequestRecord,
  partitionChangeRequestsActiveAndCompleted,
  REQUIRED_CFT_MEMBER_APPROVALS,
  resolveProcessScopeForChange,
  submitStageForApproval,
  syncInterconnectedFields,
  WORKFLOW_STAGE_ORDER,
} from './workflow';
import type { ChangeRequestRecord, Form6PTR, ReviewerRecord, UserAccount } from '../types/pcms';

function makeDummyRecord(): ChangeRequestRecord {
  return {
    id: 'cr-test',
    pcrfNo: 'PCRF-2026-999',
    title: 'Test Change',
    priority: 'High',
    createdBy: 'R. Karthik',
    createdByEmployeeId: 'EMP101',
    createdAt: '2026-11-01',
    updatedAt: '2026-11-01',
    dueDate: '2026-12-15',
    currentStage: 'PCRF',
    overallStatus: 'In Review',
    workflow: createInitialWorkflow(),
    form1: {
      pcrfNo: 'PCRF-2026-999',
      requisitionBy: 'R. Karthik',
      requisitionerSign: 'R. Karthik',
      department: 'Machine Shop',
      requisitionerHodSign: '',
      date: '2026-11-01',
      customer: 'Tata Motors',
      partName: 'Steering Knuckle LH',
      partNo: 'SA-SK-4410',
      classifications: ['Method', 'Machine'],
      changeType: 'Process',
      facilityScope: 'Machine Shop',
      particularsRows: [
        {
          id: 'p1',
          particulars: 'Machining Cycle Time Optimization',
          currentStatus: '142 sec',
          changeRequired: '118 sec with carbide insert',
          targetFacility: 'M',
        },
      ],
      reasonForChange: 'Reduce cycle time bottleneck on VMC Line 3',
      reasonFacilityApplicable: 'Machine Shop',
      cftCommentsFoundry: '',
      cftFoundryFeasibility: 'Pending',
      cftLeaderFoundrySign: '',
      cftLeaderFoundryDate: '',
      cftCommentsMachineShop: '',
      cftMachineShopFeasibility: 'Pending',
      cftLeaderMachineShopSign: '',
      cftLeaderMachineShopDate: '',
      internalApprovalStatus: 'Pending',
      internalApprovalOtherText: '',
      approvingAuthority: '',
      approvingAuthoritySign: '',
      plantHeadApproval: 'Pending',
      plantHeadSign: '',
      customerCommunicationDetail: '',
      changeReflectionInSOP: false,
      sopDocumentRef: '',
      forwardedTo: 'CFT',
    },
    form2: {
      slNo: '',
      date: '2026-11-01',
      from: '',
      to: 'CFT',
      partName: '',
      partNo: '',
      customer: '',
      categoryOfChange: '',
      requirements: createDefaultFeasibilityRequirements(),
      additionalResourceRequirement: '',
      conclusion: 'PENDING',
      cftSignatures: [],
      comments: '',
      forwardedTo: 'CFT Leader',
      acknowledgementStatus: 'Pending',
      acknowledgementDate: '',
    },
    form3: {
      partName: '',
      partNo: '',
      customer: '',
      date: '2026-11-01',
      riskRows: createDefaultRiskPoints(),
      conclusion: 'Pending',
      overallRiskLevel: 'L',
      cftSignatures: [],
    },
    form4: {
      projectName: '',
      drawingPartNo: '',
      productName: '',
      customer: '',
      preparedDate: '2026-11-01',
      lastRevDate: '2026-11-01',
      revision: '00',
      productTypeFlags: ['B'],
      monthLabels: ['Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'],
      customerTimelineWeeks: createEmptyWeeks(),
      customerTimelineRemarks: '',
      internalTimelineWeeks: createEmptyWeeks(),
      internalTimelineRemarks: '',
      tier2TimelineWeeks: createEmptyWeeks(),
      tier2TimelineRemarks: '',
      activities: createDefaultTimingActivities(),
      reviewMode: ['Initial Plan'],
      cftMembers: ['', '', '', '', '', ''],
      remarks: '',
      goForNextPhase: 'Pending',
      cftLeaderSign: '',
      plantHeadSign: '',
    },
    form5: {
      productCode: '',
      productDescription: '',
      customerName: '',
      customerPartNo: '',
      changeCategoryType: 'Proc. Change',
      items: createDefaultChecklistItems(),
      actualImplementationDate: '',
      actionsOnStockProduced: '',
      actionsOnToolings: '',
      otherRemarks: '',
      informedTo: {
        customer: false,
        marketing: false,
        planning: false,
        production: false,
        qa: false,
        qc: false,
      },
      cftCoreTeamNote: '',
      preparedOnDate: '',
      signOffs: [
        { sign: '', name: '', title: '' },
        { sign: '', name: '', title: '' },
        { sign: '', name: '', title: '' },
      ],
    },
    form6: {
      date: '2026-11-01',
      from: '',
      department: '',
      to: 'CFT',
      customer: '',
      partNameNumber: '',
      revNumber: 'Rev 03',
      reason: '',
      requestDate: '2026-11-01',
      requestSignature: '',
      ptr1: {
        required: 'Yes',
        productionRunDate: '',
        quantityProduced: '5 Nos',
        meetsDrawingReq: 'Pending',
        sampleSubmissionReq: 'Yes',
        sampleSubmittedDate: '',
        sampleStatus: 'Pending',
        actionPlanComments: '',
      },
      ptr2: {
        required: 'Yes',
        productionRunDate: '',
        quantityProduced: '25 Nos',
        meetsDrawingReq: 'Pending',
        sampleSubmissionReq: 'Yes',
        sampleSubmittedDate: '',
        sampleStatus: 'Pending',
        actionPlanComments: '',
      },
      ptr3: {
        required: 'Yes',
        productionRunDate: '',
        quantityProduced: '50 Nos',
        meetsDrawingReq: 'Pending',
        sampleSubmissionReq: 'Yes',
        sampleSubmittedDate: '',
        sampleStatus: 'Pending',
        actionPlanComments: '',
      },
      coreTeamApprovals: [],
      cftComments: '',
      breakPointDate: '',
      invoiceDetails: '',
      identificationOnPartBoxTrolley: '',
    },
    form7: {
      date: '2026-11-01',
      from: '',
      department: '',
      to: 'CFT',
      customer: '',
      partNameNumber: '',
      revNumber: 'Rev 03',
      reason: '',
      requestDate: '2026-11-01',
      requestSignature: '',
      firstProductionRunDate: '',
      quantityProduced: '300 Nos',
      cycleTimeProductionRate: '',
      pfdNumber: '',
      pfdRevNo: '',
      pfdDate: '',
      controlPlanNumber: '',
      controlPlanRevNo: '',
      controlPlanDate: '',
      deviationsToProcessFlow: 'No',
      processFlowDeviationNature: '',
      deviationsToControlPlan: 'No',
      controlPlanDeviationNature: '',
      pswInternalApprovalDate: '',
      submissionRequired: 'Yes',
      submissionStatus: 'Pending',
      productDispatchAuthBy: '',
      coreTeamSignOffs: [],
    },
    documents: [],
    activityHistory: [],
  };
}

test('syncInterconnectedFields propagates PCRF metadata across Forms 2-7', () => {
  const synced = syncInterconnectedFields(makeDummyRecord());
  assert.equal(synced.form2.slNo, 'PCRF-2026-999');
  assert.equal(synced.form2.partName, 'Steering Knuckle LH');
  assert.equal(synced.form3.partNo, 'SA-SK-4410');
  assert.equal(synced.form4.customer, 'Tata Motors');
  assert.equal(synced.form5.productCode, 'SA-SK-4410');
  assert.equal(synced.form6.partNameNumber, 'Steering Knuckle LH / SA-SK-4410');
  assert.equal(synced.form7.reason, 'Reduce cycle time bottleneck on VMC Line 3');
});

test('computeOverallRisk starts unrated and escalates overall risk level to H when any risk point is HIGH', () => {
  const catalog = createDefaultRiskPoints();
  assert.equal(catalog.length, 18);
  assert.equal(catalog.every((r) => r.riskLevel === ''), true);
  assert.equal(computeOverallRisk([catalog[0]]).unratedCount, 1);

  const selected: typeof catalog = [
    { ...catalog[0], riskLevel: 'LOW' },
  ];
  assert.equal(computeOverallRisk(selected).overallRiskLevel, 'L');
  assert.equal(computeOverallRisk(selected).unratedCount, 0);
  selected.push({ ...catalog[3], riskLevel: 'MEDIUM' });
  assert.equal(computeOverallRisk(selected).overallRiskLevel, 'M');
  selected.push({ ...catalog[5], riskLevel: 'HIGH' });
  const res = computeOverallRisk(selected);
  assert.equal(res.overallRiskLevel, 'H');
  assert.equal(res.highCount, 1);
  assert.equal(res.evaluatedCount, 3);
  assert.equal(res.unratedCount, 0);
});

test('computeChecklistProgress handles 33 items across 4 stages, selective added items, and No -> Terminate rule', () => {
  const items = createDefaultChecklistItems();
  assert.equal(items.length, 33);
  const allNo = items.map((item) => ({ ...item, isAffected: 'No' as const }));
  const progress = computeChecklistProgress(allNo);
  assert.equal(progress.percentComplete, 100);
  assert.equal(progress.shouldTerminateChecklist, true);

  // Selective 4-stage add-only tracking: only 2 changes added, 1 completed with actualDate
  const selective = items.map((item, idx) =>
    idx === 0
      ? { ...item, isAffected: 'Yes' as const, actualDate: '2026-11-12' }
      : idx === 10
      ? { ...item, isAffected: 'Yes' as const, actualDate: '' }
      : item,
  );
  const selectiveProgress = computeChecklistProgress(selective);
  assert.equal(selectiveProgress.affectedYes, 2);
  assert.equal(selectiveProgress.completedAffected, 1);
  assert.equal(selectiveProgress.affectedPercentComplete, 50);
});

test('canAdvancePTRStage enforces PTR 1 -> PTR 2 -> PTR 3 progression', () => {
  const ptr: Form6PTR = makeDummyRecord().form6;
  assert.equal(canAdvancePTRStage(ptr, 'ptr2').allowed, false);
  ptr.ptr1.sampleStatus = 'OK';
  assert.equal(canAdvancePTRStage(ptr, 'ptr2').allowed, true);
  assert.equal(canAdvancePTRStage(ptr, 'ptr3').allowed, false);
  ptr.ptr2.sampleStatus = 'OK';
  assert.equal(canAdvancePTRStage(ptr, 'ptr3').allowed, true);
});

test('RBAC and MCMS 7-stage + 3 CFT decision gate workflow progression work as expected', () => {
  assert.equal(canUserApproveStage('EMPLOYEE', 'PCRF'), false);
  assert.equal(canUserApproveStage('CFT', 'PCRF'), false);
  assert.equal(canUserApproveStage('CFT', 'FEASIBILITY'), false);
  assert.equal(canUserApproveStage('CFT', 'CLOSURE'), false);
  assert.equal(canUserApproveStage('HOD', 'PCRF'), true);
  assert.equal(canUserApproveStage('PLANT_HEAD', 'CLOSURE'), true);
  assert.equal(canUserApproveStage('PLANT_HEAD', 'PCRF'), false);
  assert.equal(canUserApproveStage('PLANT_HEAD', 'TIMING_PLAN'), false);
  assert.equal(canUserApproveStage('PLANT_HEAD', 'PPAP'), false);
  assert.equal(canUserApproveStage('HOF', 'FEASIBILITY'), false);
  assert.equal(canUserApproveStage('COF', 'FEASIBILITY'), true);
  assert.equal(canUserApproveStage('CFT_LEADER', 'CLOSEOUT_SOPS'), true);

  // Stage 01 Change Initiation -> Stage 02 Feasibility Report
  const rec = makeDummyRecord();
  const s2 = applyWorkflowDecision(rec, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Initiation verified');
  assert.equal(s2.currentStage, 'FEASIBILITY');
  assert.equal(s2.workflow[0].status, 'COMPLETED');
  assert.equal(s2.workflow[1].status, 'IN_PROGRESS');

  // CFT Gate 1 (Feasible? = No) -> Rejected with documented reasons
  const rejectedAtFeasibility = applyWorkflowDecision(
    s2,
    'REJECT',
    'D. Prakash Raj',
    'CFT_LEADER',
    'Spindle load exceeds VMC capability',
  );
  assert.equal(rejectedAtFeasibility.overallStatus, 'Rejected');

  // CFT Gate 1 (Feasible? = Yes) -> Stage 03 Risk Analysis
  const s3 = applyWorkflowDecision(s2, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Feasible');
  assert.equal(s3.currentStage, 'RISK_ANALYSIS');

  // Stage 03 Risk Analysis -> Stage 04 Change Tracking
  const s4 = applyWorkflowDecision(s3, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Risk Level L - Ok');
  assert.equal(s4.currentStage, 'CHANGE_CHECKLIST');

  // Stage 04 Change Tracking -> Stage 05 Timing Plan
  const s5 = applyWorkflowDecision(s4, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Tracking initialized');
  assert.equal(s5.currentStage, 'TIMING_PLAN');

  // Stage 05 Timing Plan -> Stage 06 PTR Initiation
  const s6 = applyWorkflowDecision(s5, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Timing plan locked');
  assert.equal(s6.currentStage, 'PTR');

  // CFT Gate 2 (PTR OK? = No: revise & re-trial) -> Loops back to Stage 06 PTR Initiation
  const ptrLoopback = applyWorkflowDecision(s6, 'RETURN', 'D. Prakash Raj', 'CFT_LEADER', 'No: revise & re-trial');
  assert.equal(ptrLoopback.currentStage, 'PTR');
  assert.equal(ptrLoopback.overallStatus, 'Returned');

  // CFT Gate 2 (PTR OK? = Ok) -> Stage 07 PPAP Initiation
  const s7 = applyWorkflowDecision(s6, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'PTR 1-3 OK');
  assert.equal(s7.currentStage, 'PPAP');

  // CFT Gate 3 (PPAP OK? = No: Revise and resubmit PPAP) -> Loops back to Stage 07 PPAP Initiation
  const ppapLoopback = applyWorkflowDecision(s7, 'RETURN', 'D. Prakash Raj', 'CFT_LEADER', 'Revise dimensional report');
  assert.equal(ppapLoopback.currentStage, 'PPAP');
  assert.equal(ppapLoopback.overallStatus, 'Returned');

  // CFT Gate 3 (PPAP OK? = Yes) -> Close-Out: Update SOPs & controls
  const co1 = applyWorkflowDecision(s7, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'PPAP PSW approved');
  assert.equal(co1.currentStage, 'CLOSEOUT_SOPS');

  // Close-Out 1 (Update SOPs & controls tracked via Change Tracking) -> Close-Out 2: Close & record impact
  const co2 = applyWorkflowDecision(co1, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'SOPs & Change Tracking updated');
  assert.equal(co2.currentStage, 'CLOSURE');

  // Close-Out 2 (Plant Head Approval on 01 Change Initiation & close) -> Final Closed status
  const closed = applyWorkflowDecision(co2, 'APPROVE', 'N. Chandrasekhar', 'PLANT_HEAD', 'Impact recorded and closed');
  assert.equal(closed.overallStatus, 'Closed');
  assert.equal(closed.form1.plantHeadApproval, 'Approved');
});

test('User changeAccess permissions restrict Process, Product, and Design requisitions', () => {
  assert.deepEqual(getAllowedChangeTypes('Process'), ['Process']);
  assert.deepEqual(getAllowedChangeTypes('Product'), ['Product']);
  assert.deepEqual(getAllowedChangeTypes('Design'), ['Design']);
  assert.deepEqual(getAllowedChangeTypes('Both'), [
    'Process',
    'Product',
    'Design',
  ]);
  assert.equal(canUserRaiseChangeType({ role: 'EMPLOYEE', changeAccess: 'Process' }, 'Product'), false);
  assert.equal(
    canUserRaiseChangeType({ role: 'EMPLOYEE', changeAccess: 'Process' }, 'Design'),
    false,
  );
  assert.equal(
    canUserRaiseChangeType({ role: 'EMPLOYEE', changeAccess: 'Design' }, 'Design'),
    true,
  );
  assert.equal(
    canUserRaiseChangeType({ role: 'EMPLOYEE', changeAccess: 'Both' }, 'Design'),
    true,
  );
  // Admin always has full access
  assert.equal(canUserRaiseChangeType({ role: 'ADMIN', changeAccess: 'Process' }, 'Product'), true);
});

test('syncInterconnectedFields propagates Design change type to Form 2 and Form 5', () => {
  const rec = makeDummyRecord();
  rec.form1.changeType = 'Design';
  const synced = syncInterconnectedFields(rec);
  assert.equal(synced.form5.changeCategoryType, 'Desg. Change');
  assert.match(synced.form2.categoryOfChange, /Design/);
});

test('Stage 1 Foundry & Machine Shop dual-approval gate records comments and Name & Date on Form 1 and blocks advance until both approve', () => {
  const rec = makeDummyRecord();
  rec.form1.facilityScope = 'Foundry & Machine Shop';
  rec.form1.foundryApprovalStatus = 'Pending';
  rec.form1.machineShopApprovalStatus = 'Pending';

  assert.deepEqual(getPendingFacilityTracks(rec.form1), ['Foundry', 'Machine Shop']);

  // First approval: Foundry CFT approves — must STAY on PCRF until Machine Shop also approves
  const afterFoundry = applyWorkflowDecision(
    rec,
    'APPROVE',
    'K. Balasubramanian',
    'CFT_LEADER',
    'Foundry pattern tolerance verified feasible',
    'Foundry',
  );
  assert.equal(afterFoundry.currentStage, 'PCRF');
  assert.equal(afterFoundry.form1.foundryApprovalStatus, 'Approved');
  assert.equal(afterFoundry.form1.machineShopApprovalStatus, 'Pending');
  assert.equal(afterFoundry.form1.cftCommentsFoundry, 'Foundry pattern tolerance verified feasible');
  assert.equal(afterFoundry.form1.cftLeaderFoundrySign, 'K. Balasubramanian');
  assert.match(afterFoundry.form1.cftLeaderFoundryDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(getPendingFacilityTracks(afterFoundry.form1), ['Machine Shop']);

  // Second approval: Machine Shop CFT approves — now advances to FEASIBILITY and preserves both comments
  const afterBoth = applyWorkflowDecision(
    afterFoundry,
    'APPROVE',
    'D. Prakash Raj',
    'CFT_LEADER',
    'CNC datum fixture validated for revised casting',
    'Machine Shop',
  );
  assert.equal(afterBoth.currentStage, 'FEASIBILITY');
  assert.equal(afterBoth.form1.foundryApprovalStatus, 'Approved');
  assert.equal(afterBoth.form1.machineShopApprovalStatus, 'Approved');
  assert.equal(afterBoth.form1.cftCommentsFoundry, 'Foundry pattern tolerance verified feasible');
  assert.equal(afterBoth.form1.cftCommentsMachineShop, 'CNC datum fixture validated for revised casting');
  assert.equal(afterBoth.form1.cftLeaderMachineShopSign, 'D. Prakash Raj');
  assert.match(afterBoth.form1.cftLeaderMachineShopDate, /^\d{4}-\d{2}-\d{2}$/);
});

test('Foundry-only and Machine Shop-only Stage 1 requisitions route and advance independently with Name & Date stamps', () => {
  const foundryRec = makeDummyRecord();
  foundryRec.form1.facilityScope = 'Foundry';
  foundryRec.form1.foundryApprovalStatus = 'Pending';
  foundryRec.form1.machineShopApprovalStatus = undefined;

  const foundryDone = applyWorkflowDecision(
    foundryRec,
    'APPROVE',
    'M. Selvam',
    'CFT_LEADER',
    'Gating design verified for Foundry',
    'Foundry',
  );
  assert.equal(foundryDone.currentStage, 'FEASIBILITY');
  assert.equal(foundryDone.form1.cftCommentsFoundry, 'Gating design verified for Foundry');
  assert.equal(foundryDone.form1.cftLeaderFoundrySign, 'M. Selvam');
  assert.equal(foundryDone.form1.cftLeaderMachineShopSign, '');
});

test('Direct workflow routes Initiator (Form 1) -> CFT Leader -> CFT Team (Forms 2–7) -> CFT Leader (editable approval) -> Plant Head', () => {
  const employee: UserAccount = {
    id: 'u-emp',
    employeeId: 'EMP101',
    username: 'emp101',
    name: 'R. Karthik',
    email: 'karthik@sakthiauto.com',
    role: 'EMPLOYEE',
    changeAccess: 'Both',
    department: 'Machine Shop',
    facility: 'Machine Shop',
    title: 'Process Engineer',
    active: true,
  };
  const otherEmployee: UserAccount = {
    ...employee,
    id: 'u-emp-2',
    employeeId: 'EMP999',
    username: 'emp999',
    name: 'Another Engineer',
  };
  const cftTeam: UserAccount = {
    id: 'u-cft-team',
    employeeId: 'CFT_TEAM',
    username: 'cft_team@sakthiauto.com',
    name: 'CFT Team (CFT Members)',
    email: 'cft_team@sakthiauto.com',
    role: 'CFT',
    changeAccess: 'Both',
    department: 'Cross-Functional Team (CFT)',
    facility: 'Corporate',
    title: 'CFT Team — Collaborative Forms 2–7 Entry',
    active: true,
  };
  const cftLeader: UserAccount = {
    id: 'u-cftl-machining',
    employeeId: 'MACH_CFTL',
    username: 'mohanasundaram.kg@sakthiauto.com',
    name: 'Mr.K.G.Mohanasundaram',
    email: 'mohanasundaram.kg@sakthiauto.com',
    role: 'CFT_LEADER',
    changeAccess: 'Both',
    department: 'Machining Process',
    facility: 'Machine Shop',
    title: 'Approver — Machining CFT Leader',
    active: true,
  };
  const plantHead: UserAccount = {
    id: 'u-ph',
    employeeId: 'PLANT_HEAD',
    username: 'gt.arasu@sakthiauto.com',
    name: 'Mr.G.Thirunavukkarasu',
    email: 'gt.arasu@sakthiauto.com',
    role: 'PLANT_HEAD',
    changeAccess: 'Both',
    department: 'General',
    facility: 'Foundry',
    title: 'Authoriser — Plant Head',
    active: true,
  };

  assert.equal(REQUIRED_CFT_MEMBER_APPROVALS, 0);
  assert.equal(doesStageRequireCftMemberReview('PCRF'), false);
  assert.equal(doesStageRequireCftMemberReview('FEASIBILITY'), false);

  // Stage 01 newly initiated: goes directly to CFT Leader (AWAITING_APPROVAL); CFT Team receives notifications only
  const rec = makeDummyRecord();
  rec.stagePhase = 'AWAITING_APPROVAL';
  assert.equal(getEffectiveStagePhase(rec), 'AWAITING_APPROVAL');
  assert.equal(isRecordPendingCftReviewForUser(cftTeam, rec), false);
  assert.equal(isRecordPendingApprovalForUser(cftLeader, rec), true);
  assert.equal(canUserEditStageForm(employee, rec, 'form1'), false);
  assert.equal(canUserEditStageForm(cftTeam, rec, 'form1'), false);
  assert.equal(canUserEditStageForm(cftLeader, rec, 'form1'), true);
  assert.equal(canUserApproveStage('CFT', 'PCRF'), false);

  // Legacy CFT_MEMBER_REVIEW value normalizes safely to AWAITING_APPROVAL
  assert.equal(getEffectiveStagePhase({ stagePhase: 'CFT_MEMBER_REVIEW', overallStatus: 'In Review' }), 'AWAITING_APPROVAL');

  // If CFT Leader returns Stage 01 -> Initiator revises & resubmits directly to CFT Leader; CFT Team cannot edit Form 1
  const stage1Returned = applyWorkflowDecision(rec, 'RETURN', cftLeader.name, cftLeader.role, 'Clarify part tolerance');
  assert.equal(stage1Returned.currentStage, 'PCRF');
  assert.equal(stage1Returned.stagePhase, 'FILLING');
  assert.equal(stage1Returned.overallStatus, 'Returned');
  assert.equal(isInitiatorOwner(employee, stage1Returned), true);
  assert.equal(isInitiatorOwner(otherEmployee, stage1Returned), false);
  assert.equal(canUserEditStageForm(employee, stage1Returned, 'form1'), true);
  assert.equal(canUserSubmitStageForApproval(employee, stage1Returned), true);
  assert.equal(canUserEditStageForm(cftTeam, stage1Returned, 'form1'), false);
  assert.equal(canUserSubmitStageForApproval(cftTeam, stage1Returned), false);

  const stage1Resubmitted = submitStageForApproval(stage1Returned, employee.name, employee.role, 'Updated tolerance');
  assert.equal(stage1Resubmitted.stagePhase, 'AWAITING_APPROVAL');
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage1Resubmitted), true);

  // CFT Leader approves Stage 01 -> automatically advances to Stage 02 (FEASIBILITY) in FILLING assigned to CFT Team
  const stage2Filling = applyWorkflowDecision(
    stage1Resubmitted,
    'APPROVE',
    cftLeader.name,
    cftLeader.role,
    'Machine Shop CFT approved requisition',
    'Machine Shop',
  );
  assert.equal(stage2Filling.currentStage, 'FEASIBILITY');
  assert.equal(stage2Filling.stagePhase, 'FILLING');
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage2Filling), false);
  // Forms 2–7: Initiator CANNOT edit or submit; single CFT Team account CAN edit & submit
  assert.equal(canUserEditStageForm(employee, stage2Filling, 'form2'), false);
  assert.equal(canUserSubmitStageForApproval(employee, stage2Filling), false);
  assert.equal(canUserEditStageForm(otherEmployee, stage2Filling, 'form2'), false);
  assert.equal(canUserEditStageForm(cftTeam, stage2Filling, 'form2'), true);
  assert.equal(canUserSubmitStageForApproval(cftTeam, stage2Filling), true);
  assert.equal(canUserEditStageForm(cftLeader, stage2Filling, 'form2'), false);

  // CFT Team submits Stage 02 -> routes directly to CFT Leader (AWAITING_APPROVAL); CFT Leader can edit during approval
  const stage2Submitted = submitStageForApproval(
    stage2Filling,
    cftTeam.name,
    cftTeam.role,
    'Feasibility requirements verified in CFT meeting',
  );
  assert.equal(stage2Submitted.stagePhase, 'AWAITING_APPROVAL');
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage2Submitted), true);
  assert.equal(canUserEditStageForm(cftTeam, stage2Submitted, 'form2'), false);
  assert.equal(canUserEditStageForm(cftLeader, stage2Submitted, 'form2'), true);

  // CFT Gate 1 approves Stage 02 -> advances to Stage 03 (RISK_ANALYSIS) in FILLING for CFT Team
  const stage3Filling = applyWorkflowDecision(
    stage2Submitted,
    'APPROVE',
    cftLeader.name,
    cftLeader.role,
    'Feasible',
  );
  assert.equal(stage3Filling.currentStage, 'RISK_ANALYSIS');
  assert.equal(stage3Filling.stagePhase, 'FILLING');
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage3Filling), false);
  assert.equal(canUserEditStageForm(employee, stage3Filling, 'form3'), false);
  assert.equal(canUserEditStageForm(cftTeam, stage3Filling, 'form3'), true);

  // Stage 03 Risk Analysis -> Stage 04 Change Tracking -> Stage 05 Timing Plan
  const stage3Submitted = submitStageForApproval(stage3Filling, cftTeam.name, cftTeam.role);
  const stage4Filling = applyWorkflowDecision(stage3Submitted, 'APPROVE', cftLeader.name, cftLeader.role, 'Risk OK');
  assert.equal(stage4Filling.currentStage, 'CHANGE_CHECKLIST');
  assert.equal(stage4Filling.stagePhase, 'FILLING');
  assert.equal(canUserEditStageForm(cftTeam, stage4Filling, 'form5'), true);

  const stage4Submitted = submitStageForApproval(stage4Filling, cftTeam.name, cftTeam.role);
  const stage5Filling = applyWorkflowDecision(stage4Submitted, 'APPROVE', cftLeader.name, cftLeader.role, 'Change tracking verified');
  assert.equal(stage5Filling.currentStage, 'TIMING_PLAN');
  assert.equal(stage5Filling.stagePhase, 'FILLING');
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage5Filling), false);
  assert.equal(canUserEditStageForm(cftTeam, stage5Filling, 'form4'), true);

  // RETURN decision by CFT Leader on Forms 2–7 returns control to CFT Team (FILLING), NOT Initiator
  const stage5Submitted = submitStageForApproval(stage5Filling, cftTeam.name, cftTeam.role);
  const returned = applyWorkflowDecision(stage5Submitted, 'RETURN', cftLeader.name, cftLeader.role, 'Update week schedule');
  assert.equal(returned.stagePhase, 'FILLING');
  assert.equal(returned.overallStatus, 'Returned');
  assert.equal(canUserEditStageForm(cftTeam, returned, 'form4'), true);
  assert.equal(canUserEditStageForm(employee, returned, 'form4'), false);

  // Progress through PTR -> PPAP -> Close-Out SOPs -> Closure (Plant Head Approval)
  const stage5Approved = applyWorkflowDecision(submitStageForApproval(returned, cftTeam.name, cftTeam.role), 'APPROVE', cftLeader.name, cftLeader.role, 'Timing approved');
  assert.equal(stage5Approved.form4.plantHeadSign, '');
  assert.equal(stage5Approved.form1.plantHeadSign, '');
  const ptrApproved = applyWorkflowDecision(submitStageForApproval(stage5Approved, cftTeam.name, cftTeam.role), 'APPROVE', cftLeader.name, cftLeader.role, 'PTR OK');
  const ppapApproved = applyWorkflowDecision(submitStageForApproval(ptrApproved, cftTeam.name, cftTeam.role), 'APPROVE', cftLeader.name, cftLeader.role, 'PPAP OK');
  assert.equal(ppapApproved.currentStage, 'CLOSEOUT_SOPS');
  assert.equal(ppapApproved.form1.plantHeadApproval, 'Pending');
  assert.equal(ppapApproved.form1.plantHeadSign, '');
  assert.equal(ppapApproved.form4.plantHeadSign, '');
  const closurePending = applyWorkflowDecision(submitStageForApproval(ppapApproved, cftTeam.name, cftTeam.role), 'APPROVE', cftLeader.name, cftLeader.role, 'SOPs updated');
  assert.equal(closurePending.currentStage, 'CLOSURE');
  assert.equal(closurePending.stagePhase, 'AWAITING_APPROVAL');
  assert.equal(isRecordPendingApprovalForUser(plantHead, closurePending), true);
  assert.equal(closurePending.form1.plantHeadSign, '');
  assert.equal(closurePending.form4.plantHeadSign, '');

  // Plant Head RETURN sends back to CLOSEOUT_SOPS FILLING for CFT Team
  const phReturned = applyWorkflowDecision(closurePending, 'RETURN', plantHead.name, plantHead.role, 'Attach updated SOP PDF');
  assert.equal(phReturned.currentStage, 'CLOSEOUT_SOPS');
  assert.equal(phReturned.stagePhase, 'FILLING');
  assert.equal(canUserEditStageForm(cftTeam, phReturned, 'form5'), true);

  // Resubmit & approve Closeout -> Plant Head final closure
  const closureReady = applyWorkflowDecision(submitStageForApproval(phReturned, cftTeam.name, cftTeam.role), 'APPROVE', cftLeader.name, cftLeader.role, 'SOP attached');
  const finalClosed = applyWorkflowDecision(closureReady, 'APPROVE', plantHead.name, plantHead.role, 'Plant Head closed');
  assert.equal(finalClosed.overallStatus, 'Closed');
  assert.equal(finalClosed.form1.plantHeadApproval, 'Approved');
  assert.equal(finalClosed.form1.approvingAuthority, 'Plant Head');
  assert.equal(finalClosed.form1.plantHeadSign.includes(plantHead.name), true);
  assert.equal(finalClosed.form4.plantHeadSign.includes(plantHead.name), true);
});

test('generateChangeRequestNumber formats as PRODUCT_CODE/SEQUENCE/ITERATION and increments per product code', () => {
  const existing: string[] = [];
  const first = generateChangeRequestNumber('sa-sk-4410', existing);
  assert.equal(first, 'SA-SK-4410/001/01');

  existing.push(first);
  const second = generateChangeRequestNumber('SA-SK-4410', existing);
  assert.equal(second, 'SA-SK-4410/002/01');

  const otherPart = generateChangeRequestNumber('SA-BD-2208', existing);
  assert.equal(otherPart, 'SA-BD-2208/001/01');

  const secondIter = generateChangeRequestNumber('SA-SK-4410', existing, 2);
  assert.equal(secondIter, 'SA-SK-4410/002/02');

  const blank = createEmptyOfficialFormTemplate();
  assert.equal(blank.form1.pcrfNo, '');
  assert.equal(blank.form1.customer, '');
  assert.equal(blank.form5.items.length, 33);
});

test('CFT_LEADER holds full form/change-type rights and facility-scoped Stage 1 approval', () => {
  const castingLeader: UserAccount = {
    id: 'u-cftl-casting',
    employeeId: 'CAST_CFTL',
    username: 'abdulnassir.j@sakthiauto.com',
    name: 'Mr. P.A.J.Abdulnassir',
    email: 'abdulnassir.j@sakthiauto.com',
    role: 'CFT_LEADER',
    changeAccess: 'Process',
    department: 'Casting Process',
    facility: 'Foundry',
    title: 'Approver — Casting CFT Leader',
    active: true,
  };
  const machiningLeader: UserAccount = {
    id: 'u-cftl-machining',
    employeeId: 'MACH_CFTL',
    username: 'mohanasundaram.kg@sakthiauto.com',
    name: 'Mr.K.G.Mohanasundaram',
    email: 'mohanasundaram.kg@sakthiauto.com',
    role: 'CFT_LEADER',
    changeAccess: 'Product',
    department: 'Machining Process',
    facility: 'Machine Shop',
    title: 'Approver — Machining CFT Leader',
    active: true,
  };

  assert.deepEqual(getAllowedChangeTypes('Process', 'CFT_LEADER'), ['Process', 'Product', 'Design']);
  assert.equal(canUserApproveFacilityTrack(castingLeader, 'Foundry'), true);
  assert.equal(canUserApproveFacilityTrack(castingLeader, 'Machine Shop'), false);
  assert.equal(canUserApproveFacilityTrack(machiningLeader, 'Machine Shop'), true);
  assert.equal(canUserApproveFacilityTrack(machiningLeader, 'Foundry'), false);

  const rec = makeDummyRecord();
  rec.currentStage = 'FEASIBILITY';
  rec.stagePhase = 'FILLING';
  // During FILLING only CFT Team & ADMIN edit Forms 2–7; during AWAITING_APPROVAL CFT Leaders can edit & save before deciding
  assert.equal(canUserEditStageForm(castingLeader, rec, 'form2'), false);
  rec.stagePhase = 'AWAITING_APPROVAL';
  assert.equal(canUserEditStageForm(castingLeader, rec, 'form2'), true);
});

test('Initiators are scoped to their allowed change process (Casting vs Machining vs General)', () => {
  assert.deepEqual(getAllowedFacilityScopes('EMPLOYEE', 'Foundry'), ['Foundry']);
  assert.deepEqual(getAllowedFacilityScopes('EMPLOYEE', 'Machine Shop'), ['Machine Shop']);
  assert.deepEqual(getAllowedFacilityScopes('EMPLOYEE', 'Corporate'), [
    'Foundry',
    'Machine Shop',
    'Foundry & Machine Shop',
  ]);
  assert.deepEqual(getAllowedFacilityScopes('EMPLOYEE', 'Quality'), [
    'Foundry',
    'Machine Shop',
    'Foundry & Machine Shop',
  ]);

  assert.equal(canUserRaiseFacilityScope({ role: 'EMPLOYEE', facility: 'Foundry' }, 'Foundry'), true);
  assert.equal(canUserRaiseFacilityScope({ role: 'EMPLOYEE', facility: 'Foundry' }, 'Machine Shop'), false);
  assert.equal(canUserRaiseFacilityScope({ role: 'EMPLOYEE', facility: 'Machine Shop' }, 'Machine Shop'), true);
  assert.equal(canUserRaiseFacilityScope({ role: 'EMPLOYEE', facility: 'Machine Shop' }, 'Foundry'), false);
  assert.equal(canUserRaiseFacilityScope({ role: 'ADMIN', facility: 'Corporate' }, 'Foundry & Machine Shop'), true);
});

test('Dual-facility PCRF routes directly to both Foundry & Machine Shop CFT Leaders without CFT reviewer quorum', () => {
  const rec = makeDummyRecord();
  rec.stagePhase = 'AWAITING_APPROVAL';
  rec.form1.facilityScope = 'Foundry & Machine Shop';
  rec.form1.foundryApprovalStatus = 'Pending';
  rec.form1.machineShopApprovalStatus = 'Pending';

  assert.deepEqual(getPendingCftReviewTracks(rec.form1), []);
  assert.deepEqual(getPendingFacilityTracks(rec.form1), ['Foundry', 'Machine Shop']);

  const afterFoundryLeader = applyWorkflowDecision(
    rec,
    'APPROVE',
    'Mr. P.A.J.Abdulnassir',
    'CFT_LEADER',
    'Foundry gating & pattern approved',
    'Foundry',
  );
  assert.equal(afterFoundryLeader.currentStage, 'PCRF');
  assert.equal(afterFoundryLeader.stagePhase, 'AWAITING_APPROVAL');
  assert.deepEqual(getPendingFacilityTracks(afterFoundryLeader.form1), ['Machine Shop']);

  const afterBothLeaders = applyWorkflowDecision(
    afterFoundryLeader,
    'APPROVE',
    'Mr.K.G.Mohanasundaram',
    'CFT_LEADER',
    'Machining fixture approved',
    'Machine Shop',
  );
  assert.equal(afterBothLeaders.currentStage, 'FEASIBILITY');
  assert.equal(afterBothLeaders.stagePhase, 'FILLING');
  assert.deepEqual(getPendingFacilityTracks(afterBothLeaders.form1), []);
});

test('normalizeChangeRequestRecord fills missing Timing Plan arrays from sparse MSSQL records', () => {
  const sparse = {
    ...makeDummyRecord(),
    form4: {
      projectName: 'Sparse Timing',
      drawingPartNo: 'SA-001',
      revision: '00',
      preparedDate: '2026-11-01',
      goForNextPhase: 'Pending',
      activities: [],
    },
  } as unknown as ChangeRequestRecord;

  const normalized = normalizeChangeRequestRecord(sparse);
  assert.equal(Array.isArray(normalized.form4.productTypeFlags), true);
  assert.equal(normalized.form4.productTypeFlags.includes('AA'), false);
  assert.equal(Array.isArray(normalized.form4.reviewMode), true);
  assert.equal(normalized.form4.monthLabels.length, 6);
  assert.equal(normalized.form4.cftMembers.length, 6);
  assert.equal(normalized.form4.activities.length > 0, true);
  assert.equal(normalized.form4.activities[0].plannedWeeks.length, 24);
});

test('CFT Leader approval preserves all 6 selected CFT Members meeting signatures and Form 2 CFT Team comments', () => {
  const rec = makeDummyRecord();
  rec.currentStage = 'FEASIBILITY';
  rec.stagePhase = 'AWAITING_APPROVAL';
  rec.form2.comments = 'Tooling trial and CMM gauge capacity verified in meeting.';
  rec.form2.cftSignatures = [
    { slot: 1, name: 'Mr.V.M.Krishnan', department: 'Foundry', signed: true, date: '2026-12-26' },
    { slot: 2, name: 'Mr.R.Samidurai', department: 'Machine Shop', signed: true, date: '2026-12-26' },
    { slot: 3, name: 'Mr.S.Baskaran', department: 'Quality Assurance', signed: true, date: '2026-12-26' },
    { slot: 4, name: 'Mr.K.Dharmaraja', department: 'Engineering', signed: true, date: '2026-12-26' },
    { slot: 5, name: 'E.Murugasamy', department: 'Maintenance', signed: true, date: '2026-12-26' },
    { slot: 6, name: 'Mr.P.Sanaulla', department: 'Planning', signed: true, date: '2026-12-26' },
  ];

  const approved = applyWorkflowDecision(
    rec,
    'APPROVE',
    'Mr. P.A.J.Abdulnassir',
    'CFT_LEADER',
    'Reviewed and approved for Risk Analysis.',
  );

  assert.equal(approved.currentStage, 'RISK_ANALYSIS');
  assert.equal(approved.form2.cftSignatures.length, 6);
  assert.equal(approved.form2.cftSignatures[0].name, 'Mr.V.M.Krishnan');
  assert.equal(approved.form2.cftSignatures[5].name, 'Mr.P.Sanaulla');
  assert.match(approved.form2.comments, /Tooling trial and CMM gauge capacity verified in meeting/);
  assert.match(approved.form2.comments, /Reviewed and approved for Risk Analysis/);
});

test('normalizeChangeRequestRecord keeps empty Form 3 riskRows empty (user adds risk points selectively) and computeOverallRisk supports NA', () => {
  const rec = makeDummyRecord();
  rec.form3.riskRows = [];
  const normalized = normalizeChangeRequestRecord(rec);
  assert.equal(normalized.form3.riskRows.length, 0);

  const naStats = computeOverallRisk([
    {
      id: 'risk-na-1',
      category: 'Man',
      riskPoint: 'Insufficient Skill',
      controlMethod: '',
      riskLevel: 'NA',
      effectOnQCD: '',
      actions: '',
    },
  ]);
  assert.equal(naStats.naCount, 1);
  assert.equal(naStats.evaluatedCount, 1);
  assert.equal(naStats.unratedCount, 0);
  assert.equal(naStats.overallRiskLevel, 'L');
});

test('hasCftMembersApprovalForStage requires CFT Members approval before submitting Forms 2-7 to CFT Leader', () => {
  const rec = makeDummyRecord();

  // Stage 1 PCRF is submitted by initiator, no CFT members sign-off required
  rec.currentStage = 'PCRF';
  assert.equal(hasCftMembersApprovalForStage(rec).approved, true);

  // Stage 2 Feasibility requires 1+ added CFT members and all added members signed
  rec.currentStage = 'FEASIBILITY';
  rec.form2.cftSignatures = [];
  assert.equal(hasCftMembersApprovalForStage(rec).approved, false);
  rec.form2.cftSignatures = [
    { slot: 1, name: 'Mr.V.M.Krishnan', department: 'krishnan.vm@sakthiauto.com', signed: false, date: '' },
    { slot: 2, name: 'Mr.S.Baskaran', department: 'baskaran.s@sakthiauto.com', signed: false, date: '' },
  ];
  assert.equal(hasCftMembersApprovalForStage(rec).approved, false);
  rec.form2.cftSignatures = rec.form2.cftSignatures.map((s) => ({ ...s, signed: true, date: '2026-12-27' }));
  assert.equal(hasCftMembersApprovalForStage(rec).approved, true);

  // Stage 3 Risk Analysis requires 1+ added & signed CFT members
  rec.currentStage = 'RISK_ANALYSIS';
  rec.form3.cftSignatures = [];
  assert.equal(hasCftMembersApprovalForStage(rec).approved, false);
  rec.form3.cftSignatures = rec.form2.cftSignatures;
  assert.equal(hasCftMembersApprovalForStage(rec).approved, true);

  // Stage 4 Change Tracking (form5) requires selected CFT members to be approved (signed)
  rec.currentStage = 'CHANGE_CHECKLIST';
  rec.form5.signOffs = [
    { name: 'Mr.K.G.Mohanasundaram', title: 'Casting process', sign: '' },
    { name: 'Mr.S.Baskaran', title: 'Casting process', sign: '' },
  ];
  assert.equal(hasCftMembersApprovalForStage(rec).approved, false);
  rec.form5.signOffs = rec.form5.signOffs.map((s) => ({ ...s, sign: '2026-12-27' }));
  assert.equal(hasCftMembersApprovalForStage(rec).approved, true);

  // Stage 5 Timing Plan requires 1+ added members + cftMembersApproved flag
  rec.currentStage = 'TIMING_PLAN';
  rec.form4.cftMembers = ['Mr.V.M.Krishnan', 'Mr.S.Baskaran'];
  rec.form4.cftMembersApproved = false;
  assert.equal(hasCftMembersApprovalForStage(rec).approved, false);
  rec.form4.cftMembersApproved = true;
  assert.equal(hasCftMembersApprovalForStage(rec).approved, true);

  // Stage 6 PTR requires at least 1 core team row signed with non-Pending status
  rec.currentStage = 'PTR';
  rec.form6.coreTeamApprovals = [
    {
      department: 'Production',
      ptr1Status: 'Pending',
      ptr1Comment: '',
      ptr1Sign: 'Mr.S.Baskaran (2026-12-27)',
      ptr2Status: 'Pending',
      ptr2Comment: '',
      ptr2Sign: '',
      ptr3Status: 'Pending',
      ptr3Comment: '',
      ptr3Sign: '',
    },
  ];
  assert.equal(hasCftMembersApprovalForStage(rec).approved, false);
  rec.form6.coreTeamApprovals[0].ptr1Status = 'OK';
  assert.equal(hasCftMembersApprovalForStage(rec).approved, true);

  // Stage 7 PPAP requires selected coreTeamSignOffs to have approval dates
  rec.currentStage = 'PPAP';
  rec.form7.coreTeamSignOffs = [
    { name: 'Mr.S.Baskaran', sign: 'Mr.S.Baskaran', date: '' },
    { name: '', sign: '', date: '' },
    { name: '', sign: '', date: '' },
  ];
  assert.equal(hasCftMembersApprovalForStage(rec).approved, false);
  rec.form7.coreTeamSignOffs[0].date = '2026-12-27';
  assert.equal(hasCftMembersApprovalForStage(rec).approved, true);
});

test('formatNotificationForDisplay shortens verbose workflow notifications cleanly', () => {
  const f1 = formatNotificationForDisplay({
    title: 'Form 1 Ready for Foundry CFT Leader Approval',
    message:
      'Mr.S.Baskaran initiated Steering Knuckle LH — DFSD (Process · Foundry) for Tata Motors Ltd.. Sent directly to Foundry CFT Leader for approval.',
  });
  assert.equal(f1.title, 'Form 1 Needs Foundry CFT Approval');
  assert.equal(f1.message, 'Steering Knuckle LH — DFSD (Tata Motors Ltd) · By Mr.S.Baskaran');
  assert.ok(!f1.message.includes('..'));

  const raised = formatNotificationForDisplay({
    title: 'New Change Request Initiated (SA-SK-4410/002/01)',
    message:
      'Mr.S.Baskaran raised Steering Knuckle LH — DFSD (Process · Foundry) for Tata Motors Ltd.. Awaiting Foundry CFT Leader approval before Forms 2–7 CFT meeting entry.',
  });
  assert.equal(raised.title, 'New Change Request Raised');
  assert.equal(raised.message, 'Steering Knuckle LH — DFSD (Tata Motors Ltd) · Waiting for Foundry CFT Leader');

  const plantHead = formatNotificationForDisplay({
    title: 'All Forms Completed — Plant Head Final Approval Required',
    message:
      'All forms (Forms 1–7) and SOP updates (SOP-MSH-5120-R02) are complete for SA-WH-5120/001/01. Routed to Plant Head for final approval & signature.',
  });
  assert.equal(plantHead.title, 'Needs Plant Head Final Approval');
  assert.equal(plantHead.message, 'All 7 forms completed · Ready for Plant Head sign-off');
});

test('getDocumentRecordDate and matchesDocumentDateFilter match form1 date or createdAt fallback', () => {
  const withForm1Date = {
    form1: { date: '2026-12-21' } as never,
    createdAt: '2026-12-22T10:15:00.000Z',
  };
  assert.equal(getDocumentRecordDate(withForm1Date), '2026-12-21');
  assert.equal(matchesDocumentDateFilter(withForm1Date, ''), true);
  assert.equal(matchesDocumentDateFilter(withForm1Date, '2026-12-21'), true);
  assert.equal(matchesDocumentDateFilter(withForm1Date, '2026-12-22'), false);

  const fallbackCreatedAt = {
    form1: { date: '' } as never,
    createdAt: '2026-12-27T08:02:00.000Z',
  };
  assert.equal(getDocumentRecordDate(fallbackCreatedAt), '2026-12-27');
  assert.equal(matchesDocumentDateFilter(fallbackCreatedAt, '2026-12-27'), true);
  assert.equal(matchesDocumentDateFilter(fallbackCreatedAt, '2026-12-21'), false);
});

test('getStageFormDisplay returns accurate form names and codes for workflow stages', () => {
  const tracking = getStageFormDisplay('CHANGE_CHECKLIST');
  assert.equal(tracking.stageNumber, '04');
  assert.equal(tracking.stageLabel, 'Change Tracking');
  assert.equal(tracking.formCode, 'QF/07/MRO-03');
  assert.equal(tracking.formName, 'Checklist for Managing & Tracking Change');

  const closure = getStageFormDisplay('CLOSURE');
  assert.equal(closure.stageNumber, 'C2');
  assert.equal(closure.formCode, 'QF/07/MRO-15');
  assert.match(closure.formName, /Plant Head Final Closure/);
});

test('getDashboardBuckets partitions active, approval, and completed records across roles', () => {
  const activeFilling = {
    ...makeDummyRecord(),
    id: 'cr-1',
    pcrfNo: 'SA-BD-2180/001/01',
    companyId: 'comp-tata',
    currentStage: 'CHANGE_CHECKLIST' as const,
    stagePhase: 'FILLING' as const,
    overallStatus: 'In Implementation' as const,
    createdByEmployeeId: 'EMP001',
    createdBy: 'S. Baskaran',
  };
  const awaitingPlantHead = {
    ...makeDummyRecord(),
    id: 'cr-2',
    pcrfNo: 'SA-WH-5120/001/01',
    companyId: 'comp-maruti',
    currentStage: 'CLOSURE' as const,
    stagePhase: 'AWAITING_APPROVAL' as const,
    overallStatus: 'In Implementation' as const,
    createdByEmployeeId: 'EMP002',
    createdBy: 'P. Sanaulla',
  };
  const completedTata = {
    ...makeDummyRecord(),
    id: 'cr-3',
    pcrfNo: 'SA-KN-1100/001/01',
    companyId: 'comp-tata',
    currentStage: 'CLOSURE' as const,
    stagePhase: 'AWAITING_APPROVAL' as const,
    overallStatus: 'Closed' as const,
    createdByEmployeeId: 'EMP001',
    createdBy: 'S. Baskaran',
    workflow: makeDummyRecord().workflow.map((st) =>
      st.key === 'CLOSURE' ? { ...st, status: 'COMPLETED' as const, updatedAt: '2026-12-20' } : st,
    ),
  };
  const all = [activeFilling, awaitingPlantHead, completedTata];

  // Admin sees all active (2), only awaiting approval pending decision (1), and completed (1)
  const adminBuckets = getDashboardBuckets({ role: 'ADMIN', facility: 'Corporate' }, all);
  assert.equal(adminBuckets.active.length, 2);
  assert.equal(adminBuckets.approval.length, 1);
  assert.equal(adminBuckets.approval[0].id, 'cr-2');
  assert.equal(adminBuckets.completed.length, 1);
  assert.equal(adminBuckets.completed[0].id, 'cr-3');

  // CFT Team sees active (2), awaiting approval stage count (1), completed (1)
  const cftBuckets = getDashboardBuckets({ role: 'CFT', facility: 'Corporate' }, all);
  assert.equal(cftBuckets.active.length, 2);
  assert.equal(cftBuckets.approval.length, 1);
  assert.equal(cftBuckets.completed.length, 1);

  // Company login only sees its own company records
  const tataBuckets = getDashboardBuckets(
    { role: 'COMPANY', companyId: 'comp-tata' },
    all,
  );
  assert.equal(tataBuckets.active.length, 1);
  assert.equal(tataBuckets.active[0].id, 'cr-1');
  assert.equal(tataBuckets.approval.length, 0);
  assert.equal(tataBuckets.completed.length, 1);
  assert.equal(tataBuckets.completed[0].id, 'cr-3');

  // Employee login scopes to own created requests
  const empBuckets = getDashboardBuckets(
    { role: 'EMPLOYEE', employeeId: 'EMP001', name: 'S. Baskaran' },
    all,
  );
  assert.equal(empBuckets.active.length, 1);
  assert.equal(empBuckets.completed.length, 1);

  assert.equal(getDashboardRecordPhaseLabel(activeFilling), 'CFT Team Entry');
  assert.equal(getDashboardRecordPhaseLabel(awaitingPlantHead), 'Awaiting Plant Head Approval');
  assert.equal(getDashboardRecordPhaseLabel(completedTata), 'Completed & Closed (2026-12-20)');
});

test('resolveProcessScopeForChange and filterReviewersForProcess scope CFT members by Casting, Machining, or Both', () => {
  const sampleReviewers: ReviewerRecord[] = [
    { id: 'rev-c1', name: 'Mr.V.M.Krishnan', email: 'krishnan.vm@sakthiauto.com', processArea: 'Casting process' },
    { id: 'rev-c2', name: 'Mr.S.Baskaran', email: 'baskaran.s@sakthiauto.com', processArea: 'Casting process' },
    { id: 'rev-m1', name: 'Mr.R.Samidurai', email: 'samidurai@sakthiauto.com', processArea: 'Machining process' },
    { id: 'rev-m2', name: 'Mr.P.Sanaulla', email: 'cncdesign_sacl@sakthiauto.com', processArea: 'Machining process' },
  ];

  assert.equal(resolveProcessScopeForChange('Casting', 'Machining Process'), 'Casting');
  assert.equal(resolveProcessScopeForChange('Machining', 'Casting Process'), 'Machining');
  assert.equal(resolveProcessScopeForChange('Both', 'Casting Process'), 'Both');
  assert.equal(resolveProcessScopeForChange('', 'Casting Process'), 'Casting');
  assert.equal(resolveProcessScopeForChange('', 'Machining Process'), 'Machining');

  const castingOnly = filterReviewersForProcess(sampleReviewers, 'Casting', 'Casting Process');
  assert.equal(castingOnly.length, 2);
  assert.ok(castingOnly.every((r) => r.processArea === 'Casting process'));

  const machiningOnly = filterReviewersForProcess(sampleReviewers, 'Machining', 'Machining Process');
  assert.equal(machiningOnly.length, 2);
  assert.ok(machiningOnly.every((r) => r.processArea === 'Machining process'));

  const both = filterReviewersForProcess(sampleReviewers, 'Both', 'Casting Process');
  assert.equal(both.length, 4);
});

test('getChangeRequestsListForUser scopes initiators strictly to their own initiated requests and partitions completed rows', () => {
  const recA = {
    ...makeDummyRecord(),
    id: 'cr-emp-a',
    pcrfNo: 'SA-SK-4410/001/01',
    createdByEmployeeId: 'CAST_MAINT',
    createdBy: 'Mr.S.Baskaran',
    overallStatus: 'In Review' as const,
  };
  const recBActive = {
    ...makeDummyRecord(),
    id: 'cr-emp-b-1',
    pcrfNo: 'SA-BD-2180/001/01',
    createdByEmployeeId: 'MACH_DESIGN',
    createdBy: 'Mr.P.Sanaulla',
    overallStatus: 'In Implementation' as const,
  };
  const recBClosed = {
    ...makeDummyRecord(),
    id: 'cr-emp-b-2',
    pcrfNo: 'SA-WH-5120/001/01',
    createdByEmployeeId: 'MACH_DESIGN',
    createdBy: 'Mr.P.Sanaulla',
    overallStatus: 'Closed' as const,
  };

  const all = [recA, recBActive, recBClosed];

  const baskaranVisible = getChangeRequestsListForUser(
    { role: 'EMPLOYEE', employeeId: 'CAST_MAINT', name: 'Mr.S.Baskaran' },
    all,
  );
  assert.deepEqual(
    baskaranVisible.map((r) => r.id),
    ['cr-emp-a'],
  );

  const sanaullaVisible = getChangeRequestsListForUser(
    { role: 'EMPLOYEE', employeeId: 'MACH_DESIGN', name: 'Mr.P.Sanaulla' },
    all,
  );
  assert.deepEqual(
    sanaullaVisible.map((r) => r.id),
    ['cr-emp-b-1', 'cr-emp-b-2'],
  );
  const sanaullaParts = partitionChangeRequestsActiveAndCompleted(sanaullaVisible);
  assert.deepEqual(
    sanaullaParts.active.map((r) => r.id),
    ['cr-emp-b-1'],
  );
  assert.deepEqual(
    sanaullaParts.completed.map((r) => r.id),
    ['cr-emp-b-2'],
  );

  for (const role of ['CFT', 'CFT_LEADER', 'PLANT_HEAD', 'ADMIN'] as const) {
    assert.equal(getChangeRequestsListForUser({ role }, all).length, 3);
  }
  const allParts = partitionChangeRequestsActiveAndCompleted(all);
  assert.equal(allParts.active.length, 2);
  assert.equal(allParts.completed.length, 1);
});

test('getAvailableFormsForDocumentCenter returns strictly approved/completed forms only', () => {
  const unapproved = {
    overallStatus: 'In Review' as const,
    workflow: WORKFLOW_STAGE_ORDER.map((s, i) => ({
      key: s.key,
      label: s.label,
      formCode: s.formCode,
      status: i === 0 ? ('IN_PROGRESS' as const) : ('PENDING' as const),
    })),
  };
  assert.equal(getAvailableFormsForDocumentCenter(unapproved).length, 0);

  const partial = {
    overallStatus: 'In Implementation' as const,
    workflow: WORKFLOW_STAGE_ORDER.map((s) => ({
      key: s.key,
      label: s.label,
      formCode: s.formCode,
      status:
        s.key === 'PCRF' || s.key === 'FEASIBILITY' || s.key === 'RISK_ANALYSIS'
          ? ('COMPLETED' as const)
          : s.key === 'CHANGE_CHECKLIST'
            ? ('IN_PROGRESS' as const)
            : ('PENDING' as const),
    })),
  };
  assert.deepEqual(
    getAvailableFormsForDocumentCenter(partial).map((f) => f.code),
    ['QF/07/MRO-15', 'QF/07/MRO-02', 'QF/07/MKT-14'],
  );

  const closed = {
    overallStatus: 'Closed' as const,
    workflow: [],
  };
  assert.equal(getAvailableFormsForDocumentCenter(closed).length, 7);
});

test('dedupeChangeRequests removes duplicate id or pcrfNo entries preserving first occurrence', () => {
  const first = { ...makeDummyRecord(), id: 'pcrf-1', pcrfNo: 'SA-SK-4410/001/01' };
  const dupById = { ...makeDummyRecord(), id: 'pcrf-1', pcrfNo: 'SA-SK-4410/001/01' };
  const dupByNo = { ...makeDummyRecord(), id: 'pcrf-2', pcrfNo: 'sa-sk-4410/001/01' };
  const uniqueSecond = { ...makeDummyRecord(), id: 'pcrf-3', pcrfNo: 'SA-BD-2180/001/01' };

  const deduped = dedupeChangeRequests([first, dupById, dupByNo, uniqueSecond]);
  assert.deepEqual(
    deduped.map((r) => r.id),
    ['pcrf-1', 'pcrf-3'],
  );
});

test('getFacilityTrackDisplayText marks non-applicable facility tracks as Not Required', () => {
  const base = makeDummyRecord().form1;
  const foundryOnly = {
    ...base,
    facilityScope: 'Foundry' as const,
    foundryApprovalStatus: 'Pending' as const,
    machineShopApprovalStatus: 'Pending' as const,
  };
  assert.equal(getFacilityTrackDisplayText(foundryOnly, 'Foundry'), 'Pending');
  assert.equal(getFacilityTrackDisplayText(foundryOnly, 'Machine Shop'), 'Not Required');

  const approvedBoth = {
    ...base,
    facilityScope: 'Foundry & Machine Shop' as const,
    foundryApprovalStatus: 'Approved' as const,
    cftLeaderFoundrySign: 'Mr. P.A.J.Abdulnassir',
    machineShopApprovalStatus: 'Pending' as const,
  };
  assert.equal(
    getFacilityTrackDisplayText(approvedBoth, 'Foundry'),
    'Approved · Mr. P.A.J.Abdulnassir',
  );
  assert.equal(getFacilityTrackDisplayText(approvedBoth, 'Machine Shop'), 'Pending');
});



