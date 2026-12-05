const { query } = require('../config/db');
const { hydrateChangeRequest, syncDownstreamFromPCRF } = require('../utils/formSync');

async function fetchFullPCRF(pcrfId) {
  const baseRes = await query(
    `SELECT * FROM dbo.ChangeRequests WHERE id = @id OR pcrfNo = @id`,
    { id: pcrfId },
  );
  const row = baseRes.recordset[0];
  if (!row) return null;

  const [f1, f2, f3, f4, f5, f6, f7] = await Promise.all([
    query(`SELECT formDataJson FROM dbo.Form1_PCRF WHERE pcrfId = @id`, { id: row.id }),
    query(`SELECT formDataJson FROM dbo.Form2_Feasibility WHERE pcrfId = @id`, { id: row.id }),
    query(`SELECT formDataJson FROM dbo.Form3_RiskAnalysis WHERE pcrfId = @id`, { id: row.id }),
    query(`SELECT formDataJson FROM dbo.Form4_TimingPlan WHERE pcrfId = @id`, { id: row.id }),
    query(`SELECT formDataJson FROM dbo.Form5_ChangeChecklist WHERE pcrfId = @id`, { id: row.id }),
    query(`SELECT formDataJson FROM dbo.Form6_PTR WHERE pcrfId = @id`, { id: row.id }),
    query(`SELECT formDataJson FROM dbo.Form7_PPAP WHERE pcrfId = @id`, { id: row.id }),
  ]);

  const parse = (res) => (res.recordset[0] ? JSON.parse(res.recordset[0].formDataJson) : {});
  return hydrateChangeRequest(row, {
    form1: parse(f1),
    form2: parse(f2),
    form3: parse(f3),
    form4: parse(f4),
    form5: parse(f5),
    form6: parse(f6),
    form7: parse(f7),
  });
}

exports.listPCRFs = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ pcrfs: [] });
      }
      const baseRows = await query(
        `SELECT * FROM dbo.ChangeRequests
         WHERE companyId = @companyId
         ORDER BY createdAt DESC`,
        { companyId: req.user.companyId },
      );
      const pcrfs = await Promise.all(baseRows.recordset.map((r) => fetchFullPCRF(r.id)));
      return res.json({ pcrfs: pcrfs.filter(Boolean) });
    }
    const baseRows = await query(`SELECT * FROM dbo.ChangeRequests ORDER BY createdAt DESC`);
    const pcrfs = await Promise.all(baseRows.recordset.map((r) => fetchFullPCRF(r.id)));
    return res.json({ pcrfs: pcrfs.filter(Boolean) });
  } catch (err) {
    console.error('processChangeRequisitionFormController.listPCRFs error:', err);
    return res.status(500).json({ error: 'Unable to fetch change requests.' });
  }
};

exports.getPCRFById = async (req, res) => {
  try {
    const pcrf = await fetchFullPCRF(req.params.id);
    if (!pcrf) {
      return res.status(404).json({ error: 'Change request not found.' });
    }
    if (req.user?.role === 'COMPANY' && pcrf.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'You are only permitted to access your own company records.' });
    }
    return res.json({ pcrf });
  } catch (err) {
    console.error('processChangeRequisitionFormController.getPCRFById error:', err);
    return res.status(500).json({ error: 'Unable to fetch change request.' });
  }
};

