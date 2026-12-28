const mongoose = require('mongoose');

// A phone that can get push notifications (src/notify). The app registers its push token after sign-in.
const deviceSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  session: { type: mongoose.Schema.Types.ObjectId, ref: 'AuthSession', default: null },
  platform: { type: String, enum: ['ios', 'android', 'web'], required: true },
  push_token: { type: String, required: true, unique: true },
  app_version: { type: String, default: null },
  locale: { type: String, default: null },
  last_seen_at: { type: Date, default: Date.now },
  disabled_at: { type: Date, default: null },     // the push service said the token is dead
}, { timestamps: true, collection: 'devices' });

module.exports = mongoose.model('Device', deviceSchema);
