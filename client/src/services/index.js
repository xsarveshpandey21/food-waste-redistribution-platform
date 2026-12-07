import { api, unwrap } from '@/lib/axios';

// Drop empty values so they never reach the query string
const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)),
  );
const get = (url, params) => api.get(url, { params: clean(params) }).then(unwrap);

export const donationApi = {
  list: (params) => get('/donations', { ...params, category: params?.category?.join?.(',') || params?.category }),
  mine: (params) => get('/donations/mine', params),
  get: (id) => get(`/donations/${id}`),
  image: (id) => get(`/donations/${id}/image`),
  create: (body) => api.post('/donations', body).then(unwrap),
  update: (id, body) => api.put(`/donations/${id}`, body).then(unwrap),
  cancel: (id, reason) => api.patch(`/donations/${id}/cancel`, { reason }).then(unwrap),
  remove: (id) => api.delete(`/donations/${id}`).then(unwrap),
};

export const requestApi = {
  create: (donationId, body) => api.post(`/donations/${donationId}/requests`, body).then(unwrap),
  mine: (params) => get('/requests/mine', params),
  incoming: (params) => get('/requests/incoming', params),
  get: (id) => get(`/requests/${id}`),
  approve: (id, reason) => api.patch(`/requests/${id}/approve`, { reason }).then(unwrap),
  reject: (id, reason) => api.patch(`/requests/${id}/reject`, { reason }).then(unwrap),
  cancel: (id) => api.patch(`/requests/${id}/cancel`, {}).then(unwrap),
  confirm: (id) => api.patch(`/requests/${id}/confirm`).then(unwrap),
  pickupMode: (id, mode) => api.patch(`/requests/${id}/pickup-mode`, { mode }).then(unwrap),
};

export const deliveryApi = {
  available: (params) => get('/deliveries/available', params),
  mine: (params) => get('/deliveries/mine', params),
  get: (id) => get(`/deliveries/${id}`),
  accept: (requestId) => api.post(`/deliveries/${requestId}/accept`).then(unwrap),
  updateStatus: (id, body) => api.patch(`/deliveries/${id}/status`, body).then(unwrap),
};

export const notificationApi = {
  list: (params) => get('/notifications', params),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then(unwrap),
  markAllRead: () => api.patch('/notifications/read-all').then(unwrap),
};

export const complaintApi = {
  create: (body) => api.post('/complaints', clean(body)).then(unwrap),
  list: (params) => get('/complaints', params),
  update: (id, body) => api.patch(`/complaints/${id}`, body).then(unwrap),
};

export const userApi = {
  profile: () => get('/users/profile'),
  updateProfile: (body) => api.put('/users/profile', body).then(unwrap),
  changePassword: (body) => api.patch('/users/password', body).then(unwrap),
  nearbyRecipients: (params) => get('/users/nearby-recipients', params),
};

export const adminApi = {
  stats: () => get('/admin/stats'),
  users: (params) => get('/users', params),
  block: (id, blocked) => api.patch(`/users/${id}/block`, { blocked }).then(unwrap),
  deleteUser: (id) => api.delete(`/users/${id}`).then(unwrap),
  donations: (params) => get('/admin/donations', params),
  requests: (params) => get('/admin/requests', params),
  deliveries: (params) => get('/admin/deliveries', params),
  complaints: (params) => get('/complaints', params),
};
