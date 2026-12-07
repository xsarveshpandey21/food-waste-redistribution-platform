const mongoose = require('mongoose');
const { withStatusHistory } = require('./shared');
const { STATUSES } = require('../utils/statusMachine');

const deliverySchema = new mongoose.Schema(
  {
    // Not unique: a cancelled task can be picked up again by another volunteer
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: 'Request', required: true, index: true },
    volunteerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    pickupTime: { type: Date },
    deliveryTime: { type: Date },
    status: { type: String, enum: STATUSES.delivery, default: 'assigned' },
    remarks: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

withStatusHistory(deliverySchema);

module.exports = mongoose.model('Delivery', deliverySchema);
