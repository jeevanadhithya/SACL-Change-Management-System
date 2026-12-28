import type {
  ChangeAccessPermission,
  ChangeCategoryType,
  ChangeChecklistItem,
  ChangeRequestRecord,
  CftMemberApprovalEntry,
  CFTMemberSignature,
  FacilityScope,
  FeasibilityRequirementItem,
  Form1PCRF,
  Form6PTR,
  FormIdentifier,
  ReviewerRecord,
  RiskPointRow,
  StagePhase,
  TimingPlanActivityRow,
  UserRole,
  WorkflowStageKey,
  WorkflowStageState,
} from '../types/pcms.ts';

export const REQUIRED_CFT_MEMBER_APPROVALS = 0;

export function isCompanyRole(role?: string | null): boolean {
  return role === 'COMPANY' || role === 'COMPANY_USER';
}

export function normalizeChangeAccess(value?: string | null): ChangeAccessPermission {
  if (value === 'Process' || value === 'Product' || value === 'Design' || value === 'Both') {
    return value;
  }
  return 'Both';
}

export function getAllowedChangeTypes(
  changeAccess?: ChangeAccessPermission | null,
  role?: UserRole | null,
): ChangeCategoryType[] {
  if (role === 'ADMIN' || role === 'CFT_LEADER') {
    return ['Process', 'Product', 'Design'];
  }
  const access = normalizeChangeAccess(changeAccess);
  if (access === 'Process') return ['Process'];
  if (access === 'Product') return ['Product'];
  if (access === 'Design') return ['Design'];
  return ['Process', 'Product', 'Design'];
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
  if (normalized === 'Design') return 'Design Change Only';
  return 'Process, Product & Design (All)';
}

export function getAllowedFacilityScopes(
  role?: UserRole | null,
  facility?: 'Foundry' | 'Machine Shop' | 'Corporate' | 'Quality' | string | null,
): FacilityScope[] {
  if (role === 'EMPLOYEE') {
    if (facility === 'Foundry') return ['Foundry'];
    if (facility === 'Machine Shop') return ['Machine Shop'];
  }
  return ['Foundry', 'Machine Shop', 'Foundry & Machine Shop'];
}

export function canUserRaiseFacilityScope(
  user:
    | {
        role?: UserRole | null;
        facility?: 'Foundry' | 'Machine Shop' | 'Corporate' | 'Quality' | string | null;
      }
    | null
    | undefined,
  scope: FacilityScope,
): boolean {
  if (!user) return false;
  return getAllowedFacilityScopes(user.role, user.facility).includes(scope);
}

export function getAllowedProcessLabel(
  user:
    | {
        role?: UserRole | null;
        department?: string | null;
        facility?: 'Foundry' | 'Machine Shop' | 'Corporate' | 'Quality' | string | null;
        changeAccess?: ChangeAccessPermission | null;
      }
    | null
    | undefined,
): string {
  if (!user) return '';
  const processArea =
    user.facility === 'Foundry'
      ? 'Casting Process'
      : user.facility === 'Machine Shop'
      ? 'Machining Process'
      : user.department || 'General (Casting & Machining)';
  const access = normalizeChangeAccess(user.changeAccess);
  const accessShort =
    access === 'Process'
      ? 'Process Only'
      : access === 'Product'
      ? 'Product Only'
      : access === 'Design'
      ? 'Design Only'
      : 'Process, Product & Design';
  return `${processArea} · ${accessShort}`;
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

export function isInitiatorOwner(
  user:
    | {
        role?: UserRole | null;
        employeeId?: string | null;
        name?: string | null;
        companyId?: string | null;
      }
    | null
    | undefined,
  record:
    | Pick<ChangeRequestRecord, 'createdByEmployeeId' | 'createdBy' | 'companyId'>
    | null
    | undefined,
): boolean {
  if (!user || !record) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role === 'COMPANY') {
    return Boolean(user.companyId && record.companyId === user.companyId);
  }
  if (user.role === 'EMPLOYEE') {
    const empId = (user.employeeId || '').trim().toLowerCase();
    const recEmpId = (record.createdByEmployeeId || '').trim().toLowerCase();
    if (empId && recEmpId && empId === recEmpId) return true;
    const uName = (user.name || '').trim().toLowerCase();
    const recName = (record.createdBy || '').trim().toLowerCase();
    if (uName && recName && uName === recName) return true;
    // Legacy record without creator identity
    return !recEmpId && !recName;
  }
  return false;
}

export function getTrackCftMemberApprovals(
  form1: Partial<Form1PCRF> | undefined,
  track: 'Foundry' | 'Machine Shop',
): CftMemberApprovalEntry[] {
  if (!form1) return [];
  const raw =
    track === 'Foundry' ? form1.foundryCftMemberApprovals : form1.machineShopCftMemberApprovals;
  return Array.isArray(raw) ? raw : [];
}

export function getCftMemberReviewStatus(
  form1: Partial<Form1PCRF> | undefined,
  track: 'Foundry' | 'Machine Shop',
): 'Pending' | 'Recommended' | 'Returned' {
  if (!form1) return 'Pending';
  const approvals = getTrackCftMemberApprovals(form1, track);
  if (approvals.length >= REQUIRED_CFT_MEMBER_APPROVALS) {
    return 'Recommended';
  }
  if (track === 'Foundry') {
    if (form1.foundryCftMemberStatus) return form1.foundryCftMemberStatus;
    // If legacy record already approved by leader, treat member review as recommended
    if (form1.foundryApprovalStatus === 'Approved' || form1.cftLeaderFoundrySign) return 'Recommended';
    return 'Pending';
  }
  if (form1.machineShopCftMemberStatus) return form1.machineShopCftMemberStatus;
  if (form1.machineShopApprovalStatus === 'Approved' || form1.cftLeaderMachineShopSign) return 'Recommended';
  return 'Pending';
}

export function getPendingCftReviewTracks(
  form1: Partial<Form1PCRF> | undefined,
): Array<'Foundry' | 'Machine Shop'> {
  const required = getRequiredFacilityTracks(form1?.facilityScope);
  return required.filter((track) => getCftMemberReviewStatus(form1, track) !== 'Recommended');
}

export function hasUserApprovedCftEntries(
  user: { id?: string; employeeId?: string | null; name?: string | null } | null | undefined,
  approvals: CftMemberApprovalEntry[],
): boolean {
  if (!user || !Array.isArray(approvals) || approvals.length === 0) return false;
  const uid = (user.id || '').trim().toLowerCase();
  const empId = (user.employeeId || '').trim().toLowerCase();
  const uName = (user.name || '').trim().toLowerCase();
  return approvals.some((entry) => {
    const rid = (entry.reviewerId || '').trim().toLowerCase();
    const rName = (entry.reviewerName || '').trim().toLowerCase();
    if (rid && ((uid && rid === uid) || (empId && rid === empId))) return true;
    return Boolean(uName && rName && uName === rName);
  });
}

export function getStageCftReviewProgress(
  record: Pick<ChangeRequestRecord, 'currentStage' | 'form1' | 'cftMemberReview'>,
  facilityTrack?: 'Foundry' | 'Machine Shop',
): {
  count: number;
  required: number;
  approvals: CftMemberApprovalEntry[];
  status: 'Pending' | 'Recommended' | 'Returned';
  isComplete: boolean;
} {
  if (record.currentStage === 'PCRF') {
    const track = facilityTrack || getRequiredFacilityTracks(record.form1?.facilityScope)[0];
    const approvals = getTrackCftMemberApprovals(record.form1, track);
    const status = getCftMemberReviewStatus(record.form1, track);
    const count =
      approvals.length > 0
        ? approvals.length
        : status === 'Recommended'
          ? REQUIRED_CFT_MEMBER_APPROVALS
          : 0;
    return {
      count,
      required: REQUIRED_CFT_MEMBER_APPROVALS,
      approvals,
      status,
      isComplete: status === 'Recommended' || count >= REQUIRED_CFT_MEMBER_APPROVALS,
    };
  }
  const required = record.cftMemberReview?.requiredCount || REQUIRED_CFT_MEMBER_APPROVALS;
  const approvals = Array.isArray(record.cftMemberReview?.approvals)
    ? record.cftMemberReview.approvals
    : [];
  const status = record.cftMemberReview?.status || 'Pending';
  const count =
    approvals.length > 0 ? approvals.length : status === 'Recommended' ? required : 0;
  return {
    count,
    required,
    approvals,
    status,
    isComplete: status === 'Recommended' || count >= required,
  };
}

