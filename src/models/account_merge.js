const mongoose = require('mongoose');

// Two accounts that became one (src/identity/merge.js): what moved, for the admin and for an undo by hand.
const accountMergeSchema = new mongoose.Schema({
  winner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  loser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  reason: { type: String, default: null },        // email_link, telegram_link, admin
  by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  moved: { type: Object, default: {} },           // { "moods.user": 12, ... }
  dropped: { type: Object, default: {} },         // duplicates removed instead of moved
  identities: { type: [Object], default: [] },    // the logins the loser brought
  transaction: { type: Boolean, default: false }, // all-or-nothing (replica set) or not
}, { timestamps: true, collection: 'account_merges' });

module.exports = mongoose.model('AccountMerge', accountMergeSchema);
