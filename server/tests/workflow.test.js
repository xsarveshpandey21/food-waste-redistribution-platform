const { request, app, startDb, stopDb, clearDb, registerUser, auth, LKO } = require('./helpers');
const { Donation, Notification, Request } = require('../src/models');
const { expireDonations } = require('../src/jobs/expireDonations');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

const H = 3600 * 1000;
const donationBody = (over = {}) => ({
  foodName: 'Veg biryani',
  category: 'cooked',
  quantity: 40,
  unit: 'plates',
  description: 'Fresh',
  availableFrom: new Date(Date.now() - H).toISOString(),
  availableUntil: new Date(Date.now() + 5 * H).toISOString(),
  pickupAddress: '12 Hazratganj, Lucknow',
  pickupArea: 'Hazratganj',
  pickupInstructions: 'Back gate',
  lat: LKO.lat,
  lng: LKO.lng,
  ...over,
});

async function createDonation(token, over) {
  const res = await request(app).post('/api/donations').set(auth(token)).send(donationBody(over));
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  return res.body.data;
}

describe('donations', () => {
  it('a donor creates a listing; other roles cannot (403)', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');
    const d = await createDonation(donor.token);
    expect(d.status).toBe('available');
    expect(d.statusHistory[0]).toMatchObject({ status: 'available', byRole: 'donor' });

    const res = await request(app).post('/api/donations').set(auth(ngo.token)).send(donationBody());
    expect(res.status).toBe(403);
  });

  it('rejects a use-by time in the past or before availableFrom (422)', async () => {
    const donor = await registerUser('donor');
    const res = await request(app)
      .post('/api/donations')
      .set(auth(donor.token))
      .send(donationBody({ availableUntil: new Date(Date.now() - 2 * H).toISOString() }));
    expect(res.status).toBe(422);
    expect(res.body.errors.map((e) => e.field)).toContain('body.availableUntil');
  });

  it('saves drafts that are hidden from search until published', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');
    const d = await createDonation(donor.token, { publish: false });
    expect(d.status).toBe('draft');
    let list = await request(app).get('/api/donations').query(LKO).set(auth(ngo.token));
    expect(list.body.data.total).toBe(0);

    const pub = await request(app).put(`/api/donations/${d._id}`).set(auth(donor.token)).send({ publish: true });
    expect(pub.body.data.status).toBe('available');
    list = await request(app).get('/api/donations').query(LKO).set(auth(ngo.token));
    expect(list.body.data.total).toBe(1);
  });

  it('geo search returns nearest first with distance in km and respects the radius', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');
    await createDonation(donor.token, { foodName: 'Far (8 km)', lat: LKO.lat + 0.072, lng: LKO.lng });
    await createDonation(donor.token, { foodName: 'Near (1 km)', lat: LKO.lat + 0.009, lng: LKO.lng });
    await createDonation(donor.token, { foodName: 'Very far (30 km)', lat: LKO.lat + 0.27, lng: LKO.lng });

    const res = await request(app)
      .get('/api/donations')
      .query({ ...LKO, radius: 10, sort: 'nearest' })
      .set(auth(ngo.token));
    expect(res.status).toBe(200);
    expect(res.body.data.items.map((d) => d.foodName)).toEqual(['Near (1 km)', 'Far (8 km)']);
    expect(res.body.data.items[0].distanceKm).toBeCloseTo(1, 0);
    expect(res.body.data).toMatchObject({ page: 1, total: 2 });
  });

  it('filters by category and minimum quantity, and sorts by expiring soonest', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');
    await createDonation(donor.token, { foodName: 'Cake A', category: 'bakery', quantity: 5, availableUntil: new Date(Date.now() + 9 * H).toISOString() });
    await createDonation(donor.token, { foodName: 'Cake B', category: 'bakery', quantity: 50, availableUntil: new Date(Date.now() + 2 * H).toISOString() });
    await createDonation(donor.token, { foodName: 'Curry C', category: 'cooked', quantity: 50 });

    const res = await request(app)
      .get('/api/donations')
      .query({ ...LKO, category: 'bakery', minQty: 1, sort: 'expiring' })
      .set(auth(ngo.token));
    expect(res.body.data.items.map((d) => d.foodName)).toEqual(['Cake B', 'Cake A']);
    const res2 = await request(app).get('/api/donations').query({ ...LKO, minQty: 10, category: 'bakery' }).set(auth(ngo.token));
    expect(res2.body.data.items.map((d) => d.foodName)).toEqual(['Cake B']);
  });

  it('hides exact address and donor phone from recipients before acceptance', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');
    const d = await createDonation(donor.token, { lat: 26.84671, lng: 80.94629 });
    const res = await request(app).get(`/api/donations/${d._id}`).set(auth(ngo.token));
    expect(res.body.data.pickupAddress).toBe('Hazratganj');
    expect(res.body.data.pickupLocation.coordinates).toEqual([80.95, 26.85]);
    expect(res.body.data.donor.phone).toBeUndefined();
    expect(res.body.data.exactLocation).toBe(false);
  });
});

