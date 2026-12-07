import { db, newId } from './db';

// Demo listings, requests, deliveries, notifications and complaints around Lucknow.
const H = 3600 * 1000;
const now = Date.now();
const iso = (hoursFromNow) => new Date(now + hoursFromNow * H).toISOString();
const point = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });
const user = (email) => db.users.find((u) => u.email === email);
const step = (status, hoursAgo, actor, note) => ({
  status,
  at: iso(-hoursAgo),
  by: actor?._id,
  byName: actor ? actor.organizationName || actor.name : 'System',
  byRole: actor ? actor.role : 'system',
  note,
});

export function seedMockData() {
  if (db.donations.length) return;
  const d1 = user('donor@demo.test');
  const d2 = user('clarks@demo.test');
  const n1 = user('ngo@demo.test');
  const n2 = user('rotighar@demo.test');
  const n3 = user('asha@demo.test');
  const v1 = user('volunteer@demo.test');
  const v2 = user('neha@demo.test');
  const admin = user('admin@demo.test');

  const mk = (donor, foodName, category, qty, unit, area, lat, lng, fromH, untilH, status, chain) => {
    const d = {
      _id: newId(),
      donorId: donor._id,
      foodName,
      category,
      description: `${foodName} from ${donor.organizationName}. Packed for transport.`,
      quantity: qty,
      initialQuantity: qty,
      unit,
      preparedAt: iso(fromH - 1),
      availableFrom: iso(fromH),
      availableUntil: iso(untilH),
      pickupAddress: `${area} main road, Lucknow`,
      pickupArea: area,
      pickupLocation: point(lat, lng),
      pickupInstructions: 'Ask at the kitchen entrance. Bring containers.',
      imageUrl: '',
      status,
      statusHistory: (chain || [status]).map((s, i, a) => step(s, Math.max(0.2, -fromH - i * 0.5 * (a.length - i)), s === 'expired' ? null : donor)),
      createdAt: iso(fromH),
      updatedAt: iso(fromH),
    };
    db.donations.push(d);
    return d;
  };

  mk(d1, 'Veg biryani', 'cooked', 40, 'plates', 'Hazratganj', 26.8506, 80.9466, -1, 5, 'available');
  mk(d1, 'Dal makhani and rotis', 'cooked', 25, 'plates', 'Hazratganj', 26.8509, 80.9471, -0.5, 3, 'available');
  mk(d2, 'Breakfast buffet pastries', 'bakery', 60, 'packets', 'MG Marg', 26.8556, 80.9406, -2, 10, 'available');
  mk(d2, 'Fresh fruit platter', 'fruits-veg', 12, 'kg', 'MG Marg', 26.8551, 80.9411, -1, 1.5, 'available');
  mk(d1, 'Buttermilk', 'beverages', 20, 'litres', 'Hazratganj', 26.8503, 80.946, -1, 4, 'available');
  mk(d2, 'Packaged biscuits', 'packaged', 150, 'packets', 'Gomti Nagar', 26.8605, 80.9988, -3, 72, 'available');
  const paneer = mk(d2, 'Paneer curry', 'cooked', 30, 'plates', 'MG Marg', 26.8556, 80.9406, -6, 4, 'reserved', ['available', 'reserved']);
  const chole = mk(d1, 'Chole bhature', 'cooked', 45, 'plates', 'Hazratganj', 26.8501, 80.9455, -5, 3, 'collected', ['available', 'reserved', 'collected']);
  const sweets = mk(d1, 'Wedding sweets', 'bakery', 10, 'kg', 'Hazratganj', 26.8506, 80.9466, -50, -30, 'completed', ['available', 'reserved', 'collected', 'completed']);
  mk(d2, 'Vegetable pulao', 'cooked', 35, 'plates', 'MG Marg', 26.8556, 80.9406, -30, -20, 'expired', ['available', 'expired']);
  mk(d2, 'Raw rice sacks', 'raw', 50, 'kg', 'MG Marg', 26.8556, 80.9406, 2, 96, 'draft');
  mk(d1, 'Leftover salad', 'fruits-veg', 5, 'kg', 'Hazratganj', 26.8506, 80.9466, -20, -12, 'cancelled', ['available', 'cancelled']);

  const veg = db.donations[0];
  const pastries = db.donations[2];
  const req = (donation, recipient, qty, status, extra = {}, chain) => {
    const r = {
      _id: newId(),
      donationId: donation._id,
      donorId: donation.donorId,
      recipientId: recipient._id,
      requestedQuantity: qty,
      message: `We can use ${qty} ${donation.unit} for our evening meal service.`,
      pickupMode: 'undecided',
      decisionReason: '',
      donorConfirmed: false,
      recipientConfirmed: false,
      status,
      statusHistory: chain || [step('pending', 3, recipient)],
      createdAt: iso(-3),
      updatedAt: iso(-1),
      ...extra,
    };
    db.requests.push(r);
    return r;
  };
  req(veg, n1, 30, 'pending');
  req(veg, n2, 20, 'pending');
  req(pastries, n3, 40, 'pending');
  req(paneer, n1, 30, 'accepted', {}, [step('pending', 5, n1), step('accepted', 4, d2, 'Please collect before 8 pm')]);
  const choleReq = req(chole, n2, 45, 'in_progress', { pickupMode: 'volunteer' }, [step('pending', 4.5, n2), step('accepted', 4, d1), step('in_progress', 3, v1, 'Volunteer assigned')]);
  const sweetReq = req(sweets, n1, 10, 'completed', { pickupMode: 'volunteer', recipientConfirmed: true, donorConfirmed: true }, [
    step('pending', 60, n1),
    step('accepted', 58, d1),
    step('in_progress', 56, v2, 'Volunteer assigned'),
    step('completed', 50, n1, 'Receipt confirmed'),
  ]);

  db.deliveries.push(
    { _id: newId(), requestId: choleReq._id, volunteerId: v1._id, status: 'picked_up', pickupTime: iso(-1), remarks: '', statusHistory: [step('assigned', 3, v1), step('picked_up', 1, v1)], createdAt: iso(-3), updatedAt: iso(-1) },
    { _id: newId(), requestId: sweetReq._id, volunteerId: v2._id, status: 'delivered', pickupTime: iso(-55), deliveryTime: iso(-52), remarks: 'Handed to the kitchen in-charge', statusHistory: [step('assigned', 56, v2), step('picked_up', 55, v2), step('delivered', 52, v2)], createdAt: iso(-56), updatedAt: iso(-52) },
  );

  const note = (u, title, message, type, link, read = false, hoursAgo = 1) =>
    db.notifications.push({ _id: newId(), userId: u._id, title, message, type, link, read, createdAt: iso(-hoursAgo) });
  note(d1, 'New request for your food', 'Seva Food Bank requested 30 plates of "Veg biryani".', 'request', `/donor/donations/${veg._id}`);
  note(d1, 'New request for your food', 'Roti Ghar Shelter requested 20 plates of "Veg biryani".', 'request', `/donor/donations/${veg._id}`, false, 2);
  note(n1, 'Request approved', 'Your request for "Paneer curry" was approved. Choose self-pickup or wait for a volunteer.', 'request', '/recipient/requests');
  note(n1, 'Food received', 'You confirmed receiving "Wedding sweets".', 'request', '/recipient/requests', true, 50);
  note(v1, 'New pickup available', '"Paneer curry" needs a volunteer for delivery.', 'delivery', '/volunteer/available');
  note(admin, 'New complaint', 'Food arrived cold', 'complaint', '/admin/complaints');

  db.complaints.push(
    { _id: newId(), raisedBy: n2._id, againstUser: d2._id, donationId: sweets._id, subject: 'Food arrived cold', description: 'The food was cold on arrival; please share pickup windows earlier.', status: 'open', adminNote: '', createdAt: iso(-20) },
    { _id: newId(), raisedBy: v1._id, subject: 'Wrong pickup pin', description: 'The map pin for one listing was 300 m from the kitchen entrance.', status: 'reviewing', adminNote: 'Asked donor to correct the pin', createdAt: iso(-40) },
  );
}