export function canUserReviewCftTrack(
  user: { role: UserRole; facility?: string | null },
  track: 'Foundry' | 'Machine Shop',
): boolean {
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'CFT') return false;
  if (user.facility === 'Foundry') return track === 'Foundry';
  if (user.facility === 'Machine Shop') return track === 'Machine Shop';
  return true;
}

export function resolveDefaultCftReviewTrack(
  user: { role: UserRole; facility?: string | null; id?: string; employeeId?: string | null; name?: string | null },
  form1: Partial<Form1PCRF> | undefined,
): 'Foundry' | 'Machine Shop' | null {
  const pending = getPendingCftReviewTracks(form1);
  if (pending.length === 0) return null;
  const eligible = pending.filter(
    (track) =>
      canUserReviewCftTrack(user, track) &&
      (user.role === 'ADMIN' || !hasUserApprovedCftEntries(user, getTrackCftMemberApprovals(form1, track))),
  );
  if (eligible.length > 0) return eligible[0];
  if (pending.length === 1) {
    return canUserReviewCftTrack(user, pending[0]) ? pending[0] : null;
  }
  if (user.facility === 'Foundry') {
    return pending.includes('Foundry') ? 'Foundry' : null;
  }
  if (user.facility === 'Machine Shop') {
    return pending.includes('Machine Shop') ? 'Machine Shop' : null;
  }
  return pending.find((track) => canUserReviewCftTrack(user, track)) || null;
}

