const { z, lat, lng, addressSchema, phone } = require('./common');

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

// Admin is intentionally NOT a registrable role
const register = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email(),
    password,
    role: z.enum(['donor', 'recipient', 'volunteer']),
    phone,
    organizationName: z.string().trim().max(150).optional(),
    address: addressSchema.optional(),
    lat,
    lng,
  })
  .superRefine((v, ctx) => {
    if (v.role === 'recipient' && !v.organizationName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['organizationName'],
        message: 'Organization name is required for NGOs / recipients',
      });
    }
  });

const login = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required').max(72),
});

module.exports = { register, login, password };
