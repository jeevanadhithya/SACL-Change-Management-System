const { query } = require('../config/db');

exports.getCustomers = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ customers: [] });
      }
      const scoped = await query(
        `SELECT * FROM dbo.Customers WHERE companyId = @companyId ORDER BY name ASC`,
        { companyId: req.user.companyId },
      );
      return res.json({ customers: scoped.recordset });
    }
    const result = await query(`SELECT * FROM dbo.Customers ORDER BY name ASC`);
    return res.json({ customers: result.recordset });
  } catch (err) {
    console.error('customerPartController.getCustomers error:', err);
    return res.status(500).json({ error: 'Unable to load customers.' });
  }
};

exports.createCustomer = async (req, res) => {
  try {
    const { companyId, code, name, location, contactPerson } = req.body || {};
    if (!code || !name) {
      return res.status(400).json({ error: 'Customer Code and Name are required.' });
    }

    const id = `cust-${Date.now()}`;
    const resolvedCompanyId = companyId ? String(companyId).trim() : null;
    await query(
      `INSERT INTO dbo.Customers (id, companyId, code, name, location, contactPerson)
       VALUES (@id, @companyId, @code, @name, @location, @contactPerson)`,
      {
        id,
        companyId: resolvedCompanyId,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        location: location || '',
        contactPerson: contactPerson || '',
      },
    );

    return res.status(201).json({
      customer: {
        id,
        companyId: resolvedCompanyId,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        location: location || '',
        contactPerson: contactPerson || '',
      },
    });
  } catch (err) {
    console.error('customerPartController.createCustomer error:', err);
    return res.status(500).json({ error: 'Unable to create customer.' });
  }
};

exports.deleteCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT TOP 1 id FROM dbo.Customers WHERE id = @id`, { id });
    if (!existing.recordset[0]) {
      return res.status(404).json({ error: 'Customer record not found.' });
    }
    await query(`DELETE FROM dbo.Customers WHERE id = @id`, { id });
    return res.json({ ok: true, deletedId: id });
  } catch (err) {
    console.error('customerPartController.deleteCustomer error:', err);
    return res.status(500).json({ error: 'Unable to delete customer.' });
  }
};

function normalizePartRow(row) {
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

function resolveCompanyIdsList(companyId, companyIds) {
  const collected = new Set();
  if (Array.isArray(companyIds)) {
    for (const cid of companyIds) {
      if (typeof cid === 'string' && cid.trim()) {
        collected.add(cid.trim());
      }
    }
  }
  if (typeof companyId === 'string' && companyId.trim()) {
    collected.add(companyId.trim());
  }
  return Array.from(collected);
}

exports.getParts = async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.Parts ORDER BY partNumber ASC`);
    const allParts = result.recordset.map(normalizePartRow).filter(Boolean);
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ parts: [] });
      }
      return res.json({
        parts: allParts.filter((pt) => pt.companyIds.includes(req.user.companyId)),
      });
    }
    return res.json({ parts: allParts });
  } catch (err) {
    console.error('customerPartController.getParts error:', err);
    return res.status(500).json({ error: 'Unable to load parts master.' });
  }
};

exports.createPart = async (req, res) => {
  try {
    const {
      companyId,
      companyIds,
      partNumber,
      partName,
      customer,
      facility,
      currentRevision,
      drawingNumber,
      materialGrade,
      processType,
      specifications,
    } = req.body || {};
    if (!partNumber || !partName) {
      return res.status(400).json({ error: 'Part Number and Part Name are required.' });
    }

    const isCompanyCaller = req.user?.role === 'COMPANY';
    const resolvedCompanyIds = isCompanyCaller
      ? req.user.companyId
        ? [req.user.companyId]
        : []
      : resolveCompanyIdsList(companyId, companyIds);
    const resolvedCompanyId = resolvedCompanyIds[0] || null;

    let resolvedCustomer = customer || '';
    if (isCompanyCaller && resolvedCompanyId) {
      const compRes = await query(`SELECT TOP 1 name FROM dbo.Companies WHERE id = @id`, {
        id: resolvedCompanyId,
      });
      resolvedCustomer = compRes.recordset[0]?.name || req.user.companyName || resolvedCustomer;
    }

    const id = `part-${Date.now()}`;
    const normNo = partNumber.trim().toUpperCase();
    await query(
      `INSERT INTO dbo.Parts (id, companyId, companyIdsJson, partNumber, partName, customer, facility, currentRevision, drawingNumber, materialGrade, processType, specifications)
       VALUES (@id, @companyId, @companyIdsJson, @partNumber, @partName, @customer, @facility, @currentRevision, @drawingNumber, @materialGrade, @processType, @specifications)`,
      {
        id,
        companyId: resolvedCompanyId,
        companyIdsJson: JSON.stringify(resolvedCompanyIds),
        partNumber: normNo,
        partName: partName.trim(),
        customer: resolvedCustomer,
        facility: facility || 'Machine Shop',
        currentRevision: currentRevision || 'Rev 01',
        drawingNumber: drawingNumber || '',
        materialGrade: materialGrade || '',
        processType: processType || '',
        specifications: specifications || '',
      },
    );

    return res.status(201).json({
      part: {
        id,
        companyId: resolvedCompanyId,
        companyIds: resolvedCompanyIds,
        partNumber: normNo,
        partName: partName.trim(),
        customer: resolvedCustomer,
        facility: facility || 'Machine Shop',
        currentRevision: currentRevision || 'Rev 01',
        drawingNumber: drawingNumber || '',
        materialGrade: materialGrade || '',
        processType: processType || '',
        specifications: specifications || '',
      },
    });
  } catch (err) {
    console.error('customerPartController.createPart error:', err);
    return res.status(500).json({ error: 'Unable to create part record.' });
  }
};

