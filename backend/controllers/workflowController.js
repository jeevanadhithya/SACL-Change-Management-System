const { query } = require('../config/db');
const {
  STAGE_APPROVER_ROLES,
  STAGE_LABELS,
  STAGE_ORDER,
  canUserApproveFacilityTrack,
  canUserReviewCftTrack,
  canUserSubmitStageForApproval,
  doesStageRequireCftMemberReview,
  doesStageRequireInitiatorInput,
  getEffectiveStagePhase,
  getStageApproverLabel,
} = require('../utils/formSync');
const { recordAuditLog } = require('./auditLogController');
const { fetchFullPCRF } = require('./processChangeRequisitionFormController');

function normalizeMasterPart(row) {
  if (!row) return null;
  let companyIds = [];
  if (typeof row.companyIdsJson === 'string' && row.companyIdsJson.trim()) {
    try {
      const parsed = JSON.parse(row.companyIdsJson);
      if (Array.isArray(parsed)) {
        companyIds = parsed.filter((id) => typeof id === 'string' && id.trim());
      }
    } catch {
      companyIds = [];
    }
  }
  if (row.companyId && !companyIds.includes(row.companyId)) {
    companyIds = [row.companyId, ...companyIds];
  }
  const { companyIdsJson: _removed, ...rest } = row;
  return {
    ...rest,
    companyId: companyIds[0] || row.companyId || null,
    companyIds,
  };
}

exports.getMasterData = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ companies: [], departments: [], customers: [], parts: [] });
      }
      const [companies, parts] = await Promise.all([
        query(`SELECT * FROM dbo.Companies WHERE id = @companyId AND active = 1 ORDER BY name ASC`, {
          companyId: req.user.companyId,
        }),
        query(`SELECT * FROM dbo.Parts ORDER BY partNumber ASC`),
      ]);
      const scopedParts = parts.recordset
        .map(normalizeMasterPart)
        .filter((pt) => pt && pt.companyIds.includes(req.user.companyId));
      return res.json({
        companies: companies.recordset,
        departments: [],
        customers: [],
        parts: scopedParts,
        reviewers: [],
      });
    }

    const isAdmin = req.user?.role === 'ADMIN';
    const [companies, departments, customers, parts, reviewers] = await Promise.all([
      query(`SELECT * FROM dbo.Companies WHERE active = 1 ORDER BY name ASC`),
      query(`SELECT * FROM dbo.Departments ORDER BY name ASC`),
      query(`SELECT * FROM dbo.Customers ORDER BY name ASC`),
      query(`SELECT * FROM dbo.Parts ORDER BY partNumber ASC`),
      isAdmin
        ? query(`SELECT id, name, email, processArea, createdAt FROM dbo.Reviewers ORDER BY processArea ASC, name ASC`)
        : Promise.resolve({ recordset: [] }),
    ]);

    return res.json({
      companies: companies.recordset,
      departments: departments.recordset,
      customers: customers.recordset,
      parts: parts.recordset.map(normalizeMasterPart).filter(Boolean),
      reviewers: reviewers.recordset,
    });
  } catch (err) {
    console.error('workflowController.getMasterData error:', err);
    return res.status(500).json({ error: 'Unable to load master data.' });
  }
};

function getRequiredTracks(scope) {
  if (scope === 'Foundry') return ['Foundry'];
  if (scope === 'Machine Shop') return ['Machine Shop'];
  return ['Foundry', 'Machine Shop'];
}

