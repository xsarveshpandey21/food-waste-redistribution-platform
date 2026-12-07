const express = require('express');
const { app, request, startDb, stopDb, clearDb, registerUser, auth, LKO } = require('./helpers');
const { User } = require('../src/models');
const { authenticate, authorizeRoles } = require('../src/middleware/auth');
const { errorHandler } = require('../src/middleware/error');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

describe('POST /api/auth/register', () => {
  it('registers a donor and never returns the password hash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Annapurna Restaurant',
        email: 'Owner@Annapurna.IN',
        password: 'Secret123',
        role: 'donor',
        phone: '+91 91234 56789',
        ...LKO,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe('owner@annapurna.in');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.location.coordinates).toEqual([LKO.lng, LKO.lat]);

    const stored = await User.findOne({ email: 'owner@annapurna.in' }).select('+passwordHash');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('rejects registering as admin', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky',
      email: 'sneaky@test.dev',
      password: 'Secret123',
      role: 'admin',
      phone: '+91 91234 56789',
      ...LKO,
    });
    expect(res.status).toBe(422);
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);
  });

  it('requires organizationName for recipients', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'NGO',
      email: 'ngo@test.dev',
      password: 'Secret123',
      role: 'recipient',
      phone: '+91 91234 56789',
      ...LKO,
    });
    expect(res.status).toBe(422);
    expect(res.body.errors.some((e) => e.field === 'body.organizationName')).toBe(true);
  });

  it('rejects weak passwords and invalid coordinates', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'X Y',
      email: 'x@test.dev',
      password: 'short',
      role: 'donor',
      phone: '+91 91234 56789',
      lat: 200,
      lng: 80,
    });
    expect(res.status).toBe(422);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['body.password', 'body.lat']));
  });

  it('returns 409 on duplicate email', async () => {
    await registerUser('donor', { email: 'dup@test.dev' });
    const res = await request(app).post('/api/auth/register').send({
      name: 'Dup',
      email: 'DUP@test.dev',
      password: 'Secret123',
      role: 'volunteer',
      phone: '+91 91234 56789',
      ...LKO,
    });
    expect(res.status).toBe(409);
  });

  it('strips Mongo operators from input', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(422);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials', async () => {
    const { user, password } = await registerUser('volunteer');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email.toUpperCase(), password });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.role).toBe('volunteer');
  });

  it('rejects a wrong password with 401', async () => {
    const { user } = await registerUser('donor');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'WrongPass1' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('blocks login and token use for blocked users', async () => {
    const { user, token, password } = await registerUser('donor');
    await User.updateOne({ _id: user._id }, { isBlocked: true });

    const login = await request(app).post('/api/auth/login').send({ email: user.email, password });
    expect(login.status).toBe(403);

    const me = await request(app).get('/api/auth/me').set(auth(token));
    expect(me.status).toBe(403);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user', async () => {
    const { token, user } = await registerUser('recipient');
    const res = await request(app).get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user._id).toBe(user._id);
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('returns 401 without or with an invalid token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const bad = await request(app).get('/api/auth/me').set(auth('not-a-jwt'));
    expect(bad.status).toBe(401);
  });
});

describe('authorizeRoles middleware', () => {
  const mini = express();
  mini.get('/donor-only', authenticate, authorizeRoles('donor'), (_req, res) =>
    res.json({ ok: true }),
  );
  mini.use(errorHandler);

  it('allows the permitted role and forbids others with 403', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('recipient');

    expect((await request(mini).get('/donor-only').set(auth(donor.token))).status).toBe(200);
    expect((await request(mini).get('/donor-only').set(auth(ngo.token))).status).toBe(403);
  });
});

describe('misc', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, data: null });
  });
});
