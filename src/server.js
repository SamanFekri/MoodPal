const express = require('express');
const path = require('path');
const cors = require('cors');

const Mood = require('./models/mood');
const User = require('./models/user');

const controllers = require('./controllers');
const { requireWebAppUser, requireAdmin } = require('./middlewares/webapp.middleware');

const app = express();

// Middleware
app.use(cors());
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

// ---- mini app API (signed Telegram initData in X-Telegram-Init-Data) ----
app.get('/api/friends', requireWebAppUser, controllers.user.getFollowings);
app.get('/api/friends/:telegramId/personality', requireWebAppUser, controllers.personality.getFriends);
app.get('/api/friends/:telegramId/moods', requireWebAppUser, controllers.user.getFriendMoods);
app.delete('/api/friends/:telegramId', requireWebAppUser, controllers.user.unfollow);
app.put('/api/friends/:telegramId/nickname', requireWebAppUser, controllers.user.setNickname);
app.get('/api/me/followers', requireWebAppUser, controllers.user.listFollowers);
app.delete('/api/me/followers/:telegramId', requireWebAppUser, controllers.user.removeFollower);
app.get('/api/moods', controllers.mood.listMoods);
app.post('/api/me/mood', requireWebAppUser, controllers.mood.setMine);
app.post('/api/me/mood/picker', requireWebAppUser, controllers.mood.requestMoodPicker);
app.get('/api/me/moods', requireWebAppUser, controllers.mood.myMoods);
app.post('/api/me/export', requireWebAppUser, controllers.mood.exportMine);
app.get('/api/me/settings', requireWebAppUser, controllers.settings.getSettings);
app.post('/api/me/settings/openai-key', requireWebAppUser, controllers.settings.setKey);
app.delete('/api/me/settings/openai-key', requireWebAppUser, controllers.settings.removeKey);
app.post('/api/me/settings/model', requireWebAppUser, controllers.settings.setModel);
app.post('/api/me/settings/language', requireWebAppUser, controllers.settings.setLanguage);
app.post('/api/me/settings/reminders', requireWebAppUser, controllers.settings.setReminders);
app.post('/api/me/settings/weekly', requireWebAppUser, controllers.settings.setWeekly);
app.post('/api/me/settings/timezone', requireWebAppUser, controllers.settings.setTimezone);
app.post('/api/me/settings/privacy', requireWebAppUser, controllers.settings.setPrivacy);
app.post('/api/me/settings/memory', requireWebAppUser, controllers.settings.setMemory);
app.get('/api/me/memories', requireWebAppUser, controllers.settings.listMemories);
app.delete('/api/me/memories/:id', requireWebAppUser, controllers.settings.forgetMemory);
app.delete('/api/me/memories', requireWebAppUser, controllers.settings.forgetAllMemories);
// Talk: the same conversation as 💬 Talk in the bot, on the user's own OpenAI key
app.get('/api/me/talk', requireWebAppUser, controllers.talk.getTalk);
app.post('/api/me/talk/start', requireWebAppUser, controllers.talk.startTalk);
app.post('/api/me/talk/message', requireWebAppUser, controllers.talk.sendMessage);
app.post('/api/me/talk/end', requireWebAppUser, controllers.talk.endTalk);
// Year in Moods video (src/yearly)
app.get('/api/me/yearly', requireWebAppUser, controllers.yearly.getMine);
app.post('/api/me/yearly', requireWebAppUser, controllers.yearly.requestMine);
app.get('/api/admin/yearly', requireWebAppUser, requireAdmin, controllers.yearly.adminView);
app.post('/api/admin/yearly/settings', requireWebAppUser, requireAdmin, controllers.yearly.saveSettings);
app.post('/api/admin/yearly/reset', requireWebAppUser, requireAdmin, controllers.yearly.resetYear);
app.post('/api/admin/yearly/restart', requireWebAppUser, requireAdmin, controllers.yearly.restartCurrent);
app.get('/api/admin/yearly/requests', requireWebAppUser, requireAdmin, controllers.yearly.requests);
app.post('/api/admin/yearly/requests/:id/video', requireWebAppUser, requireAdmin, controllers.yearly.requestVideo);
app.post('/api/admin/users/:telegramId/yearly', requireWebAppUser, requireAdmin, controllers.yearly.previewFor);
// emotional support network (src/support/service.js)
app.get('/api/me/support', requireWebAppUser, controllers.support.getSupport);
app.post('/api/me/support/settings', requireWebAppUser, controllers.support.saveSettings);
app.post('/api/me/support/contacts', requireWebAppUser, controllers.support.addContact);
app.delete('/api/me/support/contacts/:telegramId', requireWebAppUser, controllers.support.removeContact);
app.post('/api/me/support/supporting/:invitationId', requireWebAppUser, controllers.support.answerInvitation);
app.delete('/api/me/support/supporting/:telegramId', requireWebAppUser, controllers.support.stopSupporting);
app.post('/api/me/support/share', requireWebAppUser, controllers.support.shareMood);
app.get('/api/me/widget', requireWebAppUser, controllers.widget.getWidget);
app.post('/api/me/widget', requireWebAppUser, controllers.widget.enableWidget);
app.delete('/api/me/widget', requireWebAppUser, controllers.widget.disableWidget);
app.get('/api/me/personality', requireWebAppUser, controllers.personality.getMine);
app.post('/api/me/personality/sharing', requireWebAppUser, controllers.personality.setSharing);
app.get('/api/me/personality/session', requireWebAppUser, controllers.personality.getSession);
app.post('/api/me/personality/tests/:key/start', requireWebAppUser, controllers.personality.startTest);
app.post('/api/me/personality/session/:id/answer', requireWebAppUser, controllers.personality.answer);
app.post('/api/me/personality/session/cancel', requireWebAppUser, controllers.personality.cancel);
app.get('/api/public/personality/:token', controllers.personality.getPublic);
app.get('/api/admin/users', requireWebAppUser, requireAdmin, controllers.admin.listUsers);
app.get('/api/admin/users/:telegramId/moods', requireWebAppUser, requireAdmin, controllers.admin.userMoods);
app.get('/api/admin/users/:telegramId/support', requireWebAppUser, requireAdmin, controllers.admin.userSupport);
app.post('/api/admin/moods/:moodId/translate', requireWebAppUser, requireAdmin, controllers.admin.translateNote);
app.get('/api/admin/users/:telegramId/personality', requireWebAppUser, requireAdmin, controllers.admin.userPersonality);
app.get('/api/admin/users/:telegramId/connections', requireWebAppUser, requireAdmin, controllers.admin.userConnections);
app.get('/api/admin/users/:telegramId/characteristics', requireWebAppUser, requireAdmin, controllers.admin.userCharacteristics);
app.get('/api/admin/users/:telegramId/characteristics/:analysisId', requireWebAppUser, requireAdmin, controllers.admin.userCharacteristicsAnalysis);
app.post('/api/admin/users/:telegramId/calculate-characteristics', requireWebAppUser, requireAdmin, controllers.admin.calculateCharacteristics);
app.get('/api/admin/traits', requireWebAppUser, requireAdmin, controllers.admin.listTraits);
app.get('/api/admin/graph', requireWebAppUser, requireAdmin, controllers.admin.followGraph);
// broadcasts: one message / photo / video / file to every user, through a rate-limited queue
app.get('/api/admin/broadcasts', requireWebAppUser, requireAdmin, controllers.broadcast.list);
app.post('/api/admin/broadcasts/media', express.raw({ type: () => true, limit: '50mb' }), requireWebAppUser, requireAdmin, controllers.broadcast.upload);
app.post('/api/admin/broadcasts/test', requireWebAppUser, requireAdmin, controllers.broadcast.test);
app.post('/api/admin/broadcasts/settings', requireWebAppUser, requireAdmin, controllers.broadcast.settings);
// Admin → AI: the shared AI key (Gemini by default, or OpenAI / Claude) and its limits
app.get('/api/admin/ai', requireWebAppUser, requireAdmin, controllers.ai.get);
app.post('/api/admin/ai/settings', requireWebAppUser, requireAdmin, controllers.ai.saveSettings);
app.post('/api/admin/ai/key', requireWebAppUser, requireAdmin, controllers.ai.setKey);
app.delete('/api/admin/ai/key', requireWebAppUser, requireAdmin, controllers.ai.removeKey);
app.post('/api/admin/ai/mine', requireWebAppUser, requireAdmin, controllers.ai.saveMine);
app.post('/api/admin/ai/mine/key', requireWebAppUser, requireAdmin, controllers.ai.setMyKey);
app.delete('/api/admin/ai/mine/key', requireWebAppUser, requireAdmin, controllers.ai.removeMyKey);
app.post('/api/admin/broadcasts/:id/resend', requireWebAppUser, requireAdmin, controllers.broadcast.resend);
app.post('/api/admin/broadcasts/:id/cancel', requireWebAppUser, requireAdmin, controllers.broadcast.cancel);
app.post('/api/admin/broadcasts', requireWebAppUser, requireAdmin, controllers.broadcast.create);
// mood reminders
app.get('/api/admin/reminders', requireWebAppUser, requireAdmin, controllers.reminders.getReminders);
app.post('/api/admin/reminders/settings', requireWebAppUser, requireAdmin, controllers.reminders.saveSettings);
app.post('/api/admin/reminders/test', requireWebAppUser, requireAdmin, controllers.reminders.sendTest);
app.post('/api/admin/reminders/clear', requireWebAppUser, requireAdmin, controllers.reminders.clearQueue);
// backup / restore / health (GotYouBro)
app.get('/api/admin/backup', requireWebAppUser, requireAdmin, controllers.backup.getSettings);
app.post('/api/admin/backup/settings', requireWebAppUser, requireAdmin, controllers.backup.saveSettings);
app.post('/api/admin/backup/test', requireWebAppUser, requireAdmin, controllers.backup.testConnection);
app.post('/api/admin/backup/run', requireWebAppUser, requireAdmin, controllers.backup.runNow);
app.post('/api/admin/backup/heartbeat', requireWebAppUser, requireAdmin, controllers.backup.heartbeatNow);
// one zip part per request; the body is the raw file
app.post('/api/admin/backup/restore', express.raw({ type: ['application/zip', 'application/octet-stream'], limit: '50mb' }), requireWebAppUser, requireAdmin, controllers.backup.restore);
app.post('/api/admin/users/:telegramId/friend', requireWebAppUser, requireAdmin, controllers.admin.setFriend);
app.delete('/api/admin/users/:telegramId/friend', requireWebAppUser, requireAdmin, controllers.admin.setFriend);
app.post('/api/admin/users/:telegramId/block', requireWebAppUser, requireAdmin, controllers.admin.setBlocked);
app.post('/api/admin/users/:telegramId/open-chat', requireWebAppUser, requireAdmin, controllers.admin.openChat);
app.delete('/api/admin/users/:telegramId/block', requireWebAppUser, requireAdmin, controllers.admin.setBlocked);

// allow all requests to /public
app.use('/public', express.static(path.join(__dirname, 'public')));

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