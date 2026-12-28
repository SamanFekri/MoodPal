// Data migrations: each runs once, in order, and is recorded in the `migrations` collection. Every one is
// safe to run again (it only changes what still needs changing) and supports a dry run.
//   on startup:   the worker runs any that haven't run (src/bot.js)
//   by hand:      node src/migrations/run.js [--dry-run] [--only <name>]
const mongoose = require('mongoose');

const MIGRATIONS = [
  require('./001-user-id-index'),
  require('./002-telegram-identities'),
  require('./003-check-identities'),
];

const coll = () => mongoose.connection.db.collection('migrations');

async function pending() {
  const done = new Set((await coll().find({}, { projection: { name: 1 } }).toArray()).map(m => m.name));
  return MIGRATIONS.filter(m => !done.has(m.name));
}

/**
 * @param {{ dryRun?: boolean, only?: string, log?: Function }} opts
 * @returns {Promise<Array<{ name, result }>>}
 */
async function run({ dryRun = false, only = null, log = console.log } = {}) {
  const list = only ? MIGRATIONS.filter(m => m.name === only) : await pending();
  const out = [];
  for (const m of list) {
    const started = Date.now();
    log(`🔧 migration ${m.name}${dryRun ? ' (dry run)' : ''}: ${m.description}`);
    const result = await m.up({ dryRun, log });
    log(`   ${m.name}: ${JSON.stringify(result)} in ${Date.now() - started} ms`);
    if (!dryRun) await coll().updateOne({ name: m.name }, { $set: { name: m.name, ran_at: new Date(), result } }, { upsert: true });
    out.push({ name: m.name, result });
  }
  return out;
}

module.exports = { run, pending, MIGRATIONS };
