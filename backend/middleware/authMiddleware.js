const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_2026';

function normalizeRole(role) {
  if (role === 'COMPANY_USER') return 'COMPANY';
  return role;
}

function signToken(user) {
  const resolvedRole = user.companyId ? 'COMPANY' : normalizeRole(user.role);
  return jwt.sign(
    {
      sub: user.id,
      id: user.id,
      employeeId: user.employeeId,
      username: user.username || user.employeeId,
      name: user.name,
      role: resolvedRole,
      changeAccess:
        user.changeAccess === 'Process' ||
        user.changeAccess === 'Product' ||
        user.changeAccess === 'Design' ||
        user.changeAccess === 'Both'
          ? user.changeAccess
          : 'Both',
      facility: user.facility || 'Machine Shop',
      department: user.department,
      companyId: user.companyId || null,
      companyCode: user.companyCode || null,
      companyName: user.companyName || null,
    },
    JWT_SECRET,
    { expiresIn: '12h' },
  );
}

function verifyToken(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is required.' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      ...decoded,
      role: decoded.companyId ? 'COMPANY' : normalizeRole(decoded.role),
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map(normalizeRole);
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const userRole = normalizeRole(req.user.role);
    if (normalizedAllowed.includes(userRole)) {
      return next();
    }
    return res.status(403).json({
      error: `Role ${userRole} is not permitted for this operation.`,
    });
  };
}

module.exports = {
  normalizeRole,
  signToken,
  verifyToken,
  requireRole,
};
