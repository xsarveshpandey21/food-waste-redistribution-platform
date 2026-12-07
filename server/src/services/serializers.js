const { approxPoint, roundKm } = require('../utils/geo');

const idOf = (v) => (v && v._id ? v._id : v);
const sameId = (a, b) => a != null && b != null && String(idOf(a)) === String(idOf(b));

// Public profile of a user (never phone/address unless `exact`)
function userSummary(u, { exact = false } = {}) {
  if (!u || !u._id) return u ? { _id: u } : null;
  const base = {
    _id: u._id,
    name: u.name,
    organizationName: u.organizationName || '',
    role: u.role,
    city: u.address?.city || '',
  };
  if (!exact) return base;
  return { ...base, phone: u.phone, email: u.email, address: u.address, location: u.location };
}

/**
 * Donation as seen by a viewer. Exact pickup address/location and donor contact are only
 * included when `exact` is true (owner, admin, or a party to an accepted request).
 */
function donationView(d, { exact = false, distanceKm } = {}) {
  const obj = typeof d.toJSON === 'function' ? d.toJSON() : { ...d };
  const donor = obj.donorId && obj.donorId._id ? obj.donorId : null;
  const out = {
    ...obj,
    donor: donor ? userSummary(donor, { exact }) : undefined,
    donorId: donor ? donor._id : obj.donorId,
    exactLocation: exact,
  };
  if (distanceKm != null) out.distanceKm = roundKm(distanceKm);
  if (!exact) {
    out.pickupAddress = obj.pickupArea || donor?.address?.city || 'Approximate area';
    out.pickupLocation = approxPoint(obj.pickupLocation);
    out.pickupInstructions = '';
  }
  return out;
}

module.exports = { userSummary, donationView, sameId, idOf };
