const { query } = require('../config/db');
const { canUserEditStageForm } = require('../utils/formSync');
const { fetchFullPCRF } = require('./processChangeRequisitionFormController');

exports.getTimingPlan = async (req, res) => {
  try {
    const pcrf = await fetchFullPCRF(req.params.id);
    if (!pcrf) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && pcrf.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    return res.json({ form4: pcrf.form4 });
  } catch (err) {
    console.error('timingPlanController.getTimingPlan error:', err);
    return res.status(500).json({ error: 'Unable to fetch Timing Plan.' });
  }
};

exports.saveTimingPlan = async (req, res) => {
  try {
    const { id } = req.params;
    const { data } = req.body || {};
    if (!data) {
      return res.status(400).json({ error: 'Timing Plan payload is required.' });
    }

    const existing = await fetchFullPCRF(id);
    if (!existing) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    if (!canUserEditStageForm(req.user, existing, 'form4')) {
      return res.status(403).json({ error: 'You do not have permission to edit this form in its current stage.' });
    }

    await Promise.all([
      query(
        `UPDATE dbo.Form4_TimingPlan
         SET goForNextPhase = @goForNextPhase,
             formDataJson = @json,
             updatedAt = SYSUTCDATETIME()
         WHERE pcrfId = @id`,
        {
          id: existing.id,
          goForNextPhase: data.goForNextPhase || 'Pending',
          json: JSON.stringify(data),
        },
      ),
      query(`UPDATE dbo.ChangeRequests SET updatedAt = SYSUTCDATETIME() WHERE id = @id`, { id: existing.id }),
    ]);

    const pcrf = await fetchFullPCRF(existing.id);
    return res.json({ pcrf });
  } catch (err) {
    console.error('timingPlanController.saveTimingPlan error:', err);
    return res.status(500).json({ error: 'Unable to save Timing Plan (QF/07/MKT-08).' });
  }
};
