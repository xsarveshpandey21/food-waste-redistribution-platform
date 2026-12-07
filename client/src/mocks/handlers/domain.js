import { http } from 'msw';
import { db, newId, publicUser } from '../db';
import { API, fail, ok, paginate, requireUser } from '../utils';

// A compact in-browser version of the real API rules (status machine, privacy, double-booking).
const H = 3600 * 1000;
const nowIso = () => new Date().toISOString();
const byId = (list, id) => list.find((x) => x._id === id);
const userById = (id) => byId(db.users, id);
const actor = (u, note) => ({ by: u?._id, byName: u ? u.organizationName || u.name : 'System', byRole: u?.role || 'system', note });
const push = (doc, status, u, note) => {
  doc.status = status;
  doc.statusHistory.push({ status, at: nowIso(), ...actor(u, note) });
  doc.updatedAt = nowIso();
};
const notify = (ids, title, message, type, link) =>
  [].concat(ids).filter(Boolean).forEach((userId) => db.notifications.unshift({ _id: newId(), userId, title, message, type, link, read: false, createdAt: nowIso() }));

const rad = (d) => (d * Math.PI) / 180;
const km = (a, b) => {
  if (!a || !b) return null;
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 100) / 100;
};
const approx = (p) => p && { type: 'Point', coordinates: p.coordinates.map((c) => Math.round(c * 100) / 100) };
const summary = (u, exact) =>
  u && {
    _id: u._id,
    name: u.name,
    organizationName: u.organizationName,
    role: u.role,
    city: u.address?.city,
    ...(exact ? { phone: u.phone, email: u.email, address: u.address, location: u.location } : {}),
  };
const PARTY = ['accepted', 'in_progress', 'completed'];

function canSeeExact(d, viewer) {
  if (viewer.role === 'admin' || d.donorId === viewer._id) return true;
  if (viewer.role === 'recipient') return db.requests.some((r) => r.donationId === d._id && r.recipientId === viewer._id && PARTY.includes(r.status));
  if (viewer.role === 'volunteer') {
    const ids = db.requests.filter((r) => r.donationId === d._id).map((r) => r._id);
    return db.deliveries.some((x) => ids.includes(x.requestId) && x.volunteerId === viewer._id && x.status !== 'cancelled');
  }
  return false;
}

function donationView(d, exact, distanceKm) {
  const donor = userById(d.donorId);
  const out = { ...d, donor: summary(donor, exact), exactLocation: exact, hasImage: !!d.imageUrl };
  if (distanceKm != null) out.distanceKm = distanceKm;
  if (!exact) Object.assign(out, { pickupAddress: d.pickupArea || 'Approximate area', pickupLocation: approx(d.pickupLocation), pickupInstructions: '' });
  return out;
}

function requestView(r, viewer) {
  const d = byId(db.donations, r.donationId);
  const recipient = userById(r.recipientId);
  const party = PARTY.includes(r.status) || viewer.role === 'admin';
  const del = db.deliveries.find((x) => x.requestId === r._id && x.status !== 'cancelled');
  return {
    ...r,
    donation: d ? donationView(d, party || d.donorId === viewer._id) : null,
    recipient: summary(recipient, party),
    distanceKm: d && recipient?.location ? km(d.pickupLocation.coordinates, recipient.location.coordinates) : null,
    delivery: del ? { ...del, volunteer: summary(userById(del.volunteerId), party) } : null,
  };
}

function deliveryView(x) {
  const r = byId(db.requests, x.requestId);
  const d = r && byId(db.donations, r.donationId);
  const recipient = r && userById(r.recipientId);
  const active = x.status !== 'cancelled';
  return {
    ...x,
    request: r && { _id: r._id, status: r.status, requestedQuantity: r.requestedQuantity, message: r.message, recipientConfirmed: r.recipientConfirmed },
    donation: d && donationView(d, active),
    recipient: summary(recipient, active),
    routeKm: d && recipient?.location ? km(d.pickupLocation.coordinates, recipient.location.coordinates) : null,
  };
}

const conflict = (m) => fail(409, m);
const sorters = {
  nearest: (a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0),
  expiring: (a, b) => new Date(a.availableUntil) - new Date(b.availableUntil),
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  quantity: (a, b) => b.quantity - a.quantity,
};

