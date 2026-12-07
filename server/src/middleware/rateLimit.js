const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const common = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res, _next, options) =>
    res.status(options.statusCode).json({
      success: false,
      data: null,
      message: 'Too many requests, please try again later',
    }),
};

const apiLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 1000 });
const authLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 30 });

module.exports = { apiLimiter, authLimiter };
