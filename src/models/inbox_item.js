const mongoose = require('mongoose');

// Something MoodPal sent a user, for the apps: what Telegram users get as a bot message, an app user
// reads here (src/notify). Kept for 90 days.
const inboxItemSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, required: true },          // reminder, weekly, yearly, export, support, account, ...
  title: { type: String, default: '' },
  body: { type: String, default: '' },
  data: { type: Object, default: null },           // anything the app needs to act on it (ids, counts)
  file: {
    key: { type: String, default: null },          // src/storage key; the API hands out a signed link
    name: { type: String, default: null },
    type: { type: String, default: null },
  },
  read_at: { type: Date, default: null },
}, { timestamps: true, collection: 'inbox_items' });

inboxItemSchema.index({ user: 1, createdAt: -1 });
inboxItemSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

module.exports = mongoose.model('InboxItem', inboxItemSchema);
