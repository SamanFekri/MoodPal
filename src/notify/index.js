// One way to tell a person something, wherever they are:
//   telegram  a bot message, when the account has Telegram (the same message the bot always sent)
//   inbox     a row the apps list (/api/v1/me/inbox), for accounts that use an app (email login or a device)
//   push      a push notification to their registered devices (PUSH_PROVIDER=expo), else skipped
//   email     only for important things (account changes), when email is set up and they have one
// Each channel fails on its own: one that fails never stops the others.
const InboxItem = require('../models/inbox_item');
const Device = require('../models/device');
const AuthSession = require('../models/auth_session');
const { getTelegram } = require('../utils/telegram');

const usesApp = async (user) =>
  (user.identities || []).some(i => i.provider !== 'telegram')
  || Boolean(await Device.exists({ user: user._id, disabled_at: null }))
  || Boolean(await AuthSession.exists({ user: user._id, revoked_at: null, via: { $ne: 'telegram' } }));

async function push(user, { title, body, data }) {
  if ((process.env.PUSH_PROVIDER || '').toLowerCase() !== 'expo') return 0;
  const devices = await Device.find({ user: user._id, disabled_at: null, push_token: { $ne: null } }).select('push_token').lean();
  if (!devices.length) return 0;
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(devices.map(d => ({ to: d.push_token, title, body, data }))),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`push failed ${res.status}`);
  // tokens the push service says are dead are switched off
  const out = await res.json().catch(() => ({}));
  const dead = (out.data || []).map((r, i) => (r?.details?.error === 'DeviceNotRegistered' ? devices[i].push_token : null)).filter(Boolean);
  if (dead.length) await Device.updateMany({ push_token: { $in: dead } }, { disabled_at: new Date() });
  return devices.length;
}

/**
 * notify(user, { kind, title, text, telegram: { text, extra } | false, data, file, important })
 * Returns which channels it reached: { telegram, inbox, push, email }.
 */
async function notify(user, msg) {
  const out = { telegram: false, inbox: false, push: 0, email: false };
  if (!user) return out;
  const text = msg.text || '';
  if (msg.telegram !== false && typeof user.id === 'number') {
    try {
      const t = msg.telegram || {};
      await getTelegram().sendMessage(user.id, t.text || text, t.extra || {});
      out.telegram = true;
    } catch (e) { console.warn('notify telegram failed:', e.message); }
  }
  let app = false;
  try { app = await usesApp(user); } catch { /* ignore */ }
  if (app && msg.inbox !== false) {
    try {
      await InboxItem.create({ user: user._id, kind: msg.kind || 'message', title: msg.title || null, body: msg.inboxText || text, data: msg.data || null, file: msg.file || null });
      out.inbox = true;
    } catch (e) { console.warn('notify inbox failed:', e.message); }
    try { out.push = await push(user, { title: msg.title || 'MoodPal', body: (msg.inboxText || text).slice(0, 180), data: { kind: msg.kind, ...(msg.data || {}) } }); }
    catch (e) { console.warn('notify push failed:', e.message); }
  }
  if (msg.important) {
    const email = require('../email');
    const to = (user.identities || []).find(i => i.provider === 'email')?.subject;
    if (to && email.configured()) {
      try { await email.sendNotice(to, msg.emailText || msg.inboxText || text, { locale: user.language }); out.email = true; }
      catch (e) { console.warn('notify email failed:', e.message); }
    }
  }
  return out;
}

module.exports = { notify, usesApp };
