import type {
  ChangeChecklistItem,
  ChangeRequestRecord,
  CFTMemberSignature,
  FeasibilityRequirementItem,
  Form6PTR,
  RiskPointRow,
  TimingPlanActivityRow,
  UserRole,
  WorkflowStageKey,
  WorkflowStageState,
} from '../types/pcms.ts';

export function isCompanyRole(role?: string | null): boolean {
  return role === 'COMPANY' || role === 'COMPANY_USER';
}

export function getPartCompanyIds(part: {
  companyId?: string | null;
  companyIds?: string[];
}): string[] {
  const ids = new Set<string>();
  if (Array.isArray(part.companyIds)) {
    for (const id of part.companyIds) {
      if (typeof id === 'string' && id.trim()) {
        ids.add(id.trim());
      }
    }
  }
  if (typeof part.companyId === 'string' && part.companyId.trim()) {
    ids.add(part.companyId.trim());
  }
  return Array.from(ids);
}

export function partBelongsToCompany(
  part: { companyId?: string | null; companyIds?: string[] },
  companyId?: string | null,
): boolean {
  if (!companyId) return false;
  return getPartCompanyIds(part).includes(companyId);
}

export const WORKFLOW_STAGE_ORDER: Array<{
  key: WorkflowStageKey;
  stageNumber: string;
  label: string;
  formCode?: string;
  gateQuestion?: string;
  gateNote?: string;
}> = [
  {
    key: 'PCRF',
    stageNumber: '01',
    label: '01 Change Initiation',
    formCode: 'QF/07/MRO-15',
  },
  {
    key: 'CHANGE_CHECKLIST',
    stageNumber: '02',
    label: '02 Change Tracking',
    formCode: 'QF/07/MRO-03',
  },
  {
    key: 'FEASIBILITY',
    stageNumber: '03',
    label: '03 Feasibility Report',
    formCode: 'QF/07/MRO-02',
    gateQuestion: 'CFT Gate 1 — Feasible?',
    gateNote: 'Yes → advance to 04 Risk Analysis · No → close the request as Rejected with documented reasons.',
  },
  {
    key: 'RISK_ANALYSIS',
    stageNumber: '04',
    label: '04 Risk Analysis',
    formCode: 'QF/07/MKT-14',
    gateQuestion: 'Risk Assessment Ok?',
    gateNote: 'Ok → routes to Internal approval from Unit head (Form 1 sign-off) before 05 Timing Plan.',
  },
  {
    key: 'INTERNAL_APPROVAL',
    stageNumber: '04B',
    label: 'Unit Head Internal Approval',
    formCode: 'QF/07/MRO-15',
    gateQuestion: 'Internal approval from Unit head',
    gateNote: 'Records Unit Head internal approval on 01 Change Initiation (Form 1) and advances to 05 Timing Plan.',
  },
  {
    key: 'TIMING_PLAN',
    stageNumber: '05',
    label: '05 Timing Plan',
    formCode: 'QF/07/MKT-08',
  },
  {
    key: 'PTR',
    stageNumber: '06',
    label: '06 PTR Initiation',
    formCode: 'QF/07/MRO-16',
    gateQuestion: 'CFT Gate 2 — PTR OK?',
    gateNote: 'Yes → advance to 07 PPAP Initiation · No: revise & re-trial → loops back to 05 Timing Plan.',
  },
  {
    key: 'PPAP',
    stageNumber: '07',
    label: '07 PPAP Initiation',
    formCode: 'QF/07/MRO-05',
    gateQuestion: 'CFT Gate 3 — PPAP OK?',
    gateNote: 'Yes → advance to Close-Out (Update SOPs & controls) · No → Revise and resubmit PPAP (loops back to 07 PPAP Initiation).',
  },
  {
    key: 'CLOSEOUT_SOPS',
    stageNumber: 'CO-1',
    label: 'Close-Out: Update SOPs & Controls',
    formCode: 'QF/07/MRO-03',
    gateQuestion: 'SOPs & Controls Updated in Change Tracking?',
    gateNote: 'Document updates should be tracked through the Change Tracking sheet before final closure.',
  },
  {
    key: 'CLOSURE',
    stageNumber: 'CO-2',
    label: 'Close-Out: Close & Record Impact',
  },
];

export interface StageDecisionCopy {
  gateTitle: string;
  gateDescription: string;
  approveLabel: string;
  returnLabel?: string;
  rejectLabel?: string;
  allowReturn: boolean;
  allowReject: boolean;
}

