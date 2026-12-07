const { Donation, Request, Delivery, User } = require('../models');
const { actorFields } = require('../models/shared');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, getPagination, paginated } = require('../utils/response');
const { assertTransition } = require('../utils/statusMachine');
const { haversineKm, roundKm } = require('../utils/geo');
const { donationView, userSummary, sameId } = require('../services/serializers');
const { notify } = require('../services/notify');

const PARTY = ['accepted', 'in_progress', 'completed'];
const DONOR_FIELDS = 'name organizationName role address phone email location';
const PERSON_FIELDS = 'name organizationName role address phone email location';

const historyEntry = (status, actor, note) => ({ status, at: new Date(), note, ...actorFields(actor) });

async function loadRequest(id) {
  const r = await Request.findById(id);
  if (!r) throw ApiError.notFound('Request not found');
  return r;
}

// Shape a request for any viewer; contact details only once the request is accepted
async function requestView(r, viewer) {
  const obj = r.toJSON ? r.toJSON() : r;
  const donation = obj.donationId && obj.donationId._id ? obj.donationId : null;
  const recipient = obj.recipientId && obj.recipientId._id ? obj.recipientId : null;
  const isParty = PARTY.includes(obj.status) || viewer.role === 'admin';
  const delivery = await Delivery.findOne({ requestId: obj._id, status: { $ne: 'cancelled' } })
    .sort({ createdAt: -1 })
    .populate('volunteerId', PERSON_FIELDS);

  const out = { ...obj };
  if (donation) {
    const exact = isParty || sameId(donation.donorId, viewer._id);
    out.donation = donationView(donation, { exact });
    out.donationId = donation._id;
  }
  if (recipient) {
    out.recipient = userSummary(recipient, { exact: isParty || viewer.role === 'admin' });
    out.recipientId = recipient._id;
    if (donation?.pickupLocation && recipient.location) {
      out.distanceKm = roundKm(haversineKm(donation.pickupLocation.coordinates, recipient.location.coordinates));
    }
  }
  if (delivery) {
    const d = delivery.toJSON();
    out.delivery = { ...d, volunteer: userSummary(d.volunteerId, { exact: isParty }), volunteerId: d.volunteerId?._id };
  } else {
    out.delivery = null;
  }
  return out;
}

const populateRequest = (q) =>
  q
    .populate({ path: 'donationId', populate: { path: 'donorId', select: DONOR_FIELDS }, select: '-imageUrl' })
    .populate('recipientId', PERSON_FIELDS);

// POST /donations/:id/requests (recipient)
exports.create = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) throw ApiError.notFound('Donation not found');
  if (sameId(donation.donorId, req.user._id)) throw ApiError.forbidden('You cannot request your own listing');
  if (donation.status === 'expired' || donation.availableUntil <= new Date()) {
    throw ApiError.conflict('This listing has expired');
  }
  if (donation.status !== 'available') throw ApiError.conflict(`This listing is ${donation.status}, not available`);
  if (req.body.requestedQuantity > donation.quantity) {
    throw ApiError.unprocessable('Requested quantity exceeds what is available', [
      { field: 'body.requestedQuantity', message: `At most ${donation.quantity} ${donation.unit} available` },
    ]);
  }
  const existing = await Request.exists({
    donationId: donation._id,
    recipientId: req.user._id,
    status: { $in: ['pending', 'accepted', 'in_progress'] },
  });
  if (existing) throw ApiError.conflict('You already have an open request for this listing');

  const r = new Request({
    donationId: donation._id,
    donorId: donation.donorId,
    recipientId: req.user._id,
    requestedQuantity: req.body.requestedQuantity,
    message: req.body.message,
  });
  r.$locals.actor = req.user;
  await r.save();

  await notify(donation.donorId, {
    title: 'New request for your food',
    message: `${req.user.organizationName || req.user.name} requested ${r.requestedQuantity} ${donation.unit} of "${donation.foodName}".`,
    type: 'request',
    link: `/donor/donations/${donation._id}`,
  });
  sendSuccess(res, r, 'Request sent to the donor', 201);
});

// GET /requests/mine (recipient)
exports.mine = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10, 100);
  const filter = { recipientId: req.user._id };
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  const [docs, total] = await Promise.all([
    populateRequest(Request.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit)),
    Request.countDocuments(filter),
  ]);
  const items = await Promise.all(docs.map((r) => requestView(r, req.user)));
  sendSuccess(res, paginated(items, total, { page, limit }));
});

// GET /requests/incoming (donor)
exports.incoming = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const filter = { donorId: req.user._id };
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.donationId) filter.donationId = req.query.donationId;
  const [docs, total] = await Promise.all([
    populateRequest(Request.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)),
    Request.countDocuments(filter),
  ]);
  const items = await Promise.all(docs.map((r) => requestView(r, req.user)));
  sendSuccess(res, paginated(items, total, { page, limit }));
});

