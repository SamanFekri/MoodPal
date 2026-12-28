// Sign-in, sessions and logins (Telegram, email) for the mini app and the apps. See src/identity/linking.js.
const User = require('../models/user');
const identity = require('../identity');
const linking = require('../identity/linking');
const sessions = require('../auth/sessions');
const { fromInitData } = require('../middlewares/webapp.middleware');
const i18n = require('../i18n');

const ip = (req) => req.ip || null;
const device = (req) => ({ ...(req.body?.device || {}), app_version: req.body?.device?.app_version || req.get('x-app-version') || undefined });

// errors from the services become clean API answers
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e instanceof linking.LinkError) return res.status(e.status).json({ error: e.code });
    if (e instanceof sessions.SessionError) return res.status(401).json({ error: e.code });
    if (e?.code === 'email_not_configured') return res.status(503).json({ error: 'email_not_configured' });
    console.error('account error:', e);
    res.status(500).json({ error: 'server_error' });
  }
};

function account(user) {
  return {
    user_id: String(user._id),
    telegram_id: typeof user.id === 'number' ? user.id : null,
    name: [user.first_name, user.last_name].filter(Boolean).join(' ') || null,
    username: user.username || null,
    language: user.language || null,
    email: identity.emailOf(user),
    identities: identity.publicIdentities(user),
    is_admin: Boolean(user.is_admin),
    created_at: user.createdAt || null,
  };
}

// POST /auth/telegram { initData, device } — the mini app (or a web page inside Telegram) trades initData for tokens
const telegram = handle(async (req, res) => {
  const initData = req.body?.initData || req.get('x-telegram-init-data');
  const r = await fromInitData(initData).catch(() => ({ error: 'unauthenticated' }));
  let user = r.user;
  if (r.error === 'unknown_user' && r.telegram) {
    // someone who opened the mini app before ever writing to the bot: same account the bot would make
    const t = r.telegram;
    user = await User.findOneAndUpdate({ id: t.id }, { $setOnInsert: { id: t.id, first_name: t.first_name, last_name: t.last_name, username: t.username, language: i18n.detect ? i18n.detect(t.language_code) : null } }, { upsert: true, new: true });
  } else if (r.error) return res.status(401).json({ error: r.error });
  if (user.is_blocked) return res.status(403).json({ error: 'blocked' });
  res.json({ ...(await sessions.issue(user, { via: 'telegram', device: device(req), ip: ip(req) })), account: account(user) });
});

// POST /auth/telegram/start { device } → { url, poll_token } — open url (the bot asks to approve), then poll
const telegramStart = handle(async (req, res) => res.json(await linking.startTelegramLogin({ device: device(req) })));

// POST /auth/telegram/poll { poll_token } → 202 { pending } or 200 tokens
const telegramPoll = handle(async (req, res) => {
  const r = await linking.pollTelegramLogin(req.body?.poll_token);
  if (r.pending) return res.status(202).json({ pending: true });
  res.json({ ...(await sessions.issue(r.user, { via: 'telegram_bot', device: device(req), ip: ip(req) })), account: account(r.user) });
});

// POST /auth/email/start { email, language } — sends a 6-digit code (always 200 for a valid address)
const emailStart = handle(async (req, res) => {
  const r = await linking.startEmailCode(req.body?.email, { intent: 'login', locale: req.body?.language });
  res.json({ sent: true, email: r.email, expires_in: r.expires_in });
});

// POST /auth/email/verify { email, code, device, language } → tokens (new account if the email is new)
const emailVerify = handle(async (req, res) => {
  const { user, created } = await linking.loginWithEmail(req.body?.email, req.body?.code, { language: req.body?.language });
  res.status(created ? 201 : 200).json({ ...(await sessions.issue(user, { via: 'email', device: device(req), ip: ip(req) })), account: account(user), created });
});

// POST /auth/refresh { refresh_token } → new tokens (the old refresh token stops working)
const refresh = handle(async (req, res) => res.json(await sessions.refresh(req.body?.refresh_token, { ip: ip(req) })));

// POST /auth/logout — ends this session (mini app initData has none: nothing to do)
const logout = handle(async (req, res) => {
  if (req.authSessionId) await sessions.revoke(req.authSessionId, req.user._id);
  res.json({ ok: true });
});

// GET /me/sessions, DELETE /me/sessions/:id, DELETE /me/sessions (all but this one)
const listSessions = handle(async (req, res) => res.json({ sessions: await sessions.list(req.user._id, req.authSessionId) }));
const revokeSession = handle(async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(404).json({ error: 'not_found' });
  if (!(await sessions.revoke(req.params.id, req.user._id))) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
});
const revokeOthers = handle(async (req, res) => {
  const r = await sessions.revokeAll(req.user._id, 'logout_others', req.authSessionId);
  res.json({ ok: true, ended: r.modifiedCount });
});

// GET /me/account
const getAccount = handle(async (req, res) => res.json(account(req.user)));

// POST /me/account/email/start { email } — a code to add this email (works for Telegram users too)
const emailLinkStart = handle(async (req, res) => {
  const r = await linking.startEmailCode(req.body?.email, { user: req.user, intent: 'link', locale: req.user.language });
  res.json({ sent: true, email: r.email, expires_in: r.expires_in });
});

// POST /me/account/email/verify { email, code } → account, or 409 merge_required with a merge_token
const emailLinkVerify = handle(async (req, res) => {
  const r = await linking.linkEmail(req.user, req.body?.email, req.body?.code);
  if (r.merge_required) return res.status(409).json({ error: 'merge_required', ...r, merge_required: undefined });
  res.json(account(r.user));
});

// POST /me/account/merge { merge_token } → the merged account
const merge = handle(async (req, res) => {
  const r = await linking.confirmMerge(req.user, req.body?.merge_token);
  res.json({ account: account(r.user), moved: r.merge.moved });
});

// POST /me/account/telegram/start → { url }: open it, the bot asks to confirm, then GET /me/account
const telegramLinkStart = handle(async (req, res) => res.json(await linking.startTelegramLink(req.user)));

// DELETE /me/account/identities/:provider
const unlink = handle(async (req, res) => {
  if (!identity.PROVIDERS.includes(req.params.provider)) return res.status(404).json({ error: 'not_linked' });
  res.json(account(await linking.unlink(req.user, req.params.provider)));
});

module.exports = { account, telegram, telegramStart, telegramPoll, emailStart, emailVerify, refresh, logout, listSessions, revokeSession, revokeOthers, getAccount, emailLinkStart, emailLinkVerify, merge, telegramLinkStart, unlink };