export function getStageDecisionCopy(stageKey: WorkflowStageKey): StageDecisionCopy {
  switch (stageKey) {
    case 'PCRF':
      return {
        gateTitle: '01 Change Initiation — HOD / Unit Review',
        gateDescription: 'Verify 4M change initiation details and forward to 02 Change Tracking.',
        approveLabel: 'Approve & Move to 02 Change Tracking',
        returnLabel: 'Return for Correction',
        allowReturn: true,
        allowReject: false,
      };
    case 'CHANGE_CHECKLIST':
      return {
        gateTitle: '02 Change Tracking — Impact Tracking Sheet Verification',
        gateDescription: 'Confirm initial 33-point Change Tracking impact sheet before 03 Feasibility Report.',
        approveLabel: 'Approve & Move to 03 Feasibility Report',
        returnLabel: 'Return to Revise Tracking Sheet',
        allowReturn: true,
        allowReject: false,
      };
    case 'FEASIBILITY':
      return {
        gateTitle: 'CFT Decision Gate 1 — Feasible?',
        gateDescription: 'Solid path (Yes): advance to 04 Risk Analysis. Dashed "No": close the request with documented reasons.',
        approveLabel: 'Feasible (Yes) → 04 Risk Analysis',
        returnLabel: 'Return for Feasibility Rework',
        rejectLabel: 'No — Reject & Close with Reasons',
        allowReturn: true,
        allowReject: true,
      };
    case 'RISK_ANALYSIS':
      return {
        gateTitle: '04 Risk Analysis — CFT Evaluation (Ok → Unit Head Approval)',
        gateDescription: 'When Risk Analysis is Ok, routes to Internal approval from Unit head on 01 Change Initiation.',
        approveLabel: 'Risk Analysis Ok → Unit Head Internal Approval',
        returnLabel: 'Return for Risk Mitigation',
        allowReturn: true,
        allowReject: false,
      };
    case 'INTERNAL_APPROVAL':
      return {
        gateTitle: 'Internal Approval from Unit Head (Form 1 Sign-off)',
        gateDescription: 'Unit Head records internal approval on 01 Change Initiation and releases the request to 05 Timing Plan.',
        approveLabel: 'Grant Unit Head Approval → 05 Timing Plan',
        returnLabel: 'Return to 01 Change Initiation',
        rejectLabel: 'Reject Change Request',
        allowReturn: true,
        allowReject: true,
      };
    case 'TIMING_PLAN':
      return {
        gateTitle: '05 Timing Plan — APQP Schedule Sign-off',
        gateDescription: 'Approve the APQP Timing Plan schedule to initiate 06 PTR Initiation.',
        approveLabel: 'Approve Timing Plan → 06 PTR Initiation',
        returnLabel: 'Return to Revise Timing Plan',
        allowReturn: true,
        allowReject: false,
      };
    case 'PTR':
      return {
        gateTitle: 'CFT Decision Gate 2 — PTR OK?',
        gateDescription: 'Solid path (Yes): advance to 07 PPAP Initiation. Dashed "No: revise & re-trial": loops back to 05 Timing Plan.',
        approveLabel: 'PTR OK (Yes) → 07 PPAP Initiation',
        returnLabel: 'No: Revise & Re-Trial (Back to 05 Timing Plan)',
        allowReturn: true,
        allowReject: false,
      };
    case 'PPAP':
      return {
        gateTitle: 'CFT Decision Gate 3 — PPAP OK?',
        gateDescription: 'Solid path (Yes): advance to Close-Out (Update SOPs & controls). Dashed "No": Revise and resubmit PPAP (loops back to 07 PPAP Initiation).',
        approveLabel: 'PPAP OK (Yes) → Close-Out: Update SOPs & Controls',
        returnLabel: 'No: Revise and Resubmit PPAP',
        allowReturn: true,
        allowReject: false,
      };
    case 'CLOSEOUT_SOPS':
      return {
        gateTitle: 'CLOSE-OUT 1 — Update SOPs & Controls (Tracked in Change Tracking)',
        gateDescription: 'Verify all document, SOP, PFD, and Control Plan updates are tracked in the Change Tracking sheet (QF/07/MRO-03).',
        approveLabel: 'SOPs & Change Tracking Verified → Close & Record Impact',
        returnLabel: 'Return to Update Change Tracking Sheet',
        allowReturn: true,
        allowReject: false,
      };
    case 'CLOSURE':
    default:
      return {
        gateTitle: 'CLOSE-OUT 2 — Close & Record Impact',
        gateDescription: 'Record final QCD impact and formally close the change request.',
        approveLabel: 'Close & Record Impact (Final Closure)',
        allowReturn: false,
        allowReject: false,
      };
  }
}

