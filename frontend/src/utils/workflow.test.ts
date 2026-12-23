import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCftMemberReview,
  applyWorkflowDecision,
  canAdvancePTRStage,
  canUserApproveFacilityTrack,
  canUserApproveStage,
  canUserEditStageForm,
  canUserRaiseChangeType,
  canUserRaiseFacilityScope,
  canUserReviewCftTrack,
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
  generateChangeRequestNumber,
  getAllowedChangeTypes,
  getAllowedFacilityScopes,
  getEffectiveStagePhase,
  getPendingCftReviewTracks,
  getPendingFacilityTracks,
  getStageCftReviewProgress,
  hasUserApprovedCftEntries,
  isInitiatorOwner,
  isRecordPendingApprovalForUser,
  isRecordPendingCftReviewForUser,
  normalizeChangeRequestRecord,
  submitStageForApproval,
  syncInterconnectedFields,
} from './workflow';
import type { ChangeRequestRecord, Form6PTR, UserAccount } from '../types/pcms';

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
  const s2 = applyWorkflowDecision(rec, 'APPROVE', 'S. Murugan', 'HOD', 'Initiation verified');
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
  const s4 = applyWorkflowDecision(s3, 'APPROVE', 'P. Anitha', 'CFT', 'Risk Level L - Ok');
  assert.equal(s4.currentStage, 'CHANGE_CHECKLIST');

  // Stage 04 Change Tracking -> Stage 05 Timing Plan
  const s5 = applyWorkflowDecision(s4, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Tracking initialized');
  assert.equal(s5.currentStage, 'TIMING_PLAN');

  // Stage 05 Timing Plan -> Stage 06 PTR Initiation
  const s6 = applyWorkflowDecision(s5, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Timing plan locked');
  assert.equal(s6.currentStage, 'PTR');

  // CFT Gate 2 (PTR OK? = No: revise & re-trial) -> Loops back to Stage 06 PTR Initiation
  const ptrLoopback = applyWorkflowDecision(s6, 'RETURN', 'P. Anitha', 'CFT', 'No: revise & re-trial');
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

test('User changeAccess permissions restrict Process, Product, and Process & Product requisitions', () => {
  assert.deepEqual(getAllowedChangeTypes('Process'), ['Process']);
  assert.deepEqual(getAllowedChangeTypes('Product'), ['Product']);
  assert.deepEqual(getAllowedChangeTypes('Both'), [
    'Process',
    'Product',
    'Process & Product',
  ]);
  assert.equal(canUserRaiseChangeType({ role: 'EMPLOYEE', changeAccess: 'Process' }, 'Product'), false);
  assert.equal(
    canUserRaiseChangeType({ role: 'EMPLOYEE', changeAccess: 'Process' }, 'Process & Product'),
    false,
  );
  assert.equal(
    canUserRaiseChangeType({ role: 'EMPLOYEE', changeAccess: 'Both' }, 'Process & Product'),
    true,
  );
  // Admin always has full access
  assert.equal(canUserRaiseChangeType({ role: 'ADMIN', changeAccess: 'Process' }, 'Product'), true);
});

test('syncInterconnectedFields propagates Process & Product change type to Form 2 and Form 5', () => {
  const rec = makeDummyRecord();
  rec.form1.changeType = 'Process & Product';
  const synced = syncInterconnectedFields(rec);
  assert.equal(synced.form5.changeCategoryType, 'Proc. & Prod. Change');
  assert.match(synced.form2.categoryOfChange, /Process & Product/);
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
    'CFT',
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

test('Turn-based workflow routes Initiator -> 2 CFT Reviewers -> CFT Leader -> next stage Initiator (FILLING)', () => {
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
  const cftReviewer1: UserAccount = {
    id: 'u-cft-mach-1',
    employeeId: 'MACH_REV_1',
    username: 'samidurai@sakthiauto.com',
    name: 'Mr.R.Samidurai',
    email: 'samidurai@sakthiauto.com',
    role: 'CFT',
    changeAccess: 'Both',
    department: 'Machining Process',
    facility: 'Machine Shop',
    title: 'CFT Reviewer — Machining',
    active: true,
  };
  const cftReviewer2: UserAccount = {
    id: 'u-cft-mach-2',
    employeeId: 'MACH_REV_2',
    username: 'periasamys@sakthiauto.com',
    name: 'Mr.S.Periyasamy',
    email: 'periasamys@sakthiauto.com',
    role: 'CFT',
    changeAccess: 'Both',
    department: 'Machining Process',
    facility: 'Machine Shop',
    title: 'CFT Reviewer — Machining',
    active: true,
  };
  const cftLeader: UserAccount = {
    id: 'u-cft',
    employeeId: 'CFT01',
    username: 'cft_leader',
    name: 'D. Prakash Raj',
    email: 'prakash@sakthiauto.com',
    role: 'CFT_LEADER',
    changeAccess: 'Both',
    department: 'Quality',
    facility: 'Quality',
    title: 'CFT Leader',
    active: true,
  };
  const plantHead: UserAccount = {
    id: 'u-ph',
    employeeId: 'PH01',
    username: 'plant_head',
    name: 'N. Chandrasekhar',
    email: 'ph@sakthiauto.com',
    role: 'PLANT_HEAD',
    changeAccess: 'Both',
    department: 'Plant Management',
    facility: 'Corporate',
    title: 'Plant Head',
    active: true,
  };

  // Stage 01 newly initiated: awaiting 2 division CFT Reviewers first
  const rec = makeDummyRecord();
  rec.stagePhase = 'CFT_MEMBER_REVIEW';
  assert.equal(getEffectiveStagePhase(rec), 'CFT_MEMBER_REVIEW');
  assert.equal(isRecordPendingCftReviewForUser(cftReviewer1, rec), true);
  assert.equal(isRecordPendingCftReviewForUser(cftReviewer2, rec), true);
  assert.equal(isRecordPendingApprovalForUser(cftLeader, rec), false);
  assert.equal(canUserEditStageForm(employee, rec, 'form1'), false);
  assert.equal(canUserApproveStage('CFT', 'PCRF'), false);

  // First CFT Reviewer authorises (1/2) -> stays in CFT_MEMBER_REVIEW; reviewer 1 cannot sign 2/2
  const stage1AfterRev1 = applyCftMemberReview(
    rec,
    'RECOMMEND',
    cftReviewer1.name,
    cftReviewer1.role,
    'Checked machining fixtures (1/2)',
    'Machine Shop',
    cftReviewer1.employeeId,
  );
  assert.equal(stage1AfterRev1.stagePhase, 'CFT_MEMBER_REVIEW');
  assert.equal(getStageCftReviewProgress(stage1AfterRev1, 'Machine Shop').count, 1);
  assert.equal(isRecordPendingCftReviewForUser(cftReviewer1, stage1AfterRev1), false);
  assert.equal(isRecordPendingCftReviewForUser(cftReviewer2, stage1AfterRev1), true);
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage1AfterRev1), false);
  assert.equal(
    hasUserApprovedCftEntries(cftReviewer1, stage1AfterRev1.form1.machineShopCftMemberApprovals || []),
    true,
  );

  // Second distinct CFT Reviewer authorises (2/2) -> moves to AWAITING_APPROVAL for CFT Leader
  const stage1ForLeader = applyCftMemberReview(
    stage1AfterRev1,
    'RECOMMEND',
    cftReviewer2.name,
    cftReviewer2.role,
    'Checked cycle time (2/2)',
    'Machine Shop',
    cftReviewer2.employeeId,
  );
  assert.equal(stage1ForLeader.stagePhase, 'AWAITING_APPROVAL');
  assert.equal(getStageCftReviewProgress(stage1ForLeader, 'Machine Shop').count, 2);
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage1ForLeader), true);

  // CFT Leader approves Stage 01 -> automatically advances to Stage 02 (FEASIBILITY) in FILLING phase
  const stage2Filling = applyWorkflowDecision(
    stage1ForLeader,
    'APPROVE',
    cftLeader.name,
    cftLeader.role,
    'Machine Shop CFT approved requisition',
    'Machine Shop',
  );
  assert.equal(stage2Filling.currentStage, 'FEASIBILITY');
  assert.equal(stage2Filling.stagePhase, 'FILLING');
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage2Filling), false);
  // Only the initiating owner (and admin) can edit & submit
  assert.equal(isInitiatorOwner(employee, stage2Filling), true);
  assert.equal(isInitiatorOwner(otherEmployee, stage2Filling), false);
  assert.equal(canUserEditStageForm(employee, stage2Filling, 'form2'), true);
  assert.equal(canUserEditStageForm(otherEmployee, stage2Filling, 'form2'), false);
  assert.equal(canUserEditStageForm(cftLeader, stage2Filling, 'form2'), false);
  assert.equal(canUserSubmitStageForApproval(employee, stage2Filling), true);
  assert.equal(canUserSubmitStageForApproval(otherEmployee, stage2Filling), false);

  // Employee submits Stage 02 -> flips to CFT_MEMBER_REVIEW (0/2)
  const stage2CftReview = submitStageForApproval(
    stage2Filling,
    employee.name,
    employee.role,
    'Feasibility requirements verified',
  );
  assert.equal(stage2CftReview.stagePhase, 'CFT_MEMBER_REVIEW');
  assert.equal(isRecordPendingCftReviewForUser(cftReviewer1, stage2CftReview), true);
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage2CftReview), false);
  assert.equal(canUserEditStageForm(employee, stage2CftReview, 'form2'), false);

  const recommendBoth = (r: ChangeRequestRecord) => {
    const step1 = applyCftMemberReview(
      r,
      'RECOMMEND',
      cftReviewer1.name,
      cftReviewer1.role,
      'CFT Review 1 OK',
      undefined,
      cftReviewer1.employeeId,
    );
    assert.equal(step1.stagePhase, 'CFT_MEMBER_REVIEW');
    assert.equal(isRecordPendingCftReviewForUser(cftReviewer1, step1), false);
    assert.equal(isRecordPendingCftReviewForUser(cftReviewer2, step1), true);
    return applyCftMemberReview(
      step1,
      'RECOMMEND',
      cftReviewer2.name,
      cftReviewer2.role,
      'CFT Review 2 OK',
      undefined,
      cftReviewer2.employeeId,
    );
  };

  // Both CFT Reviewers recommend Stage 02 -> flips to AWAITING_APPROVAL and stamps Form 2 signatures
  const stage2Submitted = recommendBoth(stage2CftReview);
  assert.equal(stage2Submitted.stagePhase, 'AWAITING_APPROVAL');
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage2Submitted), true);
  assert.equal(
    stage2Submitted.form2.cftSignatures.filter((s) => s.signed).length >= 2,
    true,
  );

  // CFT Gate 1 approves Stage 02 -> advances to Stage 03 (RISK_ANALYSIS) in FILLING phase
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
  assert.equal(canUserEditStageForm(employee, stage3Filling, 'form3'), true);

  // Stage 03 Risk Analysis -> Stage 04 Change Tracking -> Stage 05 Timing Plan
  const stage3Submitted = recommendBoth(submitStageForApproval(stage3Filling, employee.name, employee.role));
  const stage4Filling = applyWorkflowDecision(stage3Submitted, 'APPROVE', cftLeader.name, cftLeader.role, 'Risk OK');
  assert.equal(stage4Filling.currentStage, 'CHANGE_CHECKLIST');
  assert.equal(stage4Filling.stagePhase, 'FILLING');
  assert.equal(canUserEditStageForm(employee, stage4Filling, 'form5'), true);

  const stage4Submitted = recommendBoth(submitStageForApproval(stage4Filling, employee.name, employee.role));
  const stage5Filling = applyWorkflowDecision(stage4Submitted, 'APPROVE', cftLeader.name, cftLeader.role, 'Change tracking verified');
  assert.equal(stage5Filling.currentStage, 'TIMING_PLAN');
  assert.equal(stage5Filling.stagePhase, 'FILLING');
  assert.equal(isRecordPendingApprovalForUser(cftLeader, stage5Filling), false);
  assert.equal(canUserEditStageForm(employee, stage5Filling, 'form4'), true);

  // CFT Reviewer RETURN decision returns control directly to initiator (FILLING) with remarks
  const stage5CftReturned = applyCftMemberReview(
    submitStageForApproval(stage5Filling, employee.name, employee.role),
    'RETURN',
    cftReviewer1.name,
    cftReviewer1.role,
    'Add tooling lead time',
    undefined,
    cftReviewer1.employeeId,
  );
  assert.equal(stage5CftReturned.stagePhase, 'FILLING');
  assert.equal(stage5CftReturned.overallStatus, 'Returned');
  assert.equal(canUserEditStageForm(employee, stage5CftReturned, 'form4'), true);

  // RETURN decision at leader gate returns control to Employee (FILLING)
  const stage5Submitted = recommendBoth(submitStageForApproval(stage5CftReturned, employee.name, employee.role));
  const returned = applyWorkflowDecision(stage5Submitted, 'RETURN', cftLeader.name, cftLeader.role, 'Update week schedule');
  assert.equal(returned.stagePhase, 'FILLING');
  assert.equal(canUserEditStageForm(employee, returned, 'form4'), true);

  // Progress through PTR -> PPAP -> Close-Out 1 -> Close-Out 2 (Plant Head Approval)
  const stage5Approved = applyWorkflowDecision(recommendBoth(submitStageForApproval(returned, employee.name, employee.role)), 'APPROVE', cftLeader.name, cftLeader.role, 'Timing approved');
  // Plant Head signature must NOT appear prematurely after Timing Plan or PPAP
  assert.equal(stage5Approved.form4.plantHeadSign, '');
  assert.equal(stage5Approved.form1.plantHeadSign, '');
  const ptrApproved = applyWorkflowDecision(recommendBoth(submitStageForApproval(stage5Approved, employee.name, employee.role)), 'APPROVE', cftLeader.name, cftLeader.role, 'PTR OK');
  const ppapApproved = applyWorkflowDecision(recommendBoth(submitStageForApproval(ptrApproved, employee.name, employee.role)), 'APPROVE', cftLeader.name, cftLeader.role, 'PPAP OK');
  assert.equal(ppapApproved.currentStage, 'CLOSEOUT_SOPS');
  assert.equal(ppapApproved.form1.plantHeadApproval, 'Pending');
  assert.equal(ppapApproved.form1.plantHeadSign, '');
  assert.equal(ppapApproved.form4.plantHeadSign, '');
  const closurePending = applyWorkflowDecision(recommendBoth(submitStageForApproval(ppapApproved, employee.name, employee.role)), 'APPROVE', cftLeader.name, cftLeader.role, 'SOPs updated');
  assert.equal(closurePending.currentStage, 'CLOSURE');
  assert.equal(closurePending.stagePhase, 'AWAITING_APPROVAL');
  assert.equal(isRecordPendingApprovalForUser(plantHead, closurePending), true);
  assert.equal(closurePending.form1.plantHeadSign, '');
  assert.equal(closurePending.form4.plantHeadSign, '');
  const finalClosed = applyWorkflowDecision(closurePending, 'APPROVE', plantHead.name, plantHead.role, 'Plant Head closed');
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

  assert.deepEqual(getAllowedChangeTypes('Process', 'CFT_LEADER'), ['Process', 'Product', 'Process & Product']);
  assert.equal(canUserApproveFacilityTrack(castingLeader, 'Foundry'), true);
  assert.equal(canUserApproveFacilityTrack(castingLeader, 'Machine Shop'), false);
  assert.equal(canUserApproveFacilityTrack(machiningLeader, 'Machine Shop'), true);
  assert.equal(canUserApproveFacilityTrack(machiningLeader, 'Foundry'), false);

  const rec = makeDummyRecord();
  rec.currentStage = 'FEASIBILITY';
  rec.stagePhase = 'FILLING';
  // Only initiator owner and ADMIN edit form contents; CFT Leaders approve/return
  assert.equal(canUserEditStageForm(castingLeader, rec, 'form2'), false);
  rec.stagePhase = 'AWAITING_APPROVAL';
  assert.equal(canUserEditStageForm(castingLeader, rec, 'form2'), false);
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