// GET /requests/:id (recipient owner, donor, assigned volunteer, admin)
exports.getOne = asyncHandler(async (req, res) => {
  const r = await populateRequest(Request.findById(req.params.id));
  if (!r) throw ApiError.notFound('Request not found');
  const u = req.user;
  let allowed = u.role === 'admin' || sameId(r.recipientId, u._id) || sameId(r.donorId, u._id);
  if (!allowed && u.role === 'volunteer') {
    allowed = !!(await Delivery.exists({ requestId: r._id, volunteerId: u._id }));
  }
  if (!allowed) throw ApiError.forbidden();
  sendSuccess(res, await requestView(r, u));
});

/**
 * PATCH /requests/:id/approve (donor)
 * Double-booking safe without transactions: the donation is claimed with one atomic
 * conditional update (available -> reserved). Only one approval can win that update.
 */
exports.approve = asyncHandler(async (req, res) => {
  const r = await loadRequest(req.params.id);
  if (!sameId(r.donorId, req.user._id)) throw ApiError.forbidden('Only the donor can approve this request');
  assertTransition('request', r.status, 'accepted');

  const now = new Date();
  const donation = await Donation.findOneAndUpdate(
    { _id: r.donationId, status: 'available', availableUntil: { $gt: now }, quantity: { $gte: r.requestedQuantity } },
    {
      $set: { status: 'reserved' },
      $push: { statusHistory: historyEntry('reserved', req.user, 'Request approved') },
    },
    { new: true },
  );
  if (!donation) {
    throw ApiError.conflict('This listing is no longer available (already reserved, expired or quantity changed)');
  }

  const accepted = await Request.findOneAndUpdate(
    { _id: r._id, status: 'pending' },
    {
      $set: { status: 'accepted', decisionReason: req.body.reason || '' },
      $push: { statusHistory: historyEntry('accepted', req.user, req.body.reason) },
    },
    { new: true },
  );
  if (!accepted) {
    // The request changed under us (e.g. recipient cancelled): release the donation again
    await Donation.updateOne(
      { _id: donation._id, status: 'reserved' },
      {
        $set: { status: 'available' },
        $push: { statusHistory: historyEntry('available', req.user, 'Approval rolled back') },
      },
    );
    throw ApiError.conflict('This request is no longer pending');
  }

  // Reject every other pending request on the same listing
  const others = await Request.find({ donationId: donation._id, status: 'pending', _id: { $ne: r._id } });
  await Request.updateMany(
    { _id: { $in: others.map((o) => o._id) }, status: 'pending' },
    {
      $set: { status: 'rejected', decisionReason: 'Another request was approved' },
      $push: { statusHistory: historyEntry('rejected', req.user, 'Another request was approved') },
    },
  );

  await notify(accepted.recipientId, {
    title: 'Request approved',
    message: `Your request for "${donation.foodName}" was approved. Pickup details are now visible. Choose self-pickup or wait for a volunteer.`,
    type: 'request',
    link: `/recipient/requests/${accepted._id}`,
  });
  await notify(
    others.map((o) => o.recipientId),
    {
      title: 'Request not approved',
      message: `"${donation.foodName}" was given to another organisation.`,
      type: 'request',
      link: '/recipient/requests',
    },
  );
  const volunteers = await User.find({ role: 'volunteer', isBlocked: false }).select('_id').limit(200);
  await notify(
    volunteers.map((v) => v._id),
    {
      title: 'New pickup available',
      message: `"${donation.foodName}" needs a volunteer for delivery.`,
      type: 'delivery',
      link: '/volunteer/available',
    },
  );

  const full = await populateRequest(Request.findById(accepted._id));
  sendSuccess(res, await requestView(full, req.user), 'Request approved');
});

// PATCH /requests/:id/reject (donor)
exports.reject = asyncHandler(async (req, res) => {
  const r = await loadRequest(req.params.id);
  if (!sameId(r.donorId, req.user._id)) throw ApiError.forbidden('Only the donor can reject this request');
  assertTransition('request', r.status, 'rejected');
  r.decisionReason = req.body.reason || '';
  r.pushStatus('rejected', req.user, req.body.reason);
  await r.save();
  const d = await Donation.findById(r.donationId).select('foodName');
  await notify(r.recipientId, {
    title: 'Request rejected',
    message: `Your request for "${d?.foodName}" was rejected${req.body.reason ? `: ${req.body.reason}` : '.'}`,
    type: 'request',
    link: `/recipient/requests/${r._id}`,
  });
  sendSuccess(res, r, 'Request rejected');
});