exports.updatePart = async (req, res) => {
  try {
    const { id } = req.params;
    const existingRes = await query(`SELECT TOP 1 * FROM dbo.Parts WHERE id = @id`, { id });
    const existing = normalizePartRow(existingRes.recordset[0]);
    if (!existing) {
      return res.status(404).json({ error: 'Part record not found.' });
    }
    if (req.user?.role === 'COMPANY' && !existing.companyIds.includes(req.user.companyId)) {
      return res.status(403).json({ error: 'You can only update parts belonging to your own company.' });
    }

    const {
      companyId,
      companyIds,
      partNumber,
      partName,
      customer,
      facility,
      currentRevision,
      drawingNumber,
      materialGrade,
      processType,
      specifications,
    } = req.body || {};

    const allowCompanyChange =
      req.user?.role !== 'COMPANY' && (companyId !== undefined || companyIds !== undefined);
    const nextCompanyIds = allowCompanyChange
      ? resolveCompanyIdsList(companyId, companyIds)
      : existing.companyIds;

    await query(
      `UPDATE dbo.Parts
       SET companyId = CASE WHEN @hasCompanyId = 1 THEN @companyId ELSE companyId END,
           companyIdsJson = CASE WHEN @hasCompanyId = 1 THEN @companyIdsJson ELSE companyIdsJson END,
           partNumber = COALESCE(@partNumber, partNumber),
           partName = COALESCE(@partName, partName),
           customer = COALESCE(@customer, customer),
           facility = COALESCE(@facility, facility),
           currentRevision = COALESCE(@currentRevision, currentRevision),
           drawingNumber = COALESCE(@drawingNumber, drawingNumber),
           materialGrade = COALESCE(@materialGrade, materialGrade),
           processType = COALESCE(@processType, processType),
           specifications = COALESCE(@specifications, specifications)
       WHERE id = @id`,
      {
        id,
        hasCompanyId: allowCompanyChange ? 1 : 0,
        companyId: allowCompanyChange ? nextCompanyIds[0] || null : null,
        companyIdsJson: allowCompanyChange ? JSON.stringify(nextCompanyIds) : null,
        partNumber: partNumber?.trim() ? partNumber.trim().toUpperCase() : null,
        partName: partName?.trim() || null,
        customer: req.user?.role === 'COMPANY' ? null : customer !== undefined ? customer.trim() : null,
        facility: facility || null,
        currentRevision: currentRevision !== undefined ? currentRevision.trim() || 'Rev 01' : null,
        drawingNumber: drawingNumber !== undefined ? drawingNumber.trim() : null,
        materialGrade: materialGrade !== undefined ? materialGrade.trim() : null,
        processType: processType !== undefined ? processType.trim() : null,
        specifications: specifications !== undefined ? specifications.trim() : null,
      },
    );

    const updated = await query(`SELECT TOP 1 * FROM dbo.Parts WHERE id = @id`, { id });
    return res.json({ part: normalizePartRow(updated.recordset[0]) });
  } catch (err) {
    console.error('customerPartController.updatePart error:', err);
    return res.status(500).json({ error: 'Unable to update part record.' });
  }
};

exports.deletePart = async (req, res) => {
  try {
    const { id } = req.params;
    const existingRes = await query(`SELECT TOP 1 * FROM dbo.Parts WHERE id = @id`, { id });
    const existing = normalizePartRow(existingRes.recordset[0]);
    if (!existing) {
      return res.status(404).json({ error: 'Part record not found.' });
    }
    if (req.user?.role === 'COMPANY' && !existing.companyIds.includes(req.user.companyId)) {
      return res.status(403).json({ error: 'You can only remove parts belonging to your own company.' });
    }
    await query(`DELETE FROM dbo.Parts WHERE id = @id`, { id });
    return res.json({ ok: true, deletedId: id });
  } catch (err) {
    console.error('customerPartController.deletePart error:', err);
    return res.status(500).json({ error: 'Unable to delete part record.' });
  }
};
