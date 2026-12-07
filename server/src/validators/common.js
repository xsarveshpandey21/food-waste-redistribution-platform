const { z } = require('zod');
const mongoose = require('mongoose');

const objectId = z
  .string()
  .refine((v) => mongoose.Types.ObjectId.isValid(v) && /^[a-f\d]{24}$/i.test(v), 'Invalid id');

const idParam = z.object({ id: objectId });

const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);

const pagination = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
};

const addressSchema = z
  .object({
    line1: z.string().trim().max(200).optional().default(''),
    city: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().max(100).optional().default(''),
    pincode: z
      .string()
      .trim()
      .regex(/^[0-9A-Za-z -]{0,12}$/, 'Invalid pincode')
      .optional()
      .default(''),
  })
  .partial();

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9 -]{6,18}$/, 'Enter a valid phone number');

module.exports = { z, objectId, idParam, lat, lng, pagination, addressSchema, phone };
