import { http } from 'msw';
import { db } from '../db';
import { API, ok } from '../utils';

export const publicHandlers = [
  http.get(`${API}/public/stats`, () => {
    // Quantities in plates count as meals; kg are estimated at 2.5 meals per kg
    const meals = db.donations
      .filter((d) => d.status === 'completed')
      .reduce((sum, d) => sum + (d.unit === 'plates' ? d.initialQuantity : d.unit === 'kg' ? d.initialQuantity * 2.5 : 0), 0);
    return ok({
      mealsRedistributed: Math.round(meals),
      activeDonations: db.donations.filter((d) => d.status === 'available').length,
      partnerNgos: db.users.filter((u) => u.role === 'recipient' && !u.isBlocked).length,
    });
  }),
];
