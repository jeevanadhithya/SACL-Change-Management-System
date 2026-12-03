const { query } = require('../config/db');
const { fetchFullPCRF } = require('./processChangeRequisitionFormController');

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
  PCRF: '01 Change Initiation',
  CHANGE_CHECKLIST: '02 Change Tracking',
  FEASIBILITY: '03 Feasibility Report',
  RISK_ANALYSIS: '04 Risk Analysis',
  INTERNAL_APPROVAL: 'Unit Head Internal Approval',
  TIMING_PLAN: '05 Timing Plan',
  PTR: '06 PTR Initiation',
  PPAP: '07 PPAP Initiation',
  CLOSEOUT_SOPS: 'Close-Out: Update SOPs & Controls',
  CLOSURE: 'Close-Out: Close & Record Impact',
};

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
        query(`SELECT * FROM dbo.Parts WHERE companyId = @companyId ORDER BY partNumber ASC`, {
          companyId: req.user.companyId,
        }),
      ]);
      return res.json({
        companies: companies.recordset,
        departments: [],
        customers: [],
        parts: parts.recordset,
      });
    }

    const [companies, departments, customers, parts] = await Promise.all([
      query(`SELECT * FROM dbo.Companies WHERE active = 1 ORDER BY name ASC`),
      query(`SELECT * FROM dbo.Departments ORDER BY name ASC`),
      query(`SELECT * FROM dbo.Customers ORDER BY name ASC`),
      query(`SELECT * FROM dbo.Parts ORDER BY partNumber ASC`),
    ]);

    return res.json({
      companies: companies.recordset,
      departments: departments.recordset,
      customers: customers.recordset,
      parts: parts.recordset,
    });
  } catch (err) {
    console.error('workflowController.getMasterData error:', err);
    return res.status(500).json({ error: 'Unable to load master data.' });
  }
};

const STAGE_APPROVER_ROLES = {
  PCRF: ['HOD', 'HOF', 'COF', 'ADMIN'],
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

exports.submitDecision = async (req, res) => {
  try {
    const { id } = req.params;
    const { decision, comments } = req.body || {};
    const actorName = req.user?.name || 'Approver';
    const actorRole = req.user?.role || 'EMPLOYEE';

    const existing = await fetchFullPCRF(id);
    if (!existing) {
      return res.status(404).json({ error: 'Change request not found.' });
    }

    const allowedForStage = STAGE_APPROVER_ROLES[existing.currentStage] || ['ADMIN'];
    if (!allowedForStage.includes(actorRole)) {
      return res.status(403).json({
        error: `Role ${actorRole} is not authorized to approve or reject stage ${existing.currentStage}.`,
      });
    }

    const now = new Date().toISOString().slice(0, 10);
    const currentIdx = STAGE_ORDER.indexOf(existing.currentStage);
    let nextStage = existing.currentStage;
    let nextStatus = existing.overallStatus;

    const baseWorkflow =
      Array.isArray(existing.workflow) && existing.workflow.length === STAGE_ORDER.length
        ? existing.workflow
        : STAGE_ORDER.map((key) => {
            const match = (existing.workflow || []).find((w) => w.key === key);
            return (
              match || {
                key,
                label: STAGE_LABELS[key] || key,
                status: key === existing.currentStage ? 'IN_PROGRESS' : 'PENDING',
              }
            );
          });

    const workflow = baseWorkflow.map((w, idx) => {
      const key = STAGE_ORDER[idx];
      const synced = { ...w, key, label: STAGE_LABELS[key] || w.label };
      if (idx !== currentIdx) return synced;
      return {
        ...synced,
        status: decision === 'APPROVE' ? 'COMPLETED' : decision === 'REJECT' ? 'REJECTED' : 'RETURNED',
        updatedAt: now,
        updatedBy: actorName,
        comments: comments || '',
      };
    });

    if (decision === 'APPROVE') {
      if (currentIdx + 1 < STAGE_ORDER.length) {
        nextStage = STAGE_ORDER[currentIdx + 1];
        if (workflow[currentIdx + 1]) {
          workflow[currentIdx + 1].status = 'IN_PROGRESS';
        }
        nextStatus = currentIdx >= 4 ? 'In Implementation' : 'In Review';
      } else {
        nextStatus = 'Closed';
      }
    } else if (decision === 'REJECT') {
      nextStatus = 'Rejected';
    } else {
      nextStatus = 'Returned';
      if (existing.currentStage === 'PTR') {
        nextStage = 'TIMING_PLAN';
        const timingIdx = STAGE_ORDER.indexOf('TIMING_PLAN');
        if (timingIdx !== -1 && workflow[timingIdx]) {
          workflow[timingIdx].status = 'IN_PROGRESS';
        }
      } else if (existing.currentStage === 'PPAP') {
        nextStage = 'PPAP';
        if (workflow[currentIdx]) {
          workflow[currentIdx].status = 'IN_PROGRESS';
        }
      } else if (existing.currentStage === 'INTERNAL_APPROVAL') {
        nextStage = 'PCRF';
        const pcrfIdx = STAGE_ORDER.indexOf('PCRF');
        if (pcrfIdx !== -1 && workflow[pcrfIdx]) {
          workflow[pcrfIdx].status = 'IN_PROGRESS';
        }
      }
    }

    if (existing.currentStage === 'INTERNAL_APPROVAL' && existing.form1) {
      const nextForm1 = {
        ...existing.form1,
        internalApprovalStatus:
          decision === 'APPROVE' ? 'Approved' : decision === 'REJECT' ? 'Rejected' : 'Pending',
        plantHeadApproval:
          decision === 'APPROVE' ? 'Approved' : decision === 'REJECT' ? 'Rejected' : 'Pending',
        plantHeadSign: `${actorName} (${now})`,
      };
      await query(
        `UPDATE dbo.Form1_PCRF SET formDataJson = @formDataJson, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
        { id, formDataJson: JSON.stringify(nextForm1) },
      );
    }

    const history = [
      {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName: actorName || 'Approver',
        actorRole: actorRole || 'HOD',
        action: `${decision} at ${STAGE_LABELS[existing.currentStage] || existing.currentStage}`,
        stage: STAGE_LABELS[existing.currentStage] || existing.currentStage,
        comments: comments || '',
      },
      ...(existing.activityHistory || []),
    ];

    await query(
      `UPDATE dbo.ChangeRequests
       SET currentStage = @nextStage,
           overallStatus = @nextStatus,
           workflowJson = @workflowJson,
           activityHistoryJson = @activityHistoryJson,
           updatedAt = SYSUTCDATETIME()
       WHERE id = @id`,
      {
        id,
        nextStage,
        nextStatus,
        workflowJson: JSON.stringify(workflow),
        activityHistoryJson: JSON.stringify(history),
      },
    );

    const updated = await fetchFullPCRF(id);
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
          `SELECT currentStage, COUNT(*) AS count FROM dbo.ChangeRequests WHERE companyId = @companyId GROUP BY currentStage`,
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
      query(`SELECT currentStage, COUNT(*) AS count FROM dbo.ChangeRequests GROUP BY currentStage`),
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
    return res.json({ notifications: result.recordset });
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
