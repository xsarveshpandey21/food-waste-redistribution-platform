// OpenAPI 3 description served at /api/docs (Swagger UI) and /api/docs.json.
// [method, path, tag, summary, roles, bodyExample?]
const ROUTES = [
  ['post', '/auth/register', 'Auth', 'Register a donor, recipient (NGO) or volunteer', 'public', {
    name: 'Seva Trust', email: 'seva@example.org', password: 'Passw0rd1', role: 'recipient', phone: '9876543210',
    organizationName: 'Seva Trust', address: { line1: '4 Aminabad', city: 'Lucknow', state: 'UP', pincode: '226018' },
    lat: 26.8467, lng: 80.9462,
  }],
  ['post', '/auth/login', 'Auth', 'Log in, returns a JWT (7 days)', 'public', { email: 'admin@foodshare.test', password: 'Admin@123' }],
  ['get', '/auth/me', 'Auth', 'Current user', 'any'],
  ['get', '/public/stats', 'Public', 'Landing page impact counters', 'public'],
  ['get', '/users/profile', 'Users', 'My profile', 'any'],
  ['put', '/users/profile', 'Users', 'Update my profile and location', 'any', { name: 'New name', phone: '9876543210', lat: 26.85, lng: 80.95 }],
  ['patch', '/users/password', 'Users', 'Change password', 'any', { currentPassword: 'Old1pass', newPassword: 'NewPass1' }],
  ['get', '/users/nearby-recipients', 'Users', 'NGOs near the donor (?radius km)', 'donor'],
  ['get', '/users', 'Admin', 'List users (?q, role, blocked, sort, page, limit)', 'admin'],
  ['patch', '/users/{id}/block', 'Admin', 'Block or unblock a user', 'admin', { blocked: true }],
  ['delete', '/users/{id}', 'Admin', 'Delete a user', 'admin'],
  ['post', '/donations', 'Donations', 'Create a listing (publish=false saves a draft)', 'donor', {
    foodName: 'Veg biryani', category: 'cooked', quantity: 40, unit: 'plates', description: 'Fresh, packed',
    availableFrom: '2026-12-05T10:00:00Z', availableUntil: '2026-12-05T18:00:00Z',
    pickupAddress: '12 Hazratganj, Lucknow', pickupArea: 'Hazratganj', lat: 26.85, lng: 80.946, publish: true,
  }],
  ['get', '/donations', 'Donations', 'Geo search (?lat, lng, radius km, category=a,b, minQty, expiringWithin h, status, sort=nearest|expiring|newest, page, limit); returns distanceKm', 'any'],
  ['get', '/donations/mine', 'Donations', 'My listings (?status, q, sort, page, limit)', 'donor'],
  ['get', '/donations/{id}', 'Donations', 'Listing detail; exact address only for owner/admin/accepted parties', 'any'],
  ['put', '/donations/{id}', 'Donations', 'Edit a draft/available listing', 'donor', { quantity: 30, publish: true }],
  ['patch', '/donations/{id}/cancel', 'Donations', 'Cancel a listing', 'donor, admin', { reason: 'Food spoiled' }],
  ['delete', '/donations/{id}', 'Admin', 'Delete a listing', 'admin'],
  ['post', '/donations/{id}/requests', 'Requests', 'Request food from a listing', 'recipient', { requestedQuantity: 20, message: 'For 20 children' }],
  ['get', '/requests/mine', 'Requests', "Recipient's requests (?status)", 'recipient'],
  ['get', '/requests/incoming', 'Requests', "Requests on the donor's listings (?status, donationId)", 'donor'],
  ['get', '/requests/{id}', 'Requests', 'Request detail with delivery', 'party, admin'],
  ['patch', '/requests/{id}/approve', 'Requests', 'Approve (reserves the listing, rejects other pending requests)', 'donor', { reason: '' }],
  ['patch', '/requests/{id}/reject', 'Requests', 'Reject with optional reason', 'donor', { reason: 'Quantity too large' }],
  ['patch', '/requests/{id}/cancel', 'Requests', 'Withdraw a pending request', 'recipient'],
  ['patch', '/requests/{id}/pickup-mode', 'Requests', 'Choose self-pickup or volunteer delivery', 'recipient', { mode: 'self' }],
  ['patch', '/requests/{id}/confirm', 'Requests', 'Donor confirms handover / recipient confirms receipt', 'donor, recipient'],
  ['get', '/deliveries/available', 'Deliveries', 'Approved pickups without a volunteer, nearest first (?lat, lng)', 'volunteer'],
  ['post', '/deliveries/{requestId}/accept', 'Deliveries', 'Accept a delivery task', 'volunteer'],
  ['get', '/deliveries/mine', 'Deliveries', "Volunteer's tasks (?status=active|all|...)", 'volunteer'],
  ['get', '/deliveries/{id}', 'Deliveries', 'Delivery detail', 'party, admin'],
  ['patch', '/deliveries/{id}/status', 'Deliveries', 'picked_up / delivered / cancelled (before pickup)', 'volunteer', { status: 'picked_up', remarks: 'On the way' }],
  ['get', '/notifications', 'Notifications', 'My notifications (?unread=true) + unreadCount', 'any'],
  ['patch', '/notifications/{id}/read', 'Notifications', 'Mark one as read', 'any'],
  ['patch', '/notifications/read-all', 'Notifications', 'Mark all as read', 'any'],
  ['post', '/complaints', 'Complaints', 'Raise a complaint', 'any', { subject: 'Food was spoiled', description: 'The rice delivered was not fresh.' }],
  ['get', '/complaints', 'Complaints', 'Admin: all complaints; others: their own', 'any'],
  ['patch', '/complaints/{id}', 'Admin', 'Update complaint status / admin note', 'admin', { status: 'resolved', adminNote: 'Donor warned' }],
  ['get', '/admin/stats', 'Admin', 'Dashboard statistics', 'admin'],
  ['get', '/admin/donations', 'Admin', 'All listings (?status, q, sort, page, limit)', 'admin'],
  ['get', '/admin/requests', 'Admin', 'All requests', 'admin'],
  ['get', '/admin/deliveries', 'Admin', 'All deliveries', 'admin'],
];

const envelope = {
  type: 'object',
  properties: { success: { type: 'boolean' }, data: {}, message: { type: 'string' } },
};

function build() {
  const paths = {};
  for (const [method, path, tag, summary, roles, example] of ROUTES) {
    const params = [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({
      name,
      in: 'path',
      required: true,
      schema: { type: 'string' },
    }));
    paths[path] = paths[path] || {};
    paths[path][method] = {
      tags: [tag],
      summary,
      description: `Roles: ${roles}`,
      parameters: params,
      ...(roles === 'public' ? { security: [] } : {}),
      ...(example
        ? { requestBody: { required: true, content: { 'application/json': { example } } } }
        : {}),
      responses: {
        200: { description: 'OK', content: { 'application/json': { schema: envelope } } },
        400: { description: 'Bad request' },
        401: { description: 'Not authenticated' },
        403: { description: 'Wrong role / blocked' },
        404: { description: 'Not found' },
        409: { description: 'Illegal status transition or conflict' },
        422: { description: 'Validation failed (errors[] lists fields)' },
      },
    };
  }
  return {
    openapi: '3.0.3',
    info: {
      title: 'Food Waste Redistribution Platform API',
      version: '1.0.0',
      description:
        'All responses use { success, data, message }. Lists return { items, page, limit, total, pages }. Click "Authorize" and paste the token from /auth/login.',
    },
    servers: [{ url: '/api' }],
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    security: [{ bearer: [] }],
    paths,
  };
}

module.exports = build();
