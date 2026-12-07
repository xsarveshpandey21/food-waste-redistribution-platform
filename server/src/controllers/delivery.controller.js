const { Donation, Request, Delivery } = require('../models');
const { actorFields } = require('../models/shared');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, getPagination, paginated } = require('../utils/response');
const { assertTransition } = require('../utils/statusMachine');
const { haversineKm, roundKm, approxPoint } = require('../utils/geo');
const { donationView, userSummary, sameId } = require('../services/serializers');
const { notify } = require('../services/notify');

const PERSON = 'name organizationName role address phone email location';
const historyEntry = (status, actor, note) => ({ status, at: new Date(), note, ...actorFields(actor) });

// GET /deliveries/available (volunteer): approved requests waiting for a volunteer, nearest first
exports.available = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const origin =
    req.query.lat != null ? [req.query.lng, req.query.lat] : req.user.location?.coordinates || null;

  const taken = await Delivery.find({ status: { $ne: 'cancelled' } }).distinct('requestId');
  const requests = await Request.find({
    status: 'accepted',
    pickupMode: { $in: ['undecided', 'volunteer'] },
    _id: { $nin: taken },
  })
    .populate({ path: 'donationId', select: '-imageUrl', populate: { path: 'donorId', select: PERSON } })
    .populate('recipientId', PERSON);

  const now = new Date();
  const rows = requests
    .filter((r) => r.donationId && r.donationId.availableUntil > now)
    .map((r) => {
      const d = r.donationId;
      const pickup = d.pickupLocation.coordinates;
      const drop = r.recipientId?.location?.coordinates;
      return {
        requestId: r._id,
        requestedQuantity: r.requestedQuantity,
        acceptedAt: r.updatedAt,
        donation: donationView(d, { exact: false }),
        recipient: { ...userSummary(r.recipientId), location: approxPoint(r.recipientId?.location) },
        distanceToPickupKm: origin ? roundKm(haversineKm(origin, pickup)) : null,
        routeKm: drop ? roundKm(haversineKm(pickup, drop)) : null,
      };
    })
    .sort((a, b) => (a.distanceToPickupKm ?? Infinity) - (b.distanceToPickupKm ?? Infinity));

  sendSuccess(res, paginated(rows.slice(skip, skip + limit), rows.length, { page, limit }));
});

// POST /deliveries/:requestId/accept (volunteer)
exports.accept = asyncHandler(async (req, res) => {
  // Atomic claim: only one volunteer (or a self-pickup choice) can move it out of "accepted"
  const r = await Request.findOneAndUpdate(
    { _id: req.params.requestId, status: 'accepted', pickupMode: { $in: ['undecided', 'volunteer'] } },
    {
      $set: { status: 'in_progress', pickupMode: 'volunteer' },
      $push: { statusHistory: historyEntry('in_progress', req.user, 'Volunteer assigned') },
    },
    { new: true },
  );
  if (!r) {
    const exists = await Request.exists({ _id: req.params.requestId });
    if (!exists) throw ApiError.notFound('Request not found');
    throw ApiError.conflict('This task is no longer available (taken by another volunteer or self-pickup)');
  }
  const delivery = new Delivery({ requestId: r._id, volunteerId: req.user._id, status: 'assigned' });
  delivery.$locals.actor = req.user;
  await delivery.save();

  const d = await Donation.findById(r.donationId).select('foodName');
  await notify([r.donorId, r.recipientId], {
    title: 'Volunteer assigned',
    message: `${req.user.name} will pick up "${d?.foodName}" and deliver it.`,
    type: 'delivery',
    link: `/recipient/requests/${r._id}`,
  });
  sendSuccess(res, delivery, 'Task accepted. Head to the pickup point.', 201);
});

