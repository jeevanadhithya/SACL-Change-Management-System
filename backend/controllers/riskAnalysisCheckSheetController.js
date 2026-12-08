const { query } = require('../config/db');
const { canUserEditStageForm } = require('../utils/formSync');
const { fetchFullPCRF } = require('./processChangeRequisitionFormController');

exports.getRiskAnalysisCheckSheet = async (req, res) => {
  try {
    const pcrf = await fetchFullPCRF(req.params.id);
    if (!pcrf) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && pcrf.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    return res.json({ form3: pcrf.form3 });
  } catch (err) {
    console.error('riskAnalysisCheckSheetController.get error:', err);
    return res.status(500).json({ error: 'Unable to fetch Risk Analysis Check Sheet.' });
  }
};

exports.saveRiskAnalysisCheckSheet = async (req, res) => {
  try {
    const { id } = req.params;
    const { data } = req.body || {};
    if (!data) {
      return res.status(400).json({ error: 'Risk Analysis Check Sheet payload is required.' });
    }

    const existing = await fetchFullPCRF(id);
    if (!existing) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    if (!canUserEditStageForm(req.user, existing, 'form3')) {
      return res.status(403).json({ error: 'You do not have permission to edit this form in its current stage.' });
    }

    const riskLevel = ['H', 'M', 'L'].includes(data.overallRiskLevel) ? data.overallRiskLevel : 'L';

    await Promise.all([
      query(
        `UPDATE dbo.Form3_RiskAnalysis
         SET overallRiskLevel = @overallRiskLevel,
             conclusion = @conclusion,
             formDataJson = @json,
             updatedAt = SYSUTCDATETIME()
         WHERE pcrfId = @id`,
        {
          id: existing.id,
          overallRiskLevel: riskLevel,
          conclusion: data.conclusion || 'Pending',
          json: JSON.stringify(data),
        },
      ),
      query(`UPDATE dbo.ChangeRequests SET updatedAt = SYSUTCDATETIME() WHERE id = @id`, { id: existing.id }),
    ]);

    const pcrf = await fetchFullPCRF(existing.id);
    return res.json({ pcrf });
  } catch (err) {
    console.error('riskAnalysisCheckSheetController.save error:', err);
    return res.status(500).json({ error: 'Unable to save Risk Analysis Check Sheet (QF/07/MKT-14).' });
  }
};
