import { api, unwrap } from '@/lib/axios';

export const publicApi = {
  stats: () => api.get('/public/stats').then(unwrap),
};
