// The Telegram id was required and unique for every user. Email-only users have none, so the plain
// unique index (which counts a missing id as null, once) is replaced by one that only covers users
// who have a Telegram id (`telegram_id_unique`, defined on the User model).
const mongoose = require('mongoose');

module.exports = {
  name: '001-user-id-index',
  description: 'make the Telegram id unique only when present',
  async up({ dryRun }) {
    const users = mongoose.connection.db.collection('users');
    const indexes = await users.indexes().catch(() => []);
    const old = indexes.find(i => i.name === 'id_1' && i.unique && !i.partialFilterExpression);
    if (old && !dryRun) await users.dropIndex('id_1');
    if (!dryRun) await require('../models/user').syncIndexes();
    return { dropped_old_index: Boolean(old) };
  },
};
