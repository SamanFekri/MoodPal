const mongoose = require('mongoose');

// One signed-in device (src/auth). The refresh token is stored only as a hash and rotated on every
// refresh; the previous hash is kept, so a stolen, already-used refresh token is noticed and ends the
// session. The access token (a short JWT) names this session, so revoking it signs that device out.
const authSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  refresh_hash: { type: String, required: true, index: true },
  previous_hash: { type: String, default: null, index: true },
  via: { type: String, default: null },              // how they signed in: telegram, telegram_bot, email
  device: {
    name: { type: String, default: null },           // "Saman's iPhone"
    platform: { type: String, default: null },       // ios, android, web
    app_version: { type: String, default: null },
  },
  ip: { type: String, default: null },
  last_used_at: { type: Date, default: Date.now },
  expires_at: { type: Date, required: true },
  revoked_at: { type: Date, default: null },
  revoked_reason: { type: String, default: null },
}, { timestamps: true, collection: 'auth_sessions' });

// gone a month after it stops working
authSessionSchema.index({ expires_at: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });

module.exports = mongoose.model('AuthSession', authSessionSchema);