export const PARTICULARS_DROPDOWN_OPTIONS = [
  'Process Parameter Modification',
  'Tooling / Fixture / Pattern Modification',
  'Machining Cycle Time Optimization',
  'Raw Material / Alloy Specification Change',
  'Engineering Drawing Revision',
  'Inspection Gauge / Check Method Update',
  'Supplier / Sub-Contractor Process Transfer',
  'Packaging & Trolley Identification Update',
  'Any Other',
];

export function createEmptyWeeks(): boolean[] {
  return Array.from({ length: 24 }, () => false);
}

export function createDefaultCFT6Signatures(): CFTMemberSignature[] {
  const depts = ['Foundry', 'Machine Shop', 'Quality Assurance', 'Engineering', 'Maintenance', 'Planning'];
  return depts.map((dept, idx) => ({
    slot: idx + 1,
    name: '',
    department: dept,
    signed: false,
    date: '',
  }));
}

export function createDefaultFeasibilityRequirements(): FeasibilityRequirementItem[] {
  return [
    {
      id: 'req-mfg-1',
      section: 'Manufacturing Process / Product Requirement',
      description: 'Foundry moulding / pouring / core process capability verification',
      decision: 'Pending',
    },
    {
      id: 'req-mfg-2',
      section: 'Manufacturing Process / Product Requirement',
      description: 'CNC machining fixture, clamping & tool life capability',
      decision: 'Pending',
    },
    {
      id: 'req-sys-1',
      section: 'System Requirement',
      description: 'PFMEA, Control Plan, Work Instruction & SOP revision readiness',
      decision: 'Pending',
    },
    {
      id: 'req-ins-1',
      section: 'Inspection Requirement',
      description: 'CMM program, attribute gauges & MSA calibration availability',
      decision: 'Pending',
    },
    {
      id: 'req-oth-1',
      section: 'Any Other Requirement',
      description: 'Customer approval / packaging & traceability tag alignment',
      decision: 'Pending',
    },
  ];
}

