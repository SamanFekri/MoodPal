// Signing in and connecting logins, for the API (src/controllers/account.js) and the bot
// (src/commands/account.js) alike:
//   email codes      sign in with an email, or add an email to an account (Telegram users too)
//   Telegram login   an app asks the bot to approve a sign-in (t.me/<bot>?start=login_<code>)
//   Telegram link    an email account connects Telegram (t.me/<bot>?start=link_<code>)
//   merge            the email or Telegram already has its own account: after proving both, they merge
const crypto = require('crypto');
const User = require('../models/user');
const AuthToken = require('../models/auth_token');
const identity = require('./index');
const { mergeUsers, pickWinner } = require('./merge');
const { hash, code6, randomToken } = require('../auth/tokens');
const email = require('../email');
const texts = require('./texts');

const CODE_TTL = 10 * 60 * 1000;
const LINK_TTL = 10 * 60 * 1000;
const MERGE_TTL = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

class LinkError extends Error { constructor(code, status = 400, extra = {}) { super(code); this.code = code; this.status = status; Object.assign(this, extra); } }
const botUsername = () => process.env.BOT_USERNAME || 'MoodPalBot';
// hex codes: safe in a /start payload (letters, digits, _ and - only, 64 max)
const startCode = () => crypto.randomBytes(16).toString('hex');

// ---- email codes ----

async function startEmailCode(address, { user = null, intent = 'login', locale = 'en' } = {}) {
  if (!email.configured()) throw new LinkError('email_not_configured', 503);
  const addr = identity.normalizeEmail(address);
  if (!identity.isEmail(addr)) throw new LinkError('bad_email');
  // at most one a minute and 5 an hour for one address, so nobody floods someone's inbox
  const now = Date.now();
  const recent = await AuthToken.find({ purpose: 'email_code', email: addr, createdAt: { $gt: new Date(now - 3600e3) } }).select('createdAt').lean();
  const gap = (process.env.EMAIL_CODE_GAP_SECONDS ? Number(process.env.EMAIL_CODE_GAP_SECONDS) : 60) * 1000;
  if (recent.length >= 5 || recent.some(r => now - r.createdAt.getTime() < gap)) throw new LinkError('too_many_requests', 429);
  // a new code replaces the old ones
  await AuthToken.updateMany({ purpose: 'email_code', email: addr, status: 'pending' }, { status: 'cancelled' });
  const code = code6();
  await AuthToken.create({ purpose: 'email_code', email: addr, token_hash: hash(`${addr}:${code}`), user: user?._id || null, intent, expires_at: new Date(now + CODE_TTL) });
  await email.sendCode(addr, code, { locale, intent });
  return { email: addr, expires_in: CODE_TTL / 1000 };
}

// checks a code; returns the token row (used up). Wrong codes count; 5 wrong ends the code.
async function useEmailCode(address, code, { user = null } = {}) {
  const addr = identity.normalizeEmail(address);
  const row = await AuthToken.findOne({ purpose: 'email_code', email: addr, status: 'pending', expires_at: { $gt: new Date() } }).sort({ createdAt: -1 });
  if (!row) throw new LinkError('invalid_code');
  if (row.attempts >= MAX_ATTEMPTS) throw new LinkError('too_many_attempts', 429);
  const ok = /^\d{6}$/.test(String(code || '').trim()) && hash(`${addr}:${String(code).trim()}`) === row.token_hash;
  // a link code only works for the account that asked for it
  const sameUser = row.intent !== 'link' || (user && String(row.user) === String(user._id));
  if (!ok || !sameUser) {
    await AuthToken.updateOne({ _id: row._id }, { $inc: { attempts: 1 } });
    throw new LinkError(row.attempts + 1 >= MAX_ATTEMPTS ? 'too_many_attempts' : 'invalid_code', row.attempts + 1 >= MAX_ATTEMPTS ? 429 : 400);
  }
  const r = await AuthToken.updateOne({ _id: row._id, status: 'pending' }, { status: 'used' });
  if (!r.modifiedCount) throw new LinkError('invalid_code');
  return row;
}