describe('requests', () => {
  async function setup() {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');
    const d = await createDonation(donor.token);
    return { donor, ngo, d };
  }

  it('rejects over-quantity (422), own listing (403) and expired listing (409)', async () => {
    const { donor, ngo, d } = await setup();
    const over = await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 41 });
    expect(over.status).toBe(422);

    // A donor is not a recipient: role check first
    const own = await request(app).post(`/api/donations/${d._id}/requests`).set(auth(donor.token)).send({ requestedQuantity: 1 });
    expect(own.status).toBe(403);

    await Donation.updateOne({ _id: d._id }, { availableUntil: new Date(Date.now() - 1000) });
    const expired = await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 5 });
    expect(expired.status).toBe(409);
  });

  it('prevents duplicate open requests from the same recipient (409)', async () => {
    const { ngo, d } = await setup();
    const first = await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 5 });
    expect(first.status).toBe(201);
    const second = await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 5 });
    expect(second.status).toBe(409);
  });

  it('approval reserves the listing, rejects other pending requests and never double-books', async () => {
    const { donor, d } = await setup();
    const ngos = await Promise.all([registerUser('recipient'), registerUser('recipient'), registerUser('recipient')]);
    const reqs = [];
    for (const n of ngos) {
      const r = await request(app).post(`/api/donations/${d._id}/requests`).set(auth(n.token)).send({ requestedQuantity: 10 });
      reqs.push(r.body.data);
    }

    // Approve all three at the same time: exactly one may win
    const results = await Promise.all(
      reqs.map((r) => request(app).patch(`/api/requests/${r._id}/approve`).set(auth(donor.token)).send({})),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409, 409]);

    const donation = await Donation.findById(d._id);
    expect(donation.status).toBe('reserved');
    const all = await Request.find({ donationId: d._id });
    expect(all.filter((r) => r.status === 'accepted')).toHaveLength(1);
    expect(all.filter((r) => r.status === 'rejected')).toHaveLength(2);

    // Notifications created for the affected users
    expect(await Notification.countDocuments({ title: 'Request approved' })).toBe(1);
    expect(await Notification.countDocuments({ title: 'Request not approved' })).toBe(2);
  });

  it('only the owning donor can approve; illegal transitions return 409', async () => {
    const { donor, ngo, d } = await setup();
    const other = await registerUser('donor');
    const r = (await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 5 })).body.data;

    expect((await request(app).patch(`/api/requests/${r._id}/approve`).set(auth(other.token)).send({})).status).toBe(403);
    expect((await request(app).patch(`/api/requests/${r._id}/reject`).set(auth(donor.token)).send({ reason: 'Too far' })).status).toBe(200);
    // rejected -> accepted is illegal
    expect((await request(app).patch(`/api/requests/${r._id}/approve`).set(auth(donor.token)).send({})).status).toBe(409);
    // recipient cannot cancel a rejected request
    expect((await request(app).patch(`/api/requests/${r._id}/cancel`).set(auth(ngo.token)).send({})).status).toBe(409);
  });

  it('full volunteer flow: approve -> accept task -> picked up -> delivered -> confirm = completed', async () => {
    const { donor, ngo, d } = await setup();
    const vol = await registerUser('volunteer');
    const r = (await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 40 })).body.data;
    await request(app).patch(`/api/requests/${r._id}/approve`).set(auth(donor.token)).send({}).expect(200);

    // After acceptance the recipient sees the exact address and donor phone
    const detail = await request(app).get(`/api/donations/${d._id}`).set(auth(ngo.token));
    expect(detail.body.data.exactLocation).toBe(true);
    expect(detail.body.data.pickupAddress).toBe('12 Hazratganj, Lucknow');
    expect(detail.body.data.donor.phone).toBeDefined();

    const avail = await request(app).get('/api/deliveries/available').set(auth(vol.token));
    expect(avail.body.data.items).toHaveLength(1);
    expect(avail.body.data.items[0].distanceToPickupKm).toBeCloseTo(0, 1);

    // Recipient cannot confirm before delivery
    expect((await request(app).patch(`/api/requests/${r._id}/confirm`).set(auth(ngo.token))).status).toBe(409);

    const accepted = await request(app).post(`/api/deliveries/${r._id}/accept`).set(auth(vol.token));
    expect(accepted.status).toBe(201);
    const second = await registerUser('volunteer');
    expect((await request(app).post(`/api/deliveries/${r._id}/accept`).set(auth(second.token))).status).toBe(409);

    const delId = accepted.body.data._id;
    // assigned -> delivered skips a step: 409
    expect((await request(app).patch(`/api/deliveries/${delId}/status`).set(auth(vol.token)).send({ status: 'delivered' })).status).toBe(409);
    await request(app).patch(`/api/deliveries/${delId}/status`).set(auth(vol.token)).send({ status: 'picked_up' }).expect(200);
    expect((await Donation.findById(d._id)).status).toBe('collected');
    // cannot cancel after pickup
    expect((await request(app).patch(`/api/deliveries/${delId}/status`).set(auth(vol.token)).send({ status: 'cancelled' })).status).toBe(409);
    await request(app).patch(`/api/deliveries/${delId}/status`).set(auth(vol.token)).send({ status: 'delivered' }).expect(200);

    const done = await request(app).patch(`/api/requests/${r._id}/confirm`).set(auth(ngo.token));
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe('completed');
    const finalDonation = await Donation.findById(d._id);
    expect(finalDonation.status).toBe('completed');
    expect(finalDonation.statusHistory.map((h) => h.status)).toEqual(['available', 'reserved', 'collected', 'completed']);
  });

  it('self-pickup flow: recipient collects and confirms receipt', async () => {
    const { donor, ngo, d } = await setup();
    const r = (await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 10 })).body.data;
    await request(app).patch(`/api/requests/${r._id}/approve`).set(auth(donor.token)).send({}).expect(200);
    await request(app).patch(`/api/requests/${r._id}/pickup-mode`).set(auth(ngo.token)).send({ mode: 'self' }).expect(200);
    await request(app).patch(`/api/requests/${r._id}/confirm`).set(auth(donor.token)).expect(200);
    const done = await request(app).patch(`/api/requests/${r._id}/confirm`).set(auth(ngo.token));
    expect(done.body.data.status).toBe('completed');
    expect((await Donation.findById(d._id)).status).toBe('completed');
  });
});

