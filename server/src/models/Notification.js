const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 150 },
    message: { type: String, required: true, maxlength: 1000 },
    type: {
      type: String,
      enum: ['donation', 'request', 'delivery', 'complaint', 'system'],
      default: 'system',
    },
    link: { type: String, maxlength: 300 },
    read: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
