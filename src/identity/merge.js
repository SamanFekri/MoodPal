// Two accounts of one person become one (they proved both: an email code and their Telegram, see
// src/identity/linking.js). The winner keeps its settings; the loser's data moves into it and the loser
// is left as a tombstone (status: merged, merged_into: winner), so its old sessions and links still work.
// Inside a transaction when MongoDB has them (a replica set), see src/utils/tx.js.
const User = require('../models/user');
const AccountMerge = require('../models/account_merge');
const { withTransaction } = require('../utils/tx');

// every field that points at a user. unique: a unique index includes it, so a doc that would duplicate
// one the winner already has is dropped instead of moved.
const REFS = [
  ['mood', 'user'],
  ['share', 'follower'], ['share', 'followed'],
  ['nickname', 'owner', { unique: true }], ['nickname', 'target', { unique: true }],
  ['support_contact', 'user', { unique: true }], ['support_contact', 'contact', { unique: true }],
  ['support_alert', 'user', { unique: true }], ['support_alert', 'contact', { unique: true }],
  ['personality_observation', 'user'],
  ['personality_test_session', 'user'],
  ['chat_session', 'user'],
  ['user_memory', 'user'],
  ['ai_usage', 'user', { unique: true }],
  ['characteristic_analysis', 'user'], ['characteristic_analysis', 'requested_by'],
  ['reminder_job', 'user', { unique: true }],
  ['broadcast', 'created_by'],
  ['broadcast_delivery', 'user', { unique: true }],
  ['yearly_video', 'user', { unique: true }],
  ['yearly_request', 'user'],
  ['inbox_item', 'user'],
  ['device', 'user'],
  ['auth_session', 'user'],
];
// pairs that make no sense pointing at the same person twice (following yourself and the like)
const PAIRS = [['share', 'follower', 'followed'], ['nickname', 'owner', 'target'], ['support_contact', 'user', 'contact'], ['support_alert', 'user', 'contact']];

const model = (name) => require(`../models/${name}`);

async function moveRefs(Model, field, from, to, session, unique) {
  if (!unique) {
    const r = await Model.updateMany({ [field]: from }, { $set: { [field]: to } }, { session });
    return { moved: r.modifiedCount, dropped: 0 };
  }
  let moved = 0, dropped = 0;
  const docs = await Model.find({ [field]: from }).select('_id').session(session).lean();
  for (const d of docs) {
    try {
      await Model.updateOne({ _id: d._id }, { $set: { [field]: to } }, { session });
      moved++;
    } catch (e) {
      if (e?.code !== 11000) throw e;
      await Model.deleteOne({ _id: d._id }, { session });   // the winner already has this one
      dropped++;
    }
  }
  return { moved, dropped };
}

// keep the richer personality profile: more tests taken, then more observations
async function mergeProfiles(winner, loser, session) {
  const P = model('personality_profile');
  const [w, l] = await Promise.all([P.findOne({ user: winner }).session(session), P.findOne({ user: loser }).session(session)]);
  if (!l) return 'none';
  if (!w) { await P.updateOne({ _id: l._id }, { $set: { user: winner } }, { session }); return 'moved'; }
  const score = (p) => (p.sources?.length || 0) * 1e6 + (p.observation_count || 0);
  if (score(l) > score(w)) {
    await P.deleteOne({ _id: w._id }, { session });
    await P.updateOne({ _id: l._id }, { $set: { user: winner } }, { session });
    return 'kept_theirs';
  }
  await P.deleteOne({ _id: l._id }, { session });
  return 'kept_winner';
}

// following the same person twice after the merge: keep one (an active one if there is)
async function dedupeShares(winner, session) {
  const Share = model('share');
  let dropped = 0;
  for (const field of ['follower', 'followed']) {
    const other = field === 'follower' ? 'followed' : 'follower';
    const rows = await Share.find({ [field]: winner }).sort({ disabled: 1, createdAt: 1 }).session(session).lean();
    const seen = new Set();
    for (const r of rows) {
      const k = String(r[other]);
      if (seen.has(k)) { await Share.deleteOne({ _id: r._id }, { session }); dropped++; } else seen.add(k);
    }
  }
  return dropped;
}