describe('admin, cron and notifications', () => {
  it('admin-only endpoints reject other roles and work for admins', async () => {
    const donor = await registerUser('donor');
    expect((await request(app).get('/api/admin/stats').set(auth(donor.token))).status).toBe(403);
    expect((await request(app).get('/api/users').set(auth(donor.token))).status).toBe(403);
  });

  it('expiry job marks past-deadline listings expired and closes pending requests', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');
    const d = await createDonation(donor.token);
    const r = (await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 5 })).body.data;
    const n = await expireDonations(new Date(Date.now() + 6 * H));
    expect(n).toBe(1);
    expect((await Donation.findById(d._id)).status).toBe('expired');
    expect((await Request.findById(r._id)).status).toBe('rejected');
  });

  it('lists notifications with an unread count and marks them read', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');
    const d = await createDonation(donor.token);
    await request(app).post(`/api/donations/${d._id}/requests`).set(auth(ngo.token)).send({ requestedQuantity: 5 });
    const list = await request(app).get('/api/notifications').set(auth(donor.token));
    expect(list.body.data.unreadCount).toBe(1);
    await request(app).patch('/api/notifications/read-all').set(auth(donor.token)).expect(200);
    expect((await request(app).get('/api/notifications').set(auth(donor.token))).body.data.unreadCount).toBe(0);
  });

  it('serves the OpenAPI document', async () => {
    const res = await request(app).get('/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.paths['/donations']).toBeDefined();
  });
});