export function canUserApproveFacilityTrack(
  user: { role: UserRole; facility?: string | null },
  track: 'Foundry' | 'Machine Shop',
): boolean {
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
    key: 'FEASIBILITY',
    stageNumber: '02',
    label: 'Feasibility Report',
    shortLabel: 'Feasibility',
    formCode: 'QF/07/MRO-02',
    gateQuestion: 'Feasible?',
    gateNote: 'Yes advances to 03 Risk Analysis. No rejects and closes the request with documented reasons.',
  },
  {
    key: 'RISK_ANALYSIS',
    stageNumber: '03',
    label: 'Risk Analysis',
    shortLabel: 'Risk Analysis',
    formCode: 'QF/07/MKT-14',
  },
  {
    key: 'CHANGE_CHECKLIST',
    stageNumber: '04',
    label: 'Change Tracking',
    shortLabel: 'Change Tracking',
    formCode: 'QF/07/MRO-03',
  },
  {
    key: 'TIMING_PLAN',
    stageNumber: '05',
    label: 'Timing Plan',
    shortLabel: 'Timing Plan',
    formCode: 'QF/07/MKT-08',
  },
  {
    key: 'PTR',
    stageNumber: '06',
    label: 'PTR Initiation',
    shortLabel: 'PTR',
    formCode: 'QF/07/MRO-16',
    gateQuestion: 'PTR OK?',
    gateNote: 'Ok advances to 07 PPAP Initiation. No returns to 06 PTR Initiation to revise & re-trial.',
  },
  {
    key: 'PPAP',
    stageNumber: '07',
    label: 'PPAP Initiation',
    shortLabel: 'PPAP',
    formCode: 'QF/07/MRO-05',
    gateQuestion: 'PPAP OK?',
    gateNote: 'Yes advances to Close-Out (Update SOPs & controls). No returns to revise and resubmit PPAP.',
  },
  {
    key: 'CLOSEOUT_SOPS',
    stageNumber: 'C1',
    label: 'Update SOPs & Controls',
    shortLabel: 'SOPs & Controls',
    formCode: 'QF/07/MRO-03',
    gateQuestion: 'SOPs & Controls Updated?',
    gateNote: 'Document updates should be tracked through a tracking sheet.',
  },
  {
    key: 'CLOSURE',
    stageNumber: 'C2',
    label: 'Plant Head Approval',
    shortLabel: 'Plant Head',
    formCode: 'QF/07/MRO-15',
    gateQuestion: 'Plant Head Final Approval',
    gateNote: 'All forms (Forms 1–7) are complete. Plant Head approval records final signature on Form 1 & Form 4 and closes the request.',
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
        gateTitle: '01 · Change Initiation Approval',
        gateDescription: '',
        approveLabel: 'Approve',
        returnLabel: 'Return to Initiator',
        rejectLabel: 'Reject',
        allowReturn: true,
        allowReject: true,
      };
    case 'FEASIBILITY':
      return {
        gateTitle: '02 · Feasibility Approval',
        gateDescription: '',
        approveLabel: 'Approve — Feasible',
        returnLabel: 'Return to CFT Team',
        rejectLabel: 'Reject',
        allowReturn: true,
        allowReject: true,
      };
    case 'RISK_ANALYSIS':
      return {
        gateTitle: '03 · Risk Analysis Approval',
        gateDescription: '',
        approveLabel: 'Approve',
        returnLabel: 'Return to CFT Team',
        allowReturn: true,
        allowReject: false,
      };
    case 'CHANGE_CHECKLIST':
      return {
        gateTitle: '04 · Change Tracking Approval',
        gateDescription: '',
        approveLabel: 'Approve',
        returnLabel: 'Return to CFT Team',
        allowReturn: true,
        allowReject: false,
      };
    case 'TIMING_PLAN':
      return {
        gateTitle: '05 · Timing Plan Approval',
        gateDescription: '',
        approveLabel: 'Approve',
        returnLabel: 'Return to CFT Team',
        allowReturn: true,
        allowReject: false,
      };
    case 'PTR':
      return {
        gateTitle: '06 · PTR Trial Approval',
        gateDescription: '',
        approveLabel: 'Approve — PTR OK',
        returnLabel: 'Return to CFT Team',
        allowReturn: true,
        allowReject: false,
      };
    case 'PPAP':
      return {
        gateTitle: '07 · PPAP Approval',
        gateDescription: '',
        approveLabel: 'Approve — PPAP OK',
        returnLabel: 'Return to CFT Team',
        allowReturn: true,
        allowReject: false,
      };
    case 'CLOSEOUT_SOPS':
      return {
        gateTitle: 'SOP & Controls Verification',
        gateDescription: '',
        approveLabel: 'Verify SOPs',
        returnLabel: 'Return to CFT Team',
        allowReturn: true,
        allowReject: false,
      };
    case 'CLOSURE':
    default:
      return {
        gateTitle: 'Plant Head Final Approval',
        gateDescription: '',
        approveLabel: 'Approve & Close',
        returnLabel: 'Return for Revision',
        rejectLabel: 'Reject',
        allowReturn: true,
        allowReject: true,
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
      return lvl === '' || lvl === 'HIGH' || lvl === 'MEDIUM' || lvl === 'LOW' || lvl === 'NA';
    })
    .map((row) => {
      const normalized = String(row.riskLevel ?? '').trim().toUpperCase();
      const riskLevel: RiskPointRow['riskLevel'] =
        normalized === 'HIGH' ||
        normalized === 'MEDIUM' ||
        normalized === 'LOW' ||
        normalized === 'NA'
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
          : f1.changeType === 'Design' || (f1.changeType as string) === 'Process & Product'
            ? 'Desg. Change'
            : f1.changeType === 'Process'
              ? record.form5.changeCategoryType &&
                (record.form5.changeCategoryType as string) !== 'Proc. & Prod. Change'
                ? record.form5.changeCategoryType
                : 'Proc. Change'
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
  unratedCount: number;
  evaluatedCount: number;
  overallRiskLevel: 'H' | 'M' | 'L';
} {
  const activeRows = getActiveRiskRows(riskRows);
  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;
  let naCount = 0;
  let unratedCount = 0;

  for (const row of activeRows) {
    if (row.riskLevel === 'HIGH') {
      highCount += 1;
    } else if (row.riskLevel === 'MEDIUM') {
      mediumCount += 1;
    } else if (row.riskLevel === 'LOW') {
      lowCount += 1;
    } else if (row.riskLevel === 'NA') {
      naCount += 1;
    } else {
      unratedCount += 1;
    }
  }

  const evaluatedCount = highCount + mediumCount + lowCount + naCount;
  const overallRiskLevel: 'H' | 'M' | 'L' =
    highCount > 0 ? 'H' : mediumCount > 0 ? 'M' : 'L';

  return {
    highCount,
    mediumCount,
    lowCount,
    naCount,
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
      return role === 'HOD' || role === 'HOF' || role === 'COF' || role === 'CFT_LEADER';
    case 'FEASIBILITY':
      return role === 'CFT_LEADER' || role === 'COF';
    case 'RISK_ANALYSIS':
      return role === 'CFT_LEADER';
    case 'CHANGE_CHECKLIST':
      return role === 'CFT_LEADER' || role === 'HOD' || role === 'COF';
    case 'TIMING_PLAN':
      return role === 'CFT_LEADER' || role === 'COF';
    case 'PTR':
      return role === 'CFT_LEADER' || role === 'HOD';
    case 'PPAP':
      return role === 'CFT_LEADER' || role === 'HOF';
    case 'CLOSEOUT_SOPS':
      return role === 'CFT_LEADER' || role === 'HOD';
    case 'CLOSURE':
      return role === 'PLANT_HEAD';
    default:
      return false;
  }
}

export function getStageFillerRole(stageKey: WorkflowStageKey): 'INITIATOR' | 'CFT' | null {
  switch (stageKey) {
    case 'PCRF':
      return 'INITIATOR';
    case 'FEASIBILITY':
    case 'RISK_ANALYSIS':
    case 'CHANGE_CHECKLIST':
    case 'TIMING_PLAN':
    case 'PTR':
    case 'PPAP':
    case 'CLOSEOUT_SOPS':
      return 'CFT';
    case 'CLOSURE':
    default:
      return null;
  }
}

/**
 * Stages where control belongs to the single CFT Team login (collaborative meeting entry)
 * to complete and submit Forms 2–7 & SOP Closeout to the CFT Leader for approval.
 */
export function doesStageRequireCftInput(stageKey: WorkflowStageKey): boolean {
  return getStageFillerRole(stageKey) === 'CFT';
}

/**
 * Only Stage 1 (PCRF / Change Initiation) is filled/revised by the Initiator.
 */
export function doesStageRequireInitiatorInput(stageKey: WorkflowStageKey): boolean {
  return getStageFillerRole(stageKey) === 'INITIATOR';
}

/**
 * Stages unlocked upon advancing to the next stage that start in FILLING phase
 * (Forms 2–7 & SOP Closeout -> CFT Team FILLING; CLOSURE -> AWAITING_APPROVAL for Plant Head).
 */
export function doesStageRequireFormInput(stageKey: WorkflowStageKey): boolean {
  return getStageFillerRole(stageKey) === 'CFT';
}

/**
 * The 2-member CFT pre-review gate has been removed: submissions route directly to the CFT Leader.
 */
export function doesStageRequireCftMemberReview(_stageKey: WorkflowStageKey): boolean {
  return false;
}

export function getEffectiveStagePhase(record: Pick<ChangeRequestRecord, 'stagePhase' | 'overallStatus'>): StagePhase {
  if (
    record.stagePhase === 'FILLING' ||
    record.stagePhase === 'AWAITING_APPROVAL'
  ) {
    return record.stagePhase;
  }
  if (record.stagePhase === 'CFT_MEMBER_REVIEW') {
    return 'AWAITING_APPROVAL';
  }
  if (record.overallStatus === 'Returned' || record.overallStatus === 'Draft') {
    return 'FILLING';
  }
  return 'AWAITING_APPROVAL';
}

export function getStageFormKey(stageKey: WorkflowStageKey): FormIdentifier | null {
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

export function getDivisionCftMembersLabel(_facilityScope?: FacilityScope | string | null): string {
  return 'CFT Team';
}

export function canUserSubmitStageForApproval(
  user: { role: UserRole; employeeId?: string; name?: string; companyId?: string | null },
  record: ChangeRequestRecord,
): boolean {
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

export type ProcessScopeKey = 'Casting' | 'Machining' | 'Both';

export function resolveProcessScopeForChange(
  facility?: string,
  department?: string,
): ProcessScopeKey {
  const fac = String(facility || '').trim().toLowerCase();
  if (fac === 'foundry & machine shop' || fac === 'both') return 'Both';
  if (fac === 'casting' || fac === 'foundry') return 'Casting';
  if (fac === 'machining' || fac === 'machine shop') return 'Machining';

  const dept = String(department || '').trim().toLowerCase();
  if (!dept) return 'Both';
  const mentionsCasting =
    /casting|foundry|mould|mold|sand plant|melting|core|fettl|coating/.test(dept);
  const mentionsMachining = /machin|cnc|mshop|machine shop/.test(dept);
  if (mentionsCasting && !mentionsMachining) return 'Casting';
  if (mentionsMachining && !mentionsCasting) return 'Machining';
  return 'Both';
}

export function filterReviewersForProcess(
  reviewers: ReviewerRecord[],
  facility?: string,
  department?: string,
): ReviewerRecord[] {
  const scope = resolveProcessScopeForChange(facility, department);
  if (scope === 'Casting') {
    return reviewers.filter((r) => r.processArea === 'Casting process');
  }
  if (scope === 'Machining') {
    return reviewers.filter((r) => r.processArea === 'Machining process');
  }
  return reviewers;
}

export function hasCftMembersApprovalForStage(
  record: ChangeRequestRecord,
): { approved: boolean; reason: string } {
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

export function canUserEditStageForm(
  user: {
    role: UserRole;
    employeeId?: string;
    name?: string;
    companyId?: string | null;
    facility?: string | null;
  },
  record: ChangeRequestRecord,
  formKey: FormIdentifier,
): boolean {
  if (record.overallStatus === 'Closed' || record.overallStatus === 'Rejected') {
    return user.role === 'ADMIN';
  }
  if (user.role === 'ADMIN') return true;
  const phase = getEffectiveStagePhase(record);
  const activeFormKey = getStageFormKey(record.currentStage);
  if (!activeFormKey || activeFormKey !== formKey) {
    return false;
  }

  if (phase === 'FILLING') {
    const fillerRole = getStageFillerRole(record.currentStage);
    if (fillerRole === 'INITIATOR') {
      return (
        (user.role === 'EMPLOYEE' || user.role === 'COMPANY') && isInitiatorOwner(user, record)
      );
    }
    if (fillerRole === 'CFT') {
      return user.role === 'CFT';
    }
    return false;
  }

  if (phase === 'AWAITING_APPROVAL') {
    if (!canUserApproveStage(user.role, record.currentStage)) {
      return false;
    }
    if (record.currentStage === 'PCRF') {
      const pendingTracks = getPendingFacilityTracks(record.form1);
      if (pendingTracks.length === 0) {
        return (
          canUserApproveFacilityTrack(user, 'Foundry') ||
          canUserApproveFacilityTrack(user, 'Machine Shop')
        );
      }
      return pendingTracks.some((track) => canUserApproveFacilityTrack(user, track));
    }
    return true;
  }

  return false;
}

export function isRecordPendingCftReviewForUser(
  _user: {
    role: UserRole;
    facility?: string | null;
    id?: string;
    employeeId?: string | null;
    name?: string | null;
  },
  _record: ChangeRequestRecord,
): boolean {
  return false;
}

export function isRecordPendingApprovalForUser(
  user: { role: UserRole; facility?: string | null },
  record: ChangeRequestRecord,
): boolean {
  if (record.overallStatus === 'Closed' || record.overallStatus === 'Rejected') {
    return false;
  }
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
  const approverLabel = getStageApproverLabel(record.currentStage, record.form1?.facilityScope);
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
      ? stageIdx >= 4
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
        comments: trimmedComments || `${stageLabel} completed and submitted for CFT Leader approval.`,
      },
      ...(record.activityHistory || []),
    ],
  };
}

export function applyCftMemberReview(
  record: ChangeRequestRecord,
  decision: 'RECOMMEND' | 'RETURN',
  actorName: string,
  actorRole: UserRole,
  comments: string,
  facilityTrack?: 'Foundry' | 'Machine Shop',
  actorId?: string,
): ChangeRequestRecord {
  const now = new Date().toISOString().slice(0, 10);
  const trimmedComments = (comments || '').trim();
  const stageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === record.currentStage);
  const stageLabel = stageMeta ? stageMeta.label : record.currentStage;
  const approverLabel = getStageApproverLabel(record.currentStage, record.form1?.facilityScope);

  let updatedForm1 = { ...record.form1 };
  let nextStagePhase: StagePhase = 'AWAITING_APPROVAL';
  let nextOverallStatus = record.overallStatus;
  let actionText = '';
  const requiredCount =
    record.cftMemberReview?.requiredCount || REQUIRED_CFT_MEMBER_APPROVALS;
  let nextReviewSummary: ChangeRequestRecord['cftMemberReview'] = {
    status: decision === 'RECOMMEND' ? 'Recommended' : 'Returned',
    reviewedBy: actorName,
    reviewedAt: now,
    comments: trimmedComments,
    approvals: record.cftMemberReview?.approvals || [],
    requiredCount,
  };

  if (record.currentStage === 'PCRF') {
    const requiredTracks = getRequiredFacilityTracks(record.form1?.facilityScope);
    const pendingTracks = getPendingCftReviewTracks(record.form1);
    const targetTrack: 'Foundry' | 'Machine Shop' =
      facilityTrack && requiredTracks.includes(facilityTrack)
        ? facilityTrack
        : pendingTracks[0] || requiredTracks[0];

    if (decision === 'RECOMMEND') {
      const existingApprovals = getTrackCftMemberApprovals(updatedForm1, targetTrack);
      const nextApprovals: CftMemberApprovalEntry[] = [
        ...existingApprovals,
        {
          reviewerId: actorId,
          reviewerName: actorName,
          reviewedAt: now,
          comments: trimmedComments || `Verified & authorised by ${actorName}.`,
        },
      ];
      const trackComplete = nextApprovals.length >= REQUIRED_CFT_MEMBER_APPROVALS;
      const combinedSign = nextApprovals
        .map((a) => `${a.reviewerName} (${a.reviewedAt})`)
        .join(' & ');
      const combinedComments = nextApprovals
        .map((a, idx) => `${idx + 1}. ${a.reviewerName}: ${a.comments || 'Authorised'}`)
        .join(' | ');

      if (targetTrack === 'Foundry') {
        updatedForm1 = {
          ...updatedForm1,
          foundryCftMemberApprovals: nextApprovals,
          foundryCftMemberStatus: trackComplete ? 'Recommended' : 'Pending',
          foundryCftMemberSign: combinedSign,
          foundryCftMemberDate: now,
          foundryCftMemberComments: combinedComments,
        };
      } else {
        updatedForm1 = {
          ...updatedForm1,
          machineShopCftMemberApprovals: nextApprovals,
          machineShopCftMemberStatus: trackComplete ? 'Recommended' : 'Pending',
          machineShopCftMemberSign: combinedSign,
          machineShopCftMemberDate: now,
          machineShopCftMemberComments: combinedComments,
        };
      }

      const remaining = getPendingCftReviewTracks(updatedForm1);
      if (!trackComplete) {
        nextStagePhase = 'CFT_MEMBER_REVIEW';
        nextReviewSummary = {
          status: 'Pending',
          reviewedBy: actorName,
          reviewedAt: now,
          comments: `${targetTrack} CFT Review (${nextApprovals.length}/${REQUIRED_CFT_MEMBER_APPROVALS}) recorded. Awaiting second CFT reviewer.`,
          approvals: nextApprovals,
          requiredCount: REQUIRED_CFT_MEMBER_APPROVALS,
        };
        actionText = `${targetTrack} CFT Reviewer (${nextApprovals.length}/${REQUIRED_CFT_MEMBER_APPROVALS}) authorised ${stageLabel} — awaiting second CFT reviewer`;
      } else if (remaining.length > 0) {
        nextStagePhase = 'CFT_MEMBER_REVIEW';
        nextReviewSummary = {
          status: 'Pending',
          reviewedBy: actorName,
          reviewedAt: now,
          comments: `${targetTrack} CFT Review (2/2) completed. Awaiting ${remaining.join(' & ')} CFT reviewers.`,
          approvals: nextApprovals,
          requiredCount: REQUIRED_CFT_MEMBER_APPROVALS,
        };
        actionText = `${targetTrack} CFT Review (2/2) completed — awaiting ${remaining.join(' & ')} CFT reviewers`;
      } else {
        nextStagePhase = 'AWAITING_APPROVAL';
        nextReviewSummary = {
          status: 'Recommended',
          reviewedBy: nextApprovals.map((a) => a.reviewerName).join(', '),
          reviewedAt: now,
          comments: combinedComments,
          approvals: nextApprovals,
          requiredCount: REQUIRED_CFT_MEMBER_APPROVALS,
        };
        actionText = `CFT Members (${REQUIRED_CFT_MEMBER_APPROVALS}/${REQUIRED_CFT_MEMBER_APPROVALS}) authorised ${stageLabel} — forwarded to ${approverLabel} for approval`;
      }
    } else {
      nextStagePhase = 'FILLING';
      nextOverallStatus = 'Returned';
      if (targetTrack === 'Foundry') {
        updatedForm1 = {
          ...updatedForm1,
          foundryCftMemberApprovals: [],
          foundryCftMemberStatus: 'Returned',
          foundryCftMemberSign: `${actorName} (${now})`,
          foundryCftMemberDate: now,
          foundryCftMemberComments: trimmedComments || 'Returned by Foundry CFT Reviewer for revision.',
        };
      } else {
        updatedForm1 = {
          ...updatedForm1,
          machineShopCftMemberApprovals: [],
          machineShopCftMemberStatus: 'Returned',
          machineShopCftMemberSign: `${actorName} (${now})`,
          machineShopCftMemberDate: now,
          machineShopCftMemberComments:
            trimmedComments || 'Returned by Machine Shop CFT Reviewer for revision.',
        };
      }
      nextReviewSummary = {
        status: 'Returned',
        reviewedBy: actorName,
        reviewedAt: now,
        comments: trimmedComments,
        approvals: [],
        requiredCount: REQUIRED_CFT_MEMBER_APPROVALS,
      };
      actionText = `${targetTrack} CFT Reviewer returned ${stageLabel} to initiator for revision`;
    }
  } else {
    if (decision === 'RECOMMEND') {
      const existingApprovals = Array.isArray(record.cftMemberReview?.approvals)
        ? record.cftMemberReview.approvals
        : [];
      const nextApprovals: CftMemberApprovalEntry[] = [
        ...existingApprovals,
        {
          reviewerId: actorId,
          reviewerName: actorName,
          reviewedAt: now,
          comments: trimmedComments || `Verified & authorised by ${actorName}.`,
        },
      ];
      const stageComplete = nextApprovals.length >= requiredCount;
      if (!stageComplete) {
        nextStagePhase = 'CFT_MEMBER_REVIEW';
        nextReviewSummary = {
          status: 'Pending',
          reviewedBy: actorName,
          reviewedAt: now,
          comments: `CFT Review (${nextApprovals.length}/${requiredCount}) recorded by ${actorName}. Awaiting second CFT reviewer.`,
          approvals: nextApprovals,
          requiredCount,
        };
        actionText = `CFT Reviewer (${nextApprovals.length}/${requiredCount}) authorised ${stageLabel} — awaiting second CFT reviewer`;
      } else {
        nextStagePhase = 'AWAITING_APPROVAL';
        nextReviewSummary = {
          status: 'Recommended',
          reviewedBy: nextApprovals.map((a) => a.reviewerName).join(', '),
          reviewedAt: now,
          comments: nextApprovals
            .map((a, idx) => `${idx + 1}. ${a.reviewerName}: ${a.comments || 'Authorised'}`)
            .join(' | '),
          approvals: nextApprovals,
          requiredCount,
        };
        actionText = `CFT Members (${nextApprovals.length}/${requiredCount}) authorised ${stageLabel} — forwarded to ${approverLabel} for approval`;
      }
    } else {
      nextStagePhase = 'FILLING';
      nextOverallStatus = 'Returned';
      nextReviewSummary = {
        status: 'Returned',
        reviewedBy: actorName,
        reviewedAt: now,
        comments: trimmedComments,
        approvals: [],
        requiredCount,
      };
      actionText = `CFT Reviewer returned ${stageLabel} to initiator for revision`;
    }
  }

  const updatedWorkflow = (record.workflow || createInitialWorkflow()).map((st) =>
    st.key === record.currentStage
      ? {
          ...st,
          status: decision === 'RETURN' ? ('RETURNED' as const) : ('IN_PROGRESS' as const),
          updatedAt: now,
          updatedBy: actorName,
          comments: trimmedComments || actionText,
        }
      : st,
  );

  let updatedForm2 = record.form2;
  let updatedForm3 = record.form3;
  let updatedForm4 = record.form4;
  if (decision === 'RECOMMEND') {
    if (record.currentStage === 'FEASIBILITY') {
      updatedForm2 = {
        ...updatedForm2,
        cftSignatures: stampCftSignatureSlot(updatedForm2.cftSignatures || [], actorName, now),
      };
    } else if (record.currentStage === 'RISK_ANALYSIS') {
      updatedForm3 = {
        ...updatedForm3,
        cftSignatures: stampCftSignatureSlot(updatedForm3.cftSignatures || [], actorName, now),
      };
    } else if (record.currentStage === 'TIMING_PLAN') {
      const members = Array.isArray(updatedForm4.cftMembers)
        ? [...updatedForm4.cftMembers]
        : ['', '', '', '', '', ''];
      const stampText = `${actorName} (${now})`;
      if (!members.some((m) => m.toLowerCase().includes(actorName.toLowerCase()))) {
        const emptySlot = members.findIndex((m) => !m.trim());
        if (emptySlot !== -1) {
          members[emptySlot] = stampText;
        }
      }
      updatedForm4 = {
        ...updatedForm4,
        cftMembers: members,
      };
    }
  }

  return {
    ...record,
    form1: updatedForm1,
    form2: updatedForm2,
    form3: updatedForm3,
    form4: updatedForm4,
    stagePhase: nextStagePhase,
    cftMemberReview: nextReviewSummary,
    overallStatus: nextOverallStatus,
    updatedAt: now,
    workflow: updatedWorkflow,
    activityHistory: [
      {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName,
        actorRole,
        action: actionText,
        stage: stageLabel,
        comments: trimmedComments,
      },
      ...(record.activityHistory || []),
    ],
  };
}

