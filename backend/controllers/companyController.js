const bcrypt = require('bcryptjs');
const { query } = require('../config/db');

function mapCompanyFacility(facilityType) {
  if (facilityType === 'Foundry') return 'Foundry';
  if (facilityType === 'Corporate') return 'Corporate';
  return 'Machine Shop';
}

exports.getCompanies = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ companies: [] });
      }
      const result = await query(
        `SELECT id, code, name, unitName, facilityType, location, gstOrRegNo, contactEmail, active, createdAt
         FROM dbo.Companies
         WHERE id = @companyId
         ORDER BY createdAt DESC`,
        { companyId: req.user.companyId },
      );
      return res.json({ companies: result.recordset });
    }
    const result = await query(
      `SELECT id, code, name, unitName, facilityType, location, gstOrRegNo, contactEmail, active, createdAt
       FROM dbo.Companies
       ORDER BY createdAt DESC`,
    );
    return res.json({ companies: result.recordset });
  } catch (err) {
    console.error('companyController.getCompanies error:', err);
    return res.status(500).json({ error: 'Failed to load companies.' });
  }
};

exports.createCompany = async (req, res) => {
  try {
    const {
      code,
      name,
      unitName,
      facilityType,
      location,
      gstOrRegNo,
      contactEmail,
      initialAccount,
    } = req.body || {};

    if (!code || !name || !location) {
      return res.status(400).json({
        error: 'Company Code, Company Name, and Location are required.',
      });
    }

    if (!initialAccount || !initialAccount.username?.trim() || !initialAccount.password?.trim()) {
      return res.status(400).json({
        error: 'Company Login Username and Password are required when adding a company.',
      });
    }
    if (initialAccount.password.trim().length < 4) {
      return res.status(400).json({
        error: 'Company Login password must be at least 4 characters.',
      });
    }

    const id = `comp-${Date.now()}`;
    const normalizedCode = code.trim().toUpperCase();
    const resolvedUnit = (unitName || 'Machine Shop & Foundry').trim();
    const resolvedFacility = facilityType || 'Machine Shop';

    await query(
      `INSERT INTO dbo.Companies (id, code, name, unitName, facilityType, location, gstOrRegNo, contactEmail, active)
       VALUES (@id, @code, @name, @unitName, @facilityType, @location, @gstOrRegNo, @contactEmail, 1)`,
      {
        id,
        code: normalizedCode,
        name: name.trim(),
        unitName: resolvedUnit,
        facilityType: resolvedFacility,
        location: location.trim(),
        gstOrRegNo: gstOrRegNo || '',
        contactEmail: contactEmail || '',
      },
    );

    let createdAccount = null;
    if (initialAccount && initialAccount.username && initialAccount.password) {
      const resolvedAccountName = initialAccount.name?.trim() || name.trim();
      const accId = `u-${Date.now()}`;
      const empId = initialAccount.username.trim().toUpperCase();
      const passwordHash = await bcrypt.hash(initialAccount.password.trim(), 10);
      await query(
        `INSERT INTO dbo.Users (id, employeeId, username, name, email, role, department, title, facility, companyId, passwordHash, active)
         VALUES (@id, @employeeId, @username, @name, @email, @role, @department, @title, @facility, @companyId, @passwordHash, 1)`,
        {
          id: accId,
          employeeId: empId,
          username: initialAccount.username.trim(),
          name: resolvedAccountName,
          email: initialAccount.email?.trim() || `${empId.toLowerCase()}@sakthiauto.com`,
          role: 'COMPANY',
          department: initialAccount.department?.trim() || resolvedUnit,
          title: `${normalizedCode} Company Portal`,
          facility: mapCompanyFacility(resolvedFacility),
          companyId: id,
          passwordHash,
        },
      );
      createdAccount = {
        id: accId,
        employeeId: empId,
        username: initialAccount.username.trim(),
        name: resolvedAccountName,
        email: initialAccount.email?.trim() || `${empId.toLowerCase()}@sakthiauto.com`,
        role: 'COMPANY',
        department: initialAccount.department?.trim() || resolvedUnit,
        title: `${normalizedCode} Company Portal`,
        facility: mapCompanyFacility(resolvedFacility),
        companyId: id,
        companyCode: normalizedCode,
        companyName: `${name.trim()} (${resolvedUnit})`,
        active: true,
      };
    }

    return res.status(201).json({
      company: {
        id,
        code: normalizedCode,
        name: name.trim(),
        unitName: resolvedUnit,
        facilityType: resolvedFacility,
        location: location.trim(),
        gstOrRegNo: gstOrRegNo || '',
        contactEmail: contactEmail || '',
        active: true,
      },
      account: createdAccount,
    });
  } catch (err) {
    console.error('companyController.createCompany error:', err);
    return res.status(500).json({ error: 'Failed to create company.' });
  }
};

