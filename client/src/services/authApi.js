import { api, unwrap } from '@/lib/axios';

export const authApi = {
  login: (body) => api.post('/auth/login', body).then(unwrap),
  register: (body) => api.post('/auth/register', body).then(unwrap),
  me: () => api.get('/auth/me').then(unwrap),
};
