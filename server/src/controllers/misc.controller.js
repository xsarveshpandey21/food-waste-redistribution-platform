const { User, Donation, Request, Delivery, Notification, Complaint } = require('../models');
const { toPoint } = require('../models/shared');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, getPagination, paginated } = require('../utils/response');
const { approxPoint, roundKm } = require('../utils/geo');
const { donationView, userSummary } = require('../services/serializers');
const { notify } = require('../services/notify');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ======================= Notifications =======================
exports.listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const filter = { userId: req.user._id };
  if (req.query.unread === 'true') filter.read = false;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId: req.user._id, read: false }),
  ]);
  sendSuccess(res, { ...paginated(items, total, { page, limit }), unreadCount });
});

exports.markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { read: true },
    { new: true },
  );
  if (!n) throw ApiError.notFound('Notification not found');
  sendSuccess(res, n, 'Marked as read');
});

exports.markAllRead = asyncHandler(async (req, res) => {
  const r = await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
  sendSuccess(res, { updated: r.modifiedCount }, 'All notifications marked as read');
});

// ======================= Users / profile =======================
exports.getProfile = asyncHandler(async (req, res) => sendSuccess(res, { user: req.user }));

exports.updateProfile = asyncHandler(async (req, res) => {
  const { lat, lng, address, ...rest } = req.body;
  if (req.user.role === 'recipient' && rest.organizationName === '') {
    throw ApiError.unprocessable('Validation failed', [
      { field: 'body.organizationName', message: 'Organization name is required for NGOs' },
    ]);
  }
  Object.assign(req.user, rest);
  if (address) req.user.address = { ...req.user.address?.toObject?.(), ...address };
  if (lat != null && lng != null) req.user.location = toPoint(lat, lng);
  await req.user.save();
  sendSuccess(res, { user: req.user }, 'Profile updated');
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.comparePassword(req.body.currentPassword))) {
    throw ApiError.unprocessable('Validation failed', [
      { field: 'body.currentPassword', message: 'Current password is incorrect' },
    ]);
  }
  await user.setPassword(req.body.newPassword);
  await user.save();
  sendSuccess(res, null, 'Password changed');
});

// GET /users/nearby-recipients (donor): NGOs around the donor, approximate location only
exports.nearbyRecipients = asyncHandler(async (req, res) => {
  const coords = req.user.location?.coordinates;
  if (!coords) throw ApiError.unprocessable('Set your location in your profile first');
  const rows = await User.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: coords },
        key: 'location',
        distanceField: 'distanceMeters',
        maxDistance: req.query.radius * 1000,
        spherical: true,
        query: { role: 'recipient', isBlocked: false },
      },
    },
    { $limit: 100 },
    { $project: { name: 1, organizationName: 1, role: 1, address: 1, location: 1, distanceMeters: 1 } },
  ]);
  const ids = rows.map((r) => r._id);
  const done = await Request.aggregate([
    { $match: { recipientId: { $in: ids }, status: 'completed' } },
    { $group: { _id: '$recipientId', n: { $sum: 1 } } },
  ]);
  const doneMap = Object.fromEntries(done.map((d) => [String(d._id), d.n]));
  const items = rows.map((r) => ({
    ...userSummary(r),
    location: approxPoint(r.location),
    distanceKm: roundKm(r.distanceMeters / 1000),
    completedPickups: doneMap[String(r._id)] || 0,
  }));
  sendSuccess(res, { items, total: items.length, page: 1, limit: items.length || 1 });
});

// ======================= Admin: users =======================
exports.adminListUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.blocked) filter.isBlocked = req.query.blocked === 'true';
  if (req.query.q) {
    const rx = { $regex: escapeRegex(req.query.q), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }, { organizationName: rx }];
  }
  const sort = parseSort(req.query.sort, ['name', 'email', 'role', 'createdAt'], { createdAt: -1 });
  const [items, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  sendSuccess(res, paginated(items, total, { page, limit }));
});

exports.adminBlockUser = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw ApiError.conflict('You cannot block yourself');
  const u = await User.findById(req.params.id);
  if (!u) throw ApiError.notFound('User not found');
  if (u.role === 'admin') throw ApiError.forbidden('Administrators cannot be blocked');
  u.isBlocked = req.body.blocked;
  await u.save();
  sendSuccess(res, u, req.body.blocked ? 'User blocked' : 'User unblocked');
});

exports.adminDeleteUser = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw ApiError.conflict('You cannot delete yourself');
  const u = await User.findById(req.params.id);
  if (!u) throw ApiError.notFound('User not found');
  if (u.role === 'admin') throw ApiError.forbidden('Administrators cannot be deleted');
  // Keep history consistent: cancel their open listings and requests, then remove the account
  await Donation.updateMany(
    { donorId: u._id, status: { $in: ['draft', 'available'] } },
    { $set: { status: 'cancelled' }, $push: { statusHistory: { status: 'cancelled', at: new Date(), byName: 'Admin', byRole: 'admin', note: 'Donor account removed' } } },
  );
  await Request.updateMany(
    { recipientId: u._id, status: 'pending' },
    { $set: { status: 'cancelled' }, $push: { statusHistory: { status: 'cancelled', at: new Date(), byName: 'Admin', byRole: 'admin', note: 'Account removed' } } },
  );
  await Notification.deleteMany({ userId: u._id });
  await u.deleteOne();
  sendSuccess(res, null, 'User deleted');
});

// ======================= Complaints =======================
exports.createComplaint = asyncHandler(async (req, res) => {
  const c = await Complaint.create({ ...req.body, raisedBy: req.user._id });
  const admins = await User.find({ role: 'admin' }).select('_id');
  await notify(
    admins.map((a) => a._id),
    { title: 'New complaint', message: c.subject, type: 'complaint', link: '/admin/complaints' },
  );
  sendSuccess(res, c, 'Complaint submitted. An administrator will review it.', 201);
});

