const { Donation, Request, Delivery } = require('../models');
const { toPoint } = require('../models/shared');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, getPagination, paginated } = require('../utils/response');
const { assertTransition } = require('../utils/statusMachine');
const { haversineKm } = require('../utils/geo');
const { donationView, sameId } = require('../services/serializers');
const { canSeeExact } = require('../services/access');
const { notify } = require('../services/notify');

const DONOR_FIELDS = 'name organizationName role address phone email location';
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function loadDonation(id) {
  const d = await Donation.findById(id).populate('donorId', DONOR_FIELDS);
  if (!d) throw ApiError.notFound('Donation not found');
  return d;
}

function assertOwner(d, user) {
  if (!sameId(d.donorId, user._id) && user.role !== 'admin') {
    throw ApiError.forbidden('You can only manage your own listings');
  }
}

// POST /donations
exports.create = asyncHandler(async (req, res) => {
  const { lat, lng, publish, ...fields } = req.body;
  const d = new Donation({
    ...fields,
    donorId: req.user._id,
    pickupArea: fields.pickupArea || req.user.address?.city || '',
    pickupLocation: toPoint(lat, lng),
    status: publish ? 'available' : 'draft',
  });
  d.$locals.actor = req.user;
  await d.save();
  sendSuccess(res, donationView(d, { exact: true }), publish ? 'Donation published' : 'Draft saved', 201);
});

// GET /donations: geo-aware discovery for recipients/volunteers/admins
exports.list = asyncHandler(async (req, res) => {
  const { lat, lng, radius, category, minQty, expiringWithin, status, sort, q } = req.query;
  const { page, limit, skip } = getPagination(req.query, 12, 50);
  const now = new Date();

  const match = { status: status || 'available' };
  if (match.status === 'available') match.availableUntil = { $gt: now };
  if (category.length) match.category = { $in: category };
  if (minQty != null) match.quantity = { $gte: minQty };
  if (expiringWithin != null) {
    match.availableUntil = { $gt: now, $lte: new Date(now.getTime() + expiringWithin * 3600 * 1000) };
  }
  if (q) match.foodName = { $regex: escapeRegex(q), $options: 'i' };
  // Donors browsing never see their own listings here
  if (req.user.role === 'donor') match.donorId = { $ne: req.user._id };

  const pipeline = [];
  const hasPoint = lat != null && lng != null;
  if (hasPoint) {
    pipeline.push({
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        key: 'pickupLocation',
        distanceField: 'distanceMeters',
        maxDistance: radius * 1000,
        spherical: true,
        query: match,
      },
    });
  } else {
    pipeline.push({ $match: match });
  }

  const sortStage =
    sort === 'expiring'
      ? { availableUntil: 1 }
      : sort === 'newest' || !hasPoint
        ? { createdAt: -1 }
        : { distanceMeters: 1 };

  pipeline.push(
    { $sort: sortStage },
    {
      $facet: {
        items: [
          { $skip: skip },
          { $limit: limit },
          { $addFields: { hasImage: { $gt: [{ $strLenCP: { $ifNull: ['$imageUrl', ''] } }, 0] } } },
          { $project: { imageUrl: 0 } },
          {
            $lookup: {
              from: 'users',
              localField: 'donorId',
              foreignField: '_id',
              as: 'donorId',
              pipeline: [{ $project: { name: 1, organizationName: 1, role: 1, address: 1 } }],
            },
          },
          { $unwind: { path: '$donorId', preserveNullAndEmptyArrays: true } },
        ],
        total: [{ $count: 'n' }],
      },
    },
  );

  const [result] = await Donation.aggregate(pipeline);
  const exact = req.user.role === 'admin';
  const items = result.items.map(({ distanceMeters, ...rest }) =>
    donationView(rest, { exact, distanceKm: distanceMeters != null ? distanceMeters / 1000 : undefined }),
  );
  sendSuccess(res, paginated(items, result.total[0]?.n || 0, { page, limit }));
});

// GET /donations/mine (donor)
exports.mine = asyncHandler(async (req, res) => {
  const { status, q, sort } = req.query;
  const { page, limit, skip } = getPagination(req.query, 10, 100);
  const filter = { donorId: req.user._id };
  if (status && status !== 'all') {
    filter.status = status === 'active' ? { $in: ['available', 'reserved', 'collected'] } : status;
  }
  if (q) filter.foodName = { $regex: escapeRegex(q), $options: 'i' };
  const sortBy = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    expiring: { availableUntil: 1 },
    quantity: { quantity: -1 },
  }[sort];

  const [docs, total] = await Promise.all([
    Donation.find(filter).select('-imageUrl').sort(sortBy).skip(skip).limit(limit),
    Donation.countDocuments(filter),
  ]);
  const ids = docs.map((d) => d._id);
  const [counts, withImage] = await Promise.all([
    Request.aggregate([
      { $match: { donationId: { $in: ids }, status: 'pending' } },
      { $group: { _id: '$donationId', n: { $sum: 1 } } },
    ]),
    // Images are large: list views only flag them; the client fetches /donations/:id/image lazily
    Donation.find({ _id: { $in: ids }, imageUrl: { $nin: [null, ''] } }).select('_id').lean(),
  ]);
  const pending = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  const imaged = new Set(withImage.map((d) => String(d._id)));
  const items = docs.map((d) => ({
    ...donationView(d, { exact: true }),
    hasImage: imaged.has(String(d._id)),
    pendingRequests: pending[String(d._id)] || 0,
  }));
  sendSuccess(res, paginated(items, total, { page, limit }));
});