export function createDefaultRiskPoints(): RiskPointRow[] {
  const rows: Array<Omit<RiskPointRow, 'id'>> = [
    { category: 'Man', riskPoint: 'Insufficient Skill', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Man', riskPoint: 'Operator Awareness', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Man', riskPoint: 'Specific Training', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Process Change', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Jigs, tool Change', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Cycle time', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Process Capability', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Parameter Change', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Document Change', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Check method', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Machine', riskPoint: 'Capacity', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Machine', riskPoint: 'Spares', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Machine', riskPoint: 'Machine Capability', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Material', riskPoint: 'Availability of material', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Material', riskPoint: 'Availability of Stock', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Cost', riskPoint: 'Increase in cost', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Quality', riskPoint: 'Cp, Cpk Change', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
    { category: 'Delivery', riskPoint: 'Delivery of Modified Parts', applicability: 'AP', controlMethod: '', riskLevel: 'NA', effectOnQCD: '', actions: '' },
  ];
  return rows.map((row, idx) => ({ ...row, id: `risk-${idx + 1}` }));
}

export function createDefaultTimingActivities(): TimingPlanActivityRow[] {
  const specs: Array<[string, string, boolean]> = [
    ['Customer Enquiry', 'AA, A', false],
    ['Receipt of 2D Drawing & 3D Model', 'AA, A, B, C', true],
    ['Preliminary Assessment', 'AA, A', false],
    ['Product Feasibility', 'AA, A, B, C', true],
    ['Clarification required from customer (if any)', 'AA, A, B, C', false],
    ['Cost Estimation', 'AA, A, B, C', false],
    ['Quote submission', 'AA, A, B, C', false],
    ['LOI / Purchase order', 'AA, A, B, C', true],
    ['Team Feasibility Commitment', 'AA, A', false],
    ['Contract review & Order acceptance', 'AA, A, B, C', false],
  ];
  return specs.map(([activity, applicability, isCritical], idx) => ({
    id: `tp-act-${idx + 1}`,
    apqpPhase: 'I Phase',
    activity,
    applicability,
    isCritical,
    plannedWeeks: createEmptyWeeks(),
    actualWeeks: createEmptyWeeks(),
    remarks: '',
  }));
}

export function createDefaultChecklistItems(): ChangeChecklistItem[] {
  const page1 = [
    'Assembly Drawing Change',
    'Component Drawing Change',
    'Engineering Specification',
    'Material Specification',
    'Process Flow Diagram',
    'Control Plan',
    'Product Audit Check Sheet',
    'Work Instruction',
    'Visual Aids',
  ].map((impactArea, idx) => ({
    id: `chk-1-${idx + 1}`,
    page: 1 as const,
    impactArea,
    isAffected: 'Pending' as const,
    actionComments: '',
    responsibility: '',
    reqdDate: '',
    actualDate: '',
    docNo: '',
    curRev: '',
    remarks: '',
  }));

  const page2 = [
    'Process FMEA',
    'Jigs / Tool / Gauge / Pattern / Drawings / Layout',
    'Jigs / Tool / Gauge / Pattern modification (Physical Modification)',
    'Calibration Cards (for part specific Gauges)',
    'MSA',
    'Product Cost',
    'Approved list of Sub - Contractors',
    'Action on parts already produced and available on Stock',
    'Actions on Sub - Contractor',
    'Sub - Contractor Part Approval',
  ].map((impactArea, idx) => ({
    id: `chk-2-${idx + 1}`,
    page: 2 as const,
    impactArea,
    isAffected: 'Pending' as const,
    actionComments: '',
    responsibility: '',
    reqdDate: '',
    actualDate: '',
    docNo: '',
    curRev: '',
    remarks: '',
  }));

  const page3 = [
    'Any Special Characteristics',
    'SPC affected ?',
    'Checking Aids / Gauges',
    'Production Trial Run',
    'PAP',
    'Master List of — a) Drawings',
    'Master List of — b) Engineering / Material Specification',
    'Master List of — c) Process Flow Diagram',
    'Master List of — d) Control Plan',
    'Master List of — e) Work Instruction',
    'Master List of — h) Process FMEA',
  ].map((impactArea, idx) => ({
    id: `chk-3-${idx + 1}`,
    page: 3 as const,
    impactArea,
    isAffected: 'Pending' as const,
    actionComments: '',
    responsibility: '',
    reqdDate: '',
    actualDate: '',
    docNo: '',
    curRev: '',
    remarks: '',
  }));

  const page4 = [
    'Master List of — i) Active Parts list',
    'Master List of — j) PAP',
    'Master List of — k) IMTE / MMD',
  ].map((impactArea, idx) => ({
    id: `chk-4-${idx + 1}`,
    page: 4 as const,
    impactArea,
    isAffected: 'Pending' as const,
    actionComments: '',
    responsibility: '',
    reqdDate: '',
    actualDate: '',
    docNo: '',
    curRev: '',
    remarks: '',
  }));

  return [...page1, ...page2, ...page3, ...page4];
}

export function createInitialWorkflow(): WorkflowStageState[] {
  return WORKFLOW_STAGE_ORDER.map((stage, idx) => ({
    key: stage.key,
    label: stage.label,
    formCode: stage.formCode,
    status: idx === 0 ? 'IN_PROGRESS' : 'PENDING',
  }));
}

/**
 * Interconnects PCRF Form 1 metadata automatically across Forms 2 through 7
 * so engineers never re-enter Part Name, Part No, Customer, Department, or Reason.
 */
export function syncInterconnectedFields(record: ChangeRequestRecord): ChangeRequestRecord {
  const f1 = record.form1;
  const partDisplay = f1.partName && f1.partNo ? `${f1.partName} / ${f1.partNo}` : f1.partName || f1.partNo;
  const classificationText = f1.classifications.length > 0
    ? `${f1.changeType} (${f1.classifications.join(', ')}) — ${f1.facilityScope}`
    : `${f1.changeType} — ${f1.facilityScope}`;

  return {
    ...record,
    form2: {
      ...record.form2,
      slNo: f1.pcrfNo,
      from: f1.department || record.form2.from,
      partName: f1.partName,
      partNo: f1.partNo,
      customer: f1.customer,
      categoryOfChange: record.form2.categoryOfChange || classificationText,
    },
    form3: {
      ...record.form3,
      partName: f1.partName,
      partNo: f1.partNo,
      customer: f1.customer,
    },
    form4: {
      ...record.form4,
      drawingPartNo:
        record.form4.drawingPartNo && f1.partNo && record.form4.drawingPartNo.includes(f1.partNo)
          ? record.form4.drawingPartNo
          : f1.partNo,
      productName: f1.partName,
      customer: f1.customer,
      projectName: record.form4.projectName || `${f1.customer} - ${f1.partName}`,
    },
    form5: {
      ...record.form5,
      productCode: f1.partNo,
      productDescription: f1.partName,
      customerName: f1.customer,
      customerPartNo: f1.partNo,
      changeCategoryType:
        f1.changeType === 'Product'
          ? 'Prod. Change'
          : record.form5.changeCategoryType || 'Proc. Change',
    },
    form6: {
      ...record.form6,
      from: f1.requisitionBy || record.form6.from,
      department: f1.department || record.form6.department,
      customer: f1.customer,
      partNameNumber: partDisplay,
      reason: f1.reasonForChange || record.form6.reason,
    },
    form7: {
      ...record.form7,
      from: f1.requisitionBy || record.form7.from,
      department: f1.department || record.form7.department,
      customer: f1.customer,
      partNameNumber: partDisplay,
      reason: f1.reasonForChange || record.form7.reason,
    },
  };
}

export function computeOverallRisk(riskRows: RiskPointRow[]): {
  highCount: number;
  mediumCount: number;
  lowCount: number;
  naCount: number;
  applicableCount: number;
  evaluatedCount: number;
  overallRiskLevel: 'H' | 'M' | 'L';
} {
  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;
  let naCount = 0;
  let applicableCount = 0;
  let evaluatedCount = 0;

  for (const row of riskRows) {
    if (row.applicability === 'AP') {
      applicableCount += 1;
    }
    if (row.riskLevel === 'HIGH') {
      highCount += 1;
      evaluatedCount += 1;
    } else if (row.riskLevel === 'MEDIUM') {
      mediumCount += 1;
      evaluatedCount += 1;
    } else if (row.riskLevel === 'LOW') {
      lowCount += 1;
      evaluatedCount += 1;
    } else {
      naCount += 1;
    }
  }

  const overallRiskLevel: 'H' | 'M' | 'L' =
    highCount > 0 ? 'H' : mediumCount > 0 ? 'M' : 'L';

  return {
    highCount,
    mediumCount,
    lowCount,
    naCount,
    applicableCount,
    evaluatedCount,
    overallRiskLevel,
  };
}

export function computeChecklistProgress(items: ChangeChecklistItem[]): {
  total: number;
  affectedYes: number;
  affectedNo: number;
  pending: number;
  completedActions: number;
  percentComplete: number;
  shouldTerminateChecklist: boolean;
} {
  const total = items.length;
  const affectedYes = items.filter((i) => i.isAffected === 'Yes').length;
  const affectedNo = items.filter((i) => i.isAffected === 'No').length;
  const pending = items.filter((i) => i.isAffected === 'Pending').length;

  const completedActions = items.filter(
    (i) => i.isAffected === 'No' || (i.isAffected === 'Yes' && i.actualDate.trim() !== ''),
  ).length;

  const percentComplete = total === 0 ? 0 : Math.round((completedActions / total) * 100);
  // Per handwritten pen note: Yes -> Next, No -> Terminate
  const shouldTerminateChecklist = total > 0 && pending === 0 && affectedYes === 0;

  return {
    total,
    affectedYes,
    affectedNo,
    pending,
    completedActions,
    percentComplete,
    shouldTerminateChecklist,
  };
}

export function canAdvancePTRStage(ptr: Form6PTR, targetStage: 'ptr1' | 'ptr2' | 'ptr3'): {
  allowed: boolean;
  reason?: string;
} {
  if (targetStage === 'ptr1') {
    return { allowed: true };
  }
  if (targetStage === 'ptr2') {
    if (ptr.ptr1.required === 'No' || ptr.ptr1.sampleStatus === 'OK') {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'PTR 1 must have Sample Status = OK (or Required = No) before unlocking PTR 2.',
    };
  }
  if (targetStage === 'ptr3') {
    const ptr1Ok = ptr.ptr1.required === 'No' || ptr.ptr1.sampleStatus === 'OK';
    const ptr2Ok = ptr.ptr2.required === 'No' || ptr.ptr2.sampleStatus === 'OK';
    if (ptr1Ok && ptr2Ok) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'PTR 1 and PTR 2 must be OK (or marked Not Required) before unlocking PTR 3.',
    };
  }
  return { allowed: false };
}