// sign in with an email code: their account, or a new one
async function loginWithEmail(address, code, { language = null } = {}) {
  await useEmailCode(address, code);
  const addr = identity.normalizeEmail(address);
  let user = await identity.findUserByIdentity('email', addr);
  let created = false;
  if (!user) {
    try {
      user = await User.create({ identities: [{ provider: 'email', subject: addr, verified_at: new Date(), linked_at: new Date() }], language: ['en', 'fa', 'ru'].includes(language) ? language : null, last_active_at: new Date() });
      created = true;
    } catch (e) {
      if (e?.code !== 11000) throw e;
      user = await identity.findUserByIdentity('email', addr);   // two requests at once
    }
  }
  if (user.is_blocked) throw new LinkError('blocked', 403);
  return { user, created };
}

async function mergeOffer(user, other) {
  const token = randomToken(24);
  await AuthToken.create({ purpose: 'merge', token_hash: hash(token), user: user._id, other: other._id, expires_at: new Date(Date.now() + MERGE_TTL) });
  const [mine, theirs] = await Promise.all([identity.summary(user), identity.summary(other)]);
  return { merge_token: token, mine, theirs, expires_in: MERGE_TTL / 1000 };
}

// add an email to `user` with its code. { user } when added, { merge_required, ...offer } when the email has its own account
async function linkEmail(user, address, code) {
  await useEmailCode(address, code, { user });
  const addr = identity.normalizeEmail(address);
  try {
    const updated = await identity.addIdentity(user._id, 'email', addr);
    await announce(updated, 'linked', 'email');
    return { user: updated };
  } catch (e) {
    if (e.code === 'identity_taken') {
      const other = await identity.resolve(e.other);
      if (String(other._id) === String(user._id)) return { user };
      return { merge_required: true, ...(await mergeOffer(user, other)) };
    }
    if (e.code === 'provider_taken') throw new LinkError('already_has_email', 409);
    throw e;
  }
}

async function confirmMerge(user, mergeToken, { by = null } = {}) {
  const row = await AuthToken.findOne({ purpose: 'merge', token_hash: hash(String(mergeToken || '')), status: 'pending', expires_at: { $gt: new Date() } });
  if (!row || String(row.user) !== String(user._id)) throw new LinkError('invalid_merge_token');
  const r = await AuthToken.updateOne({ _id: row._id, status: 'pending' }, { status: 'used' });
  if (!r.modifiedCount) throw new LinkError('invalid_merge_token');
  return doMerge(user, await User.findById(row.other), { reason: 'link', by: by || user._id });
}

async function doMerge(a, b, { reason, by }) {
  if (!b || b.status === 'merged') throw new LinkError('not_found', 404);
  const [winner, loser] = pickWinner(a, b, a);
  try {
    const record = await mergeUsers(winner._id, loser._id, { reason, by });
    const merged = await User.findById(winner._id);
    await announce(merged, 'merged');
    return { user: merged, merge: record };
  } catch (e) {
    if (e.code === 'both_telegram') throw new LinkError('both_telegram', 409);
    if (e.code?.startsWith?.('both_have_')) throw new LinkError(e.code, 409);
    throw e;
  }
}

// ---- Telegram login for apps ----

async function startTelegramLogin({ device = null } = {}) {
  const code = startCode();
  const poll = randomToken(32);
  await AuthToken.create({ purpose: 'telegram_login', token_hash: hash(code), poll_hash: hash(poll), intent: device?.name ? String(device.name).slice(0, 60) : null, expires_at: new Date(Date.now() + LINK_TTL) });
  return { url: `https://t.me/${botUsername()}?start=login_${code}`, poll_token: poll, expires_in: LINK_TTL / 1000 };
}

// the bot found the code: what to ask (device name), or null when it's gone
async function peekStart(purpose, code) {
  if (!/^[a-f0-9]{32}$/.test(String(code || ''))) return null;
  return AuthToken.findOne({ purpose, token_hash: hash(code), status: 'pending', expires_at: { $gt: new Date() } });
}