// GET /complaints: admins see all, everyone else sees their own
exports.listComplaints = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const filter = req.user.role === 'admin' ? {} : { raisedBy: req.user._id };
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.q) filter.subject = { $regex: escapeRegex(req.query.q), $options: 'i' };
  const [items, total] = await Promise.all([
    Complaint.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('raisedBy', 'name email role organizationName')
      .populate('againstUser', 'name email role organizationName')
      .populate('donationId', 'foodName status'),
    Complaint.countDocuments(filter),
  ]);
  sendSuccess(res, paginated(items, total, { page, limit }));
});

exports.updateComplaint = asyncHandler(async (req, res) => {
  const c = await Complaint.findById(req.params.id);
  if (!c) throw ApiError.notFound('Complaint not found');
  c.status = req.body.status;
  if (req.body.adminNote != null) c.adminNote = req.body.adminNote;
  await c.save();
  await notify(c.raisedBy, {
    title: `Complaint ${c.status}`,
    message: `"${c.subject}" is now ${c.status}.${c.adminNote ? ` Note: ${c.adminNote}` : ''}`,
    type: 'complaint',
    link: '/complaints/new',
  });
  sendSuccess(res, c, 'Complaint updated');
});

// ======================= Admin: stats & lists =======================
function parseSort(sort, allowed, fallback) {
  if (!sort) return fallback;
  const desc = sort.startsWith('-');
  const key = desc ? sort.slice(1) : sort;
  return allowed.includes(key) ? { [key]: desc ? -1 : 1 } : fallback;
}

exports.adminStats = asyncHandler(async (_req, res) => {
  const since = new Date(Date.now() - 29 * 86400000);
  since.setHours(0, 0, 0, 0);
  const [byRole, donationStatus, requestStatus, openComplaints, perDay, recentDonations, recentRequests, deliveries] =
    await Promise.all([
      User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
      Donation.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Request.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Complaint.countDocuments({ status: { $in: ['open', 'reviewing'] } }),
      Donation.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } },
      ]),
      Donation.find().select('-imageUrl').sort({ createdAt: -1 }).limit(5).populate('donorId', 'name organizationName'),
      Request.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('recipientId', 'name organizationName')
        .populate('donationId', 'foodName unit'),
      Delivery.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);

  const toMap = (arr) => Object.fromEntries(arr.map((x) => [x._id, x.n]));
  const usersByRole = { donor: 0, recipient: 0, volunteer: 0, admin: 0, ...toMap(byRole) };
  const donationsByStatus = toMap(donationStatus);
  const requestsByStatus = toMap(requestStatus);
  const dayMap = toMap(perDay);
  const donationsLast30Days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { date: key, count: dayMap[key] || 0 };
  });

  sendSuccess(res, {
    usersByRole,
    totalUsers: Object.values(usersByRole).reduce((a, b) => a + b, 0),
    activeDonations: (donationsByStatus.available || 0) + (donationsByStatus.reserved || 0) + (donationsByStatus.collected || 0),
    completedRedistributions: requestsByStatus.completed || 0,
    pendingRequests: requestsByStatus.pending || 0,
    openComplaints,
    donationsByStatus,
    requestsByStatus,
    deliveriesByStatus: toMap(deliveries),
    donationsLast30Days,
    recentDonations: recentDonations.map((d) => donationView(d, { exact: true })),
    recentRequests,
  });
});

exports.adminDonations = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.q) filter.foodName = { $regex: escapeRegex(req.query.q), $options: 'i' };
  const sort = parseSort(req.query.sort, ['foodName', 'quantity', 'availableUntil', 'createdAt', 'status'], { createdAt: -1 });
  const [docs, total] = await Promise.all([
    Donation.find(filter).select('-imageUrl').sort(sort).skip(skip).limit(limit).populate('donorId', 'name organizationName email phone address'),
    Donation.countDocuments(filter),
  ]);
  sendSuccess(res, paginated(docs.map((d) => donationView(d, { exact: true })), total, { page, limit }));
});

exports.adminRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  const sort = parseSort(req.query.sort, ['requestedQuantity', 'createdAt', 'status'], { createdAt: -1 });
  const [docs, total] = await Promise.all([
    Request.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('recipientId', 'name organizationName email')
      .populate('donorId', 'name organizationName email')
      .populate('donationId', 'foodName unit status'),
    Request.countDocuments(filter),
  ]);
  let items = docs.map((d) => d.toJSON());
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    items = items.filter((r) => rx.test(r.donationId?.foodName || '') || rx.test(r.recipientId?.organizationName || r.recipientId?.name || ''));
  }
  sendSuccess(res, paginated(items, req.query.q ? items.length : total, { page, limit }));
});

exports.adminDeliveries = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20, 100);
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  const sort = parseSort(req.query.sort, ['createdAt', 'status', 'pickupTime', 'deliveryTime'], { createdAt: -1 });
  const [docs, total] = await Promise.all([
    Delivery.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('volunteerId', 'name email phone')
      .populate({
        path: 'requestId',
        select: 'status requestedQuantity donationId recipientId',
        populate: [
          { path: 'donationId', select: 'foodName unit' },
          { path: 'recipientId', select: 'name organizationName' },
        ],
      }),
    Delivery.countDocuments(filter),
  ]);
  let items = docs.map((d) => d.toJSON());
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    items = items.filter((d) => rx.test(d.volunteerId?.name || '') || rx.test(d.requestId?.donationId?.foodName || ''));
  }
  sendSuccess(res, paginated(items, req.query.q ? items.length : total, { page, limit }));
});
