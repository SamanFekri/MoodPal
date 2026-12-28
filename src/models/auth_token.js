const mongoose = require('mongoose');

// A short-lived, single-use secret for a sign-in or account step (src/auth, src/identity):
//   telegram_login  an app's "Sign in with Telegram": the bot approves it (t.me/<bot>?start=login_<token>),
//                   the app collects its session with poll_secret
//   telegram_link   an email account connecting Telegram (t.me/<bot>?start=link_<token>)
//   merge           two accounts the person proved they own, waiting for them to confirm the merge
//   email_code      a 6-digit code sent to an email, to sign in or to add that email to an account
// Only hashes are stored.
const authTokenSchema = new mongoose.Schema({
  purpose: { type: String, enum: ['telegram_login', 'telegram_link', 'merge', 'email_code'], required: true },
  token_hash: { type: String, required: true, index: true },
  poll_hash: { type: String, default: null },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },     // who started it
  other: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },    // merge: the other account
  approved_user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  email: { type: String, default: null, index: true },
  intent: { type: String, default: null },        // email_code: login | link
  attempts: { type: Number, default: 0 },
  status: { type: String, enum: ['pending', 'approved', 'used', 'cancelled'], default: 'pending' },
  expires_at: { type: Date, required: true },
}, { timestamps: true, collection: 'auth_tokens' });

authTokenSchema.index({ expires_at: 1 }, { expireAfterSeconds: 24 * 3600 });

module.exports = mongoose.model('AuthToken', authTokenSchema);
