// Every existing user came from Telegram: give each one their Telegram identity, so logins go through
// identities (src/identity) like everyone else's. In batches, resumable: users that have it are skipped.
const mongoose = require('mongoose');

const BATCH = 500;

module.exports = {
  name: '002-telegram-identities',
  description: 'add the Telegram identity to every user with a Telegram id',
  async up({ dryRun, log = console.log }) {
    const users = mongoose.connection.db.collection('users');
    const filter = { id: { $type: 'number' }, 'identities.provider': { $ne: 'telegram' } };
    const todo = await users.countDocuments(filter);
    if (dryRun) return { would_add: todo };
    let added = 0;
    for (;;) {
      const batch = await users.find(filter, { projection: { id: 1, createdAt: 1 } }).limit(BATCH).toArray();
      if (!batch.length) break;
      const res = await users.bulkWrite(batch.map(u => ({
        updateOne: {
          filter: { _id: u._id, 'identities.provider': { $ne: 'telegram' } },
          update: {
            $push: { identities: { provider: 'telegram', subject: String(u.id), verified_at: u.createdAt || new Date(), linked_at: u.createdAt || new Date() } },
          },
        },
      })), { ordered: false });
      added += res.modifiedCount;
      log(`   ${added}/${todo} users`);
      if (batch.length < BATCH) break;
    }
    await users.updateMany({ status: { $exists: false } }, { $set: { status: 'active' } });
    return { added, skipped: (await users.countDocuments({})) - added };
  },
};
