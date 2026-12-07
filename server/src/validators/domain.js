const { z, objectId, lat, lng, pagination, addressSchema, phone } = require('./common');
const { password } = require('./auth');

const CATEGORIES = ['cooked', 'raw', 'packaged', 'bakery', 'fruits-veg', 'beverages', 'other'];
const UNITS = ['kg', 'plates', 'packets', 'litres'];

const date = z.coerce.date({ invalid_type_error: 'Invalid date' });
const imageUrl = z
  .string()
  .max(1500000, 'Image is too large (max 1 MB)')
  .refine(
    (v) => v === '' || /^https?:\/\//.test(v) || /^data:image\/(png|jpe?g|webp);base64,/.test(v),
    'Image must be a PNG, JPEG or WebP',
  );

// ---------- Donations ----------
const donationFields = {
  foodName: z.string().trim().min(2).max(120),
  category: z.enum(CATEGORIES),
  description: z.string().trim().max(1000).optional().default(''),
  quantity: z.coerce.number().positive('Quantity must be greater than 0').max(100000),
  unit: z.enum(UNITS),
  preparedAt: date.optional().nullable(),
  availableFrom: date,
  availableUntil: date,
  pickupAddress: z.string().trim().min(5, 'Enter the pickup address').max(300),
  pickupArea: z.string().trim().max(120).optional().default(''),
  pickupInstructions: z.string().trim().max(500).optional().default(''),
  imageUrl: imageUrl.optional(),
  lat,
  lng,
  publish: z.boolean().optional().default(true),
};

function checkWindow(v, ctx) {
  if (v.availableFrom && v.availableUntil && v.availableUntil <= v.availableFrom) {
    ctx.addIssue({ code: 'custom', path: ['availableUntil'], message: 'Must be after "available from"' });
  }
  if (v.availableUntil && v.availableUntil <= new Date()) {
    ctx.addIssue({ code: 'custom', path: ['availableUntil'], message: 'Use-by time must be in the future' });
  }
  if (v.preparedAt && v.availableUntil && v.preparedAt > v.availableUntil) {
    ctx.addIssue({ code: 'custom', path: ['preparedAt'], message: 'Cannot be after the use-by time' });
  }
}

const createDonation = z.object(donationFields).superRefine(checkWindow);
const updateDonation = z
  .object(Object.fromEntries(Object.entries(donationFields).map(([k, s]) => [k, s.optional()])))
  .superRefine((v, ctx) => {
    if ((v.lat == null) !== (v.lng == null)) {
      ctx.addIssue({ code: 'custom', path: ['lat'], message: 'lat and lng must be sent together' });
    }
    if (v.availableFrom && v.availableUntil) checkWindow(v, ctx);
    else if (v.availableUntil && v.availableUntil <= new Date()) {
      ctx.addIssue({ code: 'custom', path: ['availableUntil'], message: 'Use-by time must be in the future' });
    }
  });

const csv = (allowed) =>
  z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []))
    .refine((arr) => arr.every((x) => allowed.includes(x)), 'Invalid value');

const listDonations = z
  .object({
    lat: lat.optional(),
    lng: lng.optional(),
    radius: z.coerce.number().min(0.1).max(100).optional().default(10),
    category: csv(CATEGORIES),
    minQty: z.coerce.number().min(0).optional(),
    expiringWithin: z.coerce.number().min(0).max(24 * 30).optional(), // hours
    status: z.enum(['available', 'reserved', 'collected', 'completed', 'cancelled', 'expired', 'draft']).optional(),
    sort: z.enum(['nearest', 'expiring', 'newest']).optional().default('nearest'),
    q: z.string().trim().max(100).optional(),
    ...pagination,
  })
  .refine((v) => (v.lat == null) === (v.lng == null), { message: 'lat and lng go together', path: ['lat'] });

const myDonations = z.object({
  status: z.string().trim().max(20).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'expiring', 'quantity']).optional().default('newest'),
  ...pagination,
});

// ---------- Requests ----------
const createRequest = z.object({
  requestedQuantity: z.coerce.number().positive('Quantity must be greater than 0'),
  message: z.string().trim().max(500).optional().default(''),
});
const reason = z.object({ reason: z.string().trim().max(500).optional().default('') });
const listRequests = z.object({
  status: z.string().trim().max(20).optional(),
  donationId: objectId.optional(),
  ...pagination,
});
const pickupMode = z.object({ mode: z.enum(['self', 'volunteer']) });

// ---------- Deliveries ----------
const deliveryStatus = z.object({
  status: z.enum(['picked_up', 'delivered', 'cancelled']),
  remarks: z.string().trim().max(500).optional(),
});
const availableDeliveries = z.object({ lat: lat.optional(), lng: lng.optional(), ...pagination });
const listDeliveries = z.object({ status: z.string().trim().max(20).optional(), ...pagination });

// ---------- Users ----------
const updateProfile = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: phone.optional(),
  organizationName: z.string().trim().max(150).optional(),
  address: addressSchema.optional(),
  lat: lat.optional(),
  lng: lng.optional(),
});
const changePassword = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: password,
});
const nearby = z.object({ radius: z.coerce.number().min(0.5).max(100).optional().default(10) });
const adminUsers = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['donor', 'recipient', 'volunteer', 'admin']).optional(),
  blocked: z.enum(['true', 'false']).optional(),
  sort: z.string().trim().max(30).optional(),
  ...pagination,
});
const block = z.object({ blocked: z.boolean() });

// ---------- Complaints ----------
const createComplaint = z.object({
  subject: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10, 'Please describe the issue (at least 10 characters)').max(2000),
  againstUser: objectId.optional(),
  donationId: objectId.optional(),
});
const updateComplaint = z.object({
  status: z.enum(['open', 'reviewing', 'resolved', 'dismissed']),
  adminNote: z.string().trim().max(1000).optional(),
});
const listComplaints = z.object({
  status: z.string().trim().max(20).optional(),
  q: z.string().trim().max(100).optional(),
  ...pagination,
});

// ---------- Admin lists ----------
const adminList = z.object({
  status: z.string().trim().max(20).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.string().trim().max(30).optional(),
  ...pagination,
});

module.exports = {
  createDonation,
  updateDonation,
  listDonations,
  myDonations,
  createRequest,
  reason,
  listRequests,
  pickupMode,
  deliveryStatus,
  availableDeliveries,
  listDeliveries,
  updateProfile,
  changePassword,
  nearby,
  adminUsers,
  block,
  createComplaint,
  updateComplaint,
  listComplaints,
  adminList,
};