async function approveTelegramLogin(tokenId, telegramUser) {
  const r = await AuthToken.updateOne({ _id: tokenId, purpose: 'telegram_login', status: 'pending', expires_at: { $gt: new Date() } }, { status: 'approved', approved_user: telegramUser._id });
  if (!r.modifiedCount) throw new LinkError('expired', 410);
}

const cancelToken = (tokenId) => AuthToken.updateOne({ _id: tokenId, status: 'pending' }, { status: 'cancelled' });

// the app asks: approved yet? → the user to sign in, or { pending } / throws when it's over
async function pollTelegramLogin(pollToken) {
  const row = await AuthToken.findOne({ purpose: 'telegram_login', poll_hash: hash(String(pollToken || '')) });
  if (!row || row.status === 'used' || row.status === 'cancelled') throw new LinkError(row?.status === 'cancelled' ? 'declined' : 'invalid_token', 410);
  if (row.status === 'pending') {
    if (row.expires_at < new Date()) throw new LinkError('expired', 410);
    return { pending: true };
  }
  const r = await AuthToken.updateOne({ _id: row._id, status: 'approved' }, { status: 'used' });
  if (!r.modifiedCount) throw new LinkError('invalid_token', 410);
  const user = await identity.resolve(await User.findById(row.approved_user));
  if (!user) throw new LinkError('unknown_user', 401);
  if (user.is_blocked) throw new LinkError('blocked', 403);
  return { user };
}

// ---- connecting Telegram to an email account ----

async function startTelegramLink(user) {
  if (identity.hasProvider(user, 'telegram')) throw new LinkError('already_has_telegram', 409);
  const code = startCode();
  await AuthToken.create({ purpose: 'telegram_link', token_hash: hash(code), user: user._id, expires_at: new Date(Date.now() + LINK_TTL) });
  return { url: `https://t.me/${botUsername()}?start=link_${code}`, expires_in: LINK_TTL / 1000 };
}

// in the bot, after "Yes, connect": the app's account and this Telegram's account become one
async function confirmTelegramLink(tokenId, telegramUser) {
  const row = await AuthToken.findOneAndUpdate({ _id: tokenId, purpose: 'telegram_link', status: 'pending', expires_at: { $gt: new Date() } }, { status: 'used' }, { new: true });
  if (!row) throw new LinkError('expired', 410);
  const appUser = await identity.resolve(await User.findById(row.user));
  if (!appUser) throw new LinkError('not_found', 404);
  if (String(appUser._id) === String(telegramUser._id)) return { user: appUser, already: true };
  if (identity.hasProvider(appUser, 'telegram')) throw new LinkError('both_telegram', 409);
  return doMerge(telegramUser, appUser, { reason: 'telegram_link', by: telegramUser._id });
}

// ---- removing a login ----

async function unlink(user, provider) {
  try {
    const updated = await identity.removeIdentity(user._id, provider);
    // the Telegram that was removed hears it there; the account hears it everywhere else
    if (provider === 'telegram' && typeof user.id === 'number') {
      require('../utils/telegram').getTelegram().sendMessage(user.id, texts.forUser(user).unlinked('telegram')).catch(() => {});
    }
    await announce(updated, 'unlinked', provider);
    return updated;
  } catch (e) {
    if (e instanceof identity.IdentityError) throw new LinkError(e.code, e.code === 'not_found' ? 404 : 409);
    throw e;
  }
}

// tell the person their logins changed, on every channel they have (src/notify)
async function announce(user, what, provider) {
  const t = texts.forUser(user);
  const text = what === 'merged' ? t.merged : t[what](provider);
  try { await require('../notify').notify(user, { kind: 'account', title: 'MoodPal', text, important: true }); }
  catch (e) { console.warn('account notice failed:', e.message); }
}

module.exports = {
  LinkError, startEmailCode, useEmailCode, loginWithEmail, linkEmail, mergeOffer, confirmMerge,
  startTelegramLogin, peekStart, approveTelegramLogin, cancelToken, pollTelegramLogin,
  startTelegramLink, confirmTelegramLink, unlink, announce,
};