export function canUserApproveStage(role: UserRole, stageKey: WorkflowStageKey): boolean {
  if (role === 'ADMIN') return true;
  switch (stageKey) {
    case 'PCRF':
      return role === 'HOD' || role === 'HOF' || role === 'COF';
    case 'CHANGE_CHECKLIST':
      return role === 'CFT' || role === 'CFT_LEADER' || role === 'HOD' || role === 'COF';
    case 'FEASIBILITY':
      return role === 'CFT' || role === 'CFT_LEADER' || role === 'COF';
    case 'RISK_ANALYSIS':
      return role === 'CFT' || role === 'CFT_LEADER';
    case 'INTERNAL_APPROVAL':
      return role === 'PLANT_HEAD' || role === 'HOF' || role === 'COF';
    case 'TIMING_PLAN':
      return role === 'CFT_LEADER' || role === 'PLANT_HEAD' || role === 'COF';
    case 'PTR':
      return role === 'CFT' || role === 'CFT_LEADER' || role === 'HOD';
    case 'PPAP':
      return role === 'CFT_LEADER' || role === 'PLANT_HEAD' || role === 'HOF' || role === 'CFT';
    case 'CLOSEOUT_SOPS':
      return role === 'CFT' || role === 'CFT_LEADER' || role === 'HOD' || role === 'PLANT_HEAD';
    case 'CLOSURE':
      return role === 'PLANT_HEAD' || role === 'CFT_LEADER';
    default:
      return false;
  }
}

