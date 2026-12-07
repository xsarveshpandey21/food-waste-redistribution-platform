export const ROLES = {
  donor: 'donor',
  recipient: 'recipient',
  volunteer: 'volunteer',
  admin: 'admin',
};

export const ROLE_LABELS = {
  donor: 'Donor',
  recipient: 'NGO / Recipient',
  volunteer: 'Volunteer',
  admin: 'Administrator',
};

// Where each role lands after login
export const ROLE_HOME = {
  donor: '/donor',
  recipient: '/recipient',
  volunteer: '/volunteer',
  admin: '/admin',
};

export const CATEGORIES = [
  { value: 'cooked', label: 'Cooked meals' },
  { value: 'raw', label: 'Raw ingredients' },
  { value: 'packaged', label: 'Packaged food' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'fruits-veg', label: 'Fruits & vegetables' },
  { value: 'beverages', label: 'Beverages' },
  { value: 'other', label: 'Other' },
];

export const categoryLabel = (v) => CATEGORIES.find((c) => c.value === v)?.label || v;

export const UNITS = ['kg', 'plates', 'packets', 'litres'];

export const RADIUS_OPTIONS = [1, 3, 5, 10, 25];

// Lucknow, Uttar Pradesh: default map centre
export const DEFAULT_CENTER = { lat: 26.8467, lng: 80.9462 };

export const FOOD_SAFETY_DISCLAIMER =
  'This platform coordinates redistribution only and does not certify food safety. Donors and recipients are responsible for safe handling.';
