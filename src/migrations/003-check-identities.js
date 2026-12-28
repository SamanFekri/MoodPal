// Checks 002: every user with a Telegram id has exactly one Telegram identity, with the same id.
// Fails loudly (and isn't recorded as done) if anything is off, so it runs again after a fix.
const mongoose = require('mongoose');

module.exports = {
  name: '003-check-identities',
  description: 'check every Telegram user has exactly one matching Telegram identity',
  async up({ dryRun = false } = {}) {
    const users = mongoose.connection.db.collection('users');
    const bad = await users.aggregate([
      { $match: { id: { $type: 'number' } } },
      { $project: { id: 1, tg: { $filter: { input: { $ifNull: ['$identities', []] }, cond: { $eq: ['$$this.provider', 'telegram'] } } } } },
      { $match: { $expr: { $or: [{ $ne: [{ $size: '$tg' }, 1] }, { $ne: [{ $arrayElemAt: ['$tg.subject', 0] }, { $toString: '$id' }] }] } } },
      { $limit: 20 },
    ]).toArray();
    // a dry run hasn't written 002's changes, so it only reports what the real run would fix
    if (bad.length && dryRun) return { ok: false, would_fix_by_002: true, examples: bad.slice(0, 5).map(u => u.id) };
    if (bad.length) throw new Error(`${bad.length}+ users have a missing or wrong Telegram identity, e.g. ${bad.slice(0, 5).map(u => u.id).join(', ')}`);
    return { ok: true, checked: await users.countDocuments({ id: { $type: 'number' } }) };
  },
};
