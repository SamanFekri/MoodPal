const express = require('express');
const path = require('path');

const Mood = require('./models/mood');
const User = require('./models/user');

const controllers = require('./controllers');
const { requireWebAppUser, requireUser, requireAdmin } = require('./middlewares/webapp.middleware');
const { corsPolicy, rateLimit, minAppVersion, idempotent, jsonErrors } = require('./middlewares/api.middleware');

const app = express();

// Middleware
// behind Docker / a reverse proxy: the client's address comes from X-Forwarded-For (TRUST_PROXY=0 to turn off)
app.set('trust proxy', process.env.TRUST_PROXY === '0' ? false : 1);
app.use(corsPolicy());
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Read port and IP from environment variables, with defaults
const PORT = process.env.SERVER_PORT || 3000;
const HOST = process.env.SERVER_HOST || 'localhost';


// Route to handle /user/<user-id>/mood/animated
app.get('/user/:userId/mood/animated', controllers.embed.animatedMood);
app.get('/user/:userId/mood/tgs', controllers.embed.tgsMood);

app.get('/user/:userId/mood/emoji', controllers.embed.emojiMood);

// home-screen widget images; the secret token in the link is the key (see src/controllers/widget.js)
app.get('/w/:token/widget.png', controllers.widget.widgetImage);
app.get('/w/:token/me.png', controllers.widget.meImage);
app.get('/w/:token/friends.png', controllers.widget.friendsImage);
app.get('/w/:token/friend/:telegramId.png', controllers.widget.friendImage);

// GET /healthz: 200 when the bot works, 503 (with the reasons) when it doesn't. For Docker's
// healthcheck and any uptime monitor; it reveals nothing private.
app.get('/healthz', async (req, res) => {
  const health = require('./health');
  const h = await health.check();
  res.set('Cache-Control', 'no-store').status(h.healthy ? 200 : 503).json({
    healthy: h.healthy, reasons: h.reasons,
    polling: health.state.polling, last_update_at: health.state.last_update_at, uptime_s: Math.round(process.uptime()),
  });
});

const miniApp = (req, res) => res.sendFile(path.join(__dirname, 'public', 'ui', 'index.html'));
app.get('/', miniApp);
// public personality card (share link); the page reads the token from the URL
app.get('/p/:token', miniApp);
// the mini app's text in Farsi / Russian (src/i18n/miniapp.js); English is built into the page
app.get('/i18n/:lang.json', (req, res) => {
  const table = require('./i18n/miniapp').table(req.params.lang);
  if (!table) return res.status(404).json({ error: 'unknown_language' });
  res.set('Cache-Control', 'public, max-age=300').json(table);
});
// shareable MBTI-style result (/result/ENFP): the same page, with a link preview for that character
const mbti = require('./public/ui/mbti');
let miniAppHtml = null;
app.get('/result/:type', (req, res) => {
  const type = String(req.params.type || '').toUpperCase();
  if (!mbti.isType(type)) return miniApp(req, res);
  miniAppHtml ||= require('fs').readFileSync(path.join(__dirname, 'public', 'ui', 'index.html'), 'utf8');
  const c = mbti.CHARACTERS[type];
  const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const title = `${type} — ${c.title} · MoodPal`;
  const description = `${c.name}: ${c.tagline} Which MBTI character are you?`;
  const meta = [
    `<meta name="description" content="${attr(description)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${attr(title)}">`,
    `<meta property="og:description" content="${attr(description)}">`,
    `<meta name="twitter:card" content="summary">`,
    `<meta name="twitter:title" content="${attr(title)}">`,
    `<meta name="twitter:description" content="${attr(description)}">`,
    `<meta name="moodpal-bot" content="${attr(process.env.BOT_USERNAME || '')}">`,
  ].join('\n  ');
  res.type('html').send(miniAppHtml.replace('<title>Mood Pal</title>', `<title>${attr(title)}</title>\n  ${meta}`));
});

