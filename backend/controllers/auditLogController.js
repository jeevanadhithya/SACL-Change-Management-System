const { query } = require('../config/db');

exports.getAuditLogs = async (_req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.AuditLogs ORDER BY timestamp DESC`);
    return res.json({ auditLogs: result.recordset });
  } catch (err) {
    console.error('auditLogController.getAuditLogs error:', err);
    return res.status(500).json({ error: 'Unable to load audit logs.' });
  }
};

exports.recordAuditLog = async ({
  actorId,
  actorName,
  actorRole,
  entityType,
  action,
  entityId,
  details,
}) => {
  try {
    const id = `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await query(
      `INSERT INTO dbo.AuditLogs (id, actorId, actorName, actorRole, entityType, entityId, action, details)
       VALUES (@id, @actorId, @actorName, @actorRole, @entityType, @entityId, @action, @details)`,
      {
        id,
        actorId: actorId || 'SYSTEM',
        actorName: actorName || 'System',
        actorRole: actorRole || 'ADMIN',
        entityType: entityType || 'PCRF',
        action: action || 'UPDATE',
        entityId: entityId || '',
        details: details || '',
      },
    );
  } catch (err) {
    console.warn('auditLogController.recordAuditLog non-fatal error:', err.message);
  }
};
