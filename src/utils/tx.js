// Runs fn(session) in a MongoDB transaction when the server supports one (a replica set, even a
// single-node one: mongod --replSet rs0). On a standalone server it runs fn(null) without one and says
// so once, so a merge still works there, just without all-or-nothing.
const mongoose = require('mongoose');

let warned = false;
const unsupported = (e) => /Transaction numbers are only allowed|replica set|IllegalOperation/i.test(e?.message || '') || e?.code === 20;

async function withTransaction(fn) {
  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => { result = await fn(session); });
    return result;
  } catch (error) {
    if (!unsupported(error)) throw error;
    if (!warned) { warned = true; console.warn('⚠️  MongoDB has no transactions (not a replica set): merges run without them. See README → Docker Deployment.'); }
    return fn(null);
  } finally {
    await session?.endSession().catch(() => {});
  }
}

module.exports = { withTransaction };
