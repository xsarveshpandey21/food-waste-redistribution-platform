// In-memory demo database for mock mode. Resets on page reload.
// Demo password for every account: Demo@1234
export const DEMO_PASSWORD = 'Demo@1234';

const now = Date.now();
const daysAgo = (d) => new Date(now - d * 86400000).toISOString();
const point = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });

let seq = 1000;
export const newId = () => (seq++).toString(16).padStart(24, '0');

const user = (id, role, name, email, extra = {}) => ({
  _id: id,
  name,
  email,
  role,
  phone: '9876543210',
  organizationName: '',
  address: { line1: '', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001' },
  isBlocked: false,
  createdAt: daysAgo(40),
  updatedAt: daysAgo(2),
  ...extra,
});

export const db = {
  users: [
    user('a00000000000000000000001', 'donor', 'Annapurna Restaurant', 'donor@demo.test', {
      organizationName: 'Annapurna Restaurant',
      phone: '9811111111',
      address: { line1: '12 Hazratganj', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001' },
      location: point(26.8506, 80.9466),
    }),
    user('a00000000000000000000002', 'recipient', 'Seva Food Bank', 'ngo@demo.test', {
      organizationName: 'Seva Food Bank',
      phone: '9822222222',
      address: { line1: '4 Aminabad Road', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226018' },
      location: point(26.8412, 80.9302),
    }),
    user('a00000000000000000000003', 'volunteer', 'Ravi Kumar', 'volunteer@demo.test', {
      phone: '9833333333',
      address: { line1: '7 Gomti Nagar', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226010' },
      location: point(26.8564, 80.9907),
    }),
    user('a00000000000000000000004', 'admin', 'Platform Admin', 'admin@demo.test', {
      phone: '9800000000',
    }),
    user('a00000000000000000000005', 'donor', 'Hotel Clarks Avadh', 'clarks@demo.test', {
      organizationName: 'Hotel Clarks Avadh',
      location: point(26.8556, 80.9406),
    }),
    user('a00000000000000000000006', 'recipient', 'Roti Ghar Shelter', 'rotighar@demo.test', {
      organizationName: 'Roti Ghar Shelter',
      location: point(26.8721, 80.9124),
    }),
    user('a00000000000000000000007', 'recipient', 'Asha Children Home', 'asha@demo.test', {
      organizationName: 'Asha Children Home',
      location: point(26.8198, 80.9561),
    }),
    user('a00000000000000000000008', 'volunteer', 'Neha Singh', 'neha@demo.test', {
      location: point(26.8301, 80.9201),
    }),
  ],
  // Passwords are stored separately so user objects can be returned as-is
  passwords: {},
  donations: [],
  requests: [],
  deliveries: [],
  notifications: [],
  complaints: [],
};

db.users.forEach((u) => (db.passwords[u._id] = DEMO_PASSWORD));

export const publicUser = (u) => (u ? { ...u } : null);
