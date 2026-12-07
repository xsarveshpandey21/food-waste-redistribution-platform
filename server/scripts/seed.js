/*
 * npm run seed: wipes the database and creates demo data around Lucknow (26.8467, 80.9462).
 *   admin@foodshare.test / Admin@123   (also admin@demo.test / Demo@1234)
 *   donor@demo.test, ngo@demo.test, volunteer@demo.test (+2 more of each role) / Demo@1234
 */
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Donation, Request, Delivery, Notification, Complaint } = require('../src/models');
const { toPoint } = require('../src/models/shared');

const H = 3600 * 1000;
const now = Date.now();
const at = (hoursFromNow) => new Date(now + hoursFromNow * H);
const PASSWORD = 'Demo@1234';

const hist = (steps) =>
  steps.map(([status, hoursAgo, actor, note]) => ({
    status,
    at: at(-hoursAgo),
    by: actor?._id,
    byName: actor ? actor.organizationName || actor.name : 'System',
    byRole: actor ? actor.role : 'system',
    note,
  }));

async function makeUser(data, password = PASSWORD) {
  const u = new User({ ...data, location: toPoint(data.lat, data.lng) });
  await u.setPassword(password);
  return u.save();
}

async function seed() {
  await connectDB(env.mongoUri);
  await Promise.all([User, Donation, Request, Delivery, Notification, Complaint].map((m) => m.deleteMany({})));

  const addr = (line1, pincode) => ({ line1, city: 'Lucknow', state: 'Uttar Pradesh', pincode });

  // ---------- Users ----------
  const admin = await makeUser(
    { name: 'Platform Admin', email: 'admin@foodshare.test', role: 'admin', phone: '9000000000', address: addr('Vidhan Sabha Marg', '226001'), lat: 26.8467, lng: 80.9462 },
    'Admin@123',
  );
  await makeUser({ name: 'Demo Admin', email: 'admin@demo.test', role: 'admin', phone: '9000000001', address: addr('Vidhan Sabha Marg', '226001'), lat: 26.8467, lng: 80.9462 });

  const donors = [
    await makeUser({ name: 'Rahul Verma', organizationName: 'Annapurna Restaurant', email: 'donor@demo.test', role: 'donor', phone: '9811111111', address: addr('12 Hazratganj', '226001'), lat: 26.8506, lng: 80.9466 }),
    await makeUser({ name: 'Priya Kapoor', organizationName: 'Hotel Clarks Avadh', email: 'clarks@demo.test', role: 'donor', phone: '9811111112', address: addr('8 MG Marg', '226001'), lat: 26.8556, lng: 80.9406 }),
    await makeUser({ name: 'Amit Srivastava', organizationName: 'Gomti Hostel Mess', email: 'hostel@demo.test', role: 'donor', phone: '9811111113', address: addr('Gomti Nagar Extension', '226010'), lat: 26.8601, lng: 80.9992 }),
  ];
  const ngos = [
    await makeUser({ name: 'Sunita Sharma', organizationName: 'Seva Food Bank', email: 'ngo@demo.test', role: 'recipient', phone: '9822222221', address: addr('4 Aminabad Road', '226018'), lat: 26.8412, lng: 80.9302 }),
    await makeUser({ name: 'Mohd. Arif', organizationName: 'Roti Ghar Shelter', email: 'rotighar@demo.test', role: 'recipient', phone: '9822222222', address: addr('Chowk', '226003'), lat: 26.8721, lng: 80.9124 }),
    await makeUser({ name: 'Kavita Singh', organizationName: 'Asha Children Home', email: 'asha@demo.test', role: 'recipient', phone: '9822222223', address: addr('Alambagh', '226005'), lat: 26.8198, lng: 80.9061 }),
  ];
  const vols = [
    await makeUser({ name: 'Ravi Kumar', email: 'volunteer@demo.test', role: 'volunteer', phone: '9833333331', address: addr('7 Gomti Nagar', '226010'), lat: 26.8564, lng: 80.9707 }),
    await makeUser({ name: 'Neha Singh', email: 'neha@demo.test', role: 'volunteer', phone: '9833333332', address: addr('Indira Nagar', '226016'), lat: 26.8721, lng: 80.9921 }),
    await makeUser({ name: 'Vikas Yadav', email: 'vikas@demo.test', role: 'volunteer', phone: '9833333333', address: addr('Aliganj', '226024'), lat: 26.8899, lng: 80.9372 }),
  ];
  const [d1, d2, d3] = donors;
  const [n1, n2, n3] = ngos;
  const [v1, v2] = vols;

  // ---------- Donations ----------
  // [donor, foodName, category, qty, unit, area, line, lat, lng, fromH, untilH, status, historySteps]
  const spec = [
    [d1, 'Veg biryani', 'cooked', 40, 'plates', 'Hazratganj', '12 Hazratganj, near Sahu Cinema', 26.8506, 80.9466, -1, 5, 'available'],
    [d1, 'Dal makhani and rotis', 'cooked', 25, 'plates', 'Hazratganj', '12 Hazratganj, near Sahu Cinema', 26.8509, 80.9471, -0.5, 3, 'available'],
    [d2, 'Breakfast buffet pastries', 'bakery', 60, 'packets', 'MG Marg', 'Hotel Clarks Avadh, 8 MG Marg', 26.8556, 80.9406, -2, 10, 'available'],
    [d2, 'Fresh fruit platter', 'fruits-veg', 12, 'kg', 'MG Marg', 'Hotel Clarks Avadh, 8 MG Marg', 26.8551, 80.9411, -1, 1.5, 'available'],
    [d3, 'Rice and rajma', 'cooked', 80, 'plates', 'Gomti Nagar', 'Gomti Hostel Mess, Block C', 26.8601, 80.9992, -0.5, 6, 'available'],
    [d3, 'Packaged biscuits', 'packaged', 150, 'packets', 'Gomti Nagar', 'Gomti Hostel Mess, Block C', 26.8605, 80.9988, -3, 72, 'available'],
    [d1, 'Buttermilk', 'beverages', 20, 'litres', 'Hazratganj', '12 Hazratganj', 26.8503, 80.9460, -1, 4, 'available'],
    [d2, 'Paneer curry', 'cooked', 30, 'plates', 'MG Marg', 'Hotel Clarks Avadh, 8 MG Marg', 26.8556, 80.9406, -6, 4, 'reserved'],
    [d3, 'Chole bhature', 'cooked', 45, 'plates', 'Gomti Nagar', 'Gomti Hostel Mess, Block C', 26.8601, 80.9992, -5, 3, 'collected'],
    [d1, 'Wedding sweets', 'bakery', 10, 'kg', 'Hazratganj', '12 Hazratganj', 26.8506, 80.9466, -50, -30, 'completed'],
    [d2, 'Conference lunch boxes', 'packaged', 70, 'packets', 'MG Marg', 'Hotel Clarks Avadh, 8 MG Marg', 26.8556, 80.9406, -100, -80, 'completed'],
    [d3, 'Vegetable pulao', 'cooked', 35, 'plates', 'Gomti Nagar', 'Gomti Hostel Mess, Block C', 26.8601, 80.9992, -30, -20, 'expired'],
    [d1, 'Leftover salad', 'fruits-veg', 5, 'kg', 'Hazratganj', '12 Hazratganj', 26.8506, 80.9466, -20, -12, 'cancelled'],
    [d2, 'Raw rice sacks', 'raw', 50, 'kg', 'MG Marg', 'Hotel Clarks Avadh store room', 26.8556, 80.9406, 2, 96, 'draft'],
    [d3, 'Milk packets', 'beverages', 30, 'litres', 'Gomti Nagar', 'Gomti Hostel Mess, Block C', 26.8601, 80.9992, -4, 2, 'reserved'],
  ];
  const lifecycle = {
    draft: ['draft'],
    available: ['available'],
    reserved: ['available', 'reserved'],
    collected: ['available', 'reserved', 'collected'],
    completed: ['available', 'reserved', 'collected', 'completed'],
    expired: ['available', 'expired'],
    cancelled: ['available', 'cancelled'],
  };

  const donations = [];
  for (const [donor, foodName, category, qty, unit, area, line, lat, lng, fromH, untilH, status] of spec) {
    const steps = lifecycle[status].map((s, i, arr) => [
      s,
      Math.max(0.1, -fromH - i * ((-fromH) / (arr.length + 1))),
      s === 'expired' ? null : donor,
      s === 'expired' ? 'Use-by time passed' : undefined,
    ]);
    donations.push(
      await Donation.create({
        donorId: donor._id,
        foodName,
        category,
        description: `${foodName} from ${donor.organizationName}. Stored properly, packed for transport.`,
        quantity: qty,
        initialQuantity: qty,
        unit,
        preparedAt: at(fromH - 1),
        availableFrom: at(fromH),
        availableUntil: at(untilH),
        pickupAddress: `${line}, Lucknow`,
        pickupArea: area,
        pickupLocation: toPoint(lat, lng),
        pickupInstructions: 'Ask at the reception / kitchen entrance. Bring your own containers.',
        status,
        statusHistory: hist(steps),
        createdAt: at(fromH),
      }),
    );
  }
  const byName = (n) => donations.find((d) => d.foodName === n);

  // ---------- Requests & deliveries ----------
  const mkReq = (donation, recipient, qty, status, extra = {}, steps = [['pending', 3, recipient]]) =>
    Request.create({
      donationId: donation._id,
      donorId: donation.donorId,
      recipientId: recipient._id,
      requestedQuantity: qty,
      message: `We can use ${qty} ${donation.unit} for our evening meal service.`,
      status,
      statusHistory: hist(steps),
      ...extra,
    });

  const donorOf = (d) => donors.find((x) => String(x._id) === String(d.donorId));

  // Pending requests on available listings (donor inbox)
  await mkReq(byName('Veg biryani'), n1, 30, 'pending');
  await mkReq(byName('Veg biryani'), n2, 20, 'pending');
  await mkReq(byName('Breakfast buffet pastries'), n3, 40, 'pending');
  await mkReq(byName('Rice and rajma'), n1, 50, 'pending');

  // Reserved: accepted, waiting for a volunteer (shows in Available Pickups)
  const paneer = byName('Paneer curry');
  await mkReq(paneer, n1, 30, 'accepted', { pickupMode: 'undecided' }, [
    ['pending', 5, n1], ['accepted', 4, donorOf(paneer), 'Please collect before 8 pm'],
  ]);
  await mkReq(paneer, n3, 15, 'rejected', { decisionReason: 'Another request was approved' }, [
    ['pending', 5, n3], ['rejected', 4, donorOf(paneer), 'Another request was approved'],
  ]);

  // Reserved: volunteer assigned (in progress)
  const milk = byName('Milk packets');
  const milkReq = await mkReq(milk, n3, 30, 'in_progress', { pickupMode: 'volunteer' }, [
    ['pending', 3.5, n3], ['accepted', 3, donorOf(milk)], ['in_progress', 2, v2, 'Volunteer assigned'],
  ]);
  await Delivery.create({ requestId: milkReq._id, volunteerId: v2._id, status: 'assigned', statusHistory: hist([['assigned', 2, v2]]) });

  // Collected: picked up by volunteer, on the way
  const chole = byName('Chole bhature');
  const choleReq = await mkReq(chole, n2, 45, 'in_progress', { pickupMode: 'volunteer' }, [
    ['pending', 4.5, n2], ['accepted', 4, donorOf(chole)], ['in_progress', 3, v1, 'Volunteer assigned'],
  ]);
  await Delivery.create({
    requestId: choleReq._id, volunteerId: v1._id, status: 'picked_up', pickupTime: at(-1),
    statusHistory: hist([['assigned', 3, v1], ['picked_up', 1, v1, 'Collected 45 plates']]),
  });

  // Completed redistributions
  for (const [name, ngo, vol] of [['Wedding sweets', n1, v1], ['Conference lunch boxes', n2, v2]]) {
    const d = byName(name);
    const r = await mkReq(d, ngo, d.initialQuantity, 'completed', { pickupMode: 'volunteer', recipientConfirmed: true, donorConfirmed: true }, [
      ['pending', 60, ngo], ['accepted', 58, donorOf(d)], ['in_progress', 56, vol, 'Volunteer assigned'], ['completed', 50, ngo, 'Receipt confirmed'],
    ]);
    await Delivery.create({
      requestId: r._id, volunteerId: vol._id, status: 'delivered', pickupTime: at(-55), deliveryTime: at(-52), remarks: 'Handed to the kitchen in-charge',
      statusHistory: hist([['assigned', 56, vol], ['picked_up', 55, vol], ['delivered', 52, vol]]),
    });
  }
  // Rejected because listing expired
  await mkReq(byName('Vegetable pulao'), n3, 20, 'rejected', { decisionReason: 'The listing expired' }, [
    ['pending', 25, n3], ['rejected', 20, null, 'The listing expired'],
  ]);

  // ---------- Notifications ----------
  const notes = [
    [d1, 'New request for your food', 'Seva Food Bank requested 30 plates of "Veg biryani".', 'request', `/donor/donations/${byName('Veg biryani')._id}`],
    [d1, 'New request for your food', 'Roti Ghar Shelter requested 20 plates of "Veg biryani".', 'request', `/donor/donations/${byName('Veg biryani')._id}`],
    [n1, 'Request approved', 'Your request for "Paneer curry" was approved. Choose self-pickup or wait for a volunteer.', 'request', '/recipient/requests'],
    [n2, 'Delivery picked up', 'Ravi Kumar picked up "Chole bhature" and is on the way.', 'delivery', '/recipient/requests'],
    [v1, 'New pickup available', '"Paneer curry" needs a volunteer for delivery.', 'delivery', '/volunteer/available'],
    [v2, 'New pickup available', '"Paneer curry" needs a volunteer for delivery.', 'delivery', '/volunteer/available'],
    [admin, 'New complaint', 'Food arrived cold', 'complaint', '/admin/complaints'],
  ];
  await Notification.insertMany(notes.map(([u, title, message, type, link]) => ({ userId: u._id, title, message, type, link })));
  await Notification.create({ userId: n1._id, title: 'Food received', message: 'You confirmed receiving "Wedding sweets".', type: 'request', link: '/recipient/requests', read: true });

  // ---------- Complaints ----------
  await Complaint.create({ raisedBy: n2._id, againstUser: d2._id, donationId: byName('Conference lunch boxes')._id, subject: 'Food arrived cold', description: 'The lunch boxes were cold on arrival; please ask donors to share pickup windows earlier.' });
  await Complaint.create({ raisedBy: v1._id, subject: 'Wrong pickup pin', description: 'The map pin for one listing was 300 m from the actual kitchen entrance.', status: 'reviewing', adminNote: 'Asked donor to correct the pin' });
  await Complaint.create({ raisedBy: d1._id, againstUser: n3._id, subject: 'No-show on pickup', description: 'Recipient did not arrive for a confirmed self-pickup last week.', status: 'resolved', adminNote: 'NGO apologised; will confirm by phone next time.' });

  const counts = await Promise.all([User, Donation, Request, Delivery, Notification, Complaint].map((m) => m.countDocuments()));
  console.log('[seed] done:', ['users', 'donations', 'requests', 'deliveries', 'notifications', 'complaints'].map((k, i) => `${counts[i]} ${k}`).join(', '));
  console.log('[seed] logins: admin@foodshare.test / Admin@123 ; donor@demo.test, ngo@demo.test, volunteer@demo.test, admin@demo.test / Demo@1234');
}

seed()
  .catch((err) => {
    console.error('[seed] failed:', err);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
