const { query } = require('../config/db');
const { canUserEditStageForm } = require('../utils/formSync');
const { fetchFullPCRF } = require('./processChangeRequisitionFormController');

exports.getChecklistForManagingAndTrackingChange = async (req, res) => {
  try {
    const pcrf = await fetchFullPCRF(req.params.id);
    if (!pcrf) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && pcrf.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    return res.json({ form5: pcrf.form5 });
  } catch (err) {
    console.error('checklistForManagingAndTrackingChangeController.get error:', err);
    return res.status(500).json({ error: 'Unable to fetch Checklist for Managing and Tracking Change.' });
  }
};

exports.saveChecklistForManagingAndTrackingChange = async (req, res) => {
  try {
    const { id } = req.params;
    const { data } = req.body || {};
    if (!data) {
      return res.status(400).json({ error: 'Checklist for Managing and Tracking Change payload is required.' });
    }

    const existing = await fetchFullPCRF(id);
    if (!existing) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    if (!canUserEditStageForm(req.user, existing, 'form5')) {
      return res.status(403).json({ error: 'You do not have permission to edit this form in its current stage.' });
    }

    await Promise.all([
      query(
        `UPDATE dbo.Form5_ChangeChecklist
         SET formDataJson = @json,
             updatedAt = SYSUTCDATETIME()
         WHERE pcrfId = @id`,
        {
          id: existing.id,
          json: JSON.stringify(data),
        },
      ),
      query(`UPDATE dbo.ChangeRequests SET updatedAt = SYSUTCDATETIME() WHERE id = @id`, { id: existing.id }),
    ]);

    const pcrf = await fetchFullPCRF(existing.id);
    return res.json({ pcrf });
  } catch (err) {
    console.error('checklistForManagingAndTrackingChangeController.save error:', err);
    return res.status(500).json({ error: 'Unable to save Checklist for Managing and Tracking Change (QF/07/MRO-03).' });
  }
};
