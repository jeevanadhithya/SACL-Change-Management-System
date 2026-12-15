import type {
  ChangeAccessPermission,
  ChangeCategoryType,
  ChangeChecklistItem,
  ChangeRequestRecord,
  CFTMemberSignature,
  FacilityScope,
  FeasibilityRequirementItem,
  Form1PCRF,
  Form6PTR,
  FormIdentifier,
  RiskPointRow,
  StagePhase,
  TimingPlanActivityRow,
  UserRole,
  WorkflowStageKey,
  WorkflowStageState,
} from '../types/pcms.ts';

export function isCompanyRole(role?: string | null): boolean {
  return role === 'COMPANY' || role === 'COMPANY_USER';
}

export function normalizeChangeAccess(value?: string | null): ChangeAccessPermission {
  if (value === 'Process' || value === 'Product' || value === 'Both') {
    return value;
  }
  return 'Both';
}

export function getAllowedChangeTypes(
  changeAccess?: ChangeAccessPermission | null,
  role?: UserRole | null,
): ChangeCategoryType[] {
  if (role === 'ADMIN') {
    return ['Process', 'Product', 'Process & Product'];
  }
  const access = normalizeChangeAccess(changeAccess);
  if (access === 'Process') return ['Process'];
  if (access === 'Product') return ['Product'];
  return ['Process', 'Product', 'Process & Product'];
}

export function canUserRaiseChangeType(
  user: { role?: UserRole | null; changeAccess?: ChangeAccessPermission | null } | null | undefined,
  changeType: ChangeCategoryType,
): boolean {
  if (!user) return false;
  return getAllowedChangeTypes(user.changeAccess, user.role).includes(changeType);
}

export function getChangeAccessLabel(access?: ChangeAccessPermission | null): string {
  const normalized = normalizeChangeAccess(access);
  if (normalized === 'Process') return 'Process Change Only';
  if (normalized === 'Product') return 'Product Change Only';
  return 'Process & Product Changes (Both)';
}

export function getRequiredFacilityTracks(
  facilityScope?: FacilityScope | string | null,
): Array<'Foundry' | 'Machine Shop'> {
  if (facilityScope === 'Foundry') return ['Foundry'];
  if (facilityScope === 'Machine Shop') return ['Machine Shop'];
  return ['Foundry', 'Machine Shop'];
}