test('Dual-facility PCRF requires 2 distinct CFT Reviewers per division before leader approval', () => {
  const rec = makeDummyRecord();
  rec.stagePhase = 'CFT_MEMBER_REVIEW';
  rec.form1.facilityScope = 'Foundry & Machine Shop';
  rec.form1.foundryCftMemberStatus = 'Pending';
  rec.form1.machineShopCftMemberStatus = 'Pending';

  assert.deepEqual(getPendingCftReviewTracks(rec.form1), ['Foundry', 'Machine Shop']);
  assert.equal(canUserReviewCftTrack({ role: 'CFT', facility: 'Foundry' }, 'Foundry'), true);
  assert.equal(canUserReviewCftTrack({ role: 'CFT', facility: 'Foundry' }, 'Machine Shop'), false);

  const afterFoundryRev1 = applyCftMemberReview(
    rec,
    'RECOMMEND',
    'Mr.V.M.Krishnan',
    'CFT',
    'Foundry pattern checked',
    'Foundry',
    'CAST_REV_1',
  );
  assert.equal(afterFoundryRev1.stagePhase, 'CFT_MEMBER_REVIEW');
  assert.deepEqual(getPendingCftReviewTracks(afterFoundryRev1.form1), ['Foundry', 'Machine Shop']);

  const afterFoundryRev2 = applyCftMemberReview(
    afterFoundryRev1,
    'RECOMMEND',
    'Mr.K.Dharmaraja',
    'CFT',
    'Foundry metallurgy checked',
    'Foundry',
    'CAST_REV_2',
  );
  assert.equal(afterFoundryRev2.stagePhase, 'CFT_MEMBER_REVIEW');
  assert.deepEqual(getPendingCftReviewTracks(afterFoundryRev2.form1), ['Machine Shop']);

  const afterMachRev1 = applyCftMemberReview(
    afterFoundryRev2,
    'RECOMMEND',
    'Mr.R.Samidurai',
    'CFT',
    'Machining fixture checked',
    'Machine Shop',
    'MACH_REV_1',
  );
  assert.equal(afterMachRev1.stagePhase, 'CFT_MEMBER_REVIEW');
  assert.deepEqual(getPendingCftReviewTracks(afterMachRev1.form1), ['Machine Shop']);

  const afterBothMembers = applyCftMemberReview(
    afterMachRev1,
    'RECOMMEND',
    'Mr.S.Periyasamy',
    'CFT',
    'Machining tolerances checked',
    'Machine Shop',
    'MACH_REV_2',
  );
  assert.equal(afterBothMembers.stagePhase, 'AWAITING_APPROVAL');
  assert.deepEqual(getPendingCftReviewTracks(afterBothMembers.form1), []);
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




