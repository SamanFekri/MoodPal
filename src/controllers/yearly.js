// Mini app API for Year in Moods (src/yearly/service.js). Videos are made in the background and
// arrive in the bot chat, so these answer right away.
const yearly = require('../yearly/service');
const User = require('../models/user');
const { findUserByRef } = require('../identity');

const background = (p) => p.catch(error => console.error('Year in Moods request failed:', error.message));

// GET /api/me/yearly
// making: where my video is right now ({ place, percent }), or null
const getMine = (req, res) => res.json({ available: yearly.available(req.user), year: yearly.state.year, enabled: yearly.state.enabled, making: yearly.statusOf(yearly.chatOf(req.user)) });

// POST /api/me/yearly — make mine; it arrives in my chat with the bot (an app account: in its app inbox)
const requestMine = (req, res) => {
  if (!yearly.available(req.user)) {
    background(yearly.logRequest({ user: req.user._id, year: yearly.state.year, status: 'not_open', done_at: new Date() }));
    return res.status(403).json({ error: 'not_open' });
  }
  background(yearly.requestOwn(req.user));
  res.json({ ok: true });
};

// GET /api/admin/yearly
const adminView = async (req, res) => res.json(await yearly.adminView());

// POST /api/admin/yearly/settings { enabled?, year? }
const saveSettings = async (req, res) => {
  try {
    res.json(await yearly.updateSettings(req.user._id, { enabled: req.body?.enabled, year: req.body?.year }));
  } catch (error) {
    if (error.message === 'invalid_value') return res.status(400).json({ error: 'invalid_value' });
    throw error;
  }
};

// POST /api/admin/yearly/reset — forget this year's made videos so everyone gets a newly made one
const resetYear = async (req, res) => res.json(await yearly.resetYear());

// POST /api/admin/yearly/restart: stop the video being made right now and make it again from the start
const restartCurrent = async (req, res) => {
  try { res.json(await yearly.restartCurrent()); } catch (error) {
    if (error.message === 'nothing_running') return res.status(409).json({ error: 'nothing_running' });
    throw error;
  }
};

// POST /api/admin/users/:telegramId/yearly — their video, sent to the admin's own chat to check
const previewFor = async (req, res) => {
  const subject = await findUserByRef(req.params.telegramId, { select: '_id', lean: true });
  if (!subject) return res.status(404).json({ error: 'not_found' });
  background(yearly.deliver({ subjectId: subject._id, chatId: yearly.chatOf(req.user), preview: String(subject._id) !== String(req.user._id) }));
  res.json({ ok: true });
};

// GET /api/admin/yearly/requests?page=N — who asked for their video this year, newest first, 20 a page
const requests = async (req, res) => res.json(await yearly.requestsView({ page: req.query.page }));

// POST /api/admin/yearly/requests/:id/video — the video that person got, sent to the admin's own chat
const requestVideo = async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(404).json({ error: 'not_found' });
  try {
    const r = await yearly.sendRequestVideo(req.user.id, req.params.id);
    if (r.error) return res.status(404).json(r);
    res.json(r);
  } catch (error) {
    console.error('Year in Moods admin copy failed:', error.description || error.message);
    res.status(502).json({ error: 'send_failed' });
  }
};

module.exports = { getMine, requestMine, adminView, saveSettings, resetYear, restartCurrent, previewFor, requests, requestVideo };
