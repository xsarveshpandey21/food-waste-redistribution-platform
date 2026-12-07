const mongoose = require('mongoose');
const { pointSchema, withStatusHistory } = require('./shared');
const { STATUSES } = require('../utils/statusMachine');

const CATEGORIES = ['cooked', 'raw', 'packaged', 'bakery', 'fruits-veg', 'beverages', 'other'];
const UNITS = ['kg', 'plates', 'packets', 'litres'];

const donationSchema = new mongoose.Schema(
  {
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    foodName: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: CATEGORIES, required: true },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    quantity: { type: Number, required: true, min: 0 },
    // Original quantity at publish time; `quantity` is what remains available
    initialQuantity: { type: Number, min: 0 },
    unit: { type: String, enum: UNITS, required: true },
    preparedAt: { type: Date },
    availableFrom: { type: Date, required: true },
    availableUntil: { type: Date, required: true },
    pickupAddress: { type: String, required: true, trim: true, maxlength: 300 },
    // Public locality name shown before a request is accepted (privacy)
    pickupArea: { type: String, trim: true, maxlength: 120, default: '' },
    pickupLocation: { type: pointSchema, required: true },
    pickupInstructions: { type: String, trim: true, maxlength: 500, default: '' },
    // Small image as a data URL (client limits files to 1 MB) or an https URL
    imageUrl: { type: String, maxlength: 1500000 },
    status: { type: String, enum: STATUSES.donation, default: 'available' },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

withStatusHistory(donationSchema);

donationSchema.index({ pickupLocation: '2dsphere' });
donationSchema.index({ status: 1, availableUntil: 1 });

donationSchema.pre('validate', function checkWindow(next) {
  if (this.availableFrom && this.availableUntil && this.availableUntil <= this.availableFrom) {
    this.invalidate('availableUntil', 'availableUntil must be after availableFrom');
  }
  if (this.isNew && this.initialQuantity == null) this.initialQuantity = this.quantity;
  next();
});

const Donation = mongoose.model('Donation', donationSchema);
Donation.CATEGORIES = CATEGORIES;
Donation.UNITS = UNITS;

module.exports = Donation;
