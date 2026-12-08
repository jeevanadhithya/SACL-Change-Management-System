const { query } = require('../config/db');
const { canUserEditStageForm } = require('../utils/formSync');
const { fetchFullPCRF } = require('./processChangeRequisitionFormController');

function validateSequentialPTR(data) {
  const ptr2Attempted =
    data.ptr2?.productionRunDate !== '' || data.ptr2?.sampleStatus !== 'Pending';
  if (ptr2Attempted && data.ptr1?.required !== 'No' && data.ptr1?.sampleStatus !== 'OK') {
    return 'PTR 1 must have Sample Status = OK (or Required = No) before unlocking PTR 2.';
  }

  const ptr3Attempted =
    data.ptr3?.productionRunDate !== '' || data.ptr3?.sampleStatus !== 'Pending';
  if (
    ptr3Attempted &&
    ((data.ptr1?.required !== 'No' && data.ptr1?.sampleStatus !== 'OK') ||
      (data.ptr2?.required !== 'No' && data.ptr2?.sampleStatus !== 'OK'))
  ) {
    return 'PTR 1 and PTR 2 must be OK (or marked Not Required) before unlocking PTR 3.';
  }
  return null;
}

exports.getPtrInitiationForm = async (req, res) => {
  try {
    const pcrf = await fetchFullPCRF(req.params.id);
    if (!pcrf) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && pcrf.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    return res.json({ form6: pcrf.form6 });
  } catch (err) {
    console.error('ptrInitiationFormController.get error:', err);
    return res.status(500).json({ error: 'Unable to fetch PTR Initiation Form.' });
  }
};

exports.savePtrInitiationForm = async (req, res) => {
  try {
    const { id } = req.params;
    const { data } = req.body || {};
    if (!data) {
      return res.status(400).json({ error: 'PTR Initiation Form payload is required.' });
    }

    const existing = await fetchFullPCRF(id);
    if (!existing) return res.status(404).json({ error: 'Change request not found.' });
    if (req.user?.role === 'COMPANY' && existing.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Access denied to another company change request.' });
    }
    if (!canUserEditStageForm(req.user, existing, 'form6')) {
      return res.status(403).json({ error: 'You do not have permission to edit this form in its current stage.' });
    }

    const gateError = validateSequentialPTR(data);
    if (gateError) {
      return res.status(400).json({ error: gateError });
    }

    await Promise.all([
      query(
        `UPDATE dbo.Form6_PTR
         SET ptr1Status = @ptr1Status,
             ptr2Status = @ptr2Status,
             ptr3Status = @ptr3Status,
             formDataJson = @json,
             updatedAt = SYSUTCDATETIME()
         WHERE pcrfId = @id`,
        {
          id: existing.id,
          ptr1Status: data.ptr1?.sampleStatus || 'Pending',
          ptr2Status: data.ptr2?.sampleStatus || 'Pending',
          ptr3Status: data.ptr3?.sampleStatus || 'Pending',
          json: JSON.stringify(data),
        },
      ),
      query(`UPDATE dbo.ChangeRequests SET updatedAt = SYSUTCDATETIME() WHERE id = @id`, { id: existing.id }),
    ]);

    const pcrf = await fetchFullPCRF(existing.id);
    return res.json({ pcrf });
  } catch (err) {
    console.error('ptrInitiationFormController.save error:', err);
    return res.status(500).json({ error: 'Unable to save PTR Initiation Form (QF/07/MRO-16).' });
  }
};