async function deliveryView(delivery, viewer) {
  const del = await Delivery.findById(delivery._id).populate({
    path: 'requestId',
    populate: [
      { path: 'donationId', select: '-imageUrl', populate: { path: 'donorId', select: PERSON } },
      { path: 'recipientId', select: PERSON },
    ],
  });
  const obj = del.toJSON();
  const r = obj.requestId;
  const active = obj.status !== 'cancelled' || viewer.role === 'admin';
  const pickup = r?.donationId?.pickupLocation?.coordinates;
  const drop = r?.recipientId?.location?.coordinates;
  return {
    ...obj,
    requestId: r?._id,
    request: r && {
      _id: r._id,
      status: r.status,
      requestedQuantity: r.requestedQuantity,
      message: r.message,
      recipientConfirmed: r.recipientConfirmed,
      donorConfirmed: r.donorConfirmed,
    },
    donation: r?.donationId ? donationView(r.donationId, { exact: active }) : null,
    recipient: r?.recipientId ? userSummary(r.recipientId, { exact: active }) : null,
    routeKm: pickup && drop ? roundKm(haversineKm(pickup, drop)) : null,
  };
}

// GET /deliveries/mine (volunteer)
exports.mine = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const filter = { volunteerId: req.user._id };
  if (req.query.status === 'active') filter.status = { $in: ['assigned', 'picked_up'] };
  else if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  const [docs, total] = await Promise.all([
    Delivery.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Delivery.countDocuments(filter),
  ]);
  const items = await Promise.all(docs.map((d) => deliveryView(d, req.user)));
  sendSuccess(res, paginated(items, total, { page, limit }));
});

// GET /deliveries/:id (assigned volunteer, donor, recipient, admin)
exports.getOne = asyncHandler(async (req, res) => {
  const del = await Delivery.findById(req.params.id);
  if (!del) throw ApiError.notFound('Delivery not found');
  const r = await Request.findById(del.requestId);
  const u = req.user;
  const allowed =
    u.role === 'admin' ||
    sameId(del.volunteerId, u._id) ||
    sameId(r?.donorId, u._id) ||
    sameId(r?.recipientId, u._id);
  if (!allowed) throw ApiError.forbidden();
  sendSuccess(res, await deliveryView(del, u));
});

// PATCH /deliveries/:id/status (assigned volunteer or admin)
exports.updateStatus = asyncHandler(async (req, res) => {
  const del = await Delivery.findById(req.params.id);
  if (!del) throw ApiError.notFound('Delivery not found');
  if (!sameId(del.volunteerId, req.user._id) && req.user.role !== 'admin') {
    throw ApiError.forbidden('Only the assigned volunteer can update this delivery');
  }
  const { status, remarks } = req.body;
  assertTransition('delivery', del.status, status);

  const r = await Request.findById(del.requestId);
  const donation = await Donation.findById(r.donationId);

  if (remarks) del.remarks = remarks;
  del.pushStatus(status, req.user, remarks);

  let message;
  if (status === 'picked_up') {
    del.pickupTime = new Date();
    if (donation.status === 'reserved') {
      donation.pushStatus('collected', req.user, 'Picked up by volunteer');
      await donation.save();
    }
    message = `${req.user.name} picked up "${donation.foodName}" and is on the way.`;
  } else if (status === 'delivered') {
    del.deliveryTime = new Date();
    message = `"${donation.foodName}" was delivered. Please confirm receipt.`;
  } else {
    // cancelled before pickup: the request goes back to the open pool
    r.pickupMode = 'undecided';
    r.pushStatus('accepted', req.user, `Volunteer withdrew${remarks ? `: ${remarks}` : ''}`);
    await r.save();
    message = `The volunteer withdrew from delivering "${donation.foodName}". It is open for other volunteers again.`;
  }
  await del.save();

  await notify([r.donorId, r.recipientId], {
    title: `Delivery ${status.replace('_', ' ')}`,
    message,
    type: 'delivery',
    link: `/recipient/requests/${r._id}`,
  });
  sendSuccess(res, await deliveryView(del, req.user), 'Delivery updated');
});

exports.deliveryView = deliveryView;