/**
 * Merges `loserId` into `winnerId`. Returns the AccountMerge record.
 * Refuses (Error code 'both_telegram') when both have a Telegram account: one person, one Telegram.
 */
async function mergeUsers(winnerId, loserId, { reason = null, by = null } = {}) {
  if (String(winnerId) === String(loserId)) throw Object.assign(new Error('same_user'), { code: 'same_user' });
  return withTransaction(async (session) => {
    const winner = await User.findById(winnerId).select('+openai_api_key').session(session);
    const loser = await User.findById(loserId).select('+openai_api_key').session(session);
    if (!winner || !loser) throw Object.assign(new Error('not_found'), { code: 'not_found' });
    if (loser.status === 'merged') throw Object.assign(new Error('already_merged'), { code: 'already_merged' });
    const providers = new Set(winner.identities.map(i => i.provider));
    const clash = loser.identities.filter(i => providers.has(i.provider));
    if (clash.some(i => i.provider === 'telegram')) throw Object.assign(new Error('both_telegram'), { code: 'both_telegram' });
    if (clash.length) throw Object.assign(new Error('both_have_' + clash[0].provider), { code: 'both_have_' + clash[0].provider });

    const moved = {}, dropped = {};
    for (const [name, field, opts] of REFS) {
      const r = await moveRefs(model(name), field, loser._id, winner._id, session, opts?.unique);
      if (r.moved) moved[`${name}.${field}`] = r.moved;
      if (r.dropped) dropped[`${name}.${field}`] = r.dropped;
    }
    for (const [name, a, b] of PAIRS) {
      const r = await model(name).deleteMany({ [a]: winner._id, [b]: winner._id }, { session });
      if (r.deletedCount) dropped[`${name}.self`] = r.deletedCount;
    }
    const shareDupes = await dedupeShares(winner._id, session);
    if (shareDupes) dropped['share.duplicate'] = shareDupes;
    const profile = await mergeProfiles(winner._id, loser._id, session);

    // the loser's logins move over (its Telegram id too, cleared from the loser first: it's unique)
    const identities = loser.identities.map(i => (i.toObject ? i.toObject() : i));
    const telegramId = typeof loser.id === 'number' ? loser.id : null;
    await User.updateOne({ _id: loser._id }, { $set: { identities: [], status: 'merged', merged_into: winner._id }, $unset: { id: 1 } }, { session });
    const set = {};
    if (telegramId !== null) set.id = telegramId;
    // the winner keeps its own settings; it only takes what it doesn't have
    for (const k of ['first_name', 'last_name', 'username', 'timezone', 'language']) if (!winner[k] && loser[k]) set[k] = loser[k];
    if (!winner.openai_api_key && loser.openai_api_key) set.openai_api_key = loser.openai_api_key;
    if (loser.is_admin && !winner.is_admin) set.is_admin = true;
    await User.updateOne({ _id: winner._id }, { $push: { identities: { $each: identities } }, $set: set }, { session });

    const [record] = await AccountMerge.create([{
      winner: winner._id, loser: loser._id, reason, by, moved, dropped: { ...dropped, profile }, identities, transaction: Boolean(session),
    }], { session });
    return record;
  });
}

// which of two accounts survives a merge: the one with Telegram (its bot chat, reminders and friends
// are tied to it), else `preferred`
function pickWinner(a, b, preferred = a) {
  const tg = (u) => (u.identities || []).some(i => i.provider === 'telegram');
  if (tg(a) && !tg(b)) return [a, b];
  if (tg(b) && !tg(a)) return [b, a];
  return String(preferred._id) === String(a._id) ? [a, b] : [b, a];
}

module.exports = { mergeUsers, pickWinner, REFS };