// PATCH /requests/:id/cancel (recipient, only while pending)
exports.cancel = asyncHandler(async (req, res) => {
  const r = await loadRequest(req.params.id);
  if (!sameId(r.recipientId, req.user._id)) throw ApiError.forbidden('You can only cancel your own requests');
  if (r.status !== 'pending') throw ApiError.conflict(`Only pending requests can be cancelled (this one is ${r.status})`);
  r.pushStatus('cancelled', req.user, req.body?.reason || 'Cancelled by recipient');
  await r.save();
  await notify(r.donorId, {
    title: 'Request withdrawn',
    message: `${req.user.organizationName || req.user.name} withdrew their request.`,
    type: 'request',
    link: `/donor/donations/${r.donationId}`,
  });
  sendSuccess(res, r, 'Request cancelled');
});

// PATCH /requests/:id/pickup-mode (recipient): self-pickup, or leave it to volunteers
exports.setPickupMode = asyncHandler(async (req, res) => {
  const r = await loadRequest(req.params.id);
  if (!sameId(r.recipientId, req.user._id)) throw ApiError.forbidden();
  if (r.status !== 'accepted') {
    throw ApiError.conflict('Pickup mode can only be chosen after approval and before a volunteer takes the task');
  }
  const { mode } = req.body;
  if (mode === 'self') {
    // Atomic: fails if a volunteer accepted the task in the meantime
    const updated = await Request.findOneAndUpdate(
      { _id: r._id, status: 'accepted' },
      {
        $set: { pickupMode: 'self', status: 'in_progress' },
        $push: { statusHistory: historyEntry('in_progress', req.user, 'Recipient will collect it (self-pickup)') },
      },
      { new: true },
    );
    if (!updated) throw ApiError.conflict('A volunteer has already accepted this delivery');
    await notify(r.donorId, {
      title: 'Self-pickup chosen',
      message: `${req.user.organizationName || req.user.name} will collect the food themselves.`,
      type: 'request',
      link: `/donor/donations/${r.donationId}`,
    });
    return sendSuccess(res, updated, 'You will collect the food yourself');
  }
  r.pickupMode = 'volunteer';
  await r.save();
  sendSuccess(res, r, 'Waiting for a volunteer');
});

/**
 * PATCH /requests/:id/confirm
 * Donor: confirms handover (self-pickup: donation becomes collected).
 * Recipient: confirms receipt; requires the delivery to be delivered (or self-pickup).
 * Receipt confirmation completes both the request and the donation.
 */
exports.confirm = asyncHandler(async (req, res) => {
  const r = await loadRequest(req.params.id);
  const isDonor = sameId(r.donorId, req.user._id);
  const isRecipient = sameId(r.recipientId, req.user._id);
  if (!isDonor && !isRecipient) throw ApiError.forbidden();
  if (r.status !== 'in_progress') {
    throw ApiError.conflict(
      r.status === 'accepted'
        ? 'Choose self-pickup or wait for a volunteer to accept the delivery first'
        : `Cannot confirm a ${r.status} request`,
    );
  }
  const donation = await Donation.findById(r.donationId);
  const delivery = await Delivery.findOne({ requestId: r._id, status: { $ne: 'cancelled' } });

  if (isDonor) {
    if (r.donorConfirmed) throw ApiError.conflict('Handover already confirmed');
    if (r.pickupMode !== 'self' && delivery?.status === 'assigned') {
      throw ApiError.conflict('The volunteer marks the pickup; you can confirm after they pick it up');
    }
    r.donorConfirmed = true;
    if (donation.status === 'reserved') {
      donation.pushStatus('collected', req.user, 'Handover confirmed by donor');
      await donation.save();
    }
    await r.save();
    await notify(r.recipientId, {
      title: 'Handover confirmed',
      message: `The donor confirmed handing over "${donation.foodName}".`,
      type: 'request',
      link: `/recipient/requests/${r._id}`,
    });
    return sendSuccess(res, r, 'Handover confirmed');
  }

  // Recipient confirms receipt
  if (r.pickupMode !== 'self' && delivery?.status !== 'delivered') {
    throw ApiError.conflict('You can confirm receipt once the volunteer marks it delivered');
  }
  r.recipientConfirmed = true;
  r.pushStatus('completed', req.user, 'Receipt confirmed');
  await r.save();
  if (donation.status === 'reserved') donation.pushStatus('collected', req.user, 'Collected');
  if (donation.status === 'collected') donation.pushStatus('completed', req.user, 'Received by recipient');
  await donation.save();

  await notify([r.donorId, delivery?.volunteerId], {
    title: 'Food received',
    message: `${req.user.organizationName || req.user.name} confirmed receiving "${donation.foodName}". Thank you!`,
    type: 'request',
    link: `/donor/donations/${donation._id}`,
  });
  sendSuccess(res, r, 'Receipt confirmed. Redistribution complete!');
});

exports.requestView = requestView;
exports.populateRequest = populateRequest;