export function getFacilityApprovalStatus(
  form1: Partial<Form1PCRF> | undefined,
  track: 'Foundry' | 'Machine Shop',
): 'Pending' | 'Approved' | 'Rejected' {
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

export function getPendingFacilityTracks(
  form1: Partial<Form1PCRF> | undefined,
): Array<'Foundry' | 'Machine Shop'> {
  const required = getRequiredFacilityTracks(form1?.facilityScope);
  return required.filter((track) => getFacilityApprovalStatus(form1, track) !== 'Approved');
}

export function canUserApproveFacilityTrack(
  user: { role: UserRole; facility?: string | null },
  track: 'Foundry' | 'Machine Shop',
): boolean {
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

export function resolveDefaultFacilityTrack(
  user: { role: UserRole; facility?: string | null },
  form1: Partial<Form1PCRF> | undefined,
): 'Foundry' | 'Machine Shop' | null {
  const pending = getPendingFacilityTracks(form1);
  if (pending.length === 0) return null;
  if (pending.length === 1) {
    return canUserApproveFacilityTrack(user, pending[0]) ? pending[0] : null;
  }
  if (user.facility === 'Foundry' || user.role === 'HOF') {
    return pending.includes('Foundry') ? 'Foundry' : null;
  }
  if (user.facility === 'Machine Shop') {
    return pending.includes('Machine Shop') ? 'Machine Shop' : null;
  }
  return pending.find((track) => canUserApproveFacilityTrack(user, track)) || null;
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
  shortLabel: string;
  formCode?: string;
  gateQuestion?: string;
  gateNote?: string;
}> = [
  {
    key: 'PCRF',
    stageNumber: '01',
    label: 'Change Initiation',
    shortLabel: 'Initiation',
    formCode: 'QF/07/MRO-15',
  },
  {
    key: 'CHANGE_CHECKLIST',
    stageNumber: '02',
    label: 'Change Tracking',
    shortLabel: 'Tracking',
    formCode: 'QF/07/MRO-03',
  },
  {
    key: 'FEASIBILITY',
    stageNumber: '03',
    label: 'Feasibility Report',
    shortLabel: 'Feasibility',
    formCode: 'QF/07/MRO-02',
    gateQuestion: 'Feasible?',
    gateNote: 'Yes advances to Risk Analysis. No closes the request as Rejected with documented reasons.',
  },
  {
    key: 'RISK_ANALYSIS',
    stageNumber: '04',
    label: 'Risk Analysis',
    shortLabel: 'Risk Analysis',
    formCode: 'QF/07/MKT-14',
    gateQuestion: 'Risk Assessment Acceptable?',
    gateNote: 'Approval routes to Unit Head for internal authorization on Form 1.',
  },
  {
    key: 'INTERNAL_APPROVAL',
    stageNumber: '05',
    label: 'Unit Head Approval',
    shortLabel: 'Unit Head',
    formCode: 'QF/07/MRO-15',
    gateQuestion: 'Internal Approval from Unit Head',
    gateNote: 'Records Unit Head authorization on Form 1 and releases the request to Timing Plan.',
  },
  {
    key: 'TIMING_PLAN',
    stageNumber: '06',
    label: 'Timing Plan',
    shortLabel: 'Timing Plan',
    formCode: 'QF/07/MKT-08',
  },
  {
    key: 'PTR',
    stageNumber: '07',
    label: 'PTR Initiation',
    shortLabel: 'PTR',
    formCode: 'QF/07/MRO-16',
    gateQuestion: 'PTR OK?',
    gateNote: 'Yes advances to PPAP Initiation. No returns to Timing Plan for revision and re-trial.',
  },
  {
    key: 'PPAP',
    stageNumber: '08',
    label: 'PPAP Initiation',
    shortLabel: 'PPAP',
    formCode: 'QF/07/MRO-05',
    gateQuestion: 'PPAP OK?',
    gateNote: 'Yes advances to SOP & Control Update. No returns to PPAP Initiation for revision.',
  },
  {
    key: 'CLOSEOUT_SOPS',
    stageNumber: '09',
    label: 'SOP & Control Update',
    shortLabel: 'SOP Update',
    formCode: 'QF/07/MRO-03',
    gateQuestion: 'SOPs & Controls Updated?',
    gateNote: 'Confirm all document, PFD, Control Plan, and SOP revisions in Change Tracking.',
  },
  {
    key: 'CLOSURE',
    stageNumber: '10',
    label: 'Final Closure',
    shortLabel: 'Closure',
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
        gateTitle: 'Change Initiation — Technical Review',
        gateDescription:
          'Review the requisition for the designated facility. Approval records your Name, Date, and comments on Form 1, then returns control to the initiator for Change Tracking.',
        approveLabel: 'Approve Initiation',
        returnLabel: 'Return for Revision',
        rejectLabel: 'Reject (Not Feasible)',
        allowReturn: true,
        allowReject: true,
      };
    case 'CHANGE_CHECKLIST':
      return {
        gateTitle: 'Change Tracking — Verification',
        gateDescription:
          'Verify the affected impact items and responsibilities recorded in Change Tracking before releasing to Feasibility Report.',
        approveLabel: 'Approve Change Tracking',
        returnLabel: 'Return for Revision',
        allowReturn: true,
        allowReject: false,
      };
    case 'FEASIBILITY':
      return {
        gateTitle: 'Feasibility Gate — Feasible?',
        gateDescription:
          'Approving releases the request to the initiator for Risk Analysis. Rejecting closes the request with documented reasons.',
        approveLabel: 'Approve — Feasible',
        returnLabel: 'Return for Revision',
        rejectLabel: 'Reject — Not Feasible',
        allowReturn: true,
        allowReject: true,
      };
    case 'RISK_ANALYSIS':
      return {
        gateTitle: 'Risk Analysis — Technical Review',
        gateDescription:
          'Confirm risk mitigation controls are satisfactory. Approval routes the request to the Unit Head for internal authorization.',
        approveLabel: 'Approve Risk Analysis',
        returnLabel: 'Return for Mitigation',
        allowReturn: true,
        allowReject: false,
      };
    case 'INTERNAL_APPROVAL':
      return {
        gateTitle: 'Internal Approval — Unit Head',
        gateDescription:
          'Unit Head authorization is stamped on Form 1 and returns control to the initiator to prepare the APQP Timing Plan.',
        approveLabel: 'Grant Unit Head Approval',
        returnLabel: 'Return to Initiation',
        rejectLabel: 'Reject Request',
        allowReturn: true,
        allowReject: true,
      };
    case 'TIMING_PLAN':
      return {
        gateTitle: 'Timing Plan — Schedule Approval',
        gateDescription:
          'Approve the APQP milestone schedule and release control to the initiator for PTR Initiation.',
        approveLabel: 'Approve Timing Plan',
        returnLabel: 'Return for Revision',
        allowReturn: true,
        allowReject: false,
      };
    case 'PTR':
      return {
        gateTitle: 'PTR Gate — PTR OK?',
        gateDescription:
          'Approving releases the request for PPAP Initiation. Returning sends it back to Timing Plan for revision and re-trial.',
        approveLabel: 'Approve — PTR OK',
        returnLabel: 'Revise & Re-Trial (Timing Plan)',
        allowReturn: true,
        allowReject: false,
      };
    case 'PPAP':
      return {
        gateTitle: 'PPAP Gate — PPAP OK?',
        gateDescription:
          'Approving releases the request for SOP & Control Update. Returning sends it back to revise and resubmit PPAP.',
        approveLabel: 'Approve — PPAP OK',
        returnLabel: 'Revise & Resubmit PPAP',
        allowReturn: true,
        allowReject: false,
      };
    case 'CLOSEOUT_SOPS':
      return {
        gateTitle: 'SOP & Control Update — Verification',
        gateDescription:
          'Confirm all SOP, PFD, Control Plan, and master list updates are recorded in Change Tracking before Final Closure.',
        approveLabel: 'Verify SOP Updates',
        returnLabel: 'Return for Update',
        allowReturn: true,
        allowReject: false,
      };
    case 'CLOSURE':
    default:
      return {
        gateTitle: 'Final Closure — Impact Sign-Off',
        gateDescription:
          'Confirm all stages are complete and close the change request to generate the complete Change Process Report.',
        approveLabel: 'Close Change Request',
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

export const RISK_CATEGORY_ORDER: Array<{
  category: RiskPointRow['category'];
  code: string;
  title: string;
}> = [
  { category: 'Man', code: '01', title: 'Man' },
  { category: 'Method', code: '02', title: 'Method' },
  { category: 'Machine', code: '03', title: 'Machine' },
  { category: 'Material', code: '04', title: 'Material' },
  { category: 'Cost', code: '05', title: 'Cost' },
  { category: 'Quality', code: '06', title: 'Quality' },
  { category: 'Delivery', code: '07', title: 'Delivery' },
];

export function createDefaultRiskPoints(): RiskPointRow[] {
  const rows: Array<Omit<RiskPointRow, 'id'>> = [
    { category: 'Man', riskPoint: 'Insufficient Skill', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Man', riskPoint: 'Operator Awareness', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Man', riskPoint: 'Specific Training', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Process Change', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Jigs, tool Change', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Cycle time', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Process Capability', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Parameter Change', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Document Change', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Method', riskPoint: 'Check method', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Machine', riskPoint: 'Capacity', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Machine', riskPoint: 'Spares', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Machine', riskPoint: 'Machine Capability', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Material', riskPoint: 'Availability of material', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Material', riskPoint: 'Availability of Stock', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Cost', riskPoint: 'Increase in cost', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Quality', riskPoint: 'Cp, Cpk Change', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
    { category: 'Delivery', riskPoint: 'Delivery of Modified Parts', controlMethod: '', riskLevel: '', effectOnQCD: '', actions: '' },
  ];
  return rows.map((row, idx) => ({ ...row, id: `risk-${idx + 1}` }));
}

export function getActiveRiskRows(riskRows: RiskPointRow[] | undefined | null): RiskPointRow[] {
  if (!Array.isArray(riskRows)) return [];
  const categoryRank = new Map(RISK_CATEGORY_ORDER.map((c, idx) => [c.category, idx]));
  return riskRows
    .filter((row) => {
      if (!row || !row.riskPoint?.trim()) return false;
      const lvl = String((row as { riskLevel?: string }).riskLevel ?? '').trim().toUpperCase();
      return lvl === '' || lvl === 'HIGH' || lvl === 'MEDIUM' || lvl === 'LOW';
    })
    .map((row) => {
      const normalized = String(row.riskLevel ?? '').trim().toUpperCase();
      const riskLevel: RiskPointRow['riskLevel'] =
        normalized === 'HIGH' || normalized === 'MEDIUM' || normalized === 'LOW'
          ? normalized
          : '';
      return {
        id: row.id,
        category: row.category,
        riskPoint: row.riskPoint,
        controlMethod: row.controlMethod || '',
        riskLevel,
        effectOnQCD: row.effectOnQCD || '',
        actions: row.actions || '',
      };
    })
    .sort((a, b) => (categoryRank.get(a.category) ?? 99) - (categoryRank.get(b.category) ?? 99));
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
          : f1.changeType === 'Process & Product'
            ? 'Proc. & Prod. Change'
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
  unratedCount: number;
  evaluatedCount: number;
  overallRiskLevel: 'H' | 'M' | 'L';
} {
  const activeRows = getActiveRiskRows(riskRows);
  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;
  let unratedCount = 0;

  for (const row of activeRows) {
    if (row.riskLevel === 'HIGH') {
      highCount += 1;
    } else if (row.riskLevel === 'MEDIUM') {
      mediumCount += 1;
    } else if (row.riskLevel === 'LOW') {
      lowCount += 1;
    } else {
      unratedCount += 1;
    }
  }

  const evaluatedCount = highCount + mediumCount + lowCount;
  const overallRiskLevel: 'H' | 'M' | 'L' =
    highCount > 0 ? 'H' : mediumCount > 0 ? 'M' : 'L';

  return {
    highCount,
    mediumCount,
    lowCount,
    unratedCount,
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
  completedAffected: number;
  affectedPercentComplete: number;
  percentComplete: number;
  shouldTerminateChecklist: boolean;
} {
  const total = items.length;
  const affectedYes = items.filter((i) => i.isAffected === 'Yes').length;
  const affectedNo = items.filter((i) => i.isAffected === 'No').length;
  const pending = items.filter((i) => i.isAffected === 'Pending').length;

  const completedAffected = items.filter(
    (i) => i.isAffected === 'Yes' && i.actualDate.trim() !== '',
  ).length;
  const completedActions = items.filter(
    (i) => i.isAffected === 'No' || (i.isAffected === 'Yes' && i.actualDate.trim() !== ''),
  ).length;

  const affectedPercentComplete =
    affectedYes === 0 ? 0 : Math.round((completedAffected / affectedYes) * 100);
  const percentComplete = total === 0 ? 0 : Math.round((completedActions / total) * 100);
  // Per handwritten pen note: Yes -> Next, No -> Terminate
  const shouldTerminateChecklist = total > 0 && pending === 0 && affectedYes === 0;

  return {
    total,
    affectedYes,
    affectedNo,
    pending,
    completedActions,
    completedAffected,
    affectedPercentComplete,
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
      return role === 'HOD' || role === 'HOF' || role === 'COF' || role === 'CFT' || role === 'CFT_LEADER';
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

/**
 * Stages where control returns to the Initiator / Employee to complete and submit the stage form
 * before the approving authority is prompted.
 * Pure authorization gates (INTERNAL_APPROVAL, CLOSURE) and already-submitted PCRF go straight to approval.
 */
export function doesStageRequireInitiatorInput(stageKey: WorkflowStageKey): boolean {
  switch (stageKey) {
    case 'CHANGE_CHECKLIST':
    case 'FEASIBILITY':
    case 'RISK_ANALYSIS':
    case 'TIMING_PLAN':
    case 'PTR':
    case 'PPAP':
    case 'CLOSEOUT_SOPS':
      return true;
    case 'PCRF':
    case 'INTERNAL_APPROVAL':
    case 'CLOSURE':
    default:
      return false;
  }
}

export function getEffectiveStagePhase(record: Pick<ChangeRequestRecord, 'stagePhase' | 'overallStatus'>): StagePhase {
  if (record.stagePhase === 'FILLING' || record.stagePhase === 'AWAITING_APPROVAL') {
    return record.stagePhase;
  }
  if (record.overallStatus === 'Returned' || record.overallStatus === 'Draft') {
    return 'FILLING';
  }
  return 'AWAITING_APPROVAL';
}

export function getStageFormKey(stageKey: WorkflowStageKey): FormIdentifier | null {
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
    case 'CLOSURE':
    default:
      return null;
  }
}

export function getStageApproverLabel(
  stageKey: WorkflowStageKey,
  facilityScope?: FacilityScope | string | null,
): string {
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

export function canUserSubmitStageForApproval(
  user: { role: UserRole; employeeId?: string; companyId?: string | null },
  record: ChangeRequestRecord,
): boolean {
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
  if (user.role === 'EMPLOYEE') {
    return true;
  }
  // Engineering / CFT roles may also submit when collaborating on a stage form
  return user.role === 'CFT' || user.role === 'CFT_LEADER' || user.role === 'HOD' || user.role === 'COF' || user.role === 'HOF';
}

export function canUserEditStageForm(
  user: { role: UserRole; employeeId?: string; companyId?: string | null },
  record: ChangeRequestRecord,
  formKey: FormIdentifier,
): boolean {
  if (record.overallStatus === 'Closed' || record.overallStatus === 'Rejected') {
    return user.role === 'ADMIN';
  }
  if (user.role === 'ADMIN') return true;
  const phase = getEffectiveStagePhase(record);
  const activeFormKey = getStageFormKey(record.currentStage);

  if (user.role === 'EMPLOYEE') {
    // Control returns to Employee when stagePhase === 'FILLING' for the active stage's form
    return phase === 'FILLING' && activeFormKey === formKey;
  }
  if (user.role === 'COMPANY') {
    if (!user.companyId || record.companyId !== user.companyId) return false;
    return phase === 'FILLING' && activeFormKey === formKey;
  }
  // Technical reviewers/approvers (CFT, CFT_LEADER, HOD, HOF, COF, PLANT_HEAD)
  return true;
}

export function isRecordPendingApprovalForUser(
  user: { role: UserRole; facility?: string | null },
  record: ChangeRequestRecord,
): boolean {
  if (record.overallStatus === 'Closed' || record.overallStatus === 'Rejected') {
    return false;
  }
  // Do NOT prompt approvers while control is with the Employee / Initiator filling the form
  if (getEffectiveStagePhase(record) !== 'AWAITING_APPROVAL') {
    return false;
  }
  if (!canUserApproveStage(user.role, record.currentStage)) {
    return false;
  }
  if (record.currentStage === 'PCRF') {
    const pendingTracks = getPendingFacilityTracks(record.form1);
    return pendingTracks.some((track) => canUserApproveFacilityTrack(user, track));
  }
  return true;
}

export function submitStageForApproval(
  record: ChangeRequestRecord,
  actorName: string,
  actorRole: UserRole,
  comments?: string,
): ChangeRequestRecord {
  const now = new Date().toISOString().slice(0, 10);
  const stageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === record.currentStage);
  const stageLabel = stageMeta ? stageMeta.label : record.currentStage;
  const approverLabel = getStageApproverLabel(record.currentStage, record.form1.facilityScope);
  const trimmedComments = (comments || '').trim();

  const updatedWorkflow = (record.workflow || createInitialWorkflow()).map((st) =>
    st.key === record.currentStage
      ? {
          ...st,
          status: 'IN_PROGRESS' as const,
          updatedAt: now,
          updatedBy: actorName,
          comments: trimmedComments || `Submitted to ${approverLabel} for approval`,
        }
      : st,
  );

  const stageIdx = WORKFLOW_STAGE_ORDER.findIndex((s) => s.key === record.currentStage);
  const nextOverallStatus =
    record.overallStatus === 'Returned' || record.overallStatus === 'Draft'
      ? stageIdx >= 5
        ? 'In Implementation'
        : 'In Review'
      : record.overallStatus;

  return {
    ...record,
    stagePhase: 'AWAITING_APPROVAL',
    overallStatus: nextOverallStatus,
    updatedAt: now,
    workflow: updatedWorkflow,
    activityHistory: [
      {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName,
        actorRole,
        action: `Submitted ${stageLabel} for ${approverLabel} approval`,
        stage: stageLabel,
        comments: trimmedComments || `${stageLabel} completed and submitted for review.`,
      },
      ...record.activityHistory,
    ],
  };
}

function stampCftSignatureSlot(
  signatures: CFTMemberSignature[],
  actorName: string,
  date: string,
): CFTMemberSignature[] {
  const existingIdx = signatures.findIndex(
    (sig) => sig.name.trim().toLowerCase() === actorName.trim().toLowerCase(),
  );
  if (existingIdx !== -1) {
    return signatures.map((sig, idx) =>
      idx === existingIdx ? { ...sig, name: actorName, signed: true, date } : sig,
    );
  }
  const openIdx = signatures.findIndex((sig) => !sig.signed || !sig.name.trim());
  if (openIdx === -1) return signatures;
  return signatures.map((sig, idx) =>
    idx === openIdx ? { ...sig, name: actorName, signed: true, date } : sig,
  );
}

export function applyWorkflowDecision(
  record: ChangeRequestRecord,
  decision: 'APPROVE' | 'REJECT' | 'RETURN',
  actorName: string,
  actorRole: UserRole,
  comments: string,
  facilityTrack?: 'Foundry' | 'Machine Shop',
): ChangeRequestRecord {
  const now = new Date().toISOString().slice(0, 10);
  const trimmedComments = (comments || '').trim();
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

  let updatedForm1 = { ...record.form1 };
  let updatedForm2 = { ...record.form2 };
  let updatedForm3 = { ...record.form3 };
  let updatedForm4 = { ...record.form4 };
  let updatedForm5 = { ...record.form5 };
  let updatedForm6 = { ...record.form6 };
  let updatedForm7 = { ...record.form7 };

  // Special Facility-Based Routing & Mandatory Approval Gate at Stage 1 (PCRF)
  if (record.currentStage === 'PCRF') {
    const requiredTracks = getRequiredFacilityTracks(record.form1.facilityScope);
    const pendingTracks = getPendingFacilityTracks(record.form1);
    const targetTrack: 'Foundry' | 'Machine Shop' =
      facilityTrack && requiredTracks.includes(facilityTrack)
        ? facilityTrack
        : pendingTracks[0] || requiredTracks[0];

    if (decision === 'APPROVE') {
      if (targetTrack === 'Foundry') {
        updatedForm1 = {
          ...updatedForm1,
          cftCommentsFoundry:
            trimmedComments || updatedForm1.cftCommentsFoundry || 'Approved by Foundry CFT.',
          cftFoundryFeasibility: 'Feasible',
          cftLeaderFoundrySign: actorName,
          cftLeaderFoundryDate: now,
          foundryApprovalStatus: 'Approved',
          requisitionerHodSign: updatedForm1.requisitionerHodSign || `${actorName} (${now})`,
        };
      } else {
        updatedForm1 = {
          ...updatedForm1,
          cftCommentsMachineShop:
            trimmedComments || updatedForm1.cftCommentsMachineShop || 'Approved by Machine Shop CFT.',
          cftMachineShopFeasibility: 'Feasible',
          cftLeaderMachineShopSign: actorName,
          cftLeaderMachineShopDate: now,
          machineShopApprovalStatus: 'Approved',
          requisitionerHodSign: updatedForm1.requisitionerHodSign || `${actorName} (${now})`,
        };
      }

      const remainingTracks = getPendingFacilityTracks(updatedForm1);
      if (remainingTracks.length > 0) {
        // Dual-facility gate: stay on PCRF until BOTH Foundry and Machine Shop approve
        const waitingLabel = remainingTracks.join(' & ');
        const partialWorkflow = baseWorkflow.map((st, idx) => {
          const canonicalMeta = WORKFLOW_STAGE_ORDER[idx];
          const syncedSt = { ...st, label: canonicalMeta.label, formCode: canonicalMeta.formCode };
          if (idx !== currentIdx) return syncedSt;
          return {
            ...syncedSt,
            status: 'IN_PROGRESS' as const,
            updatedAt: now,
            updatedBy: actorName,
            comments: `${targetTrack} CFT Approved (${actorName}, ${now}). Awaiting ${waitingLabel} CFT approval.`,
          };
        });

        return {
          ...record,
          form1: updatedForm1,
          currentStage: 'PCRF',
          stagePhase: 'AWAITING_APPROVAL',
          overallStatus: 'In Review',
          updatedAt: now,
          workflow: partialWorkflow,
          activityHistory: [
            {
              id: `act-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actorName,
              actorRole,
              action: `${targetTrack} CFT Approved Form 1 — Awaiting ${waitingLabel} CFT approval before advancing`,
              stage: WORKFLOW_STAGE_ORDER[currentIdx].label,
              comments: trimmedComments || `${targetTrack} CFT feasibility confirmed.`,
            },
            ...record.activityHistory,
          ],
        };
      }
    } else if (decision === 'REJECT') {
      if (targetTrack === 'Foundry') {
        updatedForm1 = {
          ...updatedForm1,
          cftCommentsFoundry:
            trimmedComments || updatedForm1.cftCommentsFoundry || 'Marked Not Feasible by Foundry CFT.',
          cftFoundryFeasibility: 'Not Feasible',
          cftLeaderFoundrySign: actorName,
          cftLeaderFoundryDate: now,
          foundryApprovalStatus: 'Rejected',
        };
      } else {
        updatedForm1 = {
          ...updatedForm1,
          cftCommentsMachineShop:
            trimmedComments || updatedForm1.cftCommentsMachineShop || 'Marked Not Feasible by Machine Shop CFT.',
          cftMachineShopFeasibility: 'Not Feasible',
          cftLeaderMachineShopSign: actorName,
          cftLeaderMachineShopDate: now,
          machineShopApprovalStatus: 'Rejected',
        };
      }
    } else {
      // RETURN
      if (targetTrack === 'Foundry') {
        updatedForm1 = {
          ...updatedForm1,
          cftCommentsFoundry:
            trimmedComments || updatedForm1.cftCommentsFoundry || 'Returned by Foundry CFT for correction.',
          cftFoundryFeasibility: 'Pending',
          foundryApprovalStatus: 'Pending',
        };
      } else {
        updatedForm1 = {
          ...updatedForm1,
          cftCommentsMachineShop:
            trimmedComments || updatedForm1.cftCommentsMachineShop || 'Returned by Machine Shop CFT for correction.',
          cftMachineShopFeasibility: 'Pending',
          machineShopApprovalStatus: 'Pending',
        };
      }
    }
  }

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

    if (record.currentStage === 'PCRF') {
      const requiredLabel =
        record.form1.facilityScope === 'Foundry & Machine Shop'
          ? 'Foundry & Machine Shop CFT'
          : `${record.form1.facilityScope} CFT`;
      actionLabel = `${requiredLabel} Approved 01 Change Initiation — Advanced to 02 Change Tracking`;
    } else if (record.currentStage === 'FEASIBILITY') {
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

  // Automatic Approver Name & Date Stamping on Official Forms (replaces manual "Sign as Me")
  if (record.currentStage === 'CHANGE_CHECKLIST' && decision === 'APPROVE') {
    const signOffs = Array.isArray(updatedForm5.signOffs) ? [...updatedForm5.signOffs] : [];
    const slotIdx = signOffs.findIndex((s) => !s.name?.trim());
    if (slotIdx !== -1) {
      signOffs[slotIdx] = {
        name: actorName,
        title: actorRole,
        sign: now,
      };
    }
    updatedForm5 = {
      ...updatedForm5,
      preparedOnDate: updatedForm5.preparedOnDate || now,
      signOffs,
    };
  } else if (record.currentStage === 'FEASIBILITY') {
    if (decision === 'APPROVE') {
      updatedForm2 = {
        ...updatedForm2,
        conclusion: 'FEASIBLE',
        acknowledgementStatus: 'Acknowledged',
        acknowledgementDate: now,
        comments: trimmedComments || updatedForm2.comments,
        cftSignatures: stampCftSignatureSlot(updatedForm2.cftSignatures || [], actorName, now),
      };
    } else if (decision === 'REJECT') {
      updatedForm2 = {
        ...updatedForm2,
        conclusion: 'NOT FEASIBLE',
        comments: trimmedComments || updatedForm2.comments,
        cftSignatures: stampCftSignatureSlot(updatedForm2.cftSignatures || [], actorName, now),
      };
    }
  } else if (record.currentStage === 'RISK_ANALYSIS' && decision === 'APPROVE') {
    updatedForm3 = {
      ...updatedForm3,
      conclusion: updatedForm3.conclusion === 'Pending' ? 'Acceptable' : updatedForm3.conclusion,
      cftSignatures: stampCftSignatureSlot(updatedForm3.cftSignatures || [], actorName, now),
    };
  } else if (record.currentStage === 'INTERNAL_APPROVAL') {
    const stamp = `${actorName} (${now})`;
    updatedForm1 = {
      ...updatedForm1,
      internalApprovalStatus:
        decision === 'APPROVE' ? 'Approved' : decision === 'REJECT' ? 'Rejected' : 'Pending',
      approvingAuthority: actorRole,
      approvingAuthoritySign: decision === 'APPROVE' ? stamp : updatedForm1.approvingAuthoritySign,
      plantHeadApproval:
        decision === 'APPROVE' ? 'Approved' : decision === 'REJECT' ? 'Rejected' : 'Pending',
      plantHeadSign: decision === 'APPROVE' ? stamp : updatedForm1.plantHeadSign,
    };
    if (decision === 'APPROVE') {
      updatedForm4 = {
        ...updatedForm4,
        plantHeadSign: stamp,
      };
    }
  } else if (record.currentStage === 'TIMING_PLAN' && decision === 'APPROVE') {
    const stamp = `${actorName} (${now})`;
    updatedForm4 = {
      ...updatedForm4,
      goForNextPhase: 'Yes',
      cftLeaderSign: actorRole === 'PLANT_HEAD' ? updatedForm4.cftLeaderSign || stamp : stamp,
      plantHeadSign: actorRole === 'PLANT_HEAD' ? stamp : updatedForm4.plantHeadSign,
    };
  } else if (record.currentStage === 'PTR' && decision === 'APPROVE') {
    const stamp = `${actorName} (${now})`;
    updatedForm6 = {
      ...updatedForm6,
      cftComments: trimmedComments || updatedForm6.cftComments,
      coreTeamApprovals: (updatedForm6.coreTeamApprovals || []).map((row) => ({
        ...row,
        ptr1Status: row.ptr1Status === 'Pending' ? 'OK' : row.ptr1Status,
        ptr1Sign: row.ptr1Sign || stamp,
        ptr2Sign:
          updatedForm6.ptr2?.required === 'Yes' && row.ptr2Status === 'OK'
            ? row.ptr2Sign || stamp
            : row.ptr2Sign,
        ptr3Sign:
          updatedForm6.ptr3?.required === 'Yes' && row.ptr3Status === 'OK'
            ? row.ptr3Sign || stamp
            : row.ptr3Sign,
      })),
    };
  } else if (record.currentStage === 'PPAP' && decision === 'APPROVE') {
    const signOffs = Array.isArray(updatedForm7.coreTeamSignOffs) ? [...updatedForm7.coreTeamSignOffs] : [];
    const slotIdx = signOffs.findIndex((s) => !s.name?.trim());
    if (slotIdx !== -1) {
      signOffs[slotIdx] = {
        name: actorName,
        sign: actorName,
        date: now,
      };
    }
    updatedForm7 = {
      ...updatedForm7,
      pswInternalApprovalDate: updatedForm7.pswInternalApprovalDate || now,
      submissionStatus: 'Yes',
      productDispatchAuthBy: updatedForm7.productDispatchAuthBy || `${actorName} (${now})`,
      coreTeamSignOffs: signOffs,
    };
  } else if (record.currentStage === 'CLOSEOUT_SOPS' && decision === 'APPROVE') {
    const signOffs = Array.isArray(updatedForm5.signOffs) ? [...updatedForm5.signOffs] : [];
    const slotIdx = signOffs.findIndex((s) => !s.name?.trim());
    if (slotIdx !== -1) {
      signOffs[slotIdx] = {
        name: actorName,
        title: actorRole,
        sign: now,
      };
    }
    updatedForm5 = {
      ...updatedForm5,
      signOffs,
    };
    updatedForm1 = {
      ...updatedForm1,
      changeReflectionInSOP: true,
    };
  }

  const nextStagePhase: StagePhase =
    decision === 'RETURN'
      ? 'FILLING'
      : decision === 'APPROVE' && nextOverallStatus !== 'Closed'
        ? doesStageRequireInitiatorInput(nextStage)
          ? 'FILLING'
          : 'AWAITING_APPROVAL'
        : 'AWAITING_APPROVAL';

  return {
    ...record,
    form1: updatedForm1,
    form2: updatedForm2,
    form3: updatedForm3,
    form4: updatedForm4,
    form5: updatedForm5,
    form6: updatedForm6,
    form7: updatedForm7,
    currentStage: nextStage,
    stagePhase: nextStagePhase,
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

/**
 * Generates a change initiation number using the format:
 *   PRODUCT_CODE/SEQUENCE_NUMBER/ITERATION
 * Example: SA-SK-4410/001/01, SA-SK-4410/002/01
 */
export function generateChangeRequestNumber(
  productCode: string,
  existingPcrfNos: string[],
  iteration = 1,
): string {
  const sanitizedCode =
    productCode
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '-')
      .replace(/[^A-Z0-9._-]/g, '') || 'SACL';

  const prefix = `${sanitizedCode}/`;
  let maxSeq = 0;

  for (const existing of existingPcrfNos) {
    if (!existing) continue;
    const upper = existing.trim().toUpperCase();
    if (!upper.startsWith(prefix)) continue;
    const rest = upper.slice(prefix.length);
    const seqSegment = rest.split('/')[0];
    const parsed = Number.parseInt(seqSegment, 10);
    if (!Number.isNaN(parsed) && parsed > maxSeq) {
      maxSeq = parsed;
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  const iterStr = String(Math.max(1, Math.floor(iteration))).padStart(2, '0');
  return `${sanitizedCode}/${nextSeq}/${iterStr}`;
}

/**
 * Builds a completely empty ChangeRequestRecord used exclusively to render
 * blank official Sakthi Auto forms in preview format for Administrators.
 */
export function createEmptyOfficialFormTemplate(): ChangeRequestRecord {
  return {
    id: 'blank-official-template',
    pcrfNo: '',
    title: 'Blank Official Form Template',
    priority: 'Normal',
    createdBy: '',
    createdByEmployeeId: '',
    createdAt: '',
    updatedAt: '',
    dueDate: '',
    currentStage: 'PCRF',
    stagePhase: 'FILLING',
    overallStatus: 'Draft',
    workflow: createInitialWorkflow(),
    form1: {
      pcrfNo: '',
      requisitionBy: '',
      requisitionerSign: '',
      department: '',
      requisitionerHodSign: '',
      date: '',
      customer: '',
      partName: '',
      partNo: '',
      classifications: [],
      changeType: '' as ChangeRequestRecord['form1']['changeType'],
      facilityScope: '' as ChangeRequestRecord['form1']['facilityScope'],
      particularsRows: [
        {
          id: 'blank-part-1',
          particulars: '',
          currentStatus: '',
          changeRequired: '',
          targetFacility: '' as ChangeRequestRecord['form1']['particularsRows'][number]['targetFacility'],
        },
      ],
      reasonForChange: '',
      reasonFacilityApplicable: '' as ChangeRequestRecord['form1']['reasonFacilityApplicable'],
      cftCommentsFoundry: '',
      cftFoundryFeasibility: '' as ChangeRequestRecord['form1']['cftFoundryFeasibility'],
      cftLeaderFoundrySign: '',
      cftLeaderFoundryDate: '',
      cftCommentsMachineShop: '',
      cftMachineShopFeasibility: '' as ChangeRequestRecord['form1']['cftMachineShopFeasibility'],
      cftLeaderMachineShopSign: '',
      cftLeaderMachineShopDate: '',
      internalApprovalStatus: '' as ChangeRequestRecord['form1']['internalApprovalStatus'],
      internalApprovalOtherText: '',
      approvingAuthority: '',
      approvingAuthoritySign: '',
      plantHeadApproval: '' as ChangeRequestRecord['form1']['plantHeadApproval'],
      plantHeadSign: '',
      customerCommunicationDetail: '',
      changeReflectionInSOP: false,
      sopDocumentRef: '',
      forwardedTo: '',
    },
    form2: {
      slNo: '',
      date: '',
      from: '',
      to: '',
      partName: '',
      partNo: '',
      customer: '',
      categoryOfChange: '',
      requirements: createDefaultFeasibilityRequirements().map((r) => ({
        ...r,
        category: '',
        description: '',
        decision: '' as ChangeRequestRecord['form2']['requirements'][number]['decision'],
        responsibility: '',
        targetDate: '',
      })),
      additionalResourceRequirement: '',
      conclusion: '' as ChangeRequestRecord['form2']['conclusion'],
      cftSignatures: [1, 2, 3, 4, 5, 6].map((slot) => ({
        slot,
        name: '',
        department: '',
        role: '',
        signed: false,
        date: '',
      })),
      comments: '',
      forwardedTo: '',
      acknowledgementStatus: '' as ChangeRequestRecord['form2']['acknowledgementStatus'],
      acknowledgementDate: '',
    },
    form3: {
      partName: '',
      partNo: '',
      customer: '',
      date: '',
      riskRows: createDefaultRiskPoints().map((row) => ({
        ...row,
        controlMethod: '',
        riskLevel: '' as ChangeRequestRecord['form3']['riskRows'][number]['riskLevel'],
        effectOnQCD: '',
        actions: '',
      })),
      conclusion: '' as ChangeRequestRecord['form3']['conclusion'],
      overallRiskLevel: '' as ChangeRequestRecord['form3']['overallRiskLevel'],
      cftSignatures: [1, 2, 3, 4, 5, 6].map((slot) => ({
        slot,
        name: '',
        department: '',
        signed: false,
        date: '',
      })),
    },
    form4: {
      projectName: '',
      drawingPartNo: '',
      productName: '',
      customer: '',
      preparedDate: '',
      lastRevDate: '',
      revision: '',
      productTypeFlags: [],
      monthLabels: ['', '', '', '', '', ''],
      customerTimelineWeeks: createEmptyWeeks(),
      customerTimelineRemarks: '',
      internalTimelineWeeks: createEmptyWeeks(),
      internalTimelineRemarks: '',
      tier2TimelineWeeks: createEmptyWeeks(),
      tier2TimelineRemarks: '',
      activities: createDefaultTimingActivities().map((a) => ({
        ...a,
        responsibility: '',
      })),
      reviewMode: [],
      cftMembers: ['', '', '', '', '', ''],
      remarks: '',
      goForNextPhase: '' as ChangeRequestRecord['form4']['goForNextPhase'],
      cftLeaderSign: '',
      plantHeadSign: '',
    },
    form5: {
      productCode: '',
      productDescription: '',
      customerName: '',
      customerPartNo: '',
      changeCategoryType: '' as ChangeRequestRecord['form5']['changeCategoryType'],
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
      date: '',
      from: '',
      department: '',
      to: 'CFT',
      customer: '',
      partNameNumber: '',
      revNumber: '',
      reason: '',
      requestDate: '',
      requestSignature: '',
      ptr1: {
        required: '' as ChangeRequestRecord['form6']['ptr1']['required'],
        productionRunDate: '',
        quantityProduced: '',
        meetsDrawingReq: '' as ChangeRequestRecord['form6']['ptr1']['meetsDrawingReq'],
        sampleSubmissionReq: '' as ChangeRequestRecord['form6']['ptr1']['sampleSubmissionReq'],
        sampleSubmittedDate: '',
        sampleStatus: '' as ChangeRequestRecord['form6']['ptr1']['sampleStatus'],
        actionPlanComments: '',
      },
      ptr2: {
        required: '' as ChangeRequestRecord['form6']['ptr2']['required'],
        productionRunDate: '',
        quantityProduced: '',
        meetsDrawingReq: '' as ChangeRequestRecord['form6']['ptr2']['meetsDrawingReq'],
        sampleSubmissionReq: '' as ChangeRequestRecord['form6']['ptr2']['sampleSubmissionReq'],
        sampleSubmittedDate: '',
        sampleStatus: '' as ChangeRequestRecord['form6']['ptr2']['sampleStatus'],
        actionPlanComments: '',
      },
      ptr3: {
        required: '' as ChangeRequestRecord['form6']['ptr3']['required'],
        productionRunDate: '',
        quantityProduced: '',
        meetsDrawingReq: '' as ChangeRequestRecord['form6']['ptr3']['meetsDrawingReq'],
        sampleSubmissionReq: '' as ChangeRequestRecord['form6']['ptr3']['sampleSubmissionReq'],
        sampleSubmittedDate: '',
        sampleStatus: '' as ChangeRequestRecord['form6']['ptr3']['sampleStatus'],
        actionPlanComments: '',
      },
      coreTeamApprovals: (
        ['Production', 'Quality', 'Tooling & Fixtures', 'Marketing', 'Maintenance'] as const
      ).map((department) => ({
        department,
        ptr1Status: '' as ChangeRequestRecord['form6']['coreTeamApprovals'][number]['ptr1Status'],
        ptr1Comment: '',
        ptr1Sign: '',
        ptr2Status: '' as ChangeRequestRecord['form6']['coreTeamApprovals'][number]['ptr2Status'],
        ptr2Comment: '',
        ptr2Sign: '',
        ptr3Status: '' as ChangeRequestRecord['form6']['coreTeamApprovals'][number]['ptr3Status'],
        ptr3Comment: '',
        ptr3Sign: '',
      })),
      cftComments: '',
      breakPointDate: '',
      invoiceDetails: '',
      identificationOnPartBoxTrolley: '',
    },
    form7: {
      date: '',
      from: '',
      department: '',
      to: 'CFT',
      customer: '',
      partNameNumber: '',
      revNumber: '',
      reason: '',
      requestDate: '',
      requestSignature: '',
      firstProductionRunDate: '',
      quantityProduced: '',
      cycleTimeProductionRate: '',
      pfdNumber: '',
      pfdRevNo: '',
      pfdDate: '',
      controlPlanNumber: '',
      controlPlanRevNo: '',
      controlPlanDate: '',
      deviationsToProcessFlow: '' as ChangeRequestRecord['form7']['deviationsToProcessFlow'],
      processFlowDeviationNature: '',
      deviationsToControlPlan: '' as ChangeRequestRecord['form7']['deviationsToControlPlan'],
      controlPlanDeviationNature: '',
      pswInternalApprovalDate: '',
      submissionRequired: '' as ChangeRequestRecord['form7']['submissionRequired'],
      submissionStatus: '' as ChangeRequestRecord['form7']['submissionStatus'],
      productDispatchAuthBy: '',
      coreTeamSignOffs: [
        { sign: '', name: '', date: '' },
        { sign: '', name: '', date: '' },
        { sign: '', name: '', date: '' },
      ],
    },
    documents: [],
    activityHistory: [],
  };
}

