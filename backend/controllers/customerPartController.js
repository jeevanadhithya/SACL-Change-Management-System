const { query } = require('../config/db');

exports.getCustomers = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      return res.json({ customers: [] });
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
    await query(
      `INSERT INTO dbo.Customers (id, code, name, location, contactPerson)
       VALUES (@id, @code, @name, @location, @contactPerson)`,
      {
        id,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        location: location || '',
        contactPerson: contactPerson || '',
      },
    );

    return res.status(201).json({
      customer: {
        id,
        companyId: companyId || null,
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

exports.getParts = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ parts: [] });
      }
      const result = await query(
        `SELECT * FROM dbo.Parts WHERE companyId = @companyId ORDER BY partNumber ASC`,
        { companyId: req.user.companyId },
      );
      return res.json({ parts: result.recordset });
    }
    const result = await query(`SELECT * FROM dbo.Parts ORDER BY partNumber ASC`);
    return res.json({ parts: result.recordset });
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
    const resolvedCompanyId = isCompanyCaller
      ? req.user.companyId || null
      : companyId || (Array.isArray(companyIds) && companyIds[0]) || null;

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
      `INSERT INTO dbo.Parts (id, companyId, partNumber, partName, customer, facility, currentRevision, drawingNumber, materialGrade, processType, specifications)
       VALUES (@id, @companyId, @partNumber, @partName, @customer, @facility, @currentRevision, @drawingNumber, @materialGrade, @processType, @specifications)`,
      {
        id,
        companyId: resolvedCompanyId,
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
        companyIds: resolvedCompanyId ? [resolvedCompanyId] : [],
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
    const existing = existingRes.recordset[0];
    if (!existing) {
      return res.status(404).json({ error: 'Part record not found.' });
    }
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'You can only update parts belonging to your own company.' });
    }

    const {
      companyId,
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

    const allowCompanyChange = req.user?.role !== 'COMPANY' && companyId !== undefined;

    await query(
      `UPDATE dbo.Parts
       SET companyId = CASE WHEN @hasCompanyId = 1 THEN @companyId ELSE companyId END,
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
        companyId: allowCompanyChange ? companyId || null : null,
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
    return res.json({ part: updated.recordset[0] });
  } catch (err) {
    console.error('customerPartController.updatePart error:', err);
    return res.status(500).json({ error: 'Unable to update part record.' });
  }
};

exports.deletePart = async (req, res) => {
  try {
    const { id } = req.params;
    const existingRes = await query(`SELECT TOP 1 id, companyId FROM dbo.Parts WHERE id = @id`, { id });
    const existing = existingRes.recordset[0];
    if (!existing) {
      return res.status(404).json({ error: 'Part record not found.' });
    }
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'You can only remove parts belonging to your own company.' });
    }
    await query(`DELETE FROM dbo.Parts WHERE id = @id`, { id });
    return res.json({ ok: true, deletedId: id });
  } catch (err) {
    console.error('customerPartController.deletePart error:', err);
    return res.status(500).json({ error: 'Unable to delete part record.' });
  }
};
