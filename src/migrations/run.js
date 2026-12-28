// node src/migrations/run.js [--dry-run] [--only <name>]
require('dotenv').config();
const mongoose = require('mongoose');
const { run } = require('./index');

(async () => {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const i = args.indexOf('--only');
  await mongoose.connect(process.env.MONGODB_URI);
  const done = await run({ dryRun, only: i >= 0 ? args[i + 1] : null });
  console.log(done.length ? `✅ ${done.length} migration(s)${dryRun ? ' checked (dry run)' : ' done'}` : '✅ nothing to migrate');
  await mongoose.disconnect();
})().catch(async (e) => { console.error('❌ migration failed:', e.message); await mongoose.disconnect().catch(() => {}); process.exit(1); });
