const { query } = require('../config/db');
const { canUserEditStageForm } = require('../utils/formSync');
const { fetchFullPCRF } = require('./processChangeRequisitionFormController');

const VALID_CATEGORIES = ['Man', 'Method', 'Machine', 'Material', 'Cost', 'Quality', 'Delivery'];
const VALID_RISK_LEVELS = ['HIGH', 'MEDIUM', 'LOW', 'NA'];

function sanitizeRiskRows(rawRows) {
  if (!Array.isArray(rawRows)) return [];
  return rawRows
    .filter((row) => {
      if (!row || !String(row.riskPoint || '').trim()) return false;
      const lvl = String(row.riskLevel || '').toUpperCase();
      return VALID_RISK_LEVELS.includes(lvl);
    })
    .map((row, idx) => ({
      id: String(row.id || `risk-item-${idx + 1}`).slice(0, 64),
      category: VALID_CATEGORIES.includes(row.category) ? row.category : 'Method',
      riskPoint: String(row.riskPoint).trim().slice(0, 200),
      controlMethod: String(row.controlMethod || '').trim().slice(0, 500),
      riskLevel: String(row.riskLevel).toUpperCase(),
      effectOnQCD: String(row.effectOnQCD || '').trim().slice(0, 100),
      actions: String(row.actions || '').trim().slice(0, 1000),
    }))
    .sort(
      (a, b) => VALID_CATEGORIES.indexOf(a.category) - VALID_CATEGORIES.indexOf(b.category),
    );
}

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

    const rawRows = Array.isArray(data.riskRows) ? data.riskRows : [];
    const missingLevelRow = rawRows.find((row) => {
      if (!row || !String(row.riskPoint || '').trim()) return false;
      const lvl = String(row.riskLevel || '').trim().toUpperCase();
      if (lvl === 'NA') return false;
      return !VALID_RISK_LEVELS.includes(lvl);
    });
    if (missingLevelRow) {
      return res.status(400).json({
        error: `Please select a risk level (HIGH, MEDIUM, LOW, or NA) for "${missingLevelRow.riskPoint}".`,
      });
    }

    const sanitizedRows = sanitizeRiskRows(rawRows);
    const derivedRiskLevel = sanitizedRows.some((r) => r.riskLevel === 'HIGH')
      ? 'H'
      : sanitizedRows.some((r) => r.riskLevel === 'MEDIUM')
      ? 'M'
      : 'L';
    const riskLevel = ['H', 'M', 'L'].includes(data.overallRiskLevel)
      ? data.overallRiskLevel
      : derivedRiskLevel;

    const cleanForm3 = {
      ...data,
      riskRows: sanitizedRows,
      overallRiskLevel: riskLevel,
      conclusion: data.conclusion || 'Pending',
    };

    await Promise.all([
      query(
        `UPDATE dbo.Form3_RiskAnalysis
         SET overallRiskLevel = @overallRiskLevel,
             conclusion = @conclusion,
             selectedRiskCount = @selectedRiskCount,
             formDataJson = @json,
             updatedAt = SYSUTCDATETIME()
         WHERE pcrfId = @id`,
        {
          id: existing.id,
          overallRiskLevel: riskLevel,
          conclusion: cleanForm3.conclusion,
          selectedRiskCount: sanitizedRows.length,
          json: JSON.stringify(cleanForm3),
        },
      ),
      query(`DELETE FROM dbo.Form3_RiskAnalysisItems WHERE pcrfId = @id`, { id: existing.id }),
      query(`UPDATE dbo.ChangeRequests SET updatedAt = SYSUTCDATETIME() WHERE id = @id`, { id: existing.id }),
    ]);

    for (let idx = 0; idx < sanitizedRows.length; idx++) {
      const item = sanitizedRows[idx];
      await query(
        `INSERT INTO dbo.Form3_RiskAnalysisItems
          (id, pcrfId, category, riskPoint, controlMethod, riskLevel, effectOnQCD, actions, sortOrder)
         VALUES
          (@itemId, @pcrfId, @category, @riskPoint, @controlMethod, @riskLevel, @effectOnQCD, @actions, @sortOrder)`,
        {
          itemId: `${existing.id}:${item.id}`.slice(0, 64),
          pcrfId: existing.id,
          category: item.category,
          riskPoint: item.riskPoint,
          controlMethod: item.controlMethod,
          riskLevel: item.riskLevel,
          effectOnQCD: item.effectOnQCD,
          actions: item.actions,
          sortOrder: idx + 1,
        },
      );
    }

    const pcrf = await fetchFullPCRF(existing.id);
    return res.json({ pcrf });
  } catch (err) {
    console.error('riskAnalysisCheckSheetController.save error:', err);
    return res.status(500).json({ error: 'Unable to save Risk Analysis Check Sheet (QF/07/MKT-14).' });
  }
};
