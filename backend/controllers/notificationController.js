const { query } = require('../config/db');

exports.getNotifications = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ notifications: [] });
      }
      const result = await query(
        `SELECT n.*
         FROM dbo.Notifications n
         INNER JOIN dbo.ChangeRequests cr ON n.pcrfId = cr.id
         WHERE cr.companyId = @companyId
         ORDER BY n.createdAt DESC`,
        { companyId: req.user.companyId },
      );
      const notifications = result.recordset.map((n) => ({
        ...n,
        read: Boolean(n.isRead),
        targetRoles: typeof n.targetRolesJson === 'string' ? JSON.parse(n.targetRolesJson) : [],
      }));
      return res.json({ notifications });
    }

    const result = await query(`SELECT * FROM dbo.Notifications ORDER BY createdAt DESC`);
    const notifications = result.recordset.map((n) => ({
      ...n,
      read: Boolean(n.isRead),
      targetRoles: typeof n.targetRolesJson === 'string' ? JSON.parse(n.targetRolesJson) : [],
    }));
    return res.json({ notifications });
  } catch (err) {
    console.error('notificationController.getNotifications error:', err);
    return res.status(500).json({ error: 'Unable to load notifications.' });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.status(403).json({ error: 'Not authorized to modify this notification.' });
      }
      await query(
        `UPDATE n
         SET n.isRead = 1
         FROM dbo.Notifications n
         INNER JOIN dbo.ChangeRequests cr ON n.pcrfId = cr.id
         WHERE n.id = @id AND cr.companyId = @companyId`,
        { id, companyId: req.user.companyId },
      );
      return res.json({ ok: true });
    }
    await query(`UPDATE dbo.Notifications SET isRead = 1 WHERE id = @id`, { id });
    return res.json({ ok: true });
  } catch (err) {
    console.error('notificationController.markNotificationRead error:', err);
    return res.status(500).json({ error: 'Unable to mark notification as read.' });
  }
};

exports.markAllNotificationsRead = async (req, res) => {
  try {
    if (req.user?.role === 'COMPANY') {
      if (!req.user.companyId) {
        return res.json({ ok: true });
      }
      await query(
        `UPDATE n
         SET n.isRead = 1
         FROM dbo.Notifications n
         INNER JOIN dbo.ChangeRequests cr ON n.pcrfId = cr.id
         WHERE cr.companyId = @companyId`,
        { companyId: req.user.companyId },
      );
      return res.json({ ok: true });
    }
    await query(`UPDATE dbo.Notifications SET isRead = 1`);
    return res.json({ ok: true });
  } catch (err) {
    console.error('notificationController.markAllNotificationsRead error:', err);
    return res.status(500).json({ error: 'Unable to mark all notifications as read.' });
  }
};
