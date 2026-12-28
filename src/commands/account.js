// The bot's side of logins and linking (src/identity/linking.js):
//   t.me/<bot>?start=login_<code>   an app asks to sign in with this Telegram: Yes / No
//   t.me/<bot>?start=link_<code>    an email account asks to connect this Telegram: Yes / No (merges them)
//   /email you@example.com, /email 123456   add an email to this account (merge if it has its own)
const linking = require('../identity/linking');
const identity = require('../identity');
const texts = require('../identity/texts');

const esc = (s) => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const t = (ctx) => texts.forUser(ctx.user);
const html = { parse_mode: 'HTML' };
const buttons = (rows) => ({ ...html, reply_markup: { inline_keyboard: rows } });

const errorText = (ctx, e) => {
  const m = t(ctx);
  switch (e?.code) {
    case 'expired': case 'invalid_merge_token': case 'not_found': return m.expired;
    case 'both_telegram': return m.bothTelegram;
    case 'both_have_email': case 'already_has_email': return m.bothEmail;
    case 'email_not_configured': return m.emailOff;
    case 'bad_email': return m.emailBad;
    case 'invalid_code': return m.codeBad;
    case 'too_many_attempts': case 'too_many_requests': return m.tooMany;
    default: return null;
  }
};
async function fail(ctx, e) {
  const text = errorText(ctx, e);
  if (!text) { console.error('account command error:', e); throw e; }
  await ctx.reply(text, html);
}

// /start login_<code> or link_<code>; true when it was one of these
async function startPayload(ctx, payload) {
  const m = /^(login|link)_([a-f0-9]{32})$/.exec(payload || '');
  if (!m) return false;
  const [, kind, code] = m;
  const row = await linking.peekStart(kind === 'login' ? 'telegram_login' : 'telegram_link', code);
  if (!row) { await ctx.reply(t(ctx).expired); return true; }
  const id = String(row._id);
  if (kind === 'login') {
    await ctx.reply(t(ctx).loginAsk(esc(row.intent)), buttons([[{ text: t(ctx).loginYes, callback_data: `acc_li_ok_${id}` }, { text: t(ctx).no, callback_data: `acc_li_no_${id}` }]]));
    return true;
  }
  const appUser = await identity.resolve(await require('../models/user').findById(row.user));
  if (appUser && String(appUser._id) === String(ctx.user._id)) { await ctx.reply(t(ctx).alreadyLinked); return true; }
  await ctx.reply(t(ctx).linkAsk(esc(identity.emailOf(appUser))), buttons([[{ text: t(ctx).linkYes, callback_data: `acc_ln_ok_${id}` }, { text: t(ctx).no, callback_data: `acc_ln_no_${id}` }]]));
  return true;
}

const CALLBACK_RE = /^acc_(li|ln)_(ok|no)_([a-f0-9]{24})$|^acc_mg_([A-Za-z0-9_-]{20,40})$/;

async function callback(ctx) {
  const [, kind, answer, id, mergeToken] = ctx.match;
  const done = (text) => ctx.editMessageText(text, html).catch(() => ctx.reply(text, html));
  await ctx.answerCbQuery().catch(() => {});
  try {
    if (mergeToken) {
      const r = await linking.confirmMerge(ctx.user, mergeToken);
      ctx.user = r.user;
      return done(t(ctx).mergeDone(await identity.summary(r.user)));
    }
    if (answer === 'no') { await linking.cancelToken(id); return done(kind === 'li' ? t(ctx).loginNo : t(ctx).linkNo); }
    if (kind === 'li') { await linking.approveTelegramLogin(id, ctx.user); return done(t(ctx).loginDone); }
    const r = await linking.confirmTelegramLink(id, ctx.user);
    if (r.already) return done(t(ctx).alreadyLinked);
    ctx.user = r.user;
    return done(t(ctx).linkDone);
  } catch (e) {
    const text = errorText(ctx, e);
    if (!text) throw e;
    return done(text);
  }
}

// /email [address | code]
async function emailCommand(ctx) {
  const arg = String(ctx.payload ?? ctx.message?.text?.split(/\s+/).slice(1).join(' ') ?? '').trim();
  if (!arg) return ctx.reply(t(ctx).emailHelp, html);
  try {
    if (/^\d{6}$/.test(arg)) {
      // the code: which address it was for is the last one this account asked about
      const AuthToken = require('../models/auth_token');
      const row = await AuthToken.findOne({ purpose: 'email_code', user: ctx.user._id, intent: 'link', status: 'pending' }).sort({ createdAt: -1 }).lean();
      if (!row) return ctx.reply(t(ctx).codeBad, html);
      const r = await linking.linkEmail(ctx.user, row.email, arg);
      if (r.merge_required) {
        return ctx.reply(t(ctx).mergeAsk(esc(row.email), r.theirs), buttons([[{ text: t(ctx).mergeYes, callback_data: `acc_mg_${r.merge_token}` }, { text: t(ctx).no, callback_data: 'acc_noop' }]]));
      }
      return ctx.reply(t(ctx).emailAdded(esc(row.email)), html);
    }
    const r = await linking.startEmailCode(arg, { user: ctx.user, intent: 'link', locale: ctx.user.language });
    return ctx.reply(t(ctx).emailSent(esc(r.email)), html);
  } catch (e) { return fail(ctx, e); }
}

module.exports = { startPayload, callback, CALLBACK_RE, emailCommand };
