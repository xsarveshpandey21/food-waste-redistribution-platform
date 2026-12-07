import { http } from 'msw';
import { db, newId, publicUser } from '../db';
import { API, fail, ok, requireUser, tokenFor } from '../utils';

export const authHandlers = [
  http.post(`${API}/auth/login`, async ({ request }) => {
    const { email = '', password = '' } = await request.json();
    const user = db.users.find((u) => u.email === String(email).trim().toLowerCase());
    if (!user || db.passwords[user._id] !== password) return fail(401, 'Invalid email or password');
    if (user.isBlocked) return fail(403, 'Your account has been blocked. Contact the administrator.');
    return ok({ token: tokenFor(user), user: publicUser(user) }, 'Login successful');
  }),

  http.post(`${API}/auth/register`, async ({ request }) => {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!['donor', 'recipient', 'volunteer'].includes(body.role)) {
      return fail(422, 'Validation failed', [{ field: 'body.role', message: 'Invalid role' }]);
    }
    if (db.users.some((u) => u.email === email)) {
      return fail(409, 'An account with this email already exists');
    }
    const now = new Date().toISOString();
    const user = {
      _id: newId(),
      name: body.name,
      email,
      role: body.role,
      phone: body.phone,
      organizationName: body.organizationName || '',
      address: body.address || {},
      location: { type: 'Point', coordinates: [Number(body.lng), Number(body.lat)] },
      isBlocked: false,
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(user);
    db.passwords[user._id] = body.password;
    return ok({ token: tokenFor(user), user: publicUser(user) }, 'Registration successful', 201);
  }),

  http.get(`${API}/auth/me`, ({ request }) => {
    const [user, err] = requireUser(request);
    if (err) return err;
    return ok({ user: publicUser(user) });
  }),
];