exports.createCompanyAccount = async (req, res) => {
  try {
    const companyId = req.params.id;
    const compRes = await query(`SELECT TOP 1 * FROM dbo.Companies WHERE id = @id`, { id: companyId });
    const company = compRes.recordset[0];
    if (!company) {
      return res.status(404).json({ error: 'Company not found.' });
    }

    if (req.user?.role === 'COMPANY' && req.user.companyId !== company.id) {
      return res.status(403).json({
        error: 'You can only create user accounts for your own company.',
      });
    }

    const { username, employeeId, name, email, password, department, title } = req.body || {};
    const rawLogin = (username || employeeId || '').trim();
    const resolvedAccountName = (name || company.name || '').trim();
    if (!rawLogin || !resolvedAccountName || !password?.trim() || password.trim().length < 4) {
      return res.status(400).json({
        error: 'Username, Company Display Name, and Password (min 4 chars) are required.',
      });
    }

    // Company users strictly use the JWT role COMPANY
    const resolvedRole = 'COMPANY';

    const id = `u-${Date.now()}`;
    const normalizedId = rawLogin.toUpperCase();
    const passwordHash = await bcrypt.hash(password.trim(), 10);

    await query(
      `INSERT INTO dbo.Users (id, employeeId, username, name, email, role, department, title, facility, companyId, passwordHash, active)
       VALUES (@id, @employeeId, @username, @name, @email, @role, @department, @title, @facility, @companyId, @passwordHash, 1)`,
      {
        id,
        employeeId: normalizedId,
        username: rawLogin,
        name: resolvedAccountName,
        email: email?.trim() || `${normalizedId.toLowerCase()}@sakthiauto.com`,
        role: resolvedRole,
        department: department?.trim() || company.unitName,
        title: title?.trim() || `${company.code} Company Portal`,
        facility: mapCompanyFacility(company.facilityType),
        companyId: company.id,
        passwordHash,
      },
    );

    return res.status(201).json({
      user: {
        id,
        employeeId: normalizedId,
        username: rawLogin,
        name: resolvedAccountName,
        email: email?.trim() || `${normalizedId.toLowerCase()}@sakthiauto.com`,
        role: resolvedRole,
        department: department?.trim() || company.unitName,
        title: title?.trim() || `${company.code} Company Portal`,
        facility: mapCompanyFacility(company.facilityType),
        companyId: company.id,
        companyCode: company.code,
        companyName: `${company.name} (${company.unitName})`,
        active: true,
      },
    });
  } catch (err) {
    console.error('companyController.createCompanyAccount error:', err);
    return res.status(500).json({ error: 'Failed to create individual company account.' });
  }
};

exports.updateCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, unitName, facilityType, location, gstOrRegNo, contactEmail, active } =
      req.body || {};

    await query(
      `UPDATE dbo.Companies
       SET name = COALESCE(@name, name),
           unitName = COALESCE(@unitName, unitName),
           facilityType = COALESCE(@facilityType, facilityType),
           location = COALESCE(@location, location),
           gstOrRegNo = COALESCE(@gstOrRegNo, gstOrRegNo),
           contactEmail = COALESCE(@contactEmail, contactEmail),
           active = COALESCE(@active, active)
       WHERE id = @id`,
      {
        id,
        name: name || null,
        unitName: unitName || null,
        facilityType: facilityType || null,
        location: location || null,
        gstOrRegNo: gstOrRegNo ?? null,
        contactEmail: contactEmail ?? null,
        active: typeof active === 'boolean' ? (active ? 1 : 0) : null,
      },
    );

    const updated = await query(`SELECT * FROM dbo.Companies WHERE id = @id`, { id });
    if (!updated.recordset[0]) {
      return res.status(404).json({ error: 'Company not found.' });
    }
    return res.json({ company: updated.recordset[0] });
  } catch (err) {
    console.error('companyController.updateCompany error:', err);
    return res.status(500).json({ error: 'Failed to update company.' });
  }
};
