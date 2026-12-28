// Multi-client identity: migrations, app sessions, email login, linking from both sides, merging.
const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const cryptoJs = require('crypto-js');

process.env.BOT_TOKEN = process.env.BOT_TOKEN || '123456:TEST-TOKEN';
process.env.BOT_USERNAME = process.env.BOT_USERNAME || 'MoodPalBot';
process.env.EMAIL_PROVIDER = 'log';
process.env.RATE_LIMIT = 'off';
process.env.EMAIL_CODE_GAP_SECONDS = '0';
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.STORAGE_DIR = require('path').join(require('os').tmpdir(), `moodpal-files-${process.pid}`);

const mongoose = require('mongoose');
const db = require('../helpers/db');
const { app } = require('../../src/server');
const User = require('../../src/models/user');
const Mood = require('../../src/models/mood');
const Share = require('../../src/models/share');
const Nickname = require('../../src/models/nickname');
const AuthSession = require('../../src/models/auth_session');
const InboxItem = require('../../src/models/inbox_item');
const AccountMerge = require('../../src/models/account_merge');
const email = require('../../src/email');
const linking = require('../../src/identity/linking');
const { mergeUsers } = require('../../src/identity/merge');
const migrations = require('../../src/migrations');
const account = require('../../src/commands/account');
const { setTelegram } = require('../../src/utils/telegram');
const { _resetCooldown } = require('../../src/export/moods');

function signInitData(tgUser) {
  const params = { auth_date: String(Math.floor(Date.now() / 1000) - 5), query_id: 'q', user: JSON.stringify(tgUser) };
  const str = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('\n');
  const secret = cryptoJs.HmacSHA256(process.env.BOT_TOKEN, 'WebAppData');
  const hash = cryptoJs.HmacSHA256(str, secret).toString(cryptoJs.enc.Hex);
  const p = new URLSearchParams(params); p.set('hash', hash);
  return p.toString();
}