function stampCftSignatureSlot(
  signatures: CFTMemberSignature[],
  actorName: string,
  date: string,
): CFTMemberSignature[] {
  const baseSignatures =
    Array.isArray(signatures) && signatures.length > 0
      ? signatures
      : createDefaultCFT6Signatures();
  const existingIdx = baseSignatures.findIndex(
    (sig) => sig.name.trim().toLowerCase() === actorName.trim().toLowerCase(),
  );
  if (existingIdx !== -1) {
    return baseSignatures.map((sig, idx) =>
      idx === existingIdx ? { ...sig, name: actorName, signed: true, date } : sig,
    );
  }
  const openIdx = baseSignatures.findIndex((sig) => !sig.signed || !sig.name.trim());
  if (openIdx === -1) return baseSignatures;
  return baseSignatures.map((sig, idx) =>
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
  const baseWorkflow = WORKFLOW_STAGE_ORDER.map((stage) => {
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
            trimmedComments || updatedForm1.cftCommentsFoundry || 'Returned by Foundry CFT Leader for revision.',
          cftFoundryFeasibility: 'Pending',
          foundryApprovalStatus: 'Pending',
          foundryCftMemberStatus: 'Pending',
          foundryCftMemberApprovals: [],
        };
      } else {
        updatedForm1 = {
          ...updatedForm1,
          cftCommentsMachineShop:
            trimmedComments || updatedForm1.cftCommentsMachineShop || 'Returned by Machine Shop CFT Leader for revision.',
          cftMachineShopFeasibility: 'Pending',
          machineShopApprovalStatus: 'Pending',
          machineShopCftMemberStatus: 'Pending',
          machineShopCftMemberApprovals: [],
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
      nextOverallStatus = currentIdx >= 3 ? 'In Implementation' : 'In Review';
    } else {
      nextOverallStatus = 'Closed';
    }

    if (record.currentStage === 'PCRF') {
      const requiredLabel =
        record.form1.facilityScope === 'Foundry & Machine Shop'
          ? 'Foundry & Machine Shop CFT'
          : `${record.form1.facilityScope} CFT`;
      actionLabel = `${requiredLabel} Approved 01 Change Initiation — Advanced to 02 Feasibility Report`;
    } else if (record.currentStage === 'FEASIBILITY') {
      actionLabel = 'CFT Gate 1 (Feasible? = Yes) — Approved 02 Feasibility Report';
    } else if (record.currentStage === 'RISK_ANALYSIS') {
      actionLabel = 'Approved 03 Risk Analysis — Advanced to 04 Change Tracking';
    } else if (record.currentStage === 'CHANGE_CHECKLIST') {
      actionLabel = 'Approved 04 Change Tracking — Advanced to 05 Timing Plan';
    } else if (record.currentStage === 'TIMING_PLAN') {
      actionLabel = 'Approved 05 Timing Plan — Advanced to 06 PTR Initiation';
    } else if (record.currentStage === 'PTR') {
      actionLabel = 'CFT Gate 2 (PTR OK? = Ok) — Approved 06 PTR Initiation';
    } else if (record.currentStage === 'PPAP') {
      actionLabel = 'CFT Gate 3 (PPAP OK? = Yes) — Approved 07 PPAP Initiation';
    } else if (record.currentStage === 'CLOSEOUT_SOPS') {
      actionLabel = 'Close-Out: Updated SOPs & Controls tracked in Change Tracking';
    } else if (record.currentStage === 'CLOSURE') {
      actionLabel = 'Close-Out: Plant Head Approval recorded on 01 Change Initiation — Closed & recorded impact';
    } else {
      actionLabel = `Approved ${WORKFLOW_STAGE_ORDER[currentIdx].label}`;
    }
  } else if (decision === 'REJECT') {
    nextOverallStatus = 'Rejected';
    actionLabel =
      record.currentStage === 'FEASIBILITY'
        ? 'CFT Gate 1 (Feasible? = No) — Rejected: closed request with documented reasons'
        : `Rejected ${WORKFLOW_STAGE_ORDER[currentIdx].label}`;
  } else {
    nextOverallStatus = 'Returned';
    if (record.currentStage === 'PTR') {
      nextStage = 'PTR';
      updatedWorkflow[currentIdx] = {
        ...updatedWorkflow[currentIdx],
        status: 'IN_PROGRESS',
        updatedAt: now,
        updatedBy: actorName,
        comments,
      };
      actionLabel = 'CFT Gate 2 (PTR OK? = No: revise & re-trial) — Returned to CFT Team on 06 PTR Initiation';
    } else if (record.currentStage === 'PPAP') {
      nextStage = 'PPAP';
      updatedWorkflow[currentIdx] = {
        ...updatedWorkflow[currentIdx],
        status: 'IN_PROGRESS',
        updatedAt: now,
        updatedBy: actorName,
        comments,
      };
      actionLabel = 'CFT Gate 3 (PPAP OK? = No) — Returned to CFT Team to revise PPAP (07 PPAP Initiation)';
    } else if (record.currentStage === 'CLOSURE') {
      nextStage = 'CLOSEOUT_SOPS';
      if (updatedWorkflow[currentIdx - 1]) {
        updatedWorkflow[currentIdx - 1] = {
          ...updatedWorkflow[currentIdx - 1],
          status: 'IN_PROGRESS',
          updatedAt: now,
          updatedBy: actorName,
          comments,
        };
      }
      updatedWorkflow[currentIdx] = {
        ...updatedWorkflow[currentIdx],
        status: 'PENDING',
        updatedAt: now,
        updatedBy: actorName,
        comments,
      };
      actionLabel = 'Plant Head returned request to CFT Team for SOPs & Controls revision';
    } else {
      actionLabel = `Returned ${WORKFLOW_STAGE_ORDER[currentIdx].label} for revision`;
    }
  }

  // Automatic Approver Name & Date Stamping on Official Forms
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
    const existingComments = (updatedForm2.comments || '').trim();
    const mergedComments =
      existingComments && trimmedComments && !existingComments.includes(trimmedComments)
        ? `${existingComments} | CFT Leader (${actorName}): ${trimmedComments}`
        : trimmedComments || existingComments;
    if (decision === 'APPROVE') {
      updatedForm2 = {
        ...updatedForm2,
        conclusion: 'FEASIBLE',
        acknowledgementStatus: 'Acknowledged',
        acknowledgementDate: now,
        comments: mergedComments,
        cftSignatures: stampCftSignatureSlot(updatedForm2.cftSignatures || [], actorName, now),
      };
    } else if (decision === 'REJECT') {
      updatedForm2 = {
        ...updatedForm2,
        conclusion: 'NOT FEASIBLE',
        comments: mergedComments,
        cftSignatures: stampCftSignatureSlot(updatedForm2.cftSignatures || [], actorName, now),
      };
    }
  } else if (record.currentStage === 'RISK_ANALYSIS' && decision === 'APPROVE') {
    updatedForm3 = {
      ...updatedForm3,
      conclusion: updatedForm3.conclusion === 'Pending' ? 'Acceptable' : updatedForm3.conclusion,
      cftSignatures: stampCftSignatureSlot(updatedForm3.cftSignatures || [], actorName, now),
    };
  } else if (record.currentStage === 'TIMING_PLAN' && decision === 'APPROVE') {
    const stamp = `${actorName} (${now})`;
    updatedForm4 = {
      ...updatedForm4,
      goForNextPhase: 'Yes',
      cftLeaderSign: stamp,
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
  } else if (record.currentStage === 'CLOSURE' && decision === 'APPROVE') {
    const stamp = `${actorName} (${now})`;
    updatedForm1 = {
      ...updatedForm1,
      internalApprovalStatus: 'Approved',
      approvingAuthority: actorRole === 'PLANT_HEAD' ? 'Plant Head' : actorRole,
      approvingAuthoritySign: stamp,
      plantHeadApproval: 'Approved',
      plantHeadSign: stamp,
    };
    updatedForm4 = {
      ...updatedForm4,
      plantHeadSign: stamp,
    };
  }

  const nextStagePhase: StagePhase =
    decision === 'RETURN'
      ? 'FILLING'
      : decision === 'APPROVE' && nextOverallStatus !== 'Closed'
        ? doesStageRequireFormInput(nextStage)
          ? 'FILLING'
          : 'AWAITING_APPROVAL'
        : 'AWAITING_APPROVAL';

  const nextCftMemberReview: ChangeRequestRecord['cftMemberReview'] = record.cftMemberReview;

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
    cftMemberReview: nextCftMemberReview,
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
      ...(record.activityHistory || []),
    ],
  };
}

