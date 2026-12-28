// Who a user is, independent of Telegram. A user is their MoodPal id (_id); the ways they log in are
// their identities (Telegram, email, later Apple/Google). The bot still finds people by Telegram id
// (User.id), which stays set for every Telegram user.
const mongoose = require('mongoose');
const User = require('../models/user');

const PROVIDERS = ['telegram', 'email', 'apple', 'google'];
const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
const isEmail = (email) => /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(normalizeEmail(email)) && normalizeEmail(email).length <= 254;
const subjectFor = (provider, subject) => (provider === 'email' ? normalizeEmail(subject) : String(subject));

// an account that was merged into another stands for that one (old tokens, old links)
async function resolve(user, { select, lean } = {}) {
  let u = user;
  for (let hops = 0; u && u.status === 'merged' && u.merged_into && hops < 5; hops++) {
    let q = User.findById(u.merged_into);
    if (select) q = q.select(select);
    u = await (lean ? q.lean() : q);
  }
  return u;
}

async function findUserByIdentity(provider, subject) {
  const u = await User.findOne({ identities: { $elemMatch: { provider, subject: subjectFor(provider, subject) } } });
  return resolve(u);
}

/**
 * A user from an API path or body: their MoodPal id (24 hex) or, for the mini app and old links,
 * their Telegram id (digits). Merged accounts resolve to the account they became.
 */
async function findUserByRef(ref, { select, lean } = {}) {
  const s = String(ref ?? '').trim();
  let q = null;
  if (/^[a-f0-9]{24}$/i.test(s)) q = User.findById(s);
  else if (/^-?\d{1,20}$/.test(s)) q = User.findOne({ id: Number(s) });
  if (!q) return null;
  if (select) q = q.select(select + ' status merged_into');
  const u = await (lean ? q.lean() : q);
  return resolve(u, { select, lean });
}

const hasProvider = (user, provider) => (user?.identities || []).some(i => i.provider === provider);
const emailOf = (user) => (user?.identities || []).find(i => i.provider === 'email')?.subject || null;

// what the person sees about their logins (an email is shown whole only to its owner)
function publicIdentities(user) {
  return (user.identities || []).map(i => ({
    provider: i.provider,
    subject: i.provider === 'telegram' ? i.subject : i.provider === 'email' ? i.subject : null,
    linked_at: i.linked_at,
  }));
}

class IdentityError extends Error { constructor(code, extra = {}) { super(code); this.code = code; Object.assign(this, extra); } }

/**
 * Adds a login to `user`. Throws IdentityError:
 *   provider_taken  — the user already has one of this provider (one email, one Telegram per account)
 *   identity_taken  — another account has it ({ other }): the caller offers a merge
 */
async function addIdentity(userId, provider, subject, { session = null } = {}) {
  if (!PROVIDERS.includes(provider)) throw new IdentityError('bad_provider');
  const sub = subjectFor(provider, subject);
  const user = await User.findById(userId).session(session);
  if (!user) throw new IdentityError('not_found');
  const existing = (user.identities || []).find(i => i.provider === provider);
  if (existing) {
    if (existing.subject === sub) return user;
    throw new IdentityError('provider_taken');
  }
  const other = await User.findOne({ identities: { $elemMatch: { provider, subject: sub } } }).session(session);
  if (other) throw new IdentityError('identity_taken', { other });
  const set = provider === 'telegram' ? { id: Number(sub) } : {};
  try {
    await User.updateOne({ _id: user._id }, { $push: { identities: { provider, subject: sub, verified_at: new Date(), linked_at: new Date() } }, $set: set }, { session });
  } catch (e) {
    if (e?.code === 11000) throw new IdentityError('identity_taken', { other: await User.findOne({ identities: { $elemMatch: { provider, subject: sub } } }) });
    throw e;
  }
  return User.findById(user._id).session(session);
}

/** Removes a login. Throws IdentityError('last_identity') when it is the only way left to log in. */
async function removeIdentity(userId, provider) {
  const user = await User.findById(userId);
  if (!user) throw new IdentityError('not_found');
  if (!hasProvider(user, provider)) throw new IdentityError('not_linked');
  if (user.identities.length <= 1) throw new IdentityError('last_identity');
  const update = { $pull: { identities: { provider } } };
  // without its Telegram identity the account no longer belongs to that Telegram user: the bot makes them
  // a new account the next time they write (they can connect it again from the app)
  if (provider === 'telegram') update.$unset = { id: 1 };
  await User.updateOne({ _id: user._id }, update);
  return User.findById(user._id);
}

// a short summary for "which account is which" when two are about to become one
async function summary(user) {
  const Mood = require('../models/mood');
  const Share = require('../models/share');
  const [moods, friends, first] = await Promise.all([
    Mood.countDocuments({ user: user._id }),
    Share.countDocuments({ follower: user._id, disabled: false }),
    Mood.findOne({ user: user._id }).sort({ timestamp: 1 }).select('timestamp').lean(),
  ]);
  return {
    user_id: String(user._id),
    name: [user.first_name, user.last_name].filter(Boolean).join(' ') || null,
    logins: (user.identities || []).map(i => i.provider),
    moods, friends, since: first?.timestamp || user.createdAt || null,
  };
}

const isObjectId = (v) => mongoose.isValidObjectId(v) && /^[a-f0-9]{24}$/i.test(String(v));

module.exports = { PROVIDERS, normalizeEmail, isEmail, resolve, findUserByIdentity, findUserByRef, hasProvider, emailOf, publicIdentities, addIdentity, removeIdentity, summary, IdentityError, isObjectId };