// mini app data must never be served from a WebView cache
app.use(['/auth', '/api'], (req, res, next) => { res.set('Cache-Control', 'no-store, max-age=0'); res.set('Pragma', 'no-cache'); next(); });

app.post('/auth', controllers.auth.isAuthenticated);

// ---- the API: the mini app (signed Telegram initData in X-Telegram-Init-Data) and the apps (Bearer
// token from /auth/*). One router, served at /api (the mini app, unchanged) and /api/v1 (the apps).
// Anywhere a path takes :telegramId, a MoodPal user id (24 hex) works too. ----
const api = express.Router();
api.use(minAppVersion);
// app tokens and anonymous callers are limited; the mini app (signed by Telegram) is not, as before
const apiLimit = rateLimit({ bucket: 'api', windowMs: 60e3, max: Number(process.env.RATE_LIMIT_PER_MINUTE) || 300, key: (req) => req.get('authorization') || req.ip });
api.use((req, res, next) => (req.get('x-telegram-init-data') ? next() : apiLimit(req, res, next)));
const authLimit = rateLimit({ bucket: 'auth', windowMs: 15 * 60e3, max: 30 });
const controllersAccount = require('./controllers/account');
const controllersApp = require('./controllers/app');
// signing in
api.post('/auth/telegram', authLimit, controllersAccount.telegram);
api.post('/auth/telegram/start', authLimit, controllersAccount.telegramStart);
api.post('/auth/telegram/poll', rateLimit({ bucket: 'poll', windowMs: 60e3, max: 40 }), controllersAccount.telegramPoll);
api.post('/auth/email/start', authLimit, controllersAccount.emailStart);
api.post('/auth/email/verify', authLimit, controllersAccount.emailVerify);
api.post('/auth/refresh', authLimit, controllersAccount.refresh);
api.post('/auth/logout', requireUser, controllersAccount.logout);
// the account: logins, linking, merging, sessions, devices, inbox, deleting it
api.get('/me/account', requireUser, controllersAccount.getAccount);
api.post('/me/account/email/start', authLimit, requireUser, controllersAccount.emailLinkStart);
api.post('/me/account/email/verify', authLimit, requireUser, controllersAccount.emailLinkVerify);
api.post('/me/account/merge', requireUser, controllersAccount.merge);
api.post('/me/account/telegram/start', requireUser, controllersAccount.telegramLinkStart);
api.delete('/me/account/identities/:provider', requireUser, controllersAccount.unlink);
api.get('/me/sessions', requireUser, controllersAccount.listSessions);
api.delete('/me/sessions/:id', requireUser, controllersAccount.revokeSession);
api.delete('/me/sessions', requireUser, controllersAccount.revokeOthers);
api.get('/me/inbox', requireUser, controllersApp.inbox);
api.post('/me/inbox/read', requireUser, controllersApp.markRead);
api.post('/me/devices', requireUser, controllersApp.registerDevice);
api.delete('/me/devices/:id', requireUser, controllersApp.removeDevice);
api.delete('/me', requireUser, controllersApp.deleteMe);
api.get('/friends', requireWebAppUser, controllers.user.getFollowings);
api.get('/friends/:telegramId/personality', requireWebAppUser, controllers.personality.getFriends);
api.get('/friends/:telegramId/moods', requireWebAppUser, controllers.user.getFriendMoods);
api.delete('/friends/:telegramId', requireWebAppUser, controllers.user.unfollow);
api.put('/friends/:telegramId/nickname', requireWebAppUser, controllers.user.setNickname);
api.get('/me/followers', requireWebAppUser, controllers.user.listFollowers);
api.delete('/me/followers/:telegramId', requireWebAppUser, controllers.user.removeFollower);
api.get('/moods', controllers.mood.listMoods);
api.post('/me/mood', requireWebAppUser, idempotent, controllers.mood.setMine);
api.post('/me/mood/picker', requireWebAppUser, controllers.mood.requestMoodPicker);
api.get('/me/moods', requireWebAppUser, controllers.mood.myMoods);
api.post('/me/export', requireWebAppUser, controllers.mood.exportMine);
api.get('/me/settings', requireWebAppUser, controllers.settings.getSettings);
api.post('/me/settings/openai-key', requireWebAppUser, controllers.settings.setKey);
api.delete('/me/settings/openai-key', requireWebAppUser, controllers.settings.removeKey);
api.post('/me/settings/model', requireWebAppUser, controllers.settings.setModel);
api.post('/me/settings/language', requireWebAppUser, controllers.settings.setLanguage);
api.post('/me/settings/reminders', requireWebAppUser, controllers.settings.setReminders);
api.post('/me/settings/weekly', requireWebAppUser, controllers.settings.setWeekly);
api.post('/me/settings/timezone', requireWebAppUser, controllers.settings.setTimezone);
api.post('/me/settings/privacy', requireWebAppUser, controllers.settings.setPrivacy);
api.post('/me/settings/memory', requireWebAppUser, controllers.settings.setMemory);
api.get('/me/memories', requireWebAppUser, controllers.settings.listMemories);
api.delete('/me/memories/:id', requireWebAppUser, controllers.settings.forgetMemory);
api.delete('/me/memories', requireWebAppUser, controllers.settings.forgetAllMemories);
// Talk: the same conversation as 💬 Talk in the bot, on the user's own OpenAI key
api.get('/me/talk', requireWebAppUser, controllers.talk.getTalk);
api.post('/me/talk/start', requireWebAppUser, controllers.talk.startTalk);
api.post('/me/talk/message', requireWebAppUser, controllers.talk.sendMessage);
api.post('/me/talk/end', requireWebAppUser, controllers.talk.endTalk);
// Year in Moods video (src/yearly)
api.get('/me/yearly', requireWebAppUser, controllers.yearly.getMine);
api.post('/me/yearly', requireWebAppUser, controllers.yearly.requestMine);
api.get('/admin/yearly', requireWebAppUser, requireAdmin, controllers.yearly.adminView);
api.post('/admin/yearly/settings', requireWebAppUser, requireAdmin, controllers.yearly.saveSettings);
api.post('/admin/yearly/reset', requireWebAppUser, requireAdmin, controllers.yearly.resetYear);
api.post('/admin/yearly/restart', requireWebAppUser, requireAdmin, controllers.yearly.restartCurrent);
api.get('/admin/yearly/requests', requireWebAppUser, requireAdmin, controllers.yearly.requests);
api.post('/admin/yearly/requests/:id/video', requireWebAppUser, requireAdmin, controllers.yearly.requestVideo);
api.post('/admin/users/:telegramId/yearly', requireWebAppUser, requireAdmin, controllers.yearly.previewFor);
// emotional support network (src/support/service.js)
api.get('/me/support', requireWebAppUser, controllers.support.getSupport);
api.post('/me/support/settings', requireWebAppUser, controllers.support.saveSettings);
api.post('/me/support/contacts', requireWebAppUser, controllers.support.addContact);
api.delete('/me/support/contacts/:telegramId', requireWebAppUser, controllers.support.removeContact);
api.post('/me/support/supporting/:invitationId', requireWebAppUser, controllers.support.answerInvitation);
api.delete('/me/support/supporting/:telegramId', requireWebAppUser, controllers.support.stopSupporting);
api.post('/me/support/share', requireWebAppUser, controllers.support.shareMood);
api.get('/me/widget', requireWebAppUser, controllers.widget.getWidget);
api.post('/me/widget', requireWebAppUser, controllers.widget.enableWidget);
api.delete('/me/widget', requireWebAppUser, controllers.widget.disableWidget);
api.get('/me/personality', requireWebAppUser, controllers.personality.getMine);
api.post('/me/personality/sharing', requireWebAppUser, controllers.personality.setSharing);
api.get('/me/personality/session', requireWebAppUser, controllers.personality.getSession);
api.post('/me/personality/tests/:key/start', requireWebAppUser, controllers.personality.startTest);
api.post('/me/personality/session/:id/answer', requireWebAppUser, controllers.personality.answer);
api.post('/me/personality/session/cancel', requireWebAppUser, controllers.personality.cancel);
api.get('/public/personality/:token', controllers.personality.getPublic);
api.get('/admin/users', requireWebAppUser, requireAdmin, controllers.admin.listUsers);
api.get('/admin/users/:telegramId/moods', requireWebAppUser, requireAdmin, controllers.admin.userMoods);
api.get('/admin/users/:telegramId/support', requireWebAppUser, requireAdmin, controllers.admin.userSupport);
api.post('/admin/moods/:moodId/translate', requireWebAppUser, requireAdmin, controllers.admin.translateNote);
api.get('/admin/users/:telegramId/personality', requireWebAppUser, requireAdmin, controllers.admin.userPersonality);
api.get('/admin/users/:telegramId/connections', requireWebAppUser, requireAdmin, controllers.admin.userConnections);
api.get('/admin/users/:telegramId/characteristics', requireWebAppUser, requireAdmin, controllers.admin.userCharacteristics);
api.get('/admin/users/:telegramId/characteristics/:analysisId', requireWebAppUser, requireAdmin, controllers.admin.userCharacteristicsAnalysis);
api.post('/admin/users/:telegramId/calculate-characteristics', requireWebAppUser, requireAdmin, controllers.admin.calculateCharacteristics);
api.get('/admin/traits', requireWebAppUser, requireAdmin, controllers.admin.listTraits);
api.get('/admin/graph', requireWebAppUser, requireAdmin, controllers.admin.followGraph);
// broadcasts: one message / photo / video / file to every user, through a rate-limited queue
api.get('/admin/broadcasts', requireWebAppUser, requireAdmin, controllers.broadcast.list);
api.post('/admin/broadcasts/media', express.raw({ type: () => true, limit: '50mb' }), requireWebAppUser, requireAdmin, controllers.broadcast.upload);
api.post('/admin/broadcasts/test', requireWebAppUser, requireAdmin, controllers.broadcast.test);
api.post('/admin/broadcasts/settings', requireWebAppUser, requireAdmin, controllers.broadcast.settings);
// Admin → AI: the shared AI key (Gemini by default, or OpenAI / Claude) and its limits
api.get('/admin/ai', requireWebAppUser, requireAdmin, controllers.ai.get);
api.post('/admin/ai/settings', requireWebAppUser, requireAdmin, controllers.ai.saveSettings);
api.post('/admin/ai/key', requireWebAppUser, requireAdmin, controllers.ai.setKey);
api.delete('/admin/ai/key', requireWebAppUser, requireAdmin, controllers.ai.removeKey);
api.post('/admin/ai/mine', requireWebAppUser, requireAdmin, controllers.ai.saveMine);
api.post('/admin/ai/mine/key', requireWebAppUser, requireAdmin, controllers.ai.setMyKey);
api.delete('/admin/ai/mine/key', requireWebAppUser, requireAdmin, controllers.ai.removeMyKey);
api.post('/admin/broadcasts/:id/resend', requireWebAppUser, requireAdmin, controllers.broadcast.resend);
api.post('/admin/broadcasts/:id/cancel', requireWebAppUser, requireAdmin, controllers.broadcast.cancel);
api.post('/admin/broadcasts', requireWebAppUser, requireAdmin, controllers.broadcast.create);
// mood reminders
api.get('/admin/reminders', requireWebAppUser, requireAdmin, controllers.reminders.getReminders);
api.post('/admin/reminders/settings', requireWebAppUser, requireAdmin, controllers.reminders.saveSettings);
api.post('/admin/reminders/test', requireWebAppUser, requireAdmin, controllers.reminders.sendTest);
api.post('/admin/reminders/clear', requireWebAppUser, requireAdmin, controllers.reminders.clearQueue);
// backup / restore / health (GotYouBro)
api.get('/admin/backup', requireWebAppUser, requireAdmin, controllers.backup.getSettings);
api.post('/admin/backup/settings', requireWebAppUser, requireAdmin, controllers.backup.saveSettings);
api.post('/admin/backup/test', requireWebAppUser, requireAdmin, controllers.backup.testConnection);
api.post('/admin/backup/run', requireWebAppUser, requireAdmin, controllers.backup.runNow);
api.post('/admin/backup/heartbeat', requireWebAppUser, requireAdmin, controllers.backup.heartbeatNow);
// one zip part per request; the body is the raw file
api.post('/admin/backup/restore', express.raw({ type: ['application/zip', 'application/octet-stream'], limit: '50mb' }), requireWebAppUser, requireAdmin, controllers.backup.restore);
api.post('/admin/users/:telegramId/friend', requireWebAppUser, requireAdmin, controllers.admin.setFriend);
api.delete('/admin/users/:telegramId/friend', requireWebAppUser, requireAdmin, controllers.admin.setFriend);
api.post('/admin/users/:telegramId/block', requireWebAppUser, requireAdmin, controllers.admin.setBlocked);
api.post('/admin/users/:telegramId/open-chat', requireWebAppUser, requireAdmin, controllers.admin.openChat);
api.delete('/admin/users/:telegramId/block', requireWebAppUser, requireAdmin, controllers.admin.setBlocked);

