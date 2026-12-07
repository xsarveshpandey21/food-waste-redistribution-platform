const mongoose = require('mongoose');
const { withStatusHistory } = require('./shared');
const { STATUSES } = require('../utils/statusMachine');

const requestSchema = new mongoose.Schema(
  {
    donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', required: true },
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Denormalised for the donor's inbox query
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestedQuantity: { type: Number, required: true, min: 0.01 },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    // How the food reaches the recipient once accepted
    pickupMode: { type: String, enum: ['undecided', 'volunteer', 'self'], default: 'undecided' },
    decisionReason: { type: String, trim: true, maxlength: 500 },
    donorConfirmed: { type: Boolean, default: false },
    recipientConfirmed: { type: Boolean, default: false },
    status: { type: String, enum: STATUSES.request, default: 'pending' },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

withStatusHistory(requestSchema);

requestSchema.index({ donationId: 1, recipientId: 1 });
requestSchema.index({ recipientId: 1, status: 1 });
requestSchema.index({ status: 1, pickupMode: 1 });

module.exports = mongoose.model('Request', requestSchema);