function normalizeWeeksArray(value: unknown): boolean[] {
  if (Array.isArray(value)) {
    return Array.from({ length: 24 }, (_, idx) => Boolean(value[idx]));
  }
  return createEmptyWeeks();
}

/**
 * Ensures any ChangeRequestRecord (including sparse/legacy MSSQL records)
 * has complete, safe defaults across Forms 1–7, workflow, documents, and history.
 */
export function normalizeChangeRequestRecord(raw: ChangeRequestRecord): ChangeRequestRecord {
  const base = createEmptyOfficialFormTemplate();
  const f1 = (raw?.form1 || {}) as Partial<Form1PCRF>;
  const f2 = (raw?.form2 || {}) as Partial<ChangeRequestRecord['form2']>;
  const f3 = (raw?.form3 || {}) as Partial<ChangeRequestRecord['form3']>;
  const f4 = (raw?.form4 || {}) as Partial<ChangeRequestRecord['form4']>;
  const f5 = (raw?.form5 || {}) as Partial<ChangeRequestRecord['form5']>;
  const f6 = (raw?.form6 || {}) as Partial<ChangeRequestRecord['form6']>;
  const f7 = (raw?.form7 || {}) as Partial<ChangeRequestRecord['form7']>;

  const rawActivities = Array.isArray(f4.activities) && f4.activities.length > 0
    ? f4.activities
    : createDefaultTimingActivities();

  const mergedWorkflow = WORKFLOW_STAGE_ORDER.map((stage, idx) => {
    const existing = Array.isArray(raw?.workflow)
      ? raw.workflow.find((w) => w && w.key === stage.key)
      : undefined;
    return (
      existing || {
        key: stage.key,
        label: stage.label,
        formCode: stage.formCode,
        status: idx === 0 ? ('IN_PROGRESS' as const) : ('PENDING' as const),
      }
    );
  });

  const normalizedStagePhase: StagePhase =
    raw?.stagePhase === 'CFT_MEMBER_REVIEW'
      ? 'AWAITING_APPROVAL'
      : raw?.stagePhase || 'AWAITING_APPROVAL';

  const normalized: ChangeRequestRecord = {
    ...base,
    ...raw,
    stagePhase: normalizedStagePhase,
    workflow: mergedWorkflow,
    documents: Array.isArray(raw?.documents) ? raw.documents : [],
    activityHistory: Array.isArray(raw?.activityHistory) ? raw.activityHistory : [],
    cftMemberReview: {
      status: raw?.cftMemberReview?.status || 'Pending',
      reviewedBy: raw?.cftMemberReview?.reviewedBy,
      reviewedAt: raw?.cftMemberReview?.reviewedAt,
      comments: raw?.cftMemberReview?.comments || '',
      approvals: Array.isArray(raw?.cftMemberReview?.approvals)
        ? raw.cftMemberReview.approvals
        : [],
      requiredCount: raw?.cftMemberReview?.requiredCount || REQUIRED_CFT_MEMBER_APPROVALS,
    },
    form1: {
      ...base.form1,
      ...f1,
      classifications: Array.isArray(f1.classifications) ? f1.classifications : ['Method'],
      changeType:
        (f1.changeType as string) === 'Process & Product'
          ? 'Design'
          : f1.changeType || 'Process',
      facilityScope: f1.facilityScope || 'Machine Shop',
      particularsRows:
        Array.isArray(f1.particularsRows) && f1.particularsRows.length > 0
          ? f1.particularsRows
          : base.form1.particularsRows,
      cftFoundryFeasibility: f1.cftFoundryFeasibility || 'Pending',
      cftMachineShopFeasibility: f1.cftMachineShopFeasibility || 'Pending',
      foundryCftMemberApprovals: Array.isArray(f1.foundryCftMemberApprovals)
        ? f1.foundryCftMemberApprovals
        : [],
      machineShopCftMemberApprovals: Array.isArray(f1.machineShopCftMemberApprovals)
        ? f1.machineShopCftMemberApprovals
        : [],
      internalApprovalStatus: f1.internalApprovalStatus || 'Pending',
      plantHeadApproval: f1.plantHeadApproval || 'Pending',
      changeReflectionInSOP: Boolean(f1.changeReflectionInSOP),
    },
    form2: {
      ...base.form2,
      ...f2,
      requirements: Array.isArray(f2.requirements) ? f2.requirements : [],
      cftSignatures:
        Array.isArray(f2.cftSignatures) && f2.cftSignatures.length > 0
          ? f2.cftSignatures
          : createDefaultCFT6Signatures(),
      conclusion: f2.conclusion || 'PENDING',
      acknowledgementStatus: f2.acknowledgementStatus || 'Pending',
    },
    form3: {
      ...base.form3,
      ...f3,
      riskRows: Array.isArray(f3.riskRows) ? f3.riskRows : [],
      cftSignatures:
        Array.isArray(f3.cftSignatures) && f3.cftSignatures.length > 0
          ? f3.cftSignatures
          : createDefaultCFT6Signatures(),
      conclusion: f3.conclusion || 'Pending',
      overallRiskLevel: f3.overallRiskLevel || 'L',
    },
    form4: {
      ...base.form4,
      ...f4,
      productTypeFlags: Array.isArray(f4.productTypeFlags) ? f4.productTypeFlags : [],
      monthLabels:
        Array.isArray(f4.monthLabels) && f4.monthLabels.length === 6
          ? f4.monthLabels.map((m) => String(m ?? ''))
          : ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'],
      customerTimelineWeeks: normalizeWeeksArray(f4.customerTimelineWeeks),
      internalTimelineWeeks: normalizeWeeksArray(f4.internalTimelineWeeks),
      tier2TimelineWeeks: normalizeWeeksArray(f4.tier2TimelineWeeks),
      activities: rawActivities.map((act, idx) => ({
        id: act?.id || `tp-act-${idx + 1}`,
        apqpPhase: act?.apqpPhase || 'I Phase',
        activity: act?.activity || `Activity ${idx + 1}`,
        applicability: act?.applicability || '',
        isCritical: Boolean(act?.isCritical),
        plannedWeeks: normalizeWeeksArray(act?.plannedWeeks),
        actualWeeks: normalizeWeeksArray(act?.actualWeeks),
        remarks: act?.remarks || '',
      })),
      reviewMode: Array.isArray(f4.reviewMode) ? f4.reviewMode : [],
      cftMembers: Array.from({ length: 6 }, (_, idx) =>
        Array.isArray(f4.cftMembers) ? String(f4.cftMembers[idx] ?? '') : '',
      ),
      cftMembersApproved: Boolean(f4.cftMembersApproved),
      cftMembersApprovedDate: f4.cftMembersApprovedDate || '',
      goForNextPhase: f4.goForNextPhase || 'Pending',
    },
    form5: {
      ...base.form5,
      ...f5,
      changeCategoryType:
        (f5.changeCategoryType as string) === 'Proc. & Prod. Change'
          ? 'Desg. Change'
          : f5.changeCategoryType || base.form5.changeCategoryType,
      items:
        Array.isArray(f5.items) && f5.items.length > 0
          ? f5.items
          : createDefaultChecklistItems(),
      informedTo: {
        customer: Boolean(f5.informedTo?.customer),
        marketing: Boolean(f5.informedTo?.marketing),
        planning: Boolean(f5.informedTo?.planning),
        production: Boolean(f5.informedTo?.production),
        qa: Boolean(f5.informedTo?.qa),
        qc: Boolean(f5.informedTo?.qc),
      },
      signOffs:
        Array.isArray(f5.signOffs) && f5.signOffs.length > 0
          ? f5.signOffs
          : base.form5.signOffs,
    },
    form6: {
      ...base.form6,
      ...f6,
      ptr1: {
        ...base.form6.ptr1,
        required: f6.ptr1?.required || 'Yes',
        meetsDrawingReq: f6.ptr1?.meetsDrawingReq || 'Pending',
        sampleSubmissionReq: f6.ptr1?.sampleSubmissionReq || 'No',
        sampleStatus: f6.ptr1?.sampleStatus || 'Pending',
        ...(f6.ptr1 || {}),
      },
      ptr2: {
        ...base.form6.ptr2,
        required: f6.ptr2?.required || 'No',
        meetsDrawingReq: f6.ptr2?.meetsDrawingReq || 'Pending',
        sampleSubmissionReq: f6.ptr2?.sampleSubmissionReq || 'No',
        sampleStatus: f6.ptr2?.sampleStatus || 'Pending',
        ...(f6.ptr2 || {}),
      },
      ptr3: {
        ...base.form6.ptr3,
        required: f6.ptr3?.required || 'No',
        meetsDrawingReq: f6.ptr3?.meetsDrawingReq || 'Pending',
        sampleSubmissionReq: f6.ptr3?.sampleSubmissionReq || 'No',
        sampleStatus: f6.ptr3?.sampleStatus || 'Pending',
        ...(f6.ptr3 || {}),
      },
      coreTeamApprovals:
        Array.isArray(f6.coreTeamApprovals) && f6.coreTeamApprovals.length > 0
          ? f6.coreTeamApprovals
          : base.form6.coreTeamApprovals,
    },
    form7: {
      ...base.form7,
      ...f7,
      deviationsToProcessFlow: f7.deviationsToProcessFlow || 'No',
      deviationsToControlPlan: f7.deviationsToControlPlan || 'No',
      submissionRequired: f7.submissionRequired || 'No',
      submissionStatus: f7.submissionStatus || 'Pending',
      coreTeamSignOffs:
        Array.isArray(f7.coreTeamSignOffs) && f7.coreTeamSignOffs.length > 0
          ? f7.coreTeamSignOffs
          : base.form7.coreTeamSignOffs,
    },
  };

  return normalized;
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

export function formatNotificationForDisplay(notification: {
  title: string;
  message?: string;
}): { title: string; message: string } {
  const rawTitle = (notification.title || '').trim();
  const rawMsg = (notification.message || '').replace(/\.{2,}/g, '.').trim();

  // Pattern 1: Form 1 Ready for <Approver> Approval
  const initMatch = rawMsg.match(
    /^(.+?)\s+initiated\s+(.+?)\s+\([^)]+\)\s+for\s+(.+?)\.\s*Sent directly to\s+(.+?)\s+for approval\.?$/i,
  );
  if (initMatch) {
    const [, actor, part, customer, approver] = initMatch;
    const cleanApprover = approver.replace(/\s+Leader$/i, '').trim();
    return {
      title: `Form 1 Needs ${cleanApprover} Approval`,
      message: `${part.trim()} (${customer.replace(/\.+$/, '').trim()}) · By ${actor.trim()}`,
    };
  }

  // Pattern 2: New Change Request Initiated (CFT notice)
  const raisedMatch = rawMsg.match(
    /^(.+?)\s+raised\s+(.+?)\s+\([^)]+\)\s+for\s+(.+?)\.\s*Awaiting\s+(.+?)\s+approval/i,
  );
  if (raisedMatch) {
    const [, , part, customer, approver] = raisedMatch;
    return {
      title: 'New Change Request Raised',
      message: `${part.trim()} (${customer.replace(/\.+$/, '').trim()}) · Waiting for ${approver.trim()}`,
    };
  }

  // Pattern 3: All Forms Completed — Plant Head Final Approval Required
  if (
    /Plant Head Final Approval Required/i.test(rawTitle) ||
    /All forms \(Forms 1[–-]7\).*Routed to Plant Head/i.test(rawMsg)
  ) {
    return {
      title: 'Needs Plant Head Final Approval',
      message: 'All 7 forms completed · Ready for Plant Head sign-off',
    };
  }

  // Pattern 4: Seed CFT Team Action: 04 Change Tracking Sheet
  if (/passed Feasibility and Risk Analysis/i.test(rawMsg)) {
    return {
      title: 'Fill 04 Change Tracking',
      message: 'Feasibility & Risk approved · Ready for CFT Team',
    };
  }

  // Pattern 5: <Actor> approved the previous stage. CFT Team can now complete <Stage>...
  const nextStageMatch = rawMsg.match(
    /^(.+?)\s+approved the previous stage\.\s*CFT Team can now complete\s+(.+?)\s+and submit/i,
  );
  if (nextStageMatch) {
    const [, actor, stage] = nextStageMatch;
    return {
      title: `Fill ${stage.trim()}`,
      message: `Previous step approved by ${actor.trim()} · Ready for CFT Team`,
    };
  }

  // Pattern 6: <Actor> submitted <Stage> to <Approver> for approval.
  const submittedMatch = rawMsg.match(
    /^(.+?)\s+submitted\s+(.+?)\s+to\s+(.+?)\s+for approval\.?$/i,
  );
  if (submittedMatch) {
    const [, actor, stage, approver] = submittedMatch;
    return {
      title: `${stage.trim()} Needs Approval`,
      message: `Sent by ${actor.trim()} · Waiting for ${approver.trim()}`,
    };
  }

  return {
    title: rawTitle.replace(/^CFT Team Action:\s*/i, 'Fill '),
    message: rawMsg,
  };
}