let server, base;
const api = (path, { as, token, method = 'GET', body, headers = {} } = {}) => fetch(base + path, {
  method,
  headers: {
    'Content-Type': 'application/json',
    ...(as ? { 'X-Telegram-Init-Data': signInitData({ id: as.id, first_name: as.first_name }) } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  },
  body: body ? JSON.stringify(body) : undefined,
}).then(async r => ({ status: r.status, body: await r.json().catch(() => null), headers: r.headers }));

const lastCode = (to) => {
  const m = [...email.outbox].reverse().find(x => x.to === to);
  return m && /(\d{6})/.exec(m.text)[1];
};
const sent = [];
const fakeTelegram = {
  sendMessage: async (chatId, text, extra) => { sent.push({ chatId, text, extra }); return { message_id: sent.length }; },
  sendDocument: async (chatId) => { sent.push({ chatId, doc: true }); return {}; },
  sendPhoto: async (chatId) => { sent.push({ chatId, photo: true }); return {}; },
  editMessageText: async () => ({}),
};
// the admin's chat, kept apart so tests can check nothing else went to Telegram
const adminVideos = [];
fakeTelegram.sendVideo = async (chatId) => { if (chatId === 9) adminVideos.push(chatId); else sent.push({ chatId, video: true }); return { video: { file_id: 'f' } }; };

// a minimal Telegraf ctx for the bot handlers
function botCtx(user, { payload, match, text } = {}) {
  const replies = [];
  return {
    user, payload, match, message: text ? { text } : undefined, replies,
    reply: async (t, extra) => { replies.push({ text: t, extra }); return {}; },
    editMessageText: async (t) => { replies.push({ text: t, edited: true }); return {}; },
    answerCbQuery: async () => {},
  };
}

async function emailLogin(addr) {
  assert.equal((await api('/api/v1/auth/email/start', { method: 'POST', body: { email: addr } })).status, 200);
  return api('/api/v1/auth/email/verify', { method: 'POST', body: { email: addr, code: lastCode(addr.toLowerCase()), device: { name: 'Test phone', platform: 'ios' } } });
}

describe('identity and app accounts', () => {
  let alice, bob, carol;

  before(async () => {
    await db.connect();
    await User.syncIndexes();
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
    setTelegram(fakeTelegram);
  });
  after(async () => {
    server.close();
    await db.disconnect();
  });
  beforeEach(async () => {
    await db.clear();
    sent.length = 0;
    email.outbox.length = 0;
    _resetCooldown();
    alice = await User.create({ id: 1, first_name: 'Alice' });
    bob = await User.create({ id: 2, first_name: 'Bob' });
    carol = await User.create({ id: 3, first_name: 'Carol' });
  });

  describe('migrations', () => {
    test('old users get their Telegram identity; the old unique index goes; running again changes nothing', async () => {
      const users = mongoose.connection.db.collection('users');
      await users.deleteMany({});
      await mongoose.connection.db.collection('migrations').deleteMany({});
      await users.dropIndexes().catch(() => {});
      await users.createIndex({ id: 1 }, { unique: true, name: 'id_1' });
      await users.insertMany([{ id: 11, first_name: 'Old' }, { id: 12, first_name: 'Older', identities: [] }]);

      const dry = await migrations.run({ dryRun: true, log: () => {} });
      assert.equal(dry.length, 3);
      assert.equal((await users.findOne({ id: 11 })).identities, undefined, 'a dry run changes nothing');

      await migrations.run({ log: () => {} });
      const u = await users.findOne({ id: 11 });
      assert.deepEqual(u.identities.map(i => [i.provider, i.subject]), [['telegram', '11']]);
      assert.equal(u.status, 'active');
      const names = (await users.indexes()).map(i => i.name);
      assert.ok(!names.includes('id_1') && names.includes('telegram_id_unique') && names.includes('identity_unique'));
      assert.equal((await migrations.pending()).length, 0);
      assert.deepEqual(await migrations.run({ only: '003-check-identities', log: () => {} }).then(r => r[0].result.ok), true);
      // two accounts without Telegram (email users) are fine with the new index
      await User.create({ identities: [{ provider: 'email', subject: 'a@x.io' }] });
      await User.create({ identities: [{ provider: 'email', subject: 'b@x.io' }] });
    });
  });

  describe('sessions', () => {
    test('the mini app trades initData for tokens; Bearer works on /api and /api/v1; refresh rotates and reuse ends it', async () => {
      const r = await api('/api/v1/auth/telegram', { method: 'POST', body: { initData: signInitData({ id: 1, first_name: 'Alice' }), device: { name: 'Web', platform: 'web' } } });
      assert.equal(r.status, 200);
      assert.equal(r.body.account.telegram_id, 1);
      assert.equal(r.body.account.user_id, String(alice._id));
      const { access_token, refresh_token } = r.body;

      assert.equal((await api('/api/v1/me/moods', { token: access_token })).status, 200);
      assert.equal((await api('/api/me/settings', { token: access_token })).status, 200, 'old paths take tokens too');
      assert.equal((await api('/api/v1/me/moods', { token: access_token + 'x' })).status, 401);

      const next = await api('/api/v1/auth/refresh', { method: 'POST', body: { refresh_token } });
      assert.equal(next.status, 200);
      assert.notEqual(next.body.refresh_token, refresh_token);
      // the old refresh token again: stolen. The session ends, even for the new tokens.
      const reuse = await api('/api/v1/auth/refresh', { method: 'POST', body: { refresh_token } });
      assert.equal(reuse.body.error, 'refresh_reused');
      assert.equal((await api('/api/v1/me/moods', { token: next.body.access_token })).body.error, 'session_ended');
    });

    test('sessions list, sign out another device, log out', async () => {
      const a = await api('/api/v1/auth/telegram', { method: 'POST', body: { initData: signInitData({ id: 1 }) } });
      const b = await api('/api/v1/auth/telegram', { method: 'POST', body: { initData: signInitData({ id: 1 }) } });
      const list = await api('/api/v1/me/sessions', { token: a.body.access_token });
      assert.equal(list.body.sessions.length, 2);
      assert.equal(list.body.sessions.filter(s => s.current).length, 1);
      assert.equal((await api(`/api/v1/me/sessions/${b.body.session_id}`, { token: a.body.access_token, method: 'DELETE' })).status, 200);
      assert.equal((await api('/api/v1/me/moods', { token: b.body.access_token })).status, 401);
      await api('/api/v1/auth/logout', { token: a.body.access_token, method: 'POST' });
      assert.equal((await api('/api/v1/me/moods', { token: a.body.access_token })).status, 401);
    });

    test('Sign in with Telegram from an app: the bot asks, Yes signs the app in once', async () => {
      const start = await api('/api/v1/auth/telegram/start', { method: 'POST', body: { device: { name: 'Pixel 9' } } });
      assert.match(start.body.url, /^https:\/\/t\.me\/MoodPalBot\?start=login_[a-f0-9]{32}$/);
      assert.equal((await api('/api/v1/auth/telegram/poll', { method: 'POST', body: { poll_token: start.body.poll_token } })).status, 202);

      const payload = start.body.url.split('start=')[1];
      const ctx = botCtx(alice, { payload });
      assert.equal(await account.startPayload(ctx, payload), true);
      assert.match(ctx.replies[0].text, /Pixel 9/);
      const yes = ctx.replies[0].extra.reply_markup.inline_keyboard[0][0].callback_data;
      const cb = botCtx(alice, { match: account.CALLBACK_RE.exec(yes) });
      await account.callback(cb);
      assert.match(cb.replies[0].text, /signed in/);

      const done = await api('/api/v1/auth/telegram/poll', { method: 'POST', body: { poll_token: start.body.poll_token } });
      assert.equal(done.status, 200);
      assert.equal(done.body.account.user_id, String(alice._id));
      assert.equal((await api('/api/v1/auth/telegram/poll', { method: 'POST', body: { poll_token: start.body.poll_token } })).status, 410, 'only once');
    });

    test('No in the bot: the app is told', async () => {
      const start = await linking.startTelegramLogin({});
      const payload = start.url.split('start=')[1];
      const ctx = botCtx(alice, { payload });
      await account.startPayload(ctx, payload);
      const no = ctx.replies[0].extra.reply_markup.inline_keyboard[0][1].callback_data;
      await account.callback(botCtx(alice, { match: account.CALLBACK_RE.exec(no) }));
      const r = await api('/api/v1/auth/telegram/poll', { method: 'POST', body: { poll_token: start.poll_token } });
      assert.equal(r.body.error, 'declined');
    });
  });

  describe('email', () => {
    test('sign in with a code makes an account; the same email signs back into it', async () => {
      const r = await emailLogin('Dana@Example.com');
      assert.equal(r.status, 201);
      assert.equal(r.body.account.email, 'dana@example.com');
      assert.equal(r.body.account.telegram_id, null);
      const again = await emailLogin('dana@example.com');
      assert.equal(again.status, 200);
      assert.equal(again.body.account.user_id, r.body.account.user_id);
      // an email-only user uses the same API
      assert.equal((await api('/api/v1/me/mood', { token: again.body.access_token, method: 'POST', body: { code: 'happy' } })).status, 200);
    });

    test('wrong codes: five tries, then the code is dead; one code a minute', async (t) => {
      process.env.EMAIL_CODE_GAP_SECONDS = '60';
      t.after(() => { process.env.EMAIL_CODE_GAP_SECONDS = '0'; });
      await api('/api/v1/auth/email/start', { method: 'POST', body: { email: 'e@x.io' } });
      assert.equal((await api('/api/v1/auth/email/start', { method: 'POST', body: { email: 'e@x.io' } })).status, 429);
      const good = lastCode('e@x.io');
      const wrong = good === '000000' ? '111111' : '000000';
      for (let i = 0; i < 4; i++) assert.equal((await api('/api/v1/auth/email/verify', { method: 'POST', body: { email: 'e@x.io', code: wrong } })).body.error, 'invalid_code');
      assert.equal((await api('/api/v1/auth/email/verify', { method: 'POST', body: { email: 'e@x.io', code: wrong } })).body.error, 'too_many_attempts');
      assert.equal((await api('/api/v1/auth/email/verify', { method: 'POST', body: { email: 'e@x.io', code: good } })).status, 429);
    });

    test('email off: 503, and Telegram keeps working', async () => {
      process.env.EMAIL_PROVIDER = '';
      try {
        assert.equal((await api('/api/v1/auth/email/start', { method: 'POST', body: { email: 'x@y.io' } })).body.error, 'email_not_configured');
        assert.equal((await api('/api/me/moods', { as: alice })).status, 200);
      } finally { process.env.EMAIL_PROVIDER = 'log'; }
    });
  });

  describe('linking', () => {
    test('a Telegram user adds a new email in the mini app; they hear it in Telegram', async () => {
      assert.equal((await api('/api/me/account/email/start', { as: alice, method: 'POST', body: { email: 'alice@x.io' } })).status, 200);
      const r = await api('/api/me/account/email/verify', { as: alice, method: 'POST', body: { email: 'alice@x.io', code: lastCode('alice@x.io') } });
      assert.equal(r.status, 200);
      assert.deepEqual(r.body.identities.map(i => i.provider).sort(), ['email', 'telegram']);
      assert.ok(sent.some(m => m.chatId === 1 && /email was connected/i.test(m.text)));
      // and can now sign in to an app with it, into the same account
      const app = await emailLogin('alice@x.io');
      assert.equal(app.body.account.telegram_id, 1);
    });

    test('a link code only works for the account that asked for it', async () => {
      await api('/api/me/account/email/start', { as: alice, method: 'POST', body: { email: 'z@x.io' } });
      const r = await api('/api/me/account/email/verify', { as: bob, method: 'POST', body: { email: 'z@x.io', code: lastCode('z@x.io') } });
      assert.equal(r.body.error, 'invalid_code');
    });

    test('in the bot: /email address, /email code; an email with its own account offers a merge', async () => {
      const dana = (await emailLogin('dana@x.io')).body;
      await Mood.create({ user: dana.account.user_id, mood: { code: 'calm', emoji: '😌', name: 'Calm' } });
      email.outbox.length = 0;

      const c1 = botCtx(alice, { payload: 'dana@x.io' });
      await account.emailCommand(c1);
      assert.match(c1.replies[0].text, /sent a code/);
      const c2 = botCtx(alice, { payload: lastCode('dana@x.io') });
      await account.emailCommand(c2);
      assert.match(c2.replies[0].text, /already has its own MoodPal account \(1 moods/);
      const merge = c2.replies[0].extra.reply_markup.inline_keyboard[0][0].callback_data;
      const c3 = botCtx(alice, { match: account.CALLBACK_RE.exec(merge) });
      await account.callback(c3);
      assert.match(c3.replies[0].text, /Merged/);

      const merged = await User.findById(alice._id);
      assert.deepEqual(merged.identities.map(i => i.provider).sort(), ['email', 'telegram']);
      assert.equal(await Mood.countDocuments({ user: alice._id }), 1);
      const tomb = await User.findById(dana.account.user_id);
      assert.equal(tomb.status, 'merged');
      assert.equal(String(tomb.merged_into), String(alice._id));
      // Dana's app session now is Alice's account
      const me = await api('/api/v1/me/account', { token: dana.access_token });
      assert.equal(me.body.telegram_id, 1);
      assert.equal(me.body.email, 'dana@x.io');
    });

    test('an email app user connects Telegram through the bot: one account, with both moods', async () => {
      const dana = (await emailLogin('dana@x.io')).body;
      await api('/api/v1/me/mood', { token: dana.access_token, method: 'POST', body: { code: 'happy' } });
      await Mood.create({ user: bob._id, mood: { code: 'tired', emoji: '😴', name: 'Tired' } });
      const start = await api('/api/v1/me/account/telegram/start', { token: dana.access_token, method: 'POST' });
      assert.match(start.body.url, /start=link_[a-f0-9]{32}$/);
      const payload = start.body.url.split('start=')[1];

      const ctx = botCtx(bob, { payload });
      await account.startPayload(ctx, payload);
      assert.match(ctx.replies[0].text, /dana@x\.io/);
      const yes = ctx.replies[0].extra.reply_markup.inline_keyboard[0][0].callback_data;
      const cb = botCtx(bob, { match: account.CALLBACK_RE.exec(yes) });
      await account.callback(cb);
      assert.match(cb.replies[0].text, /Connected/);

      const me = await api('/api/v1/me/account', { token: dana.access_token });
      assert.equal(me.body.telegram_id, 2, 'the Telegram account survives');
      assert.equal(me.body.email, 'dana@x.io');
      assert.equal(await Mood.countDocuments({ user: bob._id }), 2);
      // the bot still finds Bob by Telegram id
      assert.equal(String((await User.findOne({ id: 2 }))._id), String(bob._id));
      // the same link again: gone
      const again = botCtx(bob, { payload });
      await account.startPayload(again, payload);
      assert.match(again.replies[0].text, /expired/);
    });

    test('two Telegram accounts never merge', async () => {
      await assert.rejects(mergeUsers(alice._id, bob._id), (e) => e.code === 'both_telegram');
    });

    test('removing a login: never the last one; removing Telegram frees the Telegram id', async () => {
      const r1 = await api('/api/me/account/identities/telegram', { as: alice, method: 'DELETE' });
      assert.equal(r1.body.error, 'last_identity');
      await linking.startEmailCode('alice@x.io', { user: alice, intent: 'link' });
      await linking.linkEmail(alice, 'alice@x.io', lastCode('alice@x.io'));
      const app = (await emailLogin('alice@x.io')).body;
      const r2 = await api('/api/v1/me/account/identities/telegram', { token: app.access_token, method: 'DELETE' });
      assert.equal(r2.status, 200);
      assert.equal(r2.body.telegram_id, null);
      assert.equal(await User.findOne({ id: 1 }), null, 'the bot would make Telegram user 1 a fresh account');
      assert.ok(sent.some(m => m.chatId === 1 && /disconnected/i.test(m.text)));
    });
  });

  describe('merge', () => {
    test('data on both sides: duplicates dropped, self-follows removed, nothing lost', async () => {
      const dana = await User.create({ identities: [{ provider: 'email', subject: 'dana@x.io' }], first_name: 'Dana' });
      // both follow Carol; Alice follows Dana and Dana follows Alice (would become following yourself)
      await Share.createShare(alice._id, carol._id);
      await Share.createShare(dana._id, carol._id);
      await Share.createShare(alice._id, dana._id);
      await Share.createShare(dana._id, alice._id);
      await Share.createShare(carol._id, dana._id);
      await Nickname.create({ owner: alice._id, target: carol._id, name: 'C' });
      await Nickname.create({ owner: dana._id, target: carol._id, name: 'Caz' });
      await Mood.create({ user: alice._id, mood: { code: 'happy', emoji: '😊', name: 'Happy' } });
      await Mood.create({ user: dana._id, mood: { code: 'sad', emoji: '😢', name: 'Sad' } });

      const rec = await mergeUsers(alice._id, dana._id, { reason: 'test' });
      assert.equal(await Mood.countDocuments({ user: alice._id }), 2);
      assert.equal(await Share.countDocuments({ follower: alice._id, followed: carol._id }), 1, 'following Carol once');
      assert.equal(await Share.countDocuments({ follower: alice._id, followed: alice._id }), 0, 'no following yourself');
      assert.equal(await Share.countDocuments({ follower: carol._id, followed: alice._id }), 1, 'Carol now follows the merged account');
      assert.equal(await Nickname.countDocuments({ owner: alice._id, target: carol._id }), 1);
      assert.equal(await Share.countDocuments({ $or: [{ follower: dana._id }, { followed: dana._id }] }), 0);
      assert.equal((await AccountMerge.findById(rec._id)).reason, 'test');
      const merged = await User.findById(alice._id);
      assert.equal(merged.id, 1);
      assert.deepEqual(merged.identities.map(i => i.provider).sort(), ['email', 'telegram']);
    });

    test('a merged id in a URL resolves to the account it became', async () => {
      const dana = await User.create({ identities: [{ provider: 'email', subject: 'dana@x.io' }], first_name: 'Dana' });
      await Share.createShare(bob._id, dana._id);
      await Mood.create({ user: dana._id, mood: { code: 'calm', emoji: '😌', name: 'Calm' } });
      await mergeUsers(alice._id, dana._id);
      const r = await api(`/api/v1/friends/${dana._id}/moods`, { as: bob });
      assert.equal(r.status, 200);
      assert.equal(r.body.moods.length, 1);
    });
  });

  describe('the API for apps', () => {
    test('users by MoodPal id or Telegram id; responses carry user_id', async () => {
      await Share.createShare(alice._id, bob._id);
      await Mood.create({ user: bob._id, mood: { code: 'happy', emoji: '😊', name: 'Happy' } });
      const byObj = await api(`/api/v1/friends/${bob._id}/moods`, { as: alice });
      const byTg = await api('/api/friends/2/moods', { as: alice });
      assert.equal(byObj.status, 200);
      assert.deepEqual(byObj.body, byTg.body);
      const friends = await api('/api/v1/friends', { as: alice });
      assert.equal(friends.body[0].user_id, String(bob._id));
    });

    test('Idempotency-Key: a retried mood is saved once and gets the same answer', async () => {
      const send = () => api('/api/v1/me/mood', { as: alice, method: 'POST', body: { code: 'happy' }, headers: { 'Idempotency-Key': 'k-1' } });
      const a = await send();
      await new Promise(r => setTimeout(r, 50));
      const b = await send();
      assert.equal(a.status, 200);
      assert.deepEqual(b.body, a.body);
      assert.equal(b.headers.get('idempotent-replayed'), 'true');
      assert.equal(await Mood.countDocuments({ user: alice._id }), 1);
    });

    test('old app versions are asked to update; the mini app never is', async () => {
      process.env.MIN_APP_VERSION = '2.0.0';
      try {
        assert.equal((await api('/api/v1/moods', { headers: { 'X-App-Version': '1.9.9' } })).status, 426);
        assert.equal((await api('/api/v1/moods', { headers: { 'X-App-Version': '2.0.0' } })).status, 200);
        assert.equal((await api('/api/me/moods', { as: alice })).status, 200);
      } finally { delete process.env.MIN_APP_VERSION; }
    });

    test('unknown API path and bad JSON answer in JSON', async () => {
      assert.deepEqual((await api('/api/v1/nope')).body, { error: 'not_found' });
      const r = await fetch(base + '/api/v1/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
      assert.equal(r.status, 400);
      assert.deepEqual(await r.json(), { error: 'bad_json' });
    });

    test('an app user without Telegram: export lands in the inbox with a signed link', async () => {
      const dana = (await emailLogin('dana@x.io')).body;
      await api('/api/v1/me/mood', { token: dana.access_token, method: 'POST', body: { code: 'happy' } });
      const ex = await api('/api/v1/me/export', { token: dana.access_token, method: 'POST' });
      assert.equal(ex.status, 200);
      assert.match(ex.body.url, /^\/files\/.+\?exp=\d+&sig=/);
      const file = await fetch(base + ex.body.url);
      assert.equal(file.status, 200);
      assert.match(await file.text(), /happy|Happy/);
      assert.equal((await fetch(base + ex.body.url.replace(/sig=./, 'sig=X'))).status, 403);

      const inbox = await api('/api/v1/me/inbox', { token: dana.access_token });
      assert.ok(inbox.body.items.some(i => i.kind === 'export' && i.file?.url));
      assert.ok(inbox.body.unread >= 1);
      assert.equal((await api('/api/v1/me/inbox/read', { token: dana.access_token, method: 'POST', body: { all: true } })).status, 200);
      assert.equal((await api('/api/v1/me/inbox', { token: dana.access_token })).body.unread, 0);

      assert.equal(sent.length, 0, 'nothing went to Telegram');
    });

    test('an app user without Telegram gets Year in Moods in the inbox; asking again reuses it', async () => {
      const yearly = require('../../src/yearly/service');
      let renders = 0;
      yearly._setRenderer(async () => { renders++; return { path: __filename, width: 1080, height: 1920, duration: 22 }; });
      const wasOn = yearly.state.enabled;
      yearly.state.enabled = true;
      try {
        const dana = (await emailLogin('dana@x.io')).body;
        const user = await User.findById(dana.account.user_id);
        for (let d = 0; d < 6; d++) await Mood.create({ user: user._id, mood: { code: 'happy', emoji: '😊', name: 'Happy' }, timestamp: new Date(Date.UTC(yearly.state.year, 0, 2 + d)) });

        assert.equal((await api('/api/v1/me/yearly', { token: dana.access_token })).body.making, null);
        const r = await yearly.requestOwn(user);
        assert.equal(r.status, 'sent');
        const inbox = (await api('/api/v1/me/inbox', { token: dana.access_token })).body.items;
        const video = inbox.find(i => i.kind === 'yearly');
        assert.equal(video.file.type, 'video/mp4');
        assert.equal((await fetch(base + video.file.url)).status, 200);

        assert.equal((await yearly.requestOwn(user)).status, 'cached');
        assert.equal(renders, 1, 'the kept video is reused');
        assert.equal(sent.length, 0, 'nothing went to Telegram');
        // the admin can still get it
        const yr = await require('../../src/models/yearly_request').findOne({ user: user._id });
        assert.deepEqual(await yearly.sendRequestVideo(9, yr._id), { ok: true });
      } finally { yearly.state.enabled = wasOn; yearly._setRenderer(null); }
    });

    test('an app user without Telegram gets the weekly review in the inbox', async () => {
      const dana = (await emailLogin('dana@x.io')).body;
      const user = await User.findById(dana.account.user_id);
      await Mood.create({ user: user._id, mood: { code: 'happy', emoji: '😊', name: 'Happy' } });
      const { sendWeeklyReviewTo } = require('../../src/commands/report');
      assert.equal(await sendWeeklyReviewTo(require('../../src/utils/telegram').getTelegram(), user), true);
      const items = (await api('/api/v1/me/inbox', { token: dana.access_token })).body.items;
      const review = items.find(i => i.kind === 'weekly');
      assert.equal(review.file.type, 'image/png');
      assert.equal((await fetch(base + review.file.url)).status, 200);
      assert.ok(!sent.some(m => m.photo), 'the chart did not go to Telegram');
    });

    test('devices register for push; deleting the account removes everything of it', async () => {
      const dana = (await emailLogin('dana@x.io')).body;
      assert.equal((await api('/api/v1/me/devices', { token: dana.access_token, method: 'POST', body: { platform: 'ios', push_token: 'ExponentPushToken[x]' } })).status, 200);
      await api('/api/v1/me/mood', { token: dana.access_token, method: 'POST', body: { code: 'happy' } });
      await Share.createShare(dana.account.user_id, bob._id);
      assert.equal((await api('/api/v1/me', { token: dana.access_token, method: 'DELETE', body: {} })).body.error, 'confirm_required');
      const del = await api('/api/v1/me', { token: dana.access_token, method: 'DELETE', body: { confirm: 'DELETE' } });
      assert.equal(del.status, 200);
      assert.equal(await User.findById(dana.account.user_id), null);
      assert.equal(await Mood.countDocuments({ user: dana.account.user_id }), 0);
      assert.equal(await Share.countDocuments({ follower: dana.account.user_id }), 0);
      assert.equal(await AuthSession.countDocuments({ user: dana.account.user_id }), 0);
      assert.equal((await api('/api/v1/me/account', { token: dana.access_token })).status, 401);
    });
  });
});
