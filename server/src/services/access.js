const { Request, Delivery } = require('../models');
const { sameId, idOf } = require('./serializers');

const PARTY_STATUSES = ['accepted', 'in_progress', 'completed'];

/**
 * May `viewer` see the exact pickup address and donor contact of `donation`?
 * Yes for admins and the owner; for a recipient with an accepted request on it;
 * for a volunteer with an active (non-cancelled) delivery on it.
 */
async function canSeeExact(donation, viewer) {
  if (!viewer) return false;
  if (viewer.role === 'admin' || sameId(donation.donorId, viewer._id)) return true;
  if (viewer.role === 'recipient') {
    return !!(await Request.exists({
      donationId: idOf(donation),
      recipientId: viewer._id,
      status: { $in: PARTY_STATUSES },
    }));
  }
  if (viewer.role === 'volunteer') {
    const reqIds = await Request.find({ donationId: idOf(donation) }).distinct('_id');
    return !!(await Delivery.exists({
      requestId: { $in: reqIds },
      volunteerId: viewer._id,
      status: { $ne: 'cancelled' },
    }));
  }
  return false;
}

module.exports = { canSeeExact, PARTY_STATUSES };