function getTrackStatus(form1, track) {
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

const REQUIRED_CFT_MEMBER_APPROVALS = 2;

function getTrackCftApprovals(form1, track) {
  if (!form1) return [];
  const raw = track === 'Foundry' ? form1.foundryCftMemberApprovals : form1.machineShopCftMemberApprovals;
  if (Array.isArray(raw)) return raw;
  const legacyStatus = track === 'Foundry' ? form1.foundryCftMemberStatus : form1.machineShopCftMemberStatus;
  const legacySign = track === 'Foundry' ? form1.foundryCftMemberSign : form1.machineShopCftMemberSign;
  if (legacyStatus === 'Recommended' && legacySign) {
    return [
      {
        reviewerName: legacySign,
        reviewedAt: (track === 'Foundry' ? form1.foundryCftMemberDate : form1.machineShopCftMemberDate) || '',
        comments: (track === 'Foundry' ? form1.foundryCftMemberComments : form1.machineShopCftMemberComments) || '',
      },
    ];
  }
  return [];
}

function hasUserApprovedCftEntries(user, entries) {
  if (!Array.isArray(entries) || entries.length === 0) return false;
  const uEmpId = String(user?.employeeId || '').trim().toLowerCase();
  const uId = String(user?.id || '').trim().toLowerCase();
  const uName = String(user?.name || '').trim().toLowerCase();
  return entries.some((entry) => {
    const revId = String(entry?.reviewerId || '').trim().toLowerCase();
    const revName = String(entry?.reviewerName || '').trim().toLowerCase();
    if (revId && (revId === uEmpId || revId === uId)) return true;
    return Boolean(uName && revName && revName === uName);
  });
}

function stampCftMember(signatures, actorName, date) {
  const defaultDepts = ['Foundry', 'Machine Shop', 'Quality Assurance', 'Engineering', 'Maintenance', 'Planning'];
  const base =
    Array.isArray(signatures) && signatures.length > 0
      ? signatures
      : defaultDepts.map((department, idx) => ({
          slot: idx + 1,
          name: '',
          department,
          signed: false,
          date: '',
        }));
  const next = base.map((s) => ({ ...s }));
  const existingIdx = next.findIndex(
    (s) => (s.name || '').trim().toLowerCase() === actorName.trim().toLowerCase(),
  );
  if (existingIdx !== -1) {
    next[existingIdx] = { ...next[existingIdx], name: actorName, signed: true, date };
    return next;
  }
  const openIdx = next.findIndex((s) => !s.signed || !(s.name || '').trim());
  if (openIdx !== -1) {
    next[openIdx] = { ...next[openIdx], name: actorName, signed: true, date };
  }
  return next;
}

async function createWorkflowNotification({ type, title, message, pcrfId, pcrfNo, targetRoles }) {
  try {
    await query(
      `INSERT INTO dbo.Notifications (id, type, title, message, pcrfId, pcrfNo, targetRolesJson, isRead)
       VALUES (@id, @type, @title, @message, @pcrfId, @pcrfNo, @targetRolesJson, 0)`,
      {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        type,
        title,
        message,
        pcrfId,
        pcrfNo,
        targetRolesJson: JSON.stringify(targetRoles || []),
      },
    );
  } catch (err) {
    console.warn('workflowController.createWorkflowNotification non-fatal error:', err.message);
  }
}

exports.submitStage = async (req, res) => {
  try {
    const { id } = req.params;
    const trimmedComments = String(req.body?.comments || '').trim();
    const existing = await fetchFullPCRF(id);
    if (!existing) {
      return res.status(404).json({ error: 'Change request not found.' });
    }

    if (req.user?.role === 'COMPANY' && (!req.user.companyId || existing.companyId !== req.user.companyId)) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }

    if (!canUserSubmitStageForApproval(req.user, existing)) {
      return res.status(400).json({
        error:
          getEffectiveStagePhase(existing) === 'AWAITING_APPROVAL'
            ? 'This stage has already been submitted and is awaiting approval.'
            : 'You are not authorized to submit this stage for approval.',
      });
    }

    const now = new Date().toISOString().slice(0, 10);
    const actorName = req.user?.name || 'Initiator';
    const actorRole = req.user?.role || 'EMPLOYEE';
    const actorEmpId = req.user?.employeeId || 'SYSTEM';
    const stageLabel = STAGE_LABELS[existing.currentStage] || existing.currentStage;
    const approverLabel = getStageApproverLabel(existing.currentStage, existing.form1?.facilityScope);

    const needsCft = doesStageRequireCftMemberReview(existing.currentStage);
    const nextPhase = needsCft ? 'CFT_MEMBER_REVIEW' : 'AWAITING_APPROVAL';
    const nextTargetLabel = needsCft
      ? `${existing.form1?.facilityScope || 'Division'} CFT Members`
      : approverLabel;

    const updatedWorkflow = (existing.workflow || []).map((st) =>
      st.key === existing.currentStage
        ? {
            ...st,
            status: 'IN_PROGRESS',
            updatedAt: now,
            updatedBy: actorName,
            comments: trimmedComments || `Submitted to ${nextTargetLabel} for review`,
          }
        : st,
    );

    const stageIdx = STAGE_ORDER.indexOf(existing.currentStage);
    const nextOverallStatus =
      existing.overallStatus === 'Returned' || existing.overallStatus === 'Draft'
        ? stageIdx >= 4
          ? 'In Implementation'
          : 'In Review'
        : existing.overallStatus;

    const updatedHistory = [
      {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName,
        actorRole,
        action: `Submitted ${stageLabel} to ${nextTargetLabel} for review`,
        stage: stageLabel,
        comments: trimmedComments || `${stageLabel} completed and submitted for review.`,
      },
      ...(existing.activityHistory || []),
    ];

    const resetCftReview = needsCft
      ? { status: 'Pending', comments: '', approvals: [], requiredCount: REQUIRED_CFT_MEMBER_APPROVALS }
      : existing.cftMemberReview || { status: 'Pending', comments: '', approvals: [], requiredCount: REQUIRED_CFT_MEMBER_APPROVALS };

    let resetForm1 = null;
    if (existing.currentStage === 'PCRF' && existing.form1) {
      resetForm1 = {
        ...existing.form1,
        foundryCftMemberStatus:
          getTrackStatus(existing.form1, 'Foundry') === 'Approved' ? 'Recommended' : 'Pending',
        foundryCftMemberApprovals:
          getTrackStatus(existing.form1, 'Foundry') === 'Approved'
            ? existing.form1.foundryCftMemberApprovals || []
            : [],
        machineShopCftMemberStatus:
          getTrackStatus(existing.form1, 'Machine Shop') === 'Approved' ? 'Recommended' : 'Pending',
        machineShopCftMemberApprovals:
          getTrackStatus(existing.form1, 'Machine Shop') === 'Approved'
            ? existing.form1.machineShopCftMemberApprovals || []
            : [],
      };
    }

    const dbOps = [
      query(
        `UPDATE dbo.ChangeRequests
         SET stagePhase = @nextPhase,
             overallStatus = @nextOverallStatus,
             cftMemberReviewJson = @cftMemberReviewJson,
             workflowJson = @workflowJson,
             activityHistoryJson = @activityHistoryJson,
             updatedAt = SYSUTCDATETIME()
         WHERE id = @id`,
        {
          id: existing.id,
          nextPhase,
          nextOverallStatus,
          cftMemberReviewJson: JSON.stringify(resetCftReview),
          workflowJson: JSON.stringify(updatedWorkflow),
          activityHistoryJson: JSON.stringify(updatedHistory),
        },
      ),
    ];

    if (resetForm1) {
      dbOps.push(
        query(
          `UPDATE dbo.Form1_PCRF SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, formDataJson: JSON.stringify(resetForm1) },
        ),
      );
    }

    await Promise.all([
      ...dbOps,
      createWorkflowNotification({
        type: 'Approval Required',
        title: needsCft
          ? `${stageLabel} — CFT Review Required (0/${REQUIRED_CFT_MEMBER_APPROVALS})`
          : `${stageLabel} Ready for Approval`,
        message: `${actorName} submitted ${stageLabel} to ${nextTargetLabel}.`,
        pcrfId: existing.id,
        pcrfNo: existing.pcrfNo,
        targetRoles: needsCft ? ['CFT', 'ADMIN'] : ['HOD', 'HOF', 'COF', 'CFT_LEADER', 'PLANT_HEAD', 'ADMIN'],
      }),
      recordAuditLog({
        actorId: actorEmpId,
        actorName,
        actorRole,
        entityType: 'Workflow',
        entityId: existing.pcrfNo,
        action: needsCft ? 'STAGE_SUBMITTED_TO_CFT' : 'STAGE_SUBMITTED_FOR_APPROVAL',
        details: `Submitted ${stageLabel} to ${nextTargetLabel}.${trimmedComments ? ` ${trimmedComments}` : ''}`,
      }),
    ]);

    const updated = await fetchFullPCRF(existing.id);
    return res.json({ pcrf: updated });
  } catch (err) {
    console.error('workflowController.submitStage error:', err);
    return res.status(500).json({ error: 'Unable to submit stage for approval.' });
  }
};

exports.submitCftReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { decision, comments, facilityTrack } = req.body || {};
    if (!['RECOMMEND', 'RETURN'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be RECOMMEND or RETURN.' });
    }
    const actorRole = req.user?.role || 'EMPLOYEE';
    if (actorRole !== 'CFT' && actorRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Only division CFT members or administrators can submit a CFT review.' });
    }
    const trimmedComments = String(comments || '').trim();
    if (!trimmedComments) {
      return res.status(400).json({ error: 'Review comments are required.' });
    }

    const existing = await fetchFullPCRF(id);
    if (!existing) return res.status(404).json({ error: 'Change request not found.' });
    if (getEffectiveStagePhase(existing) !== 'CFT_MEMBER_REVIEW') {
      return res.status(400).json({ error: 'This request is not currently awaiting CFT member review.' });
    }

    const actorName = req.user?.name || 'CFT Member';
    const actorEmpId = req.user?.employeeId || req.user?.id || 'SYSTEM';
    const now = new Date().toISOString().slice(0, 10);
    const stageLabel = STAGE_LABELS[existing.currentStage] || existing.currentStage;
    const approverLabel = getStageApproverLabel(existing.currentStage, existing.form1?.facilityScope);
    const requiredCount = existing.cftMemberReview?.requiredCount || REQUIRED_CFT_MEMBER_APPROVALS;

    const form1Updated = existing.form1 ? { ...existing.form1 } : null;
    let form2Updated = null;
    let form3Updated = null;
    let form4Updated = null;
    let nextPhase = 'AWAITING_APPROVAL';
    let nextStatus = existing.overallStatus;
    let actionLabel = '';
    let nextReviewSummary = {
      status: decision === 'RECOMMEND' ? 'Recommended' : 'Returned',
      reviewedBy: actorName,
      reviewedAt: now,
      comments: trimmedComments,
      approvals: Array.isArray(existing.cftMemberReview?.approvals) ? existing.cftMemberReview.approvals : [],
      requiredCount,
    };

    if (existing.currentStage === 'PCRF' && form1Updated) {
      const requiredTracks = getRequiredTracks(form1Updated.facilityScope);
      const pendingTracks = requiredTracks.filter((t) => {
        const s = t === 'Foundry' ? form1Updated.foundryCftMemberStatus : form1Updated.machineShopCftMemberStatus;
        return s !== 'Recommended' || getTrackCftApprovals(form1Updated, t).length < REQUIRED_CFT_MEMBER_APPROVALS;
      });
      const targetTrack =
        facilityTrack && requiredTracks.includes(facilityTrack)
          ? facilityTrack
          : pendingTracks[0] || requiredTracks[0];

      if (!canUserReviewCftTrack({ role: actorRole, facility: req.user?.facility }, targetTrack)) {
        return res.status(403).json({ error: `You are not authorized to review the ${targetTrack} division.` });
      }

      if (decision === 'RECOMMEND') {
        const existingEntries = getTrackCftApprovals(form1Updated, targetTrack);
        if (
          actorRole !== 'ADMIN' &&
          hasUserApprovedCftEntries({ id: req.user?.id, employeeId: actorEmpId, name: actorName }, existingEntries)
        ) {
          return res.status(409).json({
            error: `You have already submitted CFT Review (1/${REQUIRED_CFT_MEMBER_APPROVALS}). A second distinct CFT reviewer must complete review (2/${REQUIRED_CFT_MEMBER_APPROVALS}).`,
          });
        }
        const nextApprovals = [
          ...existingEntries,
          {
            reviewerId: actorEmpId,
            reviewerName: actorName,
            reviewedAt: now,
            comments: trimmedComments,
          },
        ];
        const trackComplete = nextApprovals.length >= REQUIRED_CFT_MEMBER_APPROVALS;
        const combinedSign = nextApprovals.map((a) => `${a.reviewerName} (${a.reviewedAt})`).join(' & ');
        const combinedComments = nextApprovals
          .map((a, idx) => `${idx + 1}. ${a.reviewerName}: ${a.comments || 'Authorised'}`)
          .join(' | ');

        if (targetTrack === 'Foundry') {
          form1Updated.foundryCftMemberApprovals = nextApprovals;
          form1Updated.foundryCftMemberStatus = trackComplete ? 'Recommended' : 'Pending';
          form1Updated.foundryCftMemberSign = combinedSign;
          form1Updated.foundryCftMemberDate = now;
          form1Updated.foundryCftMemberComments = combinedComments;
        } else {
          form1Updated.machineShopCftMemberApprovals = nextApprovals;
          form1Updated.machineShopCftMemberStatus = trackComplete ? 'Recommended' : 'Pending';
          form1Updated.machineShopCftMemberSign = combinedSign;
          form1Updated.machineShopCftMemberDate = now;
          form1Updated.machineShopCftMemberComments = combinedComments;
        }
        const remaining = requiredTracks.filter((t) => {
          const s = t === 'Foundry' ? form1Updated.foundryCftMemberStatus : form1Updated.machineShopCftMemberStatus;
          return s !== 'Recommended' || getTrackCftApprovals(form1Updated, t).length < REQUIRED_CFT_MEMBER_APPROVALS;
        });
        if (!trackComplete) {
          nextPhase = 'CFT_MEMBER_REVIEW';
          nextReviewSummary = {
            status: 'Pending',
            reviewedBy: actorName,
            reviewedAt: now,
            comments: `${targetTrack} CFT Review (${nextApprovals.length}/${REQUIRED_CFT_MEMBER_APPROVALS}) recorded. Awaiting second CFT reviewer.`,
            approvals: nextApprovals,
            requiredCount: REQUIRED_CFT_MEMBER_APPROVALS,
          };
          actionLabel = `${targetTrack} CFT Reviewer (${nextApprovals.length}/${REQUIRED_CFT_MEMBER_APPROVALS}) authorised ${stageLabel} — awaiting second CFT reviewer`;
        } else if (remaining.length > 0) {
          nextPhase = 'CFT_MEMBER_REVIEW';
          nextReviewSummary = {
            status: 'Pending',
            reviewedBy: actorName,
            reviewedAt: now,
            comments: `${targetTrack} CFT Review (2/2) completed. Awaiting ${remaining.join(' & ')} CFT reviewers.`,
            approvals: nextApprovals,
            requiredCount: REQUIRED_CFT_MEMBER_APPROVALS,
          };
          actionLabel = `${targetTrack} CFT Review (2/2) completed — awaiting ${remaining.join(' & ')} CFT reviewers`;
        } else {
          nextPhase = 'AWAITING_APPROVAL';
          nextReviewSummary = {
            status: 'Recommended',
            reviewedBy: nextApprovals.map((a) => a.reviewerName).join(', '),
            reviewedAt: now,
            comments: combinedComments,
            approvals: nextApprovals,
            requiredCount: REQUIRED_CFT_MEMBER_APPROVALS,
          };
          actionLabel = `CFT Members (${REQUIRED_CFT_MEMBER_APPROVALS}/${REQUIRED_CFT_MEMBER_APPROVALS}) authorised ${stageLabel} — forwarded to ${approverLabel} for approval`;
        }
      } else {
        nextPhase = 'FILLING';
        nextStatus = 'Returned';
        if (targetTrack === 'Foundry') {
          form1Updated.foundryCftMemberApprovals = [];
          form1Updated.foundryCftMemberStatus = 'Returned';
          form1Updated.foundryCftMemberSign = `${actorName} (${now})`;
          form1Updated.foundryCftMemberDate = now;
          form1Updated.foundryCftMemberComments = trimmedComments;
        } else {
          form1Updated.machineShopCftMemberApprovals = [];
          form1Updated.machineShopCftMemberStatus = 'Returned';
          form1Updated.machineShopCftMemberSign = `${actorName} (${now})`;
          form1Updated.machineShopCftMemberDate = now;
          form1Updated.machineShopCftMemberComments = trimmedComments;
        }
        nextReviewSummary = {
          status: 'Returned',
          reviewedBy: actorName,
          reviewedAt: now,
          comments: trimmedComments,
          approvals: [],
          requiredCount: REQUIRED_CFT_MEMBER_APPROVALS,
        };
        actionLabel = `${targetTrack} CFT Reviewer returned ${stageLabel} to initiator for revision`;
      }
    } else {
      if (actorRole === 'CFT') {
        const scope = existing.form1?.facilityScope || 'Machine Shop';
        const fac = req.user?.facility || '';
        const matchesScope =
          scope === 'Foundry & Machine Shop' || fac === scope || fac === 'Corporate' || fac === 'Quality';
        if (!matchesScope) {
          return res.status(403).json({ error: `Your account is restricted to ${fac} division reviews.` });
        }
      }
      if (decision === 'RECOMMEND') {
        const existingEntries = Array.isArray(existing.cftMemberReview?.approvals)
          ? existing.cftMemberReview.approvals
          : [];
        if (
          actorRole !== 'ADMIN' &&
          hasUserApprovedCftEntries({ id: req.user?.id, employeeId: actorEmpId, name: actorName }, existingEntries)
        ) {
          return res.status(409).json({
            error: `You have already submitted CFT Review (1/${requiredCount}). A second distinct CFT reviewer must complete review (2/${requiredCount}).`,
          });
        }
        const nextApprovals = [
          ...existingEntries,
          {
            reviewerId: actorEmpId,
            reviewerName: actorName,
            reviewedAt: now,
            comments: trimmedComments,
          },
        ];
        const stageComplete = nextApprovals.length >= requiredCount;
        if (!stageComplete) {
          nextPhase = 'CFT_MEMBER_REVIEW';
          nextReviewSummary = {
            status: 'Pending',
            reviewedBy: actorName,
            reviewedAt: now,
            comments: `CFT Review (${nextApprovals.length}/${requiredCount}) recorded by ${actorName}. Awaiting second CFT reviewer.`,
            approvals: nextApprovals,
            requiredCount,
          };
          actionLabel = `CFT Reviewer (${nextApprovals.length}/${requiredCount}) authorised ${stageLabel} — awaiting second CFT reviewer`;
        } else {
          nextPhase = 'AWAITING_APPROVAL';
          nextReviewSummary = {
            status: 'Recommended',
            reviewedBy: nextApprovals.map((a) => a.reviewerName).join(', '),
            reviewedAt: now,
            comments: nextApprovals.map((a, idx) => `${idx + 1}. ${a.reviewerName}: ${a.comments || 'Authorised'}`).join(' | '),
            approvals: nextApprovals,
            requiredCount,
          };
          actionLabel = `CFT Members (${nextApprovals.length}/${requiredCount}) authorised ${stageLabel} — forwarded to ${approverLabel} for approval`;
        }

        if (existing.currentStage === 'FEASIBILITY' && existing.form2) {
          form2Updated = {
            ...existing.form2,
            cftSignatures: stampCftMember(existing.form2.cftSignatures, actorName, now),
          };
        } else if (existing.currentStage === 'RISK_ANALYSIS' && existing.form3) {
          form3Updated = {
            ...existing.form3,
            cftSignatures: stampCftMember(existing.form3.cftSignatures, actorName, now),
          };
        } else if (existing.currentStage === 'TIMING_PLAN' && existing.form4) {
          const members = Array.isArray(existing.form4.cftMembers)
            ? [...existing.form4.cftMembers]
            : ['', '', '', '', '', ''];
          const stampText = `${actorName} (${now})`;
          if (!members.some((m) => String(m || '').toLowerCase().includes(actorName.toLowerCase()))) {
            const emptySlot = members.findIndex((m) => !String(m || '').trim());
            if (emptySlot !== -1) members[emptySlot] = stampText;
          }
          form4Updated = { ...existing.form4, cftMembers: members };
        }
      } else {
        nextPhase = 'FILLING';
        nextStatus = 'Returned';
        nextReviewSummary = {
          status: 'Returned',
          reviewedBy: actorName,
          reviewedAt: now,
          comments: trimmedComments,
          approvals: [],
          requiredCount,
        };
        actionLabel = `CFT Reviewer returned ${stageLabel} to initiator for revision`;
      }
    }

    const updatedWorkflow = (existing.workflow || []).map((st) =>
      st.key === existing.currentStage
        ? {
            ...st,
            status: decision === 'RETURN' ? 'RETURNED' : 'IN_PROGRESS',
            updatedAt: now,
            updatedBy: actorName,
            comments: trimmedComments,
          }
        : st,
    );

    const updatedHistory = [
      {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName,
        actorRole,
        action: actionLabel,
        stage: stageLabel,
        comments: trimmedComments,
      },
      ...(existing.activityHistory || []),
    ];

    const writes = [
      query(
        `UPDATE dbo.ChangeRequests
         SET stagePhase = @nextPhase,
             overallStatus = @nextStatus,
             cftMemberReviewJson = @cftMemberReviewJson,
             workflowJson = @workflowJson,
             activityHistoryJson = @activityHistoryJson,
             updatedAt = SYSUTCDATETIME()
         WHERE id = @id`,
        {
          id: existing.id,
          nextPhase,
          nextStatus,
          cftMemberReviewJson: JSON.stringify(nextReviewSummary),
          workflowJson: JSON.stringify(updatedWorkflow),
          activityHistoryJson: JSON.stringify(updatedHistory),
        },
      ),
    ];

    if (form1Updated && existing.currentStage === 'PCRF') {
      writes.push(
        query(
          `UPDATE dbo.Form1_PCRF SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, formDataJson: JSON.stringify(form1Updated) },
        ),
      );
    }
    if (form2Updated) {
      writes.push(
        query(
          `UPDATE dbo.Form2_Feasibility SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, formDataJson: JSON.stringify(form2Updated) },
        ),
      );
    }
    if (form3Updated) {
      writes.push(
        query(
          `UPDATE dbo.Form3_RiskAnalysis SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, formDataJson: JSON.stringify(form3Updated) },
        ),
      );
    }
    if (form4Updated) {
      writes.push(
        query(
          `UPDATE dbo.Form4_TimingPlan SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, formDataJson: JSON.stringify(form4Updated) },
        ),
      );
    }

    const forwardedToLeader = nextPhase === 'AWAITING_APPROVAL';
    writes.push(
      createWorkflowNotification({
        type: decision === 'RECOMMEND' ? 'Approval Required' : 'Returned for Correction',
        title:
          decision === 'RECOMMEND'
            ? forwardedToLeader
              ? `${stageLabel} — ${REQUIRED_CFT_MEMBER_APPROVALS}/${REQUIRED_CFT_MEMBER_APPROVALS} CFT Authorised (Ready for CFT Leader)`
              : `${stageLabel} — CFT Review ${nextReviewSummary.approvals.length}/${requiredCount} Recorded`
            : `${stageLabel} — Returned for Revision by CFT Reviewer`,
        message: `${actorName}: ${trimmedComments}`,
        pcrfId: existing.id,
        pcrfNo: existing.pcrfNo,
        targetRoles:
          decision === 'RECOMMEND'
            ? forwardedToLeader
              ? ['CFT_LEADER', 'HOD', 'HOF', 'COF', 'PLANT_HEAD', 'ADMIN']
              : ['CFT', 'ADMIN']
            : ['EMPLOYEE', 'COMPANY', 'ADMIN'],
      }),
      recordAuditLog({
        actorId: actorEmpId,
        actorName,
        actorRole,
        entityType: 'Workflow',
        entityId: existing.pcrfNo,
        action:
          decision === 'RECOMMEND'
            ? forwardedToLeader
              ? 'CFT_QUORUM_COMPLETED'
              : 'CFT_MEMBER_REVIEW_1_OF_2'
            : 'CFT_MEMBER_RETURNED',
        details: `${actionLabel}. ${trimmedComments}`,
      }),
    );

    await Promise.all(writes);
    const updated = await fetchFullPCRF(existing.id);
    return res.json({ pcrf: updated });
  } catch (err) {
    console.error('workflowController.submitCftReview error:', err);
    return res.status(500).json({ error: 'Unable to submit CFT member review.' });
  }
};

exports.submitDecision = async (req, res) => {
  try {
    const { id } = req.params;
    const { decision, comments, facilityTrack } = req.body || {};
    if (!['APPROVE', 'REJECT', 'RETURN'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be APPROVE, REJECT, or RETURN.' });
    }

    const actorName = req.user?.name || 'Approver';
    const actorRole = req.user?.role || 'EMPLOYEE';
    const actorEmpId = req.user?.employeeId || 'SYSTEM';
    const trimmedComments = String(comments || '').trim();
    if (!trimmedComments) {
      return res.status(400).json({
        error:
          'Review comments are required before recording an approval, return, or rejection decision.',
      });
    }

    const existing = await fetchFullPCRF(id);
    if (!existing) {
      return res.status(404).json({ error: 'Change request not found.' });
    }

    if (getEffectiveStagePhase(existing) !== 'AWAITING_APPROVAL') {
      return res.status(400).json({
        error:
          'This stage is currently with the initiator for form entry and has not been submitted for approval yet.',
      });
    }

    const allowedForStage = STAGE_APPROVER_ROLES[existing.currentStage] || ['ADMIN'];
    if (!allowedForStage.includes(actorRole)) {
      return res.status(403).json({
        error: `Role ${actorRole} is not authorized to approve or reject stage ${existing.currentStage}.`,
      });
    }

    if (
      existing.currentStage === 'PCRF' &&
      facilityTrack &&
      !canUserApproveFacilityTrack(
        { role: actorRole, facility: req.user?.facility },
        facilityTrack,
      )
    ) {
      return res.status(403).json({
        error: `Your role (${actorRole}) is not authorized to approve the ${facilityTrack} CFT track.`,
      });
    }

    const now = new Date().toISOString().slice(0, 10);
    const currentIdx = STAGE_ORDER.indexOf(existing.currentStage);
    let nextStage = existing.currentStage;
    let nextStatus = existing.overallStatus;
    let form1Updated = existing.form1 ? { ...existing.form1 } : null;
    let form2Updated = null;
    let form3Updated = null;
    let form4Updated = null;
    let form5Updated = null;
    let form6Updated = null;
    let form7Updated = null;
    let actionLabel = `${decision} at ${STAGE_LABELS[existing.currentStage] || existing.currentStage}`;

    const baseWorkflow = STAGE_ORDER.map((key) => {
      const match = (existing.workflow || []).find((w) => w.key === key);
      return (
        match || {
          key,
          label: STAGE_LABELS[key] || key,
          status: key === existing.currentStage ? 'IN_PROGRESS' : 'PENDING',
        }
      );
    });

    // Stage 1 (PCRF): Facility-based Foundry / Machine Shop routing & dual approval gate
    if (existing.currentStage === 'PCRF' && form1Updated) {
      const requiredTracks = getRequiredTracks(form1Updated.facilityScope);
      const pendingTracks = requiredTracks.filter((t) => getTrackStatus(form1Updated, t) !== 'Approved');
      const targetTrack =
        facilityTrack && requiredTracks.includes(facilityTrack)
          ? facilityTrack
          : pendingTracks[0] || requiredTracks[0];

      if (decision === 'APPROVE') {
        if (targetTrack === 'Foundry') {
          form1Updated.cftCommentsFoundry =
            trimmedComments || form1Updated.cftCommentsFoundry || 'Approved by Foundry CFT.';
          form1Updated.cftFoundryFeasibility = 'Feasible';
          form1Updated.cftLeaderFoundrySign = actorName;
          form1Updated.cftLeaderFoundryDate = now;
          form1Updated.foundryApprovalStatus = 'Approved';
        } else {
          form1Updated.cftCommentsMachineShop =
            trimmedComments || form1Updated.cftCommentsMachineShop || 'Approved by Machine Shop CFT.';
          form1Updated.cftMachineShopFeasibility = 'Feasible';
          form1Updated.cftLeaderMachineShopSign = actorName;
          form1Updated.cftLeaderMachineShopDate = now;
          form1Updated.machineShopApprovalStatus = 'Approved';
        }
        form1Updated.requisitionerHodSign = form1Updated.requisitionerHodSign || `${actorName} (${now})`;

        const remaining = requiredTracks.filter((t) => getTrackStatus(form1Updated, t) !== 'Approved');
        if (remaining.length > 0) {
          const waitingLabel = remaining.join(' & ');
          const partialWorkflow = baseWorkflow.map((w, idx) => {
            const key = STAGE_ORDER[idx];
            const synced = { ...w, key, label: STAGE_LABELS[key] || w.label };
            if (idx !== currentIdx) return synced;
            return {
              ...synced,
              status: 'IN_PROGRESS',
              updatedAt: now,
              updatedBy: actorName,
              comments: `${targetTrack} CFT Approved (${actorName}, ${now}). Awaiting ${waitingLabel} CFT approval.`,
            };
          });
          const partialHistory = [
            {
              id: `act-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actorName,
              actorRole,
              action: `${targetTrack} CFT Approved Form 1 — Awaiting ${waitingLabel} CFT approval`,
              stage: STAGE_LABELS.PCRF,
              comments: trimmedComments || `${targetTrack} CFT feasibility confirmed.`,
            },
            ...(existing.activityHistory || []),
          ];

          await Promise.all([
            query(
              `UPDATE dbo.Form1_PCRF SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
              { id: existing.id, formDataJson: JSON.stringify(form1Updated) },
            ),
            query(
              `UPDATE dbo.ChangeRequests
               SET currentStage = N'PCRF',
                   stagePhase = N'AWAITING_APPROVAL',
                   overallStatus = N'In Review',
                   workflowJson = @workflowJson,
                   activityHistoryJson = @activityHistoryJson,
                   updatedAt = SYSUTCDATETIME()
               WHERE id = @id`,
              {
                id: existing.id,
                workflowJson: JSON.stringify(partialWorkflow),
                activityHistoryJson: JSON.stringify(partialHistory),
              },
            ),
            createWorkflowNotification({
              type: 'Approval Required',
              title: `${targetTrack} CFT Approved — Awaiting ${waitingLabel}`,
              message: `${actorName} approved ${targetTrack} CFT review. Awaiting ${waitingLabel} CFT approval.`,
              pcrfId: existing.id,
              pcrfNo: existing.pcrfNo,
              targetRoles: ['HOD', 'HOF', 'COF', 'CFT', 'CFT_LEADER', 'ADMIN', 'COMPANY'],
            }),
            recordAuditLog({
              actorId: actorEmpId,
              actorName,
              actorRole,
              entityType: 'Workflow',
              entityId: existing.pcrfNo,
              action: 'WORKFLOW_PARTIAL_APPROVE',
              details: `${targetTrack} CFT approved Form 1. Awaiting ${waitingLabel} CFT approval.`,
            }),
          ]);
          const updatedPartial = await fetchFullPCRF(existing.id);
          return res.json({ pcrf: updatedPartial });
        }
        actionLabel = `${requiredTracks.join(' & ')} CFT Approved Change Initiation`;
      } else if (decision === 'REJECT') {
        if (targetTrack === 'Foundry') {
          form1Updated.cftCommentsFoundry = trimmedComments || 'Marked Not Feasible by Foundry CFT.';
          form1Updated.cftFoundryFeasibility = 'Not Feasible';
          form1Updated.cftLeaderFoundrySign = actorName;
          form1Updated.cftLeaderFoundryDate = now;
          form1Updated.foundryApprovalStatus = 'Rejected';
        } else {
          form1Updated.cftCommentsMachineShop =
            trimmedComments || 'Marked Not Feasible by Machine Shop CFT.';
          form1Updated.cftMachineShopFeasibility = 'Not Feasible';
          form1Updated.cftLeaderMachineShopSign = actorName;
          form1Updated.cftLeaderMachineShopDate = now;
          form1Updated.machineShopApprovalStatus = 'Rejected';
        }
      } else {
        if (targetTrack === 'Foundry') {
          form1Updated.cftCommentsFoundry = trimmedComments || 'Returned by Foundry CFT for correction.';
          form1Updated.cftFoundryFeasibility = 'Pending';
          form1Updated.foundryApprovalStatus = 'Pending';
          form1Updated.foundryCftMemberStatus = 'Pending';
          form1Updated.foundryCftMemberApprovals = [];
        } else {
          form1Updated.cftCommentsMachineShop =
            trimmedComments || 'Returned by Machine Shop CFT for correction.';
          form1Updated.cftMachineShopFeasibility = 'Pending';
          form1Updated.machineShopApprovalStatus = 'Pending';
          form1Updated.machineShopCftMemberStatus = 'Pending';
          form1Updated.machineShopCftMemberApprovals = [];
        }
      }
    }

    const workflow = baseWorkflow.map((w, idx) => {
      const key = STAGE_ORDER[idx];
      const synced = { ...w, key, label: STAGE_LABELS[key] || w.label };
      if (idx !== currentIdx) return synced;
      return {
        ...synced,
        status: decision === 'APPROVE' ? 'COMPLETED' : decision === 'REJECT' ? 'REJECTED' : 'RETURNED',
        updatedAt: now,
        updatedBy: actorName,
        comments: trimmedComments,
      };
    });

    if (decision === 'APPROVE') {
      if (currentIdx + 1 < STAGE_ORDER.length) {
        nextStage = STAGE_ORDER[currentIdx + 1];
        if (workflow[currentIdx + 1]) {
          workflow[currentIdx + 1].status = 'IN_PROGRESS';
        }
        nextStatus = currentIdx >= 3 ? 'In Implementation' : 'In Review';
      } else {
        nextStatus = 'Closed';
      }
    } else if (decision === 'REJECT') {
      nextStatus = 'Rejected';
    } else {
      nextStatus = 'Returned';
      if (existing.currentStage === 'PTR') {
        nextStage = 'PTR';
        if (workflow[currentIdx]) {
          workflow[currentIdx].status = 'IN_PROGRESS';
        }
      } else if (existing.currentStage === 'PPAP') {
        nextStage = 'PPAP';
        if (workflow[currentIdx]) {
          workflow[currentIdx].status = 'IN_PROGRESS';
        }
      }
    }

    const nextStagePhase =
      decision === 'RETURN'
        ? 'FILLING'
        : decision === 'APPROVE' && nextStatus !== 'Closed'
          ? doesStageRequireInitiatorInput(nextStage)
            ? 'FILLING'
            : 'AWAITING_APPROVAL'
          : 'AWAITING_APPROVAL';

    // Automatic Name & Date stamping across official forms
    const stamp = `${actorName} (${now})`;
    if (existing.currentStage === 'CHANGE_CHECKLIST' && decision === 'APPROVE' && existing.form5) {
      const signOffs = Array.isArray(existing.form5.signOffs) ? [...existing.form5.signOffs] : [];
      const openIdx = signOffs.findIndex((s) => !(s.name || '').trim());
      if (openIdx !== -1) signOffs[openIdx] = { name: actorName, title: actorRole, sign: now };
      form5Updated = { ...existing.form5, preparedOnDate: existing.form5.preparedOnDate || now, signOffs };
    } else if (existing.currentStage === 'FEASIBILITY' && existing.form2) {
      form2Updated = {
        ...existing.form2,
        conclusion: decision === 'APPROVE' ? 'FEASIBLE' : decision === 'REJECT' ? 'NOT FEASIBLE' : existing.form2.conclusion,
        acknowledgementStatus: decision === 'APPROVE' ? 'Acknowledged' : existing.form2.acknowledgementStatus,
        acknowledgementDate: decision === 'APPROVE' ? now : existing.form2.acknowledgementDate,
        comments: trimmedComments || existing.form2.comments,
        cftSignatures: stampCftMember(existing.form2.cftSignatures, actorName, now),
      };
    } else if (existing.currentStage === 'RISK_ANALYSIS' && decision === 'APPROVE' && existing.form3) {
      form3Updated = {
        ...existing.form3,
        conclusion: existing.form3.conclusion === 'Pending' ? 'Acceptable' : existing.form3.conclusion,
        cftSignatures: stampCftMember(existing.form3.cftSignatures, actorName, now),
      };
    } else if (existing.currentStage === 'TIMING_PLAN' && decision === 'APPROVE' && existing.form4) {
      form4Updated = {
        ...existing.form4,
        goForNextPhase: 'Yes',
        cftLeaderSign: stamp,
      };
    } else if (existing.currentStage === 'PTR' && decision === 'APPROVE' && existing.form6) {
      form6Updated = {
        ...existing.form6,
        cftComments: trimmedComments || existing.form6.cftComments,
        coreTeamApprovals: (existing.form6.coreTeamApprovals || []).map((row) => ({
          ...row,
          ptr1Status: row.ptr1Status === 'Pending' ? 'OK' : row.ptr1Status,
          ptr1Sign: row.ptr1Sign || stamp,
        })),
      };
    } else if (existing.currentStage === 'PPAP' && decision === 'APPROVE' && existing.form7) {
      const signOffs = Array.isArray(existing.form7.coreTeamSignOffs)
        ? [...existing.form7.coreTeamSignOffs]
        : [];
      const openIdx = signOffs.findIndex((s) => !(s.name || '').trim());
      if (openIdx !== -1) signOffs[openIdx] = { name: actorName, sign: actorName, date: now };
      form7Updated = {
        ...existing.form7,
        pswInternalApprovalDate: existing.form7.pswInternalApprovalDate || now,
        submissionStatus: 'Yes',
        productDispatchAuthBy: existing.form7.productDispatchAuthBy || stamp,
        coreTeamSignOffs: signOffs,
      };
    } else if (existing.currentStage === 'CLOSEOUT_SOPS' && decision === 'APPROVE') {
      if (existing.form5) {
        const signOffs = Array.isArray(existing.form5.signOffs) ? [...existing.form5.signOffs] : [];
        const openIdx = signOffs.findIndex((s) => !(s.name || '').trim());
        if (openIdx !== -1) signOffs[openIdx] = { name: actorName, title: actorRole, sign: now };
        form5Updated = { ...existing.form5, signOffs };
      }
      if (form1Updated) {
        form1Updated = { ...form1Updated, changeReflectionInSOP: true };
      }
    } else if (existing.currentStage === 'CLOSURE' && decision === 'APPROVE') {
      if (form1Updated) {
        form1Updated = {
          ...form1Updated,
          internalApprovalStatus: 'Approved',
          approvingAuthority: actorRole === 'PLANT_HEAD' ? 'Plant Head' : actorRole,
          approvingAuthoritySign: stamp,
          plantHeadApproval: 'Approved',
          plantHeadSign: stamp,
        };
      }
      if (existing.form4) {
        form4Updated = {
          ...existing.form4,
          plantHeadSign: stamp,
        };
      }
    }

    const dbWrites = [];
    if (
      form1Updated &&
      (existing.currentStage === 'PCRF' ||
        existing.currentStage === 'CLOSEOUT_SOPS' ||
        existing.currentStage === 'CLOSURE')
    ) {
      dbWrites.push(
        query(
          `UPDATE dbo.Form1_PCRF SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, formDataJson: JSON.stringify(form1Updated) },
        ),
      );
    }
    if (form2Updated) {
      dbWrites.push(
        query(
          `UPDATE dbo.Form2_Feasibility SET conclusion = @conclusion, formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, conclusion: form2Updated.conclusion || 'PENDING', formDataJson: JSON.stringify(form2Updated) },
        ),
      );
    }
    if (form3Updated) {
      dbWrites.push(
        query(
          `UPDATE dbo.Form3_RiskAnalysis SET conclusion = @conclusion, formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, conclusion: form3Updated.conclusion || 'Pending', formDataJson: JSON.stringify(form3Updated) },
        ),
      );
    }
    if (form4Updated) {
      dbWrites.push(
        query(
          `UPDATE dbo.Form4_TimingPlan SET goForNextPhase = @go, formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, go: form4Updated.goForNextPhase || 'Pending', formDataJson: JSON.stringify(form4Updated) },
        ),
      );
    }
    if (form5Updated) {
      dbWrites.push(
        query(
          `UPDATE dbo.Form5_ChangeChecklist SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, formDataJson: JSON.stringify(form5Updated) },
        ),
      );
    }
    if (form6Updated) {
      dbWrites.push(
        query(
          `UPDATE dbo.Form6_PTR SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, formDataJson: JSON.stringify(form6Updated) },
        ),
      );
    }
    if (form7Updated) {
      dbWrites.push(
        query(
          `UPDATE dbo.Form7_PPAP SET submissionStatus = @status, formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
          { id: existing.id, status: form7Updated.submissionStatus || 'Pending', formDataJson: JSON.stringify(form7Updated) },
        ),
      );
    }

    const history = [
      {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName,
        actorRole,
        action: actionLabel,
        stage: STAGE_LABELS[existing.currentStage] || existing.currentStage,
        comments: trimmedComments,
      },
      ...(existing.activityHistory || []),
    ];

    const nextCftMemberReview =
      decision === 'RETURN' || (decision === 'APPROVE' && nextStatus !== 'Closed')
        ? { status: 'Pending', comments: '', approvals: [], requiredCount: REQUIRED_CFT_MEMBER_APPROVALS }
        : existing.cftMemberReview || { status: 'Pending', comments: '', approvals: [], requiredCount: REQUIRED_CFT_MEMBER_APPROVALS };

    dbWrites.push(
      query(
        `UPDATE dbo.ChangeRequests
         SET currentStage = @nextStage,
             stagePhase = @nextStagePhase,
             overallStatus = @nextStatus,
             cftMemberReviewJson = @cftMemberReviewJson,
             workflowJson = @workflowJson,
             activityHistoryJson = @activityHistoryJson,
             updatedAt = SYSUTCDATETIME()
         WHERE id = @id`,
        {
          id: existing.id,
          nextStage,
          nextStagePhase,
          nextStatus,
          cftMemberReviewJson: JSON.stringify(nextCftMemberReview),
          workflowJson: JSON.stringify(workflow),
          activityHistoryJson: JSON.stringify(history),
        },
      ),
    );

    const returnedToInitiator =
      decision === 'APPROVE' && nextStatus !== 'Closed' && nextStagePhase === 'FILLING';
    const nextStageLabel = STAGE_LABELS[nextStage] || nextStage;

    dbWrites.push(
      createWorkflowNotification({
        type: returnedToInitiator
          ? 'New Task Assigned'
          : decision === 'APPROVE'
            ? 'Request Approved'
            : decision === 'REJECT'
              ? 'Request Rejected'
              : 'Returned for Correction',
        title: returnedToInitiator
          ? `Next Stage Ready: ${nextStageLabel}`
          : decision === 'APPROVE'
            ? 'Stage Approved'
            : decision === 'REJECT'
              ? 'Request Rejected'
              : 'Returned for Revision',
        message: returnedToInitiator
          ? `${actorName} approved the previous stage. Complete ${nextStageLabel} and submit for approval.`
          : `${actorName} (${actorRole}): ${trimmedComments || 'Decision recorded.'}`,
        pcrfId: existing.id,
        pcrfNo: existing.pcrfNo,
        targetRoles: ['EMPLOYEE', 'HOD', 'CFT', 'CFT_LEADER', 'PLANT_HEAD', 'ADMIN', 'COMPANY'],
      }),
      recordAuditLog({
        actorId: actorEmpId,
        actorName,
        actorRole,
        entityType: 'Workflow',
        entityId: existing.pcrfNo,
        action: `WORKFLOW_${decision}`,
        details: `${decision} at stage ${existing.currentStage}. ${trimmedComments}`,
      }),
    );

    await Promise.all(dbWrites);

    const updated = await fetchFullPCRF(existing.id);
    return res.json({ pcrf: updated });
  } catch (err) {
    console.error('workflowController.submitDecision error:', err);
    return res.status(500).json({ error: 'Unable to apply workflow decision.' });
  }
};