exports.createPCRF = async (req, res) => {
  try {
    const body = req.body || {};
    const isCompanyCaller = req.user?.role === 'COMPANY';
    let resolvedCompanyId = isCompanyCaller ? req.user.companyId || null : body.companyId || null;
    let resolvedCompanyName = isCompanyCaller ? req.user.companyName || null : body.companyName || null;
    let resolvedCustomer = body.customer || '';

    if (isCompanyCaller && resolvedCompanyId) {
      const compRes = await query(`SELECT TOP 1 name, unitName FROM dbo.Companies WHERE id = @id`, {
        id: resolvedCompanyId,
      });
      if (compRes.recordset[0]) {
        resolvedCustomer = compRes.recordset[0].name;
        resolvedCompanyName = `${compRes.recordset[0].name} (${compRes.recordset[0].unitName})`;
      }
    }

    const validChangeTypes = ['Process', 'Product', 'Process & Product'];
    const resolvedChangeType = validChangeTypes.includes(body.changeType)
      ? body.changeType
      : 'Process';

    if (req.user?.role !== 'ADMIN') {
      const userAccessRes = await query(`SELECT TOP 1 changeAccess FROM dbo.Users WHERE id = @id`, {
        id: req.user.id,
      });
      const userChangeAccess =
        userAccessRes.recordset[0]?.changeAccess || req.user?.changeAccess || 'Both';
      const allowedTypes =
        userChangeAccess === 'Process'
          ? ['Process']
          : userChangeAccess === 'Product'
          ? ['Product']
          : ['Process', 'Product', 'Process & Product'];
      if (!allowedTypes.includes(resolvedChangeType)) {
        return res.status(403).json({
          error: `Your account is only authorized to initiate ${userChangeAccess} Change requisitions.`,
        });
      }
    }

    if (!resolvedCustomer || !body.partName || !body.partNo || !body.reasonForChange) {
      return res
        .status(400)
        .json({ error: 'Customer, Part Name, Part No, and Reason are required.' });
    }

    const sanitizedCode =
      String(body.partNo || '')
        .trim()
        .toUpperCase()
        .replace(/\s+/g, '-')
        .replace(/[^A-Z0-9._-]/g, '') || 'SACL';
    const prefix = `${sanitizedCode}/`;
    const existingRes = await query(
      `SELECT pcrfNo FROM dbo.ChangeRequests WHERE pcrfNo LIKE @prefix`,
      { prefix: `${prefix}%` },
    );
    let maxSeq = 0;
    for (const row of existingRes.recordset || []) {
      const upper = String(row.pcrfNo || '').trim().toUpperCase();
      if (!upper.startsWith(prefix)) continue;
      const seqNum = Number.parseInt(upper.slice(prefix.length).split('/')[0], 10);
      if (!Number.isNaN(seqNum) && seqNum > maxSeq) maxSeq = seqNum;
    }
    const id = `pcrf-${Date.now()}`;
    const pcrfNo = `${sanitizedCode}/${String(maxSeq + 1).padStart(3, '0')}/01`;
    const today = new Date().toISOString().slice(0, 10);
    const actorName = req.user?.name || body.createdBy || '';
    const actorEmpId = req.user?.employeeId || body.createdByEmployeeId || '';
    const actorRole = req.user?.role || 'EMPLOYEE';
    const resolvedFacilityScope = body.facilityScope || 'Machine Shop';

    const form1 = {
      pcrfNo,
      requisitionBy: actorName,
      requisitionerSign: `${actorName} (${today})`,
      department: body.department || req.user?.department || '',
      requisitionerHodSign: '',
      date: today,
      customer: resolvedCustomer,
      partName: body.partName,
      partNo: body.partNo,
      classifications: body.classifications?.length ? body.classifications : ['Method'],
      changeType: resolvedChangeType,
      facilityScope: resolvedFacilityScope,
      particularsRows: [
        {
          id: `part-${Date.now()}`,
          particulars: (body.particulars || '').trim() || 'Process Parameter Modification',
          currentStatus: body.currentStatus || 'Baseline process state',
          changeRequired: body.changeRequired || body.reasonForChange,
          targetFacility:
            resolvedFacilityScope === 'Foundry'
              ? 'F'
              : resolvedFacilityScope === 'Machine Shop'
              ? 'M'
              : 'F&M',
        },
      ],
      reasonForChange: body.reasonForChange,
      reasonFacilityApplicable:
        resolvedFacilityScope === 'Foundry'
          ? 'Foundry'
          : resolvedFacilityScope === 'Machine Shop'
          ? 'Machine Shop'
          : 'Both',
      cftCommentsFoundry: '',
      cftFoundryFeasibility: 'Pending',
      cftLeaderFoundrySign: '',
      cftLeaderFoundryDate: '',
      foundryApprovalStatus: 'Pending',
      cftCommentsMachineShop: '',
      cftMachineShopFeasibility: 'Pending',
      cftLeaderMachineShopSign: '',
      cftLeaderMachineShopDate: '',
      machineShopApprovalStatus: 'Pending',
      internalApprovalStatus: 'Pending',
      internalApprovalOtherText: '',
      approvingAuthority: '',
      approvingAuthoritySign: '',
      plantHeadApproval: 'Pending',
      plantHeadSign: '',
      customerCommunicationDetail: '',
      changeReflectionInSOP: false,
      sopDocumentRef: '',
      forwardedTo:
        resolvedFacilityScope === 'Foundry'
          ? 'Foundry CFT / HOF'
          : resolvedFacilityScope === 'Machine Shop'
          ? 'Machine Shop CFT / HOD'
          : 'Foundry & Machine Shop CFT',
    };

    const resolvedRev = (body.currentRevision || 'Rev 01').trim();
    const shortRev = resolvedRev.replace(/^Rev\s*/i, '') || '01';
    const drawingAndPart = body.drawingNumber?.trim()
      ? `${body.partNo} / ${body.drawingNumber.trim()}`
      : body.partNo;

    const synced = syncDownstreamFromPCRF(form1, {
      form2: { slNo: pcrfNo, date: today, to: 'CFT', requirements: [], conclusion: 'PENDING', cftSignatures: [] },
      form3: { date: today, riskRows: [], conclusion: 'Pending', overallRiskLevel: 'L', cftSignatures: [] },
      form4: {
        projectName: `${resolvedCustomer} — ${body.partName}`,
        drawingPartNo: drawingAndPart,
        revision: shortRev,
        preparedDate: today,
        goForNextPhase: 'Pending',
        activities: [],
      },
      form5: { items: [], informedTo: {} },
      form6: { revNumber: resolvedRev, ptr1: { sampleStatus: 'Pending' }, ptr2: { sampleStatus: 'Pending' }, ptr3: { sampleStatus: 'Pending' } },
      form7: { revNumber: resolvedRev, submissionStatus: 'Pending' },
    });

    await query(
      `INSERT INTO dbo.ChangeRequests
        (id, pcrfNo, companyId, companyName, title, priority, createdBy, createdByEmployeeId, dueDate, currentStage, overallStatus, workflowJson, documentsJson, activityHistoryJson)
       VALUES
        (@id, @pcrfNo, @companyId, @companyName, @title, @priority, @createdBy, @createdByEmployeeId, @dueDate, 'PCRF', 'In Review', @workflowJson, @documentsJson, @activityHistoryJson)`,
      {
        id,
        pcrfNo,
        companyId: resolvedCompanyId,
        companyName: resolvedCompanyName,
        title: body.title || `${body.partName} — ${body.particulars || 'Process Change'}`,
        priority: body.priority || 'Normal',
        createdBy: actorName,
        createdByEmployeeId: actorEmpId,
        dueDate: body.dueDate || today,
        workflowJson: JSON.stringify([
          { key: 'PCRF', label: '01 Change Initiation', status: 'IN_PROGRESS' },
          { key: 'CHANGE_CHECKLIST', label: '02 Change Tracking', status: 'PENDING' },
          { key: 'FEASIBILITY', label: '03 Feasibility Report', status: 'PENDING' },
          { key: 'RISK_ANALYSIS', label: '04 Risk Analysis', status: 'PENDING' },
          { key: 'INTERNAL_APPROVAL', label: 'Unit Head Internal Approval', status: 'PENDING' },
          { key: 'TIMING_PLAN', label: '05 Timing Plan', status: 'PENDING' },
          { key: 'PTR', label: '06 PTR Initiation', status: 'PENDING' },
          { key: 'PPAP', label: '07 PPAP Initiation', status: 'PENDING' },
          { key: 'CLOSEOUT_SOPS', label: 'Close-Out: Update SOPs & Controls', status: 'PENDING' },
          { key: 'CLOSURE', label: 'Close-Out: Close & Record Impact', status: 'PENDING' },
        ]),
        documentsJson: JSON.stringify([]),
        activityHistoryJson: JSON.stringify([
          {
            id: `hist-${Date.now()}`,
            timestamp: new Date().toISOString(),
            actorName,
            actorRole,
            action: `Raised Change Request ${pcrfNo}`,
            stage: 'Process Change Requisition',
            comments: body.reasonForChange,
          },
        ]),
      },
    );

    await Promise.all([
      query(`INSERT INTO dbo.Form1_PCRF (pcrfId, pcrfNo, formDataJson) VALUES (@id, @pcrfNo, @json)`, {
        id,
        pcrfNo,
        json: JSON.stringify(form1),
      }),
      query(`INSERT INTO dbo.Form2_Feasibility (pcrfId, conclusion, formDataJson) VALUES (@id, 'PENDING', @json)`, {
        id,
        json: JSON.stringify(synced.form2),
      }),
      query(`INSERT INTO dbo.Form3_RiskAnalysis (pcrfId, overallRiskLevel, conclusion, formDataJson) VALUES (@id, 'L', 'Pending', @json)`, {
        id,
        json: JSON.stringify(synced.form3),
      }),
      query(`INSERT INTO dbo.Form4_TimingPlan (pcrfId, goForNextPhase, formDataJson) VALUES (@id, 'Pending', @json)`, {
        id,
        json: JSON.stringify(synced.form4),
      }),
      query(`INSERT INTO dbo.Form5_ChangeChecklist (pcrfId, formDataJson) VALUES (@id, @json)`, {
        id,
        json: JSON.stringify(synced.form5),
      }),
      query(`INSERT INTO dbo.Form6_PTR (pcrfId, ptr1Status, ptr2Status, ptr3Status, formDataJson) VALUES (@id, 'Pending', 'Pending', 'Pending', @json)`, {
        id,
        json: JSON.stringify(synced.form6),
      }),
      query(`INSERT INTO dbo.Form7_PPAP (pcrfId, submissionStatus, formDataJson) VALUES (@id, 'Pending', @json)`, {
        id,
        json: JSON.stringify(synced.form7),
      }),
    ]);

    const created = await fetchFullPCRF(id);
    return res.status(201).json({ pcrf: created });
  } catch (err) {
    console.error('processChangeRequisitionFormController.createPCRF error:', err);
    return res.status(500).json({ error: 'Unable to create change request.' });
  }
};