// GET /donations/:id
exports.getOne = asyncHandler(async (req, res) => {
  const d = await loadDonation(req.params.id);
  const isOwner = sameId(d.donorId, req.user._id);
  if (d.status === 'draft' && !isOwner && req.user.role !== 'admin') throw ApiError.notFound('Donation not found');

  const exact = await canSeeExact(d, req.user);
  let distanceKm;
  if (req.user.location?.coordinates) {
    distanceKm = haversineKm(req.user.location.coordinates, d.pickupLocation.coordinates);
  }
  const view = donationView(d, { exact, distanceKm });

  // The current recipient's own request on this listing (to show its state on the detail page)
  if (req.user.role === 'recipient') {
    view.myRequest = await Request.findOne({
      donationId: d._id,
      recipientId: req.user._id,
      status: { $nin: ['cancelled'] },
    }).sort({ createdAt: -1 });
  }
  sendSuccess(res, view);
});

// PUT /donations/:id (owner; only while draft/available and nothing accepted)
exports.update = asyncHandler(async (req, res) => {
  const d = await loadDonation(req.params.id);
  assertOwner(d, req.user);
  if (!['draft', 'available'].includes(d.status)) {
    throw ApiError.conflict(`A ${d.status} listing can no longer be edited`);
  }
  const { lat, lng, publish, ...fields } = req.body;

  if (fields.quantity != null) {
    const pendingMax = await Request.findOne({ donationId: d._id, status: 'pending' })
      .sort({ requestedQuantity: -1 })
      .select('requestedQuantity');
    if (pendingMax && fields.quantity < pendingMax.requestedQuantity) {
      throw ApiError.conflict(
        `A pending request asks for ${pendingMax.requestedQuantity}; quantity cannot go below that`,
      );
    }
    fields.initialQuantity = fields.quantity;
  }

  Object.assign(d, fields);
  if (lat != null && lng != null) d.pickupLocation = toPoint(lat, lng);
  if (publish === true && d.status === 'draft') {
    assertTransition('donation', 'draft', 'available');
    d.pushStatus('available', req.user, 'Published');
  }
  if (d.availableUntil <= new Date()) throw ApiError.unprocessable('Use-by time must be in the future');
  await d.save();
  sendSuccess(res, donationView(d, { exact: true }), 'Donation updated');
});

// PATCH /donations/:id/cancel (owner or admin)
exports.cancel = asyncHandler(async (req, res) => {
  const d = await loadDonation(req.params.id);
  assertOwner(d, req.user);
  assertTransition('donation', d.status, 'cancelled');
  const reason = req.body?.reason || '';
  d.pushStatus('cancelled', req.user, reason || 'Cancelled by donor');
  await d.save();

  // Close every open request on it
  const open = await Request.find({ donationId: d._id, status: { $in: ['pending', 'accepted'] } });
  for (const r of open) {
    r.pushStatus(r.status === 'pending' ? 'rejected' : 'cancelled', req.user, 'The listing was cancelled');
    await r.save();
  }
  await notify(
    open.map((r) => r.recipientId),
    {
      title: 'Listing cancelled',
      message: `"${d.foodName}" was cancelled by the donor. Your request has been closed.`,
      type: 'donation',
      link: '/recipient/requests',
    },
  );
  sendSuccess(res, donationView(d, { exact: true }), 'Donation cancelled');
});

// DELETE /donations/:id (admin moderation)
exports.remove = asyncHandler(async (req, res) => {
  const d = await Donation.findById(req.params.id);
  if (!d) throw ApiError.notFound('Donation not found');
  const reqIds = await Request.find({ donationId: d._id }).distinct('_id');
  await Delivery.deleteMany({ requestId: { $in: reqIds } });
  await Request.deleteMany({ donationId: d._id });
  await d.deleteOne();
  await notify(d.donorId, {
    title: 'Listing removed by admin',
    message: `Your listing "${d.foodName}" was removed by a moderator.`,
    type: 'donation',
    link: '/donor/donations',
  });
  sendSuccess(res, null, 'Donation deleted');
});

// GET /donations/:id/image (lazy image fetch; list responses omit images)
exports.image = asyncHandler(async (req, res) => {
  const d = await Donation.findById(req.params.id).select('imageUrl status donorId');
  if (!d || !d.imageUrl) throw ApiError.notFound('No image');
  sendSuccess(res, { imageUrl: d.imageUrl });
});
