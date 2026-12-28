const mongoose = require('mongoose');

// A write the app may send twice on a bad connection (Idempotency-Key header, src/middlewares/api.middleware.js):
// the first answer is kept for a day and returned again instead of doing the write twice.
const idempotencyKeySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  key: { type: String, required: true },
  route: { type: String, required: true },
  status: { type: Number, default: null },
  body: { type: Object, default: null },
  done: { type: Boolean, default: false },
}, { timestamps: true, collection: 'idempotency_keys' });

idempotencyKeySchema.index({ user: 1, key: 1, route: 1 }, { unique: true });
idempotencyKeySchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 3600 });

module.exports = mongoose.model('IdempotencyKey', idempotencyKeySchema);
