import { HttpResponse } from 'msw';
import { env } from '@/lib/env';
import { db } from './db';

export const API = env.apiUrl;

export const ok = (data, message = 'OK', status = 200) =>
  HttpResponse.json({ success: true, data, message }, { status });

export const fail = (status, message, errors) =>
  HttpResponse.json({ success: false, data: null, message, ...(errors ? { errors } : {}) }, { status });

// Mock tokens are "mock.<userId>"
export const tokenFor = (user) => `mock.${user._id}`;

// Returns [user, null] or [null, errorResponse]
export function requireUser(request, roles) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const user = token.startsWith('mock.') ? db.users.find((u) => u._id === token.slice(5)) : null;
  if (!user) return [null, fail(401, 'Authentication required')];
  if (user.isBlocked) return [null, fail(403, 'Your account has been blocked')];
  if (roles && !roles.includes(user.role)) {
    return [null, fail(403, 'You do not have permission to perform this action')];
  }
  return [user, null];
}

export function paginate(list, url) {
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 10));
  const start = (page - 1) * limit;
  return { items: list.slice(start, start + limit), page, limit, total: list.length };
}