export function applyWorkflowDecision(
  record: ChangeRequestRecord,
  decision: 'APPROVE' | 'REJECT' | 'RETURN',
  actorName: string,
  actorRole: UserRole,
  comments: string,
): ChangeRequestRecord {
  const now = new Date().toISOString().slice(0, 10);
  const baseWorkflow =
    record.workflow && record.workflow.length === WORKFLOW_STAGE_ORDER.length
      ? record.workflow
      : WORKFLOW_STAGE_ORDER.map((stage) => {
          const existingMatch = (record.workflow || []).find((w) => w.key === stage.key);
          return (
            existingMatch || {
              key: stage.key,
              label: stage.label,
              formCode: stage.formCode,
              status: stage.key === record.currentStage ? ('IN_PROGRESS' as const) : ('PENDING' as const),
            }
          );
        });

  const currentIdx = WORKFLOW_STAGE_ORDER.findIndex((s) => s.key === record.currentStage);
  if (currentIdx === -1) return record;

  const updatedWorkflow = baseWorkflow.map((st, idx) => {
    const canonicalMeta = WORKFLOW_STAGE_ORDER[idx];
    const syncedSt = { ...st, label: canonicalMeta.label, formCode: canonicalMeta.formCode };
    if (idx !== currentIdx) return syncedSt;
    if (decision === 'APPROVE') {
      return { ...syncedSt, status: 'COMPLETED' as const, updatedAt: now, updatedBy: actorName, comments };
    }
    if (decision === 'REJECT') {
      return { ...syncedSt, status: 'REJECTED' as const, updatedAt: now, updatedBy: actorName, comments };
    }
    return { ...syncedSt, status: 'RETURNED' as const, updatedAt: now, updatedBy: actorName, comments };
  });

  let nextStage: WorkflowStageKey = record.currentStage;
  let nextOverallStatus = record.overallStatus;
  let actionLabel = '';

  if (decision === 'APPROVE') {
    if (currentIdx + 1 < WORKFLOW_STAGE_ORDER.length) {
      nextStage = WORKFLOW_STAGE_ORDER[currentIdx + 1].key;
      updatedWorkflow[currentIdx + 1] = {
        ...updatedWorkflow[currentIdx + 1],
        status: 'IN_PROGRESS',
      };
      nextOverallStatus = currentIdx >= 4 ? 'In Implementation' : 'In Review';
    } else {
      nextOverallStatus = 'Closed';
    }

    if (record.currentStage === 'FEASIBILITY') {
      actionLabel = 'CFT Gate 1 (Feasible? = Yes) — Approved 03 Feasibility Report';
    } else if (record.currentStage === 'RISK_ANALYSIS') {
      actionLabel = '04 Risk Analysis Ok — Routed for Internal Approval from Unit Head';
    } else if (record.currentStage === 'INTERNAL_APPROVAL') {
      actionLabel = 'Internal Approval from Unit Head granted on 01 Change Initiation';
    } else if (record.currentStage === 'PTR') {
      actionLabel = 'CFT Gate 2 (PTR OK? = Yes) — Approved 06 PTR Initiation';
    } else if (record.currentStage === 'PPAP') {
      actionLabel = 'CFT Gate 3 (PPAP OK? = Yes) — Approved 07 PPAP Initiation';
    } else if (record.currentStage === 'CLOSEOUT_SOPS') {
      actionLabel = 'Close-Out: Updated SOPs & Controls tracked in Change Tracking';
    } else if (record.currentStage === 'CLOSURE') {
      actionLabel = 'Close-Out: Closed & Recorded Final Impact';
    } else {
      actionLabel = `Approved ${WORKFLOW_STAGE_ORDER[currentIdx].label}`;
    }
  } else if (decision === 'REJECT') {
    nextOverallStatus = 'Rejected';
    actionLabel =
      record.currentStage === 'FEASIBILITY'
        ? 'CFT Gate 1 (Feasible? = No) — Rejected & closed request with documented reasons'
        : `Rejected ${WORKFLOW_STAGE_ORDER[currentIdx].label}`;
  } else {
    // Conditional CFT Gate loopbacks matching the MCMS workflow diagram:
    // - PTR OK? = No ("No: revise & re-trial") -> loops back to 05 TIMING_PLAN
    // - PPAP OK? = No ("Revise and resubmit PPAP") -> loops back to 07 PPAP
    // - INTERNAL_APPROVAL Return -> loops back to 01 PCRF (Change Initiation)
    nextOverallStatus = 'Returned';
    if (record.currentStage === 'PTR') {
      nextStage = 'TIMING_PLAN';
      const timingIdx = WORKFLOW_STAGE_ORDER.findIndex((s) => s.key === 'TIMING_PLAN');
      if (timingIdx !== -1) {
        updatedWorkflow[timingIdx] = {
          ...updatedWorkflow[timingIdx],
          status: 'IN_PROGRESS',
          updatedAt: now,
          updatedBy: actorName,
          comments,
        };
      }
      actionLabel = 'CFT Gate 2 (PTR OK? = No: revise & re-trial) — Looped back to 05 Timing Plan';
    } else if (record.currentStage === 'PPAP') {
      nextStage = 'PPAP';
      updatedWorkflow[currentIdx] = {
        ...updatedWorkflow[currentIdx],
        status: 'IN_PROGRESS',
        updatedAt: now,
        updatedBy: actorName,
        comments,
      };
      actionLabel = 'CFT Gate 3 (PPAP OK? = No) — Revise and resubmit PPAP (07 PPAP Initiation)';
    } else if (record.currentStage === 'INTERNAL_APPROVAL') {
      nextStage = 'PCRF';
      const pcrfIdx = WORKFLOW_STAGE_ORDER.findIndex((s) => s.key === 'PCRF');
      if (pcrfIdx !== -1) {
        updatedWorkflow[pcrfIdx] = {
          ...updatedWorkflow[pcrfIdx],
          status: 'IN_PROGRESS',
          updatedAt: now,
          updatedBy: actorName,
          comments,
        };
      }
      actionLabel = 'Unit Head returned request to 01 Change Initiation';
    } else {
      actionLabel = `Returned ${WORKFLOW_STAGE_ORDER[currentIdx].label} for correction`;
    }
  }

  let updatedForm1 = record.form1;
  if (record.currentStage === 'INTERNAL_APPROVAL') {
    updatedForm1 = {
      ...record.form1,
      internalApprovalStatus:
        decision === 'APPROVE' ? 'Approved' : decision === 'REJECT' ? 'Rejected' : 'Pending',
      plantHeadApproval:
        decision === 'APPROVE' ? 'Approved' : decision === 'REJECT' ? 'Rejected' : 'Pending',
      plantHeadSign: `${actorName} (${now})`,
    };
  }

  return {
    ...record,
    form1: updatedForm1,
    currentStage: nextStage,
    overallStatus: nextOverallStatus,
    updatedAt: now,
    workflow: updatedWorkflow,
    activityHistory: [
      {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName,
        actorRole,
        action: actionLabel,
        stage: WORKFLOW_STAGE_ORDER[currentIdx].label,
        comments,
      },
      ...record.activityHistory,
    ],
  };
}
