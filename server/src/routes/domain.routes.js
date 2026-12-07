const router = require('express').Router();
const { z, idParam, objectId } = require('../validators/common');
const v = require('../validators/domain');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const donation = require('../controllers/donation.controller');
const request = require('../controllers/request.controller');
const delivery = require('../controllers/delivery.controller');
const misc = require('../controllers/misc.controller');

const id = validate({ params: idParam });
// Every route authenticates first, then checks the role. (Applied per route, not with
// router.use, so unknown /api paths still return 404 rather than 401.)
const roles = (...r) => [authenticate, authorizeRoles(...r)];
const anyRole = roles('donor', 'recipient', 'volunteer', 'admin');
const donor = roles('donor');
const recipient = roles('recipient');
const volunteer = roles('volunteer');
const admin = roles('admin');

// ---------- Users ----------
router.get('/users/profile', anyRole, misc.getProfile);
router.put('/users/profile', anyRole, validate({ body: v.updateProfile }), misc.updateProfile);
router.patch('/users/password', anyRole, validate({ body: v.changePassword }), misc.changePassword);
router.get('/users/nearby-recipients', donor, validate({ query: v.nearby }), misc.nearbyRecipients);
router.get('/users', admin, validate({ query: v.adminUsers }), misc.adminListUsers);
router.patch('/users/:id/block', admin, id, validate({ body: v.block }), misc.adminBlockUser);
router.delete('/users/:id', admin, id, misc.adminDeleteUser);

// ---------- Donations ----------
router.get('/donations/mine', donor, validate({ query: v.myDonations }), donation.mine);
router.post('/donations', donor, validate({ body: v.createDonation }), donation.create);
router.get('/donations', anyRole, validate({ query: v.listDonations }), donation.list);
router.get('/donations/:id', anyRole, id, donation.getOne);
router.get('/donations/:id/image', anyRole, id, donation.image);
router.put('/donations/:id', donor, id, validate({ body: v.updateDonation }), donation.update);
router.patch('/donations/:id/cancel', roles('donor', 'admin'), id, validate({ body: v.reason }), donation.cancel);
router.delete('/donations/:id', admin, id, donation.remove);

// ---------- Requests ----------
router.post('/donations/:id/requests', recipient, id, validate({ body: v.createRequest }), request.create);
router.get('/requests/mine', recipient, validate({ query: v.listRequests }), request.mine);
router.get('/requests/incoming', donor, validate({ query: v.listRequests }), request.incoming);
router.get('/requests/:id', anyRole, id, request.getOne);
router.patch('/requests/:id/approve', donor, id, validate({ body: v.reason }), request.approve);
router.patch('/requests/:id/reject', donor, id, validate({ body: v.reason }), request.reject);
router.patch('/requests/:id/cancel', recipient, id, validate({ body: v.reason }), request.cancel);
router.patch('/requests/:id/pickup-mode', recipient, id, validate({ body: v.pickupMode }), request.setPickupMode);
router.patch('/requests/:id/confirm', roles('donor', 'recipient'), id, request.confirm);

// ---------- Deliveries ----------
router.get('/deliveries/available', volunteer, validate({ query: v.availableDeliveries }), delivery.available);
router.get('/deliveries/mine', volunteer, validate({ query: v.listDeliveries }), delivery.mine);
router.post(
  '/deliveries/:requestId/accept',
  volunteer,
  validate({ params: z.object({ requestId: objectId }) }),
  delivery.accept,
);
router.get('/deliveries/:id', anyRole, id, delivery.getOne);
router.patch(
  '/deliveries/:id/status',
  roles('volunteer', 'admin'),
  id,
  validate({ body: v.deliveryStatus }),
  delivery.updateStatus,
);

// ---------- Notifications ----------
router.get('/notifications', anyRole, misc.listNotifications);
router.patch('/notifications/read-all', anyRole, misc.markAllRead);
router.patch('/notifications/:id/read', anyRole, id, misc.markRead);

// ---------- Complaints ----------
router.post('/complaints', anyRole, validate({ body: v.createComplaint }), misc.createComplaint);
router.get('/complaints', anyRole, validate({ query: v.listComplaints }), misc.listComplaints);
router.patch('/complaints/:id', admin, id, validate({ body: v.updateComplaint }), misc.updateComplaint);

// ---------- Admin ----------
router.get('/admin/stats', admin, misc.adminStats);
router.get('/admin/donations', admin, validate({ query: v.adminList }), misc.adminDonations);
router.get('/admin/requests', admin, validate({ query: v.adminList }), misc.adminRequests);
router.get('/admin/deliveries', admin, validate({ query: v.adminList }), misc.adminDeliveries);

module.exports = router;