exports.getAnalyticsSummary = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ total: 0, byStage: [], byStatus: [] });
      }
      const [totalRes, stageRes, statusRes] = await Promise.all([
        query(`SELECT COUNT(*) AS total FROM dbo.ChangeRequests WHERE companyId = @companyId`, {
          companyId: req.user.companyId,
        }),
        query(
          `SELECT currentStage, stagePhase, COUNT(*) AS count FROM dbo.ChangeRequests WHERE companyId = @companyId GROUP BY currentStage, stagePhase`,
          { companyId: req.user.companyId },
        ),
        query(
          `SELECT overallStatus, COUNT(*) AS count FROM dbo.ChangeRequests WHERE companyId = @companyId GROUP BY overallStatus`,
          { companyId: req.user.companyId },
        ),
      ]);
      return res.json({
        total: totalRes.recordset[0]?.total || 0,
        byStage: stageRes.recordset,
        byStatus: statusRes.recordset,
      });
    }

    const [totalRes, stageRes, statusRes] = await Promise.all([
      query(`SELECT COUNT(*) AS total FROM dbo.ChangeRequests`),
      query(`SELECT currentStage, stagePhase, COUNT(*) AS count FROM dbo.ChangeRequests GROUP BY currentStage, stagePhase`),
      query(`SELECT overallStatus, COUNT(*) AS count FROM dbo.ChangeRequests GROUP BY overallStatus`),
    ]);

    return res.json({
      total: totalRes.recordset[0]?.total || 0,
      byStage: stageRes.recordset,
      byStatus: statusRes.recordset,
    });
  } catch (err) {
    console.error('workflowController.getAnalyticsSummary error:', err);
    return res.status(500).json({ error: 'Unable to load workflow analytics.' });
  }
};

exports.getNotifications = async (_req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.Notifications ORDER BY createdAt DESC`);
    const notifications = result.recordset.map((n) => ({
      ...n,
      read: Boolean(n.isRead),
      targetRoles: typeof n.targetRolesJson === 'string' ? JSON.parse(n.targetRolesJson) : [],
    }));
    return res.json({ notifications });
  } catch (err) {
    console.error('workflowController.getNotifications error:', err);
    return res.status(500).json({ error: 'Unable to load notifications.' });
  }
};

exports.getAuditLogs = async (_req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.AuditLogs ORDER BY timestamp DESC`);
    return res.json({ auditLogs: result.recordset });
  } catch (err) {
    console.error('workflowController.getAuditLogs error:', err);
    return res.status(500).json({ error: 'Unable to load audit logs.' });
  }
};
