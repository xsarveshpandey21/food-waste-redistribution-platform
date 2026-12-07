import { z } from 'zod';
import { CATEGORIES, UNITS } from './constants';

export const emailSchema = z.string().trim().min(1, 'Email is required').email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .max(72, 'At most 72 characters')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');

export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|0)/, ''))
  .refine((v) => /^[6-9]\d{9}$/.test(v), 'Enter a 10-digit mobile number');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const locationSchema = z.object(
  { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) },
  { required_error: 'Choose your location on the map', invalid_type_error: 'Choose your location on the map' },
);

export const registerSchema = z
  .object({
    role: z.enum(['donor', 'recipient', 'volunteer'], { errorMap: () => ({ message: 'Choose a role' }) }),
    name: z.string().trim().min(2, 'Enter your name').max(100),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    phone: phoneSchema,
    organizationName: z.string().trim().max(150).optional().or(z.literal('')),
    address: z.object({
      line1: z.string().trim().max(200).optional().or(z.literal('')),
      city: z.string().trim().min(2, 'Enter your city').max(100),
      state: z.string().trim().max(100).optional().or(z.literal('')),
      pincode: z
        .string()
        .trim()
        .regex(/^(\d{6})?$/, 'Pincode must be 6 digits')
        .optional()
        .or(z.literal('')),
    }),
    location: locationSchema.nullable().refine((v) => v !== null, 'Choose your location on the map'),
  })
  .superRefine((v, ctx) => {
    if (v.password !== v.confirmPassword) {
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match' });
    }
    if (v.role === 'recipient' && !v.organizationName) {
      ctx.addIssue({ code: 'custom', path: ['organizationName'], message: 'Organization name is required for NGOs' });
    }
  });

const dateString = (msg) => z.string().min(1, msg).refine((s) => !Number.isNaN(new Date(s).getTime()), 'Invalid date');

export const donationSchema = z
  .object({
    foodName: z.string().trim().min(2, 'Enter the food name').max(120),
    category: z.enum(CATEGORIES.map((c) => c.value), { errorMap: () => ({ message: 'Choose a category' }) }),
    quantity: z.coerce
      .number({ invalid_type_error: 'Enter a quantity' })
      .positive('Quantity must be greater than 0')
      .max(100000, 'That is too large'),
    unit: z.enum(UNITS),
    description: z.string().trim().max(1000).optional().or(z.literal('')),
    imageUrl: z.string().optional().or(z.literal('')),
    preparedAt: z.string().optional().or(z.literal('')),
    availableFrom: dateString('Choose when pickup can start'),
    availableUntil: dateString('Choose the use-by time'),
    pickupAddress: z.string().trim().min(5, 'Enter the pickup address').max(300),
    pickupArea: z.string().trim().max(120).optional().or(z.literal('')),
    pickupInstructions: z.string().trim().max(500).optional().or(z.literal('')),
    location: locationSchema.nullable().refine((v) => v !== null, 'Choose the pickup point on the map'),
  })
  .superRefine((v, ctx) => {
    const from = new Date(v.availableFrom);
    const until = new Date(v.availableUntil);
    if (until <= new Date()) {
      ctx.addIssue({ code: 'custom', path: ['availableUntil'], message: 'Use-by time must be in the future' });
    }
    if (until <= from) {
      ctx.addIssue({ code: 'custom', path: ['availableUntil'], message: 'Must be after "available from"' });
    }
    if (v.preparedAt && new Date(v.preparedAt) > until) {
      ctx.addIssue({ code: 'custom', path: ['preparedAt'], message: 'Cannot be after the use-by time' });
    }
  });

export const requestSchema = (max) =>
  z.object({
    requestedQuantity: z.coerce
      .number({ invalid_type_error: 'Enter a quantity' })
      .positive('Quantity must be greater than 0')
      .max(max, `At most ${max} available`),
    message: z.string().trim().max(500, 'Keep the message under 500 characters').optional().or(z.literal('')),
  });

export const complaintSchema = z.object({
  subject: z.string().trim().min(3, 'Enter a subject').max(150),
  description: z.string().trim().min(10, 'Describe the issue in at least 10 characters').max(2000),
  donationId: z.string().optional().or(z.literal('')),
  againstUser: z.string().optional().or(z.literal('')),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  phone: phoneSchema,
  organizationName: z.string().trim().max(150).optional().or(z.literal('')),
  address: z.object({
    line1: z.string().trim().max(200).optional().or(z.literal('')),
    city: z.string().trim().max(100).optional().or(z.literal('')),
    state: z.string().trim().max(100).optional().or(z.literal('')),
    pincode: z.string().trim().regex(/^(\d{6})?$/, 'Pincode must be 6 digits').optional().or(z.literal('')),
  }),
  location: locationSchema.nullable(),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

// 0-4 score for the strength meter
export function passwordStrength(pw = '') {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 0.5;
  if (/[^A-Za-z0-9]/.test(pw)) score += 0.5;
  return Math.min(4, Math.floor(score));
}