exports.saveProcessChangeRequisitionForm = async (req, res) => {
  try {
    const { id } = req.params;
    const { data } = req.body || {};
    const existing = await fetchFullPCRF(id);
    if (!existing) {
      return res.status(404).json({ error: 'Change request not found.' });
    }
    if (req.user?.role === 'EMPLOYEE') {
      return res.status(403).json({
        error: 'Employees can initiate change requisitions and track status, but cannot modify review forms after initiation.',
      });
    }
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'You are only permitted to update your own company records.' });
    }

    const synced = syncDownstreamFromPCRF(data, existing);

    await Promise.all([
      query(
        `UPDATE dbo.Form1_PCRF SET formDataJson = @json, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
        { id, json: JSON.stringify(data) },
      ),
      query(`UPDATE dbo.Form2_Feasibility SET formDataJson = @json WHERE pcrfId = @id`, {
        id,
        json: JSON.stringify(synced.form2),
      }),
      query(`UPDATE dbo.Form3_RiskAnalysis SET formDataJson = @json WHERE pcrfId = @id`, {
        id,
        json: JSON.stringify(synced.form3),
      }),
      query(`UPDATE dbo.Form4_TimingPlan SET formDataJson = @json WHERE pcrfId = @id`, {
        id,
        json: JSON.stringify(synced.form4),
      }),
      query(`UPDATE dbo.Form5_ChangeChecklist SET formDataJson = @json WHERE pcrfId = @id`, {
        id,
        json: JSON.stringify(synced.form5),
      }),
      query(`UPDATE dbo.Form6_PTR SET formDataJson = @json WHERE pcrfId = @id`, {
        id,
        json: JSON.stringify(synced.form6),
      }),
      query(`UPDATE dbo.Form7_PPAP SET formDataJson = @json WHERE pcrfId = @id`, {
        id,
        json: JSON.stringify(synced.form7),
      }),
      query(`UPDATE dbo.ChangeRequests SET updatedAt = SYSUTCDATETIME() WHERE id = @id`, { id }),
    ]);

    const updated = await fetchFullPCRF(id);
    return res.json({ pcrf: updated });
  } catch (err) {
    console.error('processChangeRequisitionFormController.saveProcessChangeRequisitionForm error:', err);
    return res.status(500).json({ error: 'Unable to save Process Change Requisition Form (QF/07/MRO-15).' });
  }
};

exports.fetchFullPCRF = fetchFullPCRF;