// the API's own errors (bad JSON...) answer in JSON; unknown API paths too
api.use((req, res) => res.status(404).json({ error: 'not_found' }));
api.use(jsonErrors);
app.use('/api/v1', api);
app.use('/api', api);

// files the API links to (exports, videos for app users): signed links that expire (src/storage)
app.get('/files/:key', require('./storage').serve);
// the OpenAPI description of /api/v1, for whoever builds an app
app.get('/api-docs/openapi.yaml', (req, res) => res.type('text/yaml').sendFile(path.join(__dirname, '..', 'docs', 'openapi.yaml')));
// universal link: moodpal.app/u/<user id> opens the app if installed, else the bot
app.get('/u/:id', (req, res) => {
  const id = String(req.params.id);
  if (!/^[a-f0-9]{24}$|^\d{1,20}$/i.test(id)) return res.status(404).send('Not found');
  res.redirect(302, `https://t.me/${process.env.BOT_USERNAME || 'MoodPalBot'}?startapp=u_${id}`);
});
// iOS / Android app links, when the apps exist (APPLE_APP_ID=TEAMID.app.moodpal, ANDROID_APP_ID + ANDROID_SHA256)
app.get('/.well-known/apple-app-site-association', (req, res) => {
  if (!process.env.APPLE_APP_ID) return res.status(404).end();
  res.json({ applinks: { apps: [], details: [{ appID: process.env.APPLE_APP_ID, paths: ['/u/*', '/p/*', '/result/*'] }] } });
});
app.get('/.well-known/assetlinks.json', (req, res) => {
  if (!process.env.ANDROID_APP_ID || !process.env.ANDROID_SHA256) return res.status(404).end();
  res.json([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: process.env.ANDROID_APP_ID, sha256_cert_fingerprints: process.env.ANDROID_SHA256.split(',') } }]);
});

// allow all requests to /public
app.use('/public', express.static(path.join(__dirname, 'public')));
// a bad JSON body never reaches the router: answer it in JSON here
app.use(jsonErrors);

// make a function listen server so bot can use it
const listenServer = async () => {
  try {
    app.listen(PORT, HOST, () => {
      console.log(`🚀 Server is running on http://${HOST}:${PORT}`);
    });
  } catch (error) {
    console.error('❌ Server failed to start:', error);
    process.exit(1);
  }
};

// Export the server and listen function
module.exports = {
  app,
  listenServer,
};