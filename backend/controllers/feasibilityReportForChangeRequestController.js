const { query } = require('../config/db');
const { canUserEditStageForm } = require('../utils/formSync');
const { fetchFullPCRF } = require('./processChangeRequisitionFormController');

exports.getFeasibilityReportForChangeRequest = async (req, res) => {
  try {
    const pcrf = await fetchFullPCRF(req.params.id);
    if (!pcrf) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && pcrf.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    return res.json({ form2: pcrf.form2 });
  } catch (err) {
    console.error('feasibilityReportForChangeRequestController.get error:', err);
    return res.status(500).json({ error: 'Unable to fetch Feasibility Report for Change Request.' });
  }
};

exports.saveFeasibilityReportForChangeRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { data } = req.body || {};
    if (!data) {
      return res.status(400).json({ error: 'Feasibility Report for Change Request payload is required.' });
    }

    const existing = await fetchFullPCRF(id);
    if (!existing) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    if (!canUserEditStageForm(req.user, existing, 'form2')) {
      return res.status(403).json({ error: 'You do not have permission to edit this form in its current stage.' });
    }

    await Promise.all([
      query(
        `UPDATE dbo.Form2_Feasibility
         SET conclusion = @conclusion,
             formDataJson = @json,
             updatedAt = SYSUTCDATETIME()
         WHERE pcrfId = @id`,
        {
          id: existing.id,
          conclusion: data.conclusion || 'PENDING',
          json: JSON.stringify(data),
        },
      ),
      query(`UPDATE dbo.ChangeRequests SET updatedAt = SYSUTCDATETIME() WHERE id = @id`, { id: existing.id }),
    ]);

    const pcrf = await fetchFullPCRF(existing.id);
    return res.json({ pcrf });
  } catch (err) {
    console.error('feasibilityReportForChangeRequestController.save error:', err);
    return res.status(500).json({ error: 'Unable to save Feasibility Report for Change Request (QF/07/MRO-02).' });
  }
};
