const mongoose = require('mongoose');

// GeoJSON Point. `coordinates` has no default so that a missing location is omitted
// entirely (an empty Point would break the 2dsphere index).
const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: {
      type: [Number],
      default: undefined,
      required: true,
      validate: {
        validator: (c) =>
          Array.isArray(c) &&
          c.length === 2 &&
          c[0] >= -180 &&
          c[0] <= 180 &&
          c[1] >= -90 &&
          c[1] <= 90,
        message: 'coordinates must be [lng, lat] within valid ranges',
      },
    },
  },
  { _id: false },
);

const addressSchema = new mongoose.Schema(
  {
    line1: { type: String, trim: true, maxlength: 200 },
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    pincode: { type: String, trim: true, maxlength: 12 },
  },
  { _id: false },
);

// Who changed what and when. Name/role are copied so the timeline survives user deletion.
const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: { type: String, maxlength: 150 },
    byRole: { type: String, maxlength: 20 },
    note: { type: String, maxlength: 500 },
  },
  { _id: false },
);

function actorFields(actor) {
  if (!actor) return { byName: 'System', byRole: 'system' };
  return {
    by: actor._id,
    byName: actor.organizationName || actor.name,
    byRole: actor.role,
  };
}

// Adds a statusHistory array plus a helper that changes status and records the change.
function withStatusHistory(schema) {
  schema.add({ statusHistory: { type: [statusHistorySchema], default: [] } });
  schema.methods.pushStatus = function pushStatus(status, actor, note) {
    this.status = status;
    this.statusHistory.push({ status, at: new Date(), note, ...actorFields(actor) });
  };
  // Record the initial status on creation
  schema.pre('save', function recordInitial(next) {
    if (this.isNew && this.statusHistory.length === 0 && this.status) {
      this.statusHistory.push({ status: this.status, at: new Date(), ...actorFields(this.$locals.actor) });
    }
    next();
  });
}

// Build a GeoJSON point from lat/lng numbers
function toPoint(lat, lng) {
  return { type: 'Point', coordinates: [Number(lng), Number(lat)] };
}

module.exports = {
  pointSchema,
  addressSchema,
  statusHistorySchema,
  withStatusHistory,
  toPoint,
  actorFields,
};
