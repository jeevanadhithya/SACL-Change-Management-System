import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWorkflowDecision,
  canAdvancePTRStage,
  canUserApproveStage,
  computeChecklistProgress,
  computeOverallRisk,
  createDefaultChecklistItems,
  createDefaultFeasibilityRequirements,
  createDefaultRiskPoints,
  createDefaultTimingActivities,
  createEmptyWeeks,
  createInitialWorkflow,
  syncInterconnectedFields,
} from './workflow';
import type { ChangeRequestRecord, Form6PTR } from '../types/pcms';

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

test('computeOverallRisk escalates overall risk level to H when any risk point is HIGH', () => {
  const rows = createDefaultRiskPoints();
  assert.equal(rows.length, 18);
  rows[0].riskLevel = 'LOW';
  assert.equal(computeOverallRisk(rows).overallRiskLevel, 'L');
  rows[3].riskLevel = 'MEDIUM';
  assert.equal(computeOverallRisk(rows).overallRiskLevel, 'M');
  rows[5].riskLevel = 'HIGH';
  const res = computeOverallRisk(rows);
  assert.equal(res.overallRiskLevel, 'H');
  assert.equal(res.highCount, 1);
});

test('computeChecklistProgress handles 33 items across 4 pages and No -> Terminate rule', () => {
  const items = createDefaultChecklistItems();
  assert.equal(items.length, 33);
  const allNo = items.map((item) => ({ ...item, isAffected: 'No' as const }));
  const progress = computeChecklistProgress(allNo);
  assert.equal(progress.percentComplete, 100);
  assert.equal(progress.shouldTerminateChecklist, true);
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
  assert.equal(canUserApproveStage('PLANT_HEAD', 'INTERNAL_APPROVAL'), true);
  assert.equal(canUserApproveStage('HOF', 'FEASIBILITY'), false);
  assert.equal(canUserApproveStage('COF', 'FEASIBILITY'), true);
  assert.equal(canUserApproveStage('CFT_LEADER', 'CLOSEOUT_SOPS'), true);

  // Stage 01 Change Initiation -> Stage 02 Change Tracking
  const rec = makeDummyRecord();
  const s2 = applyWorkflowDecision(rec, 'APPROVE', 'S. Murugan', 'HOD', 'Initiation verified');
  assert.equal(s2.currentStage, 'CHANGE_CHECKLIST');
  assert.equal(s2.workflow[0].status, 'COMPLETED');
  assert.equal(s2.workflow[1].status, 'IN_PROGRESS');

  // Stage 02 Change Tracking -> Stage 03 Feasibility Report
  const s3 = applyWorkflowDecision(s2, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Tracking initialized');
  assert.equal(s3.currentStage, 'FEASIBILITY');

  // CFT Gate 1 (Feasible? = No) -> Rejected with documented reasons
  const rejectedAtFeasibility = applyWorkflowDecision(
    s3,
    'REJECT',
    'D. Prakash Raj',
    'CFT_LEADER',
    'Spindle load exceeds VMC capability',
  );
  assert.equal(rejectedAtFeasibility.overallStatus, 'Rejected');

  // CFT Gate 1 (Feasible? = Yes) -> Stage 04 Risk Analysis
  const s4 = applyWorkflowDecision(s3, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Feasible');
  assert.equal(s4.currentStage, 'RISK_ANALYSIS');

  // Stage 04 Risk Analysis (Ok) -> Internal approval from Unit head
  const s4b = applyWorkflowDecision(s4, 'APPROVE', 'P. Anitha', 'CFT', 'Risk Level L - Ok');
  assert.equal(s4b.currentStage, 'INTERNAL_APPROVAL');

  // Unit Head Internal Approval -> records approval on Form 1 (01 Change Initiation) & advances to 05 Timing Plan
  const s5 = applyWorkflowDecision(s4b, 'APPROVE', 'N. Chandrasekhar', 'PLANT_HEAD', 'Unit Head approved');
  assert.equal(s5.currentStage, 'TIMING_PLAN');
  assert.equal(s5.form1.internalApprovalStatus, 'Approved');

  // Stage 05 Timing Plan -> Stage 06 PTR Initiation
  const s6 = applyWorkflowDecision(s5, 'APPROVE', 'D. Prakash Raj', 'CFT_LEADER', 'Timing plan locked');
  assert.equal(s6.currentStage, 'PTR');

  // CFT Gate 2 (PTR OK? = No: revise & re-trial) -> Loops back to Stage 05 Timing Plan
  const ptrLoopback = applyWorkflowDecision(s6, 'RETURN', 'P. Anitha', 'CFT', 'No: revise & re-trial');
  assert.equal(ptrLoopback.currentStage, 'TIMING_PLAN');
  assert.equal(ptrLoopback.overallStatus, 'Returned');

  // CFT Gate 2 (PTR OK? = Yes) -> Stage 07 PPAP Initiation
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

  // Close-Out 2 (Close & record impact) -> Final Closed status
  const closed = applyWorkflowDecision(co2, 'APPROVE', 'N. Chandrasekhar', 'PLANT_HEAD', 'Impact recorded and closed');
  assert.equal(closed.overallStatus, 'Closed');
});