export const domainHandlers = [
  // ---------- Donations ----------
  http.get(`${API}/donations/mine`, ({ request }) => {
    const [u, e] = requireUser(request, ['donor']);
    if (e) return e;
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const q = (url.searchParams.get('q') || '').toLowerCase();
    let list = db.donations.filter((d) => d.donorId === u._id);
    if (status && status !== 'all') list = list.filter((d) => (status === 'active' ? ['available', 'reserved', 'collected'].includes(d.status) : d.status === status));
    if (q) list = list.filter((d) => d.foodName.toLowerCase().includes(q));
    list = [...list].sort(sorters[url.searchParams.get('sort') || 'newest'] || sorters.newest);
    const page = paginate(list, url);
    page.items = page.items.map((d) => ({ ...donationView(d, true), pendingRequests: db.requests.filter((r) => r.donationId === d._id && r.status === 'pending').length }));
    return ok(page);
  }),
  http.get(`${API}/donations`, ({ request }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const url = new URL(request.url);
    const p = Object.fromEntries(url.searchParams);
    const origin = p.lat ? [Number(p.lng), Number(p.lat)] : null;
    const cats = (p.category || '').split(',').filter(Boolean);
    const now = Date.now();
    let list = db.donations
      .filter((d) => d.status === (p.status || 'available'))
      .filter((d) => (d.status === 'available' ? new Date(d.availableUntil) > now : true))
      .filter((d) => d.donorId !== u._id)
      .filter((d) => !cats.length || cats.includes(d.category))
      .filter((d) => !p.minQty || d.quantity >= Number(p.minQty))
      .filter((d) => !p.expiringWithin || new Date(d.availableUntil) - now <= Number(p.expiringWithin) * H)
      .map((d) => ({ d, dist: origin ? km(origin, d.pickupLocation.coordinates) : null }))
      .filter(({ dist }) => dist == null || dist <= Number(p.radius || 10))
      .map(({ d, dist }) => donationView(d, u.role === 'admin', dist));
    list.sort(sorters[p.sort || 'nearest'] || sorters.nearest);
    return ok(paginate(list, url));
  }),
  http.get(`${API}/donations/:id/image`, ({ request, params }) => {
    const [, e] = requireUser(request);
    if (e) return e;
    const d = byId(db.donations, params.id);
    return d?.imageUrl ? ok({ imageUrl: d.imageUrl }) : fail(404, 'No image');
  }),
  http.get(`${API}/donations/:id`, ({ request, params }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const d = byId(db.donations, params.id);
    if (!d || (d.status === 'draft' && d.donorId !== u._id && u.role !== 'admin')) return fail(404, 'Donation not found');
    const view = donationView(d, canSeeExact(d, u), u.location ? km(u.location.coordinates, d.pickupLocation.coordinates) : null);
    if (u.role === 'recipient') view.myRequest = db.requests.find((r) => r.donationId === d._id && r.recipientId === u._id && r.status !== 'cancelled') || null;
    return ok(view);
  }),
  http.post(`${API}/donations`, async ({ request }) => {
    const [u, e] = requireUser(request, ['donor']);
    if (e) return e;
    const b = await request.json();
    if (new Date(b.availableUntil) <= new Date()) return fail(422, 'Validation failed', [{ field: 'body.availableUntil', message: 'Use-by time must be in the future' }]);
    const d = {
      _id: newId(),
      donorId: u._id,
      ...b,
      initialQuantity: b.quantity,
      pickupLocation: { type: 'Point', coordinates: [b.lng, b.lat] },
      status: b.publish ? 'available' : 'draft',
      statusHistory: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    delete d.lat;
    delete d.lng;
    delete d.publish;
    push(d, d.status, u);
    db.donations.unshift(d);
    return ok(donationView(d, true), 'Created', 201);
  }),
  http.put(`${API}/donations/:id`, async ({ request, params }) => {
    const [u, e] = requireUser(request, ['donor']);
    if (e) return e;
    const d = byId(db.donations, params.id);
    if (!d) return fail(404, 'Donation not found');
    if (d.donorId !== u._id) return fail(403, 'You can only manage your own listings');
    if (!['draft', 'available'].includes(d.status)) return conflict(`A ${d.status} listing can no longer be edited`);
    const { lat, lng, publish, ...b } = await request.json();
    Object.assign(d, b, b.quantity ? { initialQuantity: b.quantity } : {});
    if (lat != null) d.pickupLocation = { type: 'Point', coordinates: [lng, lat] };
    if (publish && d.status === 'draft') push(d, 'available', u, 'Published');
    return ok(donationView(d, true), 'Donation updated');
  }),
  http.patch(`${API}/donations/:id/cancel`, async ({ request, params }) => {
    const [u, e] = requireUser(request, ['donor', 'admin']);
    if (e) return e;
    const d = byId(db.donations, params.id);
    if (!d) return fail(404, 'Donation not found');
    if (d.donorId !== u._id && u.role !== 'admin') return fail(403, 'Not yours');
    if (!['draft', 'available', 'reserved'].includes(d.status)) return conflict(`Illegal donation status transition: ${d.status} -> cancelled`);
    const { reason } = await request.json();
    push(d, 'cancelled', u, reason || 'Cancelled by donor');
    db.requests.filter((r) => r.donationId === d._id && ['pending', 'accepted'].includes(r.status)).forEach((r) => {
      push(r, r.status === 'pending' ? 'rejected' : 'cancelled', u, 'The listing was cancelled');
      notify(r.recipientId, 'Listing cancelled', `"${d.foodName}" was cancelled by the donor.`, 'donation', '/recipient/requests');
    });
    return ok(donationView(d, true), 'Donation cancelled');
  }),
  http.delete(`${API}/donations/:id`, ({ request, params }) => {
    const [, e] = requireUser(request, ['admin']);
    if (e) return e;
    const i = db.donations.findIndex((d) => d._id === params.id);
    if (i < 0) return fail(404, 'Donation not found');
    const [d] = db.donations.splice(i, 1);
    db.requests = db.requests.filter((r) => r.donationId !== d._id);
    notify(d.donorId, 'Listing removed by admin', `Your listing "${d.foodName}" was removed by a moderator.`, 'donation', '/donor/donations');
    return ok(null, 'Donation deleted');
  }),

  // ---------- Requests ----------
  http.post(`${API}/donations/:id/requests`, async ({ request, params }) => {
    const [u, e] = requireUser(request, ['recipient']);
    if (e) return e;
    const d = byId(db.donations, params.id);
    if (!d) return fail(404, 'Donation not found');
    if (new Date(d.availableUntil) <= new Date() || d.status === 'expired') return conflict('This listing has expired');
    if (d.status !== 'available') return conflict(`This listing is ${d.status}, not available`);
    const b = await request.json();
    if (b.requestedQuantity > d.quantity) return fail(422, 'Requested quantity exceeds what is available', [{ field: 'body.requestedQuantity', message: `At most ${d.quantity} ${d.unit} available` }]);
    if (db.requests.some((r) => r.donationId === d._id && r.recipientId === u._id && ['pending', 'accepted', 'in_progress'].includes(r.status))) return conflict('You already have an open request for this listing');
    const r = { _id: newId(), donationId: d._id, donorId: d.donorId, recipientId: u._id, requestedQuantity: b.requestedQuantity, message: b.message || '', pickupMode: 'undecided', donorConfirmed: false, recipientConfirmed: false, statusHistory: [], createdAt: nowIso() };
    push(r, 'pending', u);
    db.requests.unshift(r);
    notify(d.donorId, 'New request for your food', `${u.organizationName || u.name} requested ${r.requestedQuantity} ${d.unit} of "${d.foodName}".`, 'request', `/donor/donations/${d._id}`);
    return ok(r, 'Request sent', 201);
  }),
  http.get(`${API}/requests/mine`, ({ request }) => {
    const [u, e] = requireUser(request, ['recipient']);
    if (e) return e;
    const url = new URL(request.url);
    const s = url.searchParams.get('status');
    const list = db.requests.filter((r) => r.recipientId === u._id && (!s || s === 'all' || r.status === s));
    const page = paginate(list, url);
    page.items = page.items.map((r) => requestView(r, u));
    return ok(page);
  }),
  http.get(`${API}/requests/incoming`, ({ request }) => {
    const [u, e] = requireUser(request, ['donor']);
    if (e) return e;
    const url = new URL(request.url);
    const s = url.searchParams.get('status');
    const did = url.searchParams.get('donationId');
    const list = db.requests.filter((r) => r.donorId === u._id && (!s || s === 'all' || r.status === s) && (!did || r.donationId === did));
    const page = paginate(list, url);
    page.items = page.items.map((r) => requestView(r, u));
    return ok(page);
  }),
  http.get(`${API}/requests/:id`, ({ request, params }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const r = byId(db.requests, params.id);
    if (!r) return fail(404, 'Request not found');
    return ok(requestView(r, u));
  }),
  http.patch(`${API}/requests/:id/:action`, async ({ request, params }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const r = byId(db.requests, params.id);
    if (!r) return fail(404, 'Request not found');
    const d = byId(db.donations, r.donationId);
    const body = await request.json().catch(() => ({}));
    const del = db.deliveries.find((x) => x.requestId === r._id && x.status !== 'cancelled');
    switch (params.action) {
      case 'approve': {
        if (u._id !== r.donorId) return fail(403, 'Only the donor can approve');
        if (r.status !== 'pending') return conflict(`Illegal request status transition: ${r.status} -> accepted`);
        if (d.status !== 'available') return conflict('This listing is no longer available');
        push(d, 'reserved', u, 'Request approved');
        push(r, 'accepted', u, body.reason);
        db.requests.filter((o) => o.donationId === d._id && o.status === 'pending').forEach((o) => {
          o.decisionReason = 'Another request was approved';
          push(o, 'rejected', u, o.decisionReason);
          notify(o.recipientId, 'Request not approved', `"${d.foodName}" was given to another organisation.`, 'request', '/recipient/requests');
        });
        notify(r.recipientId, 'Request approved', `Your request for "${d.foodName}" was approved.`, 'request', `/recipient/requests/${r._id}`);
        notify(db.users.filter((x) => x.role === 'volunteer').map((x) => x._id), 'New pickup available', `"${d.foodName}" needs a volunteer.`, 'delivery', '/volunteer/available');
        return ok(requestView(r, u), 'Request approved');
      }
      case 'reject':
        if (u._id !== r.donorId) return fail(403, 'Only the donor can reject');
        if (r.status !== 'pending') return conflict(`Illegal request status transition: ${r.status} -> rejected`);
        r.decisionReason = body.reason || '';
        push(r, 'rejected', u, body.reason);
        notify(r.recipientId, 'Request rejected', `Your request for "${d.foodName}" was rejected.`, 'request', `/recipient/requests/${r._id}`);
        return ok(r, 'Request rejected');
      case 'cancel':
        if (u._id !== r.recipientId) return fail(403, 'Not yours');
        if (r.status !== 'pending') return conflict('Only pending requests can be cancelled');
        push(r, 'cancelled', u, 'Cancelled by recipient');
        notify(r.donorId, 'Request withdrawn', `${u.organizationName || u.name} withdrew their request.`, 'request', `/donor/donations/${d._id}`);
        return ok(r, 'Request cancelled');
      case 'pickup-mode':
        if (u._id !== r.recipientId) return fail(403, 'Not yours');
        if (r.status !== 'accepted') return conflict('Pickup mode can only be chosen after approval');
        if (body.mode === 'self') {
          r.pickupMode = 'self';
          push(r, 'in_progress', u, 'Recipient will collect it (self-pickup)');
          notify(r.donorId, 'Self-pickup chosen', `${u.organizationName} will collect the food themselves.`, 'request', `/donor/donations/${d._id}`);
        } else r.pickupMode = 'volunteer';
        return ok(r, 'Updated');
      case 'confirm': {
        if (r.status !== 'in_progress') return conflict(r.status === 'accepted' ? 'Choose self-pickup or wait for a volunteer first' : `Cannot confirm a ${r.status} request`);
        if (u._id === r.donorId) {
          r.donorConfirmed = true;
          if (d.status === 'reserved') push(d, 'collected', u, 'Handover confirmed by donor');
          return ok(r, 'Handover confirmed');
        }
        if (u._id !== r.recipientId) return fail(403, 'Not yours');
        if (r.pickupMode !== 'self' && del?.status !== 'delivered') return conflict('You can confirm receipt once the volunteer marks it delivered');
        r.recipientConfirmed = true;
        push(r, 'completed', u, 'Receipt confirmed');
        if (d.status === 'reserved') push(d, 'collected', u);
        push(d, 'completed', u, 'Received by recipient');
        notify([r.donorId, del?.volunteerId], 'Food received', `${u.organizationName} confirmed receiving "${d.foodName}".`, 'request', `/donor/donations/${d._id}`);
        return ok(r, 'Receipt confirmed');
      }
      default:
        return fail(404, 'Unknown action');
    }
  }),

  // ---------- Deliveries ----------
  http.get(`${API}/deliveries/available`, ({ request }) => {
    const [u, e] = requireUser(request, ['volunteer']);
    if (e) return e;
    const taken = db.deliveries.filter((x) => x.status !== 'cancelled').map((x) => x.requestId);
    const rows = db.requests
      .filter((r) => r.status === 'accepted' && r.pickupMode !== 'self' && !taken.includes(r._id))
      .map((r) => {
        const d = byId(db.donations, r.donationId);
        const rec = userById(r.recipientId);
        return {
          requestId: r._id,
          requestedQuantity: r.requestedQuantity,
          donation: donationView(d, false),
          recipient: { ...summary(rec), location: approx(rec.location) },
          distanceToPickupKm: u.location ? km(u.location.coordinates, d.pickupLocation.coordinates) : null,
          routeKm: rec.location ? km(d.pickupLocation.coordinates, rec.location.coordinates) : null,
        };
      })
      .sort((a, b) => (a.distanceToPickupKm ?? 0) - (b.distanceToPickupKm ?? 0));
    return ok(paginate(rows, new URL(request.url)));
  }),
  http.post(`${API}/deliveries/:requestId/accept`, ({ request, params }) => {
    const [u, e] = requireUser(request, ['volunteer']);
    if (e) return e;
    const r = byId(db.requests, params.requestId);
    if (!r) return fail(404, 'Request not found');
    if (r.status !== 'accepted' || r.pickupMode === 'self') return conflict('This task is no longer available');
    r.pickupMode = 'volunteer';
    push(r, 'in_progress', u, 'Volunteer assigned');
    const x = { _id: newId(), requestId: r._id, volunteerId: u._id, statusHistory: [], createdAt: nowIso() };
    push(x, 'assigned', u);
    db.deliveries.unshift(x);
    notify([r.donorId, r.recipientId], 'Volunteer assigned', `${u.name} will deliver your food.`, 'delivery', `/recipient/requests/${r._id}`);
    return ok(x, 'Task accepted', 201);
  }),
  http.get(`${API}/deliveries/mine`, ({ request }) => {
    const [u, e] = requireUser(request, ['volunteer']);
    if (e) return e;
    const url = new URL(request.url);
    const s = url.searchParams.get('status');
    const list = db.deliveries.filter((x) => x.volunteerId === u._id && (!s || s === 'all' || (s === 'active' ? ['assigned', 'picked_up'].includes(x.status) : x.status === s)));
    const page = paginate(list, url);
    page.items = page.items.map(deliveryView);
    return ok(page);
  }),
  http.get(`${API}/deliveries/:id`, ({ request, params }) => {
    const [, e] = requireUser(request);
    if (e) return e;
    const x = byId(db.deliveries, params.id);
    return x ? ok(deliveryView(x)) : fail(404, 'Delivery not found');
  }),
  http.patch(`${API}/deliveries/:id/status`, async ({ request, params }) => {
    const [u, e] = requireUser(request, ['volunteer', 'admin']);
    if (e) return e;
    const x = byId(db.deliveries, params.id);
    if (!x) return fail(404, 'Delivery not found');
    const { status, remarks } = await request.json();
    const allowed = { assigned: ['picked_up', 'cancelled'], picked_up: ['delivered'] };
    if (!allowed[x.status]?.includes(status)) return conflict(`Illegal delivery status transition: ${x.status} -> ${status}`);
    const r = byId(db.requests, x.requestId);
    const d = byId(db.donations, r.donationId);
    if (remarks) x.remarks = remarks;
    push(x, status, u, remarks);
    if (status === 'picked_up') {
      x.pickupTime = nowIso();
      if (d.status === 'reserved') push(d, 'collected', u, 'Picked up by volunteer');
    } else if (status === 'delivered') x.deliveryTime = nowIso();
    else {
      r.pickupMode = 'undecided';
      push(r, 'accepted', u, 'Volunteer withdrew');
    }
    notify([r.donorId, r.recipientId], `Delivery ${status.replace('_', ' ')}`, `"${d.foodName}" is now ${status.replace('_', ' ')}.`, 'delivery', `/recipient/requests/${r._id}`);
    return ok(deliveryView(x), 'Delivery updated');
  }),

  // ---------- Notifications ----------
  http.get(`${API}/notifications`, ({ request }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const url = new URL(request.url);
    const mine = db.notifications.filter((n) => n.userId === u._id);
    const list = url.searchParams.get('unread') === 'true' ? mine.filter((n) => !n.read) : mine;
    return ok({ ...paginate(list, url), unreadCount: mine.filter((n) => !n.read).length });
  }),
  http.patch(`${API}/notifications/read-all`, ({ request }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    db.notifications.forEach((n) => n.userId === u._id && (n.read = true));
    return ok({ updated: true });
  }),
  http.patch(`${API}/notifications/:id/read`, ({ request, params }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const n = db.notifications.find((x) => x._id === params.id && x.userId === u._id);
    if (!n) return fail(404, 'Notification not found');
    n.read = true;
    return ok(n);
  }),

  // ---------- Users ----------
  http.get(`${API}/users/profile`, ({ request }) => {
    const [u, e] = requireUser(request);
    return e || ok({ user: publicUser(u) });
  }),
  http.put(`${API}/users/profile`, async ({ request }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const { lat, lng, address, ...b } = await request.json();
    Object.assign(u, b);
    if (address) u.address = { ...u.address, ...address };
    if (lat != null) u.location = { type: 'Point', coordinates: [lng, lat] };
    return ok({ user: publicUser(u) }, 'Profile updated');
  }),
  http.patch(`${API}/users/password`, async ({ request }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const b = await request.json();
    if (db.passwords[u._id] !== b.currentPassword) return fail(422, 'Validation failed', [{ field: 'body.currentPassword', message: 'Current password is incorrect' }]);
    db.passwords[u._id] = b.newPassword;
    return ok(null, 'Password changed');
  }),
  http.get(`${API}/users/nearby-recipients`, ({ request }) => {
    const [u, e] = requireUser(request, ['donor']);
    if (e) return e;
    const radius = Number(new URL(request.url).searchParams.get('radius')) || 10;
    const items = db.users
      .filter((x) => x.role === 'recipient' && x.location && !x.isBlocked)
      .map((x) => ({ ...summary(x), location: approx(x.location), distanceKm: km(u.location?.coordinates, x.location.coordinates), completedPickups: db.requests.filter((r) => r.recipientId === x._id && r.status === 'completed').length }))
      .filter((x) => x.distanceKm != null && x.distanceKm <= radius)
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return ok({ items, total: items.length, page: 1, limit: items.length || 1 });
  }),
  http.get(`${API}/users`, ({ request }) => {
    const [, e] = requireUser(request, ['admin']);
    if (e) return e;
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const role = url.searchParams.get('role');
    const blocked = url.searchParams.get('blocked');
    const list = db.users
      .filter((x) => (!role || x.role === role) && (!blocked || String(x.isBlocked) === blocked))
      .filter((x) => !q || [x.name, x.email, x.organizationName].some((v) => (v || '').toLowerCase().includes(q)));
    return ok(paginate(list, url));
  }),
  http.patch(`${API}/users/:id/block`, async ({ request, params }) => {
    const [, e] = requireUser(request, ['admin']);
    if (e) return e;
    const x = userById(params.id);
    if (!x) return fail(404, 'User not found');
    if (x.role === 'admin') return fail(403, 'Administrators cannot be blocked');
    x.isBlocked = (await request.json()).blocked;
    return ok(x, x.isBlocked ? 'User blocked' : 'User unblocked');
  }),
  http.delete(`${API}/users/:id`, ({ request, params }) => {
    const [, e] = requireUser(request, ['admin']);
    if (e) return e;
    const x = userById(params.id);
    if (!x) return fail(404, 'User not found');
    if (x.role === 'admin') return fail(403, 'Administrators cannot be deleted');
    db.users = db.users.filter((y) => y._id !== x._id);
    return ok(null, 'User deleted');
  }),

  // ---------- Complaints ----------
  http.post(`${API}/complaints`, async ({ request }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const c = { _id: newId(), ...(await request.json()), raisedBy: u._id, status: 'open', adminNote: '', createdAt: nowIso() };
    db.complaints.unshift(c);
    notify(db.users.filter((x) => x.role === 'admin').map((x) => x._id), 'New complaint', c.subject, 'complaint', '/admin/complaints');
    return ok(c, 'Complaint submitted', 201);
  }),
  http.get(`${API}/complaints`, ({ request }) => {
    const [u, e] = requireUser(request);
    if (e) return e;
    const url = new URL(request.url);
    const s = url.searchParams.get('status');
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const list = db.complaints
      .filter((c) => (u.role === 'admin' || c.raisedBy === u._id) && (!s || s === 'all' || c.status === s) && (!q || c.subject.toLowerCase().includes(q)))
      .map((c) => ({ ...c, raisedBy: summary(userById(c.raisedBy), true), againstUser: summary(userById(c.againstUser), true), donationId: c.donationId && byId(db.donations, c.donationId) }));
    return ok(paginate(list, url));
  }),
  http.patch(`${API}/complaints/:id`, async ({ request, params }) => {
    const [, e] = requireUser(request, ['admin']);
    if (e) return e;
    const c = byId(db.complaints, params.id);
    if (!c) return fail(404, 'Complaint not found');
    Object.assign(c, await request.json());
    notify(c.raisedBy, `Complaint ${c.status}`, `"${c.subject}" is now ${c.status}.`, 'complaint', '/complaints/new');
    return ok(c, 'Complaint updated');
  }),

  // ---------- Admin ----------
  http.get(`${API}/admin/stats`, ({ request }) => {
    const [, e] = requireUser(request, ['admin']);
    if (e) return e;
    const count = (list, key) => list.reduce((m, x) => ({ ...m, [x[key]]: (m[x[key]] || 0) + 1 }), {});
    const usersByRole = { donor: 0, recipient: 0, volunteer: 0, admin: 0, ...count(db.users, 'role') };
    const ds = count(db.donations, 'status');
    const rs = count(db.requests, 'status');
    const days = Array.from({ length: 30 }, (_, i) => {
      const day = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10);
      return { date: day, count: db.donations.filter((d) => d.createdAt.slice(0, 10) === day).length };
    });
    return ok({
      usersByRole,
      totalUsers: db.users.length,
      activeDonations: (ds.available || 0) + (ds.reserved || 0) + (ds.collected || 0),
      completedRedistributions: rs.completed || 0,
      pendingRequests: rs.pending || 0,
      openComplaints: db.complaints.filter((c) => ['open', 'reviewing'].includes(c.status)).length,
      donationsByStatus: ds,
      requestsByStatus: rs,
      donationsLast30Days: days,
      recentDonations: db.donations.slice(0, 5).map((d) => donationView(d, true)),
      recentRequests: db.requests.slice(0, 5).map((r) => ({ ...r, donationId: byId(db.donations, r.donationId), recipientId: summary(userById(r.recipientId)) })),
    });
  }),
  http.get(`${API}/admin/:what`, ({ request, params }) => {
    const [, e] = requireUser(request, ['admin']);
    if (e) return e;
    const url = new URL(request.url);
    const s = url.searchParams.get('status');
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const st = (x) => !s || s === 'all' || x.status === s;
    let list = [];
    if (params.what === 'donations') list = db.donations.filter(st).filter((d) => !q || d.foodName.toLowerCase().includes(q)).map((d) => donationView(d, true));
    else if (params.what === 'requests')
      list = db.requests.filter(st).map((r) => ({ ...r, donationId: byId(db.donations, r.donationId), recipientId: summary(userById(r.recipientId)), donorId: summary(userById(r.donorId)) }));
    else if (params.what === 'deliveries') {
      list = db.deliveries.filter(st).map((x) => {
        const r = byId(db.requests, x.requestId);
        return { ...x, volunteerId: summary(userById(x.volunteerId), true), requestId: r && { ...r, donationId: byId(db.donations, r.donationId), recipientId: summary(userById(r.recipientId)) } };
      });
    } else return fail(404, 'Not found');
    return ok(paginate(list, url));
  }),
];
