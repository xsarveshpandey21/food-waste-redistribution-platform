const router = require('express').Router();
const { Donation, User } = require('../models');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

// Landing-page impact counters. Public, aggregate-only (no personal data).
// Meals: plates count 1:1, kg are estimated at 2.5 meals per kg.
router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [mealsAgg, activeDonations, partnerNgos] = await Promise.all([
      Donation.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: null,
            meals: {
              $sum: {
                $switch: {
                  branches: [
                    { case: { $eq: ['$unit', 'plates'] }, then: { $ifNull: ['$initialQuantity', '$quantity'] } },
                    {
                      case: { $eq: ['$unit', 'kg'] },
                      then: { $multiply: [{ $ifNull: ['$initialQuantity', '$quantity'] }, 2.5] },
                    },
                  ],
                  default: 0,
                },
              },
            },
          },
        },
      ]),
      Donation.countDocuments({ status: 'available', availableUntil: { $gt: new Date() } }),
      User.countDocuments({ role: 'recipient', isBlocked: false }),
    ]);

    sendSuccess(res, {
      mealsRedistributed: Math.round(mealsAgg[0]?.meals || 0),
      activeDonations,
      partnerNgos,
    });
  }),
);

module.exports = router;