export function getDocumentRecordDate(record: Pick<ChangeRequestRecord, 'form1' | 'createdAt'>): string {
  const raw = (record.form1?.date || record.createdAt || '').trim();
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

export function matchesDocumentDateFilter(
  record: Pick<ChangeRequestRecord, 'form1' | 'createdAt'>,
  selectedDate: string,
): boolean {
  const clean = selectedDate.trim();
  if (!clean) return true;
  return getDocumentRecordDate(record) === clean;
}

export type DashboardFilterKey = 'active' | 'approval' | 'completed';

export interface StageFormDisplay {
  stageNumber: string;
  stageLabel: string;
  formCode: string;
  formName: string;
}

const STAGE_FORM_NAME_MAP: Record<WorkflowStageKey, string> = {
  PCRF: 'Process Change Requisition Form',
  FEASIBILITY: 'Feasibility Report for Change Request',
  RISK_ANALYSIS: 'Risk Analysis Check Sheet',
  CHANGE_CHECKLIST: 'Checklist for Managing & Tracking Change',
  TIMING_PLAN: 'Timing Plan',
  PTR: 'PTR Initiation Form',
  PPAP: 'PPAP Initiation Report',
  CLOSEOUT_SOPS: 'Checklist for Managing & Tracking Change (SOPs & Controls)',
  CLOSURE: 'Process Change Requisition Form (Plant Head Final Closure)',
};

export function getStageFormDisplay(stageKey: WorkflowStageKey): StageFormDisplay {
  const meta = WORKFLOW_STAGE_ORDER.find((s) => s.key === stageKey);
  return {
    stageNumber: meta?.stageNumber || '',
    stageLabel: meta?.label || stageKey,
    formCode: meta?.formCode || '',
    formName: STAGE_FORM_NAME_MAP[stageKey] || meta?.label || stageKey,
  };
}

export function getDashboardScopedPcrfs(
  user: {
    role: UserRole;
    employeeId?: string | null;
    name?: string | null;
    companyId?: string | null;
  },
  pcrfs: ChangeRequestRecord[],
): ChangeRequestRecord[] {
  if (user.role === 'EMPLOYEE') {
    return pcrfs.filter((p) => isInitiatorOwner(user, p));
  }
  if (isCompanyRole(user.role)) {
    if (!user.companyId) return pcrfs;
    return pcrfs.filter((p) => p.companyId === user.companyId);
  }
  return pcrfs;
}

const DASHBOARD_APPROVER_ROLES = new Set<UserRole>([
  'ADMIN',
  'CFT_LEADER',
  'PLANT_HEAD',
  'HOD',
  'HOF',
  'COF',
]);

export function getDashboardBuckets(
  user: {
    role: UserRole;
    employeeId?: string | null;
    name?: string | null;
    companyId?: string | null;
    facility?: string | null;
  },
  pcrfs: ChangeRequestRecord[],
): {
  scoped: ChangeRequestRecord[];
  active: ChangeRequestRecord[];
  approval: ChangeRequestRecord[];
  completed: ChangeRequestRecord[];
} {
  const scoped = getDashboardScopedPcrfs(user, pcrfs);
  const active = scoped.filter(
    (p) => p.overallStatus !== 'Closed' && p.overallStatus !== 'Rejected',
  );
  const approval = DASHBOARD_APPROVER_ROLES.has(user.role)
    ? active.filter((p) => isRecordPendingApprovalForUser(user, p))
    : active.filter((p) => getEffectiveStagePhase(p) === 'AWAITING_APPROVAL');
  const completed = scoped.filter((p) => p.overallStatus === 'Closed');
  return { scoped, active, approval, completed };
}

export function getChangeRequestsListForUser(
  user:
    | {
        role: UserRole;
        employeeId?: string | null;
        name?: string | null;
        companyId?: string | null;
      }
    | null
    | undefined,
  pcrfs: ChangeRequestRecord[],
): ChangeRequestRecord[] {
  if (!user) return pcrfs;
  return getDashboardScopedPcrfs(user, pcrfs);
}

export function partitionChangeRequestsActiveAndCompleted(pcrfs: ChangeRequestRecord[]): {
  active: ChangeRequestRecord[];
  completed: ChangeRequestRecord[];
} {
  const active: ChangeRequestRecord[] = [];
  const completed: ChangeRequestRecord[] = [];
  for (const rec of pcrfs) {
    if (rec.overallStatus === 'Closed') {
      completed.push(rec);
    } else {
      active.push(rec);
    }
  }
  return { active, completed };
}

export function getDashboardRecordPhaseLabel(record: ChangeRequestRecord): string {
  if (record.overallStatus === 'Closed') {
    const closureStage = (record.workflow || []).find((st) => st.key === 'CLOSURE');
    const closedDate = closureStage?.updatedAt || '';
    return closedDate ? `Completed & Closed (${closedDate})` : 'Completed & Closed';
  }
  if (record.overallStatus === 'Rejected') {
    return 'Rejected';
  }
  const phase = getEffectiveStagePhase(record);
  if (record.currentStage === 'CLOSURE') {
    return 'Awaiting Plant Head Approval';
  }
  if (phase === 'FILLING') {
    return record.currentStage === 'PCRF' ? 'Initiator Revision' : 'CFT Team Entry';
  }
  return 'Awaiting Approval';
}

export interface DocumentCenterFormItem {
  formKey: FormIdentifier;
  stageKey: WorkflowStageKey;
  stageNo: string;
  code: string;
  title: string;
}

export const DOCUMENT_CENTER_FORM_LIST: DocumentCenterFormItem[] = [
  {
    formKey: 'form1',
    stageKey: 'PCRF',
    stageNo: '01',
    code: 'QF/07/MRO-15',
    title: 'Process Change Requisition Form',
  },
  {
    formKey: 'form2',
    stageKey: 'FEASIBILITY',
    stageNo: '02',
    code: 'QF/07/MRO-02',
    title: 'Feasibility Report',
  },
  {
    formKey: 'form3',
    stageKey: 'RISK_ANALYSIS',
    stageNo: '03',
    code: 'QF/07/MKT-14',
    title: 'Risk Analysis Check Sheet',
  },
  {
    formKey: 'form5',
    stageKey: 'CHANGE_CHECKLIST',
    stageNo: '04',
    code: 'QF/07/MRO-03',
    title: 'Change Tracking Checklist',
  },
  {
    formKey: 'form4',
    stageKey: 'TIMING_PLAN',
    stageNo: '05',
    code: 'QF/07/MKT-08',
    title: 'Timing Plan',
  },
  {
    formKey: 'form6',
    stageKey: 'PTR',
    stageNo: '06',
    code: 'QF/07/MRO-16',
    title: 'PTR Initiation Form',
  },
  {
    formKey: 'form7',
    stageKey: 'PPAP',
    stageNo: '07',
    code: 'QF/07/MRO-05',
    title: 'PPAP Initiation Report',
  },
];

export function getAvailableFormsForDocumentCenter(
  record: Pick<ChangeRequestRecord, 'overallStatus' | 'workflow'>,
): DocumentCenterFormItem[] {
  if (record.overallStatus === 'Closed') {
    return [...DOCUMENT_CENTER_FORM_LIST];
  }
  const completedStages = new Set(
    (record.workflow || [])
      .filter((st) => st.status === 'COMPLETED')
      .map((st) => st.key),
  );
  return DOCUMENT_CENTER_FORM_LIST.filter((item) => completedStages.has(item.stageKey));
}

export function dedupeChangeRequests<T extends Pick<ChangeRequestRecord, 'id' | 'pcrfNo'>>(
  records: T[],
): T[] {
  const seenIds = new Set<string>();
  const seenPcrfNos = new Set<string>();
  const result: T[] = [];
  for (const record of records) {
    if (!record) continue;
    const idKey = String(record.id || '').trim();
    const noKey = String(record.pcrfNo || '').trim().toUpperCase();
    if ((idKey && seenIds.has(idKey)) || (noKey && seenPcrfNos.has(noKey))) {
      continue;
    }
    if (idKey) seenIds.add(idKey);
    if (noKey) seenPcrfNos.add(noKey);
    result.push(record);
  }
  return result;
}

export function getFacilityTrackDisplayText(
  form1: Partial<Form1PCRF> | undefined,
  track: 'Foundry' | 'Machine Shop',
): string {
  const required = getRequiredFacilityTracks(form1?.facilityScope);
  if (!required.includes(track)) {
    return 'Not Required';
  }
  const status = getFacilityApprovalStatus(form1, track);
  const sign =
    track === 'Foundry' ? form1?.cftLeaderFoundrySign : form1?.cftLeaderMachineShopSign;
  return sign ? `${status} · ${sign}` : status;
}



