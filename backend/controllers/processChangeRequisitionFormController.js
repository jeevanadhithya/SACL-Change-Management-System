const { query } = require('../config/db');
const {
  canUserEditStageForm,
  hydrateChangeRequest,
  syncDownstreamFromPCRF,
} = require('../utils/formSync');
const { recordAuditLog } = require('./auditLogController');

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
    if (req.user?.role === 'COMPANY') {
      return res.status(403).json({
        error: 'Company logins are view-only and cannot initiate change requests.',
      });
    }
    const body = req.body || {};
    let resolvedCompanyId = body.companyId || null;
    let resolvedCompanyName = body.companyName || null;
    let resolvedCustomer = body.customer || '';

    const validChangeTypes = ['Process', 'Product', 'Design'];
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
          : userChangeAccess === 'Design'
          ? ['Design']
          : ['Process', 'Product', 'Design'];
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

    const actorName = req.user?.name || body.createdBy || '';
    const actorEmpId = req.user?.employeeId || body.createdByEmployeeId || '';
    const actorRole = req.user?.role || 'EMPLOYEE';

    const incomingTitle = String(body.title || '').trim();
    const dupCheck = await query(
      `SELECT TOP 1 cr.id
       FROM dbo.ChangeRequests cr
       INNER JOIN dbo.Form1_PCRF f1 ON f1.pcrfId = cr.id
       WHERE UPPER(ISNULL(cr.createdByEmployeeId, N'')) = UPPER(@actorEmpId)
         AND cr.createdAt >= DATEADD(SECOND, -60, SYSUTCDATETIME())
         AND JSON_VALUE(f1.formDataJson, '$.partNo') = @partNo
         AND JSON_VALUE(f1.formDataJson, '$.reasonForChange') = @reasonForChange
         AND (@title = N'' OR cr.title = @title)
       ORDER BY cr.createdAt DESC`,
      {
        actorEmpId,
        partNo: String(body.partNo).trim(),
        reasonForChange: String(body.reasonForChange).trim(),
        title: incomingTitle,
      },
    );
    if (dupCheck.recordset[0]?.id) {
      const existing = await fetchFullPCRF(dupCheck.recordset[0].id);
      if (existing) {
        return res.status(200).json({ pcrf: existing });
      }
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
    const id = `pcrf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const pcrfNo = `${sanitizedCode}/${String(maxSeq + 1).padStart(3, '0')}/01`;
    const today = new Date().toISOString().slice(0, 10);
    const resolvedFacilityScope = body.facilityScope || 'Machine Shop';

    const defaultTargetFacility =
      resolvedFacilityScope === 'Foundry'
        ? 'F'
        : resolvedFacilityScope === 'Machine Shop'
        ? 'M'
        : 'F&M';

    const incomingRows = Array.isArray(body.particularsRows) && body.particularsRows.length > 0
      ? body.particularsRows
      : [
          {
            id: `part-${Date.now()}`,
            particulars: (body.particulars || '').trim() || 'Process Parameter Modification',
            customParticular: body.customParticular || '',
            currentStatus: body.currentStatus || '',
            changeRequired: body.changeRequired || body.reasonForChange,
            targetFacility: defaultTargetFacility,
          },
        ];

    const cleanedRows = incomingRows.map((row, idx) => ({
      id: row?.id || `part-${Date.now()}-${idx + 1}`,
      particulars: String(row?.particulars || '').trim() || 'Process Parameter Modification',
      customParticular: String(row?.customParticular || ''),
      currentStatus: String(row?.currentStatus || ''),
      changeRequired: String(row?.changeRequired || ''),
      targetFacility:
        row?.targetFacility === 'F' || row?.targetFacility === 'M' || row?.targetFacility === 'F&M'
          ? row.targetFacility
          : defaultTargetFacility,
    }));

    const firstParticularLabel =
      cleanedRows[0]?.particulars === 'Any Other' && cleanedRows[0]?.customParticular
        ? cleanedRows[0].customParticular
        : cleanedRows[0]?.particulars || 'Process Change';

    const form1 = {
      pcrfNo,
      requisitionBy: body.requisitionBy || actorName,
      requisitionerSign: `${actorName} (${body.date || today})`,
      department: body.department || req.user?.department || '',
      requisitionerHodSign: '',
      date: body.date || today,
      customer: resolvedCustomer,
      partName: body.partName,
      partNo: body.partNo,
      classifications: Array.isArray(body.classifications) && body.classifications.length > 0
        ? body.classifications
        : ['Method'],
      changeType: resolvedChangeType,
      facilityScope: resolvedFacilityScope,
      particularsRows: cleanedRows,
      reasonForChange: body.reasonForChange,
      reasonFacilityApplicable:
        body.reasonFacilityApplicable ||
        (resolvedFacilityScope === 'Foundry'
          ? 'Foundry'
          : resolvedFacilityScope === 'Machine Shop'
          ? 'Machine Shop'
          : 'Both'),
      cftCommentsFoundry: '',
      cftFoundryFeasibility: 'Pending',
      cftLeaderFoundrySign: '',
      cftLeaderFoundryDate: '',
      foundryApprovalStatus: 'Pending',
      foundryCftMemberStatus: 'Pending',
      cftCommentsMachineShop: '',
      cftMachineShopFeasibility: 'Pending',
      cftLeaderMachineShopSign: '',
      cftLeaderMachineShopDate: '',
      machineShopApprovalStatus: 'Pending',
      machineShopCftMemberStatus: 'Pending',
      internalApprovalStatus: 'Pending',
      internalApprovalOtherText: '',
      approvingAuthority: '',
      approvingAuthoritySign: '',
      plantHeadApproval: 'Pending',
      plantHeadSign: '',
      customerCommunicationDetail: String(body.customerCommunicationDetail || ''),
      changeReflectionInSOP: Boolean(body.changeReflectionInSOP),
      sopDocumentRef: String(body.sopDocumentRef || ''),
      forwardedTo:
        body.forwardedTo ||
        (resolvedFacilityScope === 'Foundry'
          ? 'Foundry CFT Members → Foundry CFT Leader'
          : resolvedFacilityScope === 'Machine Shop'
          ? 'Machine Shop CFT Members → Machine Shop CFT Leader'
          : 'Foundry & Machine Shop CFT Members → CFT Leaders'),
    };

    const resolvedRev = (body.currentRevision || 'Rev 01').trim();
    const shortRev = resolvedRev.replace(/^Rev\s*/i, '') || '01';
    const drawingAndPart = body.drawingNumber?.trim()
      ? `${body.partNo} / ${body.drawingNumber.trim()}`
      : body.partNo;

    const emptyWeeks = () => Array.from({ length: 24 }, () => false);
    const defaultCftSigs = [
      'Foundry',
      'Machine Shop',
      'Quality Assurance',
      'Engineering',
      'Maintenance',
      'Planning',
    ].map((department, idx) => ({
      slot: idx + 1,
      name: '',
      department,
      signed: false,
      date: '',
    }));

    const synced = syncDownstreamFromPCRF(form1, {
      form2: {
        slNo: pcrfNo,
        date: today,
        from: form1.department,
        to: 'CFT',
        requirements: [],
        additionalResourceRequirement: '',
        conclusion: 'PENDING',
        cftSignatures: defaultCftSigs,
        comments: '',
        forwardedTo: 'CFT Leader',
        acknowledgementStatus: 'Pending',
        acknowledgementDate: '',
      },
      form3: {
        date: today,
        riskRows: [],
        conclusion: 'Pending',
        overallRiskLevel: 'L',
        cftSignatures: defaultCftSigs,
      },
      form4: {
        projectName: `${resolvedCustomer} — ${body.partName}`,
        drawingPartNo: drawingAndPart,
        productName: body.partName,
        customer: resolvedCustomer,
        preparedDate: today,
        lastRevDate: today,
        revision: shortRev,
        productTypeFlags: resolvedChangeType === 'Product' ? ['A'] : ['B'],
        monthLabels: ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'],
        customerTimelineWeeks: emptyWeeks(),
        customerTimelineRemarks: '',
        internalTimelineWeeks: emptyWeeks(),
        internalTimelineRemarks: '',
        tier2TimelineWeeks: emptyWeeks(),
        tier2TimelineRemarks: '',
        activities: [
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
        ].map(([activity, applicability, isCritical], idx) => ({
          id: `tp-act-${idx + 1}`,
          apqpPhase: 'I Phase',
          activity,
          applicability,
          isCritical,
          plannedWeeks: emptyWeeks(),
          actualWeeks: emptyWeeks(),
          remarks: '',
        })),
        reviewMode: ['Initial Plan'],
        cftMembers: ['', '', '', '', '', ''],
        remarks: '',
        goForNextPhase: 'Pending',
        cftLeaderSign: '',
        plantHeadSign: '',
      },
      form5: {
        productCode: body.partNo,
        productDescription: body.partName,
        customerName: resolvedCustomer,
        customerPartNo: body.partNo,
        changeCategoryType:
          resolvedChangeType === 'Product'
            ? 'Prod. Change'
            : resolvedChangeType === 'Design'
            ? 'Desg. Change'
            : 'Proc. Change',
        items: [],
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
        preparedOnDate: today,
        signOffs: [
          { sign: '', name: '', title: '' },
          { sign: '', name: '', title: '' },
          { sign: '', name: '', title: '' },
        ],
      },
      form6: {
        date: today,
        from: actorName,
        department: form1.department,
        to: 'CFT',
        revNumber: resolvedRev,
        requestDate: today,
        requestSignature: '',
        ptr1: { required: 'Yes', productionRunDate: '', quantityProduced: '', meetsDrawingReq: 'Pending', sampleSubmissionReq: 'No', sampleSubmittedDate: '', sampleStatus: 'Pending', actionPlanComments: '' },
        ptr2: { required: 'No', productionRunDate: '', quantityProduced: '', meetsDrawingReq: 'Pending', sampleSubmissionReq: 'No', sampleSubmittedDate: '', sampleStatus: 'Pending', actionPlanComments: '' },
        ptr3: { required: 'No', productionRunDate: '', quantityProduced: '', meetsDrawingReq: 'Pending', sampleSubmissionReq: 'No', sampleSubmittedDate: '', sampleStatus: 'Pending', actionPlanComments: '' },
        coreTeamApprovals: ['Production', 'Quality', 'Tooling & Fixtures', 'Marketing', 'Maintenance'].map((department) => ({
          department,
          ptr1Status: 'Pending', ptr1Comment: '', ptr1Sign: '',
          ptr2Status: 'Pending', ptr2Comment: '', ptr2Sign: '',
          ptr3Status: 'Pending', ptr3Comment: '', ptr3Sign: '',
        })),
        cftComments: '',
        breakPointDate: '',
        invoiceDetails: '',
        identificationOnPartBoxTrolley: '',
      },
      form7: {
        date: today,
        from: actorName,
        department: form1.department,
        to: 'CFT',
        revNumber: resolvedRev,
        requestDate: today,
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
        deviationsToProcessFlow: 'No',
        processFlowDeviationNature: '',
        deviationsToControlPlan: 'No',
        controlPlanDeviationNature: '',
        pswInternalApprovalDate: '',
        submissionRequired: 'No',
        submissionStatus: 'Pending',
        productDispatchAuthBy: '',
        coreTeamSignOffs: [
          { sign: '', name: '', date: '' },
          { sign: '', name: '', date: '' },
          { sign: '', name: '', date: '' },
        ],
      },
    });

    await query(
      `INSERT INTO dbo.ChangeRequests
        (id, pcrfNo, companyId, companyName, title, priority, createdBy, createdByEmployeeId, dueDate, currentStage, stagePhase, cftMemberReviewJson, overallStatus, workflowJson, documentsJson, activityHistoryJson)
       VALUES
        (@id, @pcrfNo, @companyId, @companyName, @title, @priority, @createdBy, @createdByEmployeeId, @dueDate, N'PCRF', N'AWAITING_APPROVAL', @cftMemberReviewJson, N'In Review', @workflowJson, @documentsJson, @activityHistoryJson)`,
      {
        id,
        pcrfNo,
        companyId: resolvedCompanyId,
        companyName: resolvedCompanyName,
        title: body.title || `${body.partName} — ${firstParticularLabel}`,
        priority: body.priority || 'Normal',
        createdBy: actorName,
        createdByEmployeeId: actorEmpId,
        dueDate: body.dueDate || today,
        cftMemberReviewJson: JSON.stringify({
          status: 'Pending',
          comments: '',
          approvals: [],
          requiredCount: 0,
        }),
        workflowJson: JSON.stringify([
          { key: 'PCRF', label: 'Change Initiation', formCode: 'QF/07/MRO-15', status: 'IN_PROGRESS' },
          { key: 'FEASIBILITY', label: 'Feasibility Report', formCode: 'QF/07/MRO-02', status: 'PENDING' },
          { key: 'RISK_ANALYSIS', label: 'Risk Analysis', formCode: 'QF/07/MKT-14', status: 'PENDING' },
          { key: 'CHANGE_CHECKLIST', label: 'Change Tracking', formCode: 'QF/07/MRO-03', status: 'PENDING' },
          { key: 'TIMING_PLAN', label: 'Timing Plan', formCode: 'QF/07/MKT-08', status: 'PENDING' },
          { key: 'PTR', label: 'PTR Initiation', formCode: 'QF/07/MRO-16', status: 'PENDING' },
          { key: 'PPAP', label: 'PPAP Initiation', formCode: 'QF/07/MRO-05', status: 'PENDING' },
          { key: 'CLOSEOUT_SOPS', label: 'Update SOPs & Controls', formCode: 'QF/07/MRO-03', status: 'PENDING' },
          { key: 'CLOSURE', label: 'Plant Head Approval', formCode: 'QF/07/MRO-15', status: 'PENDING' },
        ]),
        documentsJson: JSON.stringify([]),
        activityHistoryJson: JSON.stringify([
          {
            id: `hist-${Date.now()}`,
            timestamp: new Date().toISOString(),
            actorName,
            actorRole,
            action: `Raised Change Request ${pcrfNo} — routed to ${form1.forwardedTo}`,
            stage: 'Change Initiation',
            comments: body.reasonForChange,
          },
        ]),
      },
    );

    const requestTitle = body.title || `${body.partName} — ${firstParticularLabel}`;

    await Promise.all([
      query(`INSERT INTO dbo.Form1_PCRF (pcrfId, pcrfNo, formDataJson) VALUES (@id, @pcrfNo, @json)`, {
        id,
        pcrfNo,
        json: JSON.stringify(form1),
      }),
      query(`INSERT INTO dbo.Form2_Feasibility (pcrfId, conclusion, formDataJson) VALUES (@id, N'PENDING', @json)`, {
        id,
        json: JSON.stringify(synced.form2),
      }),
      query(`INSERT INTO dbo.Form3_RiskAnalysis (pcrfId, overallRiskLevel, conclusion, formDataJson) VALUES (@id, N'L', N'Pending', @json)`, {
        id,
        json: JSON.stringify(synced.form3),
      }),
      query(`INSERT INTO dbo.Form4_TimingPlan (pcrfId, goForNextPhase, formDataJson) VALUES (@id, N'Pending', @json)`, {
        id,
        json: JSON.stringify(synced.form4),
      }),
      query(`INSERT INTO dbo.Form5_ChangeChecklist (pcrfId, formDataJson) VALUES (@id, @json)`, {
        id,
        json: JSON.stringify(synced.form5),
      }),
      query(`INSERT INTO dbo.Form6_PTR (pcrfId, ptr1Status, ptr2Status, ptr3Status, formDataJson) VALUES (@id, N'Pending', N'Pending', N'Pending', @json)`, {
        id,
        json: JSON.stringify(synced.form6),
      }),
      query(`INSERT INTO dbo.Form7_PPAP (pcrfId, submissionStatus, formDataJson) VALUES (@id, N'Pending', @json)`, {
        id,
        json: JSON.stringify(synced.form7),
      }),
      query(
        `INSERT INTO dbo.Notifications (id, type, title, message, pcrfId, pcrfNo, targetRolesJson, isRead)
         VALUES (@notifId, N'Approval Required', N'Form 1 Needs CFT Approval', @message, @pcrfId, @pcrfNo, @targetRolesJson, 0)`,
        {
          notifId: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          message: `${requestTitle} (${String(resolvedCustomer || '').replace(/\.+$/, '').trim()}) · By ${actorName}`,
          pcrfId: id,
          pcrfNo,
          targetRolesJson: JSON.stringify(['CFT_LEADER', 'HOD', 'HOF', 'COF', 'ADMIN']),
        },
      ),
      query(
        `INSERT INTO dbo.Notifications (id, type, title, message, pcrfId, pcrfNo, targetRolesJson, isRead)
         VALUES (@notifId, N'New Change Request', @title, @message, @pcrfId, @pcrfNo, @targetRolesJson, 0)`,
        {
          notifId: `notif-${Date.now() + 1}-${Math.floor(Math.random() * 1000)}`,
          title: 'New Change Request Raised',
          message: `${requestTitle} (${String(resolvedCustomer || '').replace(/\.+$/, '').trim()}) · Waiting for CFT Leader`,
          pcrfId: id,
          pcrfNo,
          targetRolesJson: JSON.stringify(['CFT']),
        },
      ),
      recordAuditLog({
        actorId: actorEmpId,
        actorName,
        actorRole,
        entityType: 'PCRF',
        entityId: pcrfNo,
        action: 'CREATED_PCRF',
        details: `Created interconnected Change Request ${pcrfNo} for ${body.partName}.`,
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
    if (!data) {
      return res.status(400).json({ error: 'Process Change Requisition Form payload is required.' });
    }
    const existing = await fetchFullPCRF(id);
    if (!existing) {
      return res.status(404).json({ error: 'Change request not found.' });
    }
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'You are only permitted to update your own company records.' });
    }
    if (!canUserEditStageForm(req.user, existing, 'form1')) {
      return res.status(403).json({
        error:
          req.user?.role === 'EMPLOYEE'
            ? 'This form is currently locked while awaiting approval or belongs to another stage.'
            : 'You do not have permission to edit this form in its current stage.',
      });
    }

    const synced = syncDownstreamFromPCRF(data, existing);

    await Promise.all([
      query(
        `UPDATE dbo.Form1_PCRF SET formDataJson = @json, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`,
        { id: existing.id, json: JSON.stringify(data) },
      ),
      query(`UPDATE dbo.Form2_Feasibility SET formDataJson = @json, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`, {
        id: existing.id,
        json: JSON.stringify(synced.form2),
      }),
      query(`UPDATE dbo.Form3_RiskAnalysis SET formDataJson = @json, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`, {
        id: existing.id,
        json: JSON.stringify(synced.form3),
      }),
      query(`UPDATE dbo.Form4_TimingPlan SET formDataJson = @json, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`, {
        id: existing.id,
        json: JSON.stringify(synced.form4),
      }),
      query(`UPDATE dbo.Form5_ChangeChecklist SET formDataJson = @json, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`, {
        id: existing.id,
        json: JSON.stringify(synced.form5),
      }),
      query(`UPDATE dbo.Form6_PTR SET formDataJson = @json, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`, {
        id: existing.id,
        json: JSON.stringify(synced.form6),
      }),
      query(`UPDATE dbo.Form7_PPAP SET formDataJson = @json, updatedAt = SYSUTCDATETIME() WHERE pcrfId = @id`, {
        id: existing.id,
        json: JSON.stringify(synced.form7),
      }),
      query(`UPDATE dbo.ChangeRequests SET updatedAt = SYSUTCDATETIME() WHERE id = @id`, { id: existing.id }),
    ]);

    const updated = await fetchFullPCRF(existing.id);
    return res.json({ pcrf: updated });
  } catch (err) {
    console.error('processChangeRequisitionFormController.saveProcessChangeRequisitionForm error:', err);
    return res.status(500).json({ error: 'Unable to save Process Change Requisition Form (QF/07/MRO-15).' });
  }
};

exports.fetchFullPCRF = fetchFullPCRF;
