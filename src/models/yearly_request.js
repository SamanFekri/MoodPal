const mongoose = require('mongoose');

// Someone asking for their own "Year in Moods" video (bot menu, /mood_<year>, t.me link or the mini app),
// so the admin can see who asked and what happened. Admin previews of someone else's video aren't logged.
// status: waiting (in line or being made), sent (made and sent), cached (a kept video sent again),
// not_enough (too few moods), not_open (asked while it was admins only), failed, interrupted (the server
// restarted while it waited).
const yearlyRequestSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  year: { type: Number, required: true },
  status: { type: String, enum: ['waiting', 'sent', 'cached', 'not_enough', 'not_open', 'failed', 'interrupted'], default: 'waiting', index: true },
  moods: { type: Number, default: null },
  file_id: { type: String, default: null },   // the exact video they got
  asked_at: { type: Date, default: Date.now },
  done_at: { type: Date, default: null },
}, { timestamps: true, collection: 'yearly_requests' });

yearlyRequestSchema.index({ year: 1, asked_at: -1 });

module.exports = mongoose.model('YearlyRequest', yearlyRequestSchema);
