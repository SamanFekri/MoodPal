// "Year in Moods": a short Instagram-story video of someone's year (src/yearly/render.js), sent by the bot.
//
// - Availability: an admin switch. Off = only admins can make one (to test it); on = everyone, from the
//   ✨ <year> menu button, /mood_<year>, t.me/<bot>?start=year and the mini app. Turning it on for a year
//   for the first time sends everyone one "it's ready" message through the broadcast queue.
// - One queue, one video at a time (each takes about a minute), first come first served. A person has
//   at most one request in the queue: asking again while theirs waits or is being made just tells them
//   their place in line. People waiting see how many are ahead of them, updated as the line moves.
// - A made video is kept as its Telegram file_id and sent again instantly, but only while it is less
//   than REUSE_MS old AND the person hasn't logged any moods for that year since.
// - Admins can make anyone's video and get it in their own chat to check.
const fs = require('fs');
const os = require('os');
const path = require('path');
const AppConfig = require('../models/app_config');
const User = require('../models/user');
const YearlyVideo = require('../models/yearly_video');
const YearlyRequest = require('../models/yearly_request');
const { msgs } = require('../constants');
const { getTelegram } = require('../utils/telegram');
const { yearStats, MIN_MOODS } = require('./stats');

const REUSE_MS = 24 * 3600 * 1000;   // a made video is reused for at most a day
const EDIT_EVERY_MS = 3000;           // how often the progress message in the chat moves
// no progress for this long: the admin view warns it is stuck. Only an admin restarts it; nothing is
// given up on its own (a slow server can take a while).
const STUCK_MS = 3 * 60 * 1000;
const TMP = path.join(os.tmpdir(), 'moodpal-yearly');

const state = { enabled: false, year: new Date().getFullYear(), announcedYear: null };
const bot = () => process.env.BOT_USERNAME || '';

// the bot menu reads this (src/constants/common.constant.js) without a database call
function publish() { globalThis.__moodpalYearly = { enabled: state.enabled, year: state.year }; }

async function load() {
  const cfg = await AppConfig.findOne({ key: 'main' }).select('yearly_enabled yearly_year yearly_announced_year').lean();
  state.enabled = Boolean(cfg?.yearly_enabled);
  state.year = cfg?.yearly_year || new Date().getFullYear();
  state.announcedYear = cfg?.yearly_announced_year ?? null;
  publish();
  return state;
}

const available = (user) => Boolean(user && (state.enabled || user.is_admin));

// ---------- queue: one render at a time, one request per person ----------
const line = [];        // waiting requests, in order: { chatId, subjectId, year, preview, progress, resolve }
let current = null;     // the request being made right now
let working = false;
// injectable for tests (rendering takes about a minute)
let renderer = (stats, out, opts) => require('./render').renderYearVideo(stats, out, opts);
function _setRenderer(fn) { renderer = fn || ((stats, out, opts) => require('./render').renderYearVideo(stats, out, opts)); }

const queued = () => line.length + (current ? 1 : 0);
// -1: not in the queue; 0: being made now; n: n requests ahead of theirs
function placeOf(chatId) {
  if (current?.chatId === chatId) return 0;
  const i = line.findIndex(r => r.chatId === chatId);
  return i < 0 ? -1 : i + (current ? 1 : 0);
}
// An app account without Telegram is in the queue as "app:<user id>": the video goes to its app inbox
// (a stored file, with push) instead of a chat, and its progress is read by the app (statusOf).
const APP = 'app:';
const isApp = (chatId) => typeof chatId === 'string' && chatId.startsWith(APP);
const chatOf = (user) => (typeof user.id === 'number' ? user.id : `${APP}${user._id}`);
const plain = (html) => String(html || '').replace(/<[^>]+>/g, '');
// a message for the chat; for an app account only the ones that matter (inbox: true) reach its inbox
async function say(chatId, text, { inbox = false } = {}) {
  if (!isApp(chatId)) return getTelegram().sendMessage(chatId, text).catch(() => null);
  if (inbox) await require('../notify').notify(await User.findById(chatId.slice(APP.length)), { kind: 'yearly', telegram: false, text: plain(text) }).catch(() => {});
  return null;
}
// the kept video can be sent again: a Telegram copy for chats, a stored copy for app accounts
const isFresh = (cached, total, chatId) => Boolean(cached && cached.moods === total && Date.now() - new Date(cached.made_at).getTime() < REUSE_MS
  && (chatId === undefined || (isApp(chatId) ? cached.file_key && require('../storage').exists(cached.file_key) : cached.file_id)));
async function toApp(chatId, key, caption, year) {
  const user = await User.findById(chatId.slice(APP.length));
  await require('../notify').notify(user, { kind: 'yearly', title: `Year in Moods ${year}`, telegram: false, text: plain(caption), file: { key, name: `moodpal-${year}.mp4`, type: 'video/mp4' } });
}
const progressEdit = (req, text) => req.progress && getTelegram().editMessageText(req.chatId, req.progress.message_id, undefined, text).catch(() => {});

async function work() {
  if (working) return;
  working = true;
  try {
    while (line.length) {
      current = line.shift();
      current.started_at = new Date();
      // everyone still waiting moved up one
      line.forEach((r, i) => progressEdit(r, msgs.yearlyMakingMsg(r.year, 0, i + 1)));
      const req = current;
      const result = await make(req).catch((error) => { console.error('Year in Moods video failed:', error.message); return { status: 'failed' }; });
      current = null;
      // an admin restarted it: made again from the start, first in line
      if (result.status === 'restart') { line.unshift(req); continue; }
      req.resolve(result);
    }
  } finally { current = null; working = false; }
}

// runs when the request reaches the front of the line; the numbers are read now, not when they asked
async function make(req) {
  const tg = getTelegram();
  const { subjectId, chatId, year } = req;
  const stats = await yearStats(subjectId, year);
  // someone else's request (an admin preview, say) may have just made it
  const cached = await YearlyVideo.findOne({ user: subjectId, year }).lean();
  if (isFresh(cached, stats.total, chatId)) {
    if (isApp(chatId)) await toApp(chatId, cached.file_key, req.caption, year);
    else await tg.sendVideo(chatId, cached.file_id, { caption: req.caption, parse_mode: 'HTML', supports_streaming: true });
    progressEdit(req, msgs.yearlyReadyMsg());
    return { status: 'cached', moods: cached.moods, file_id: cached.file_id || null };
  }
  fs.mkdirSync(TMP, { recursive: true });
  const out = path.join(TMP, `${subjectId}-${year}-${Date.now()}.mp4`);
  try {
    req.percent = 0;
    req.progress_at = new Date();
    req.controller = new AbortController();
    const stopped = new Promise((_, reject) => req.controller.signal.addEventListener('abort', () => reject(new Error('stopped')), { once: true }));
    progressEdit(req, msgs.yearlyMakingMsg(year, 0, 0));
    // the chat's progress bar moves every few seconds (Telegram limits how often a message can change)
    let lastPct = 0, lastEdit = Date.now();
    const video = await Promise.race([stopped, renderer(stats, out, {
      bot: bot(),
      signal: req.controller.signal,
      onProgress: (f) => {
        const pct = Math.min(99, Math.floor(f * 100));
        if (pct !== req.percent) req.progress_at = new Date();
        req.percent = pct;
        if (pct !== lastPct && Date.now() - lastEdit >= EDIT_EVERY_MS) { lastPct = pct; lastEdit = Date.now(); progressEdit(req, msgs.yearlyMakingMsg(year, pct, 0)); }
      },
    })]);
    if (isApp(chatId)) {
      const storage = require('../storage');
      const key = await storage.put(await fs.promises.readFile(video.path), { name: `year-in-moods-${year}.mp4`, ext: '.mp4' });
      // a new copy replaces the old one; the Telegram copy, made from older numbers, is no longer reused
      const old = await YearlyVideo.findOneAndUpdate({ user: subjectId, year }, { file_key: key, file_id: null, moods: stats.total, made_at: new Date() }, { upsert: true }).lean();
      if (old?.file_key && old.file_key !== key) storage.remove(old.file_key);
      await toApp(chatId, key, req.caption, year);
      return { status: 'sent', moods: stats.total, file_id: null };
    }
    const sent = await tg.sendVideo(chatId, { source: fs.createReadStream(video.path) }, {
      caption: req.caption, parse_mode: 'HTML', supports_streaming: true, width: video.width, height: video.height, duration: video.duration,
    });
    const fileId = sent?.video?.file_id || sent?.document?.file_id;
    if (fileId) {
      const old = await YearlyVideo.findOneAndUpdate({ user: subjectId, year }, { file_id: fileId, file_key: null, moods: stats.total, made_at: new Date() }, { upsert: true }).lean();
      if (old?.file_key) require('../storage').remove(old.file_key);
    }
    progressEdit(req, msgs.yearlyReadyMsg());
    return { status: 'sent', moods: stats.total, file_id: fileId || null };
  } catch (error) {
    if (req.restart) {
      req.restart = false;
      req.restarts = (req.restarts || 0) + 1;
      return { status: 'restart' };
    }
    console.error('Year in Moods video failed:', error.message);
    progressEdit(req, msgs.yearlyFailedMsg());
    return { status: 'failed' };
  } finally {
    req.controller = null;
    fs.rm(out, { force: true }, () => {});
  }
}

/**
 * Send `subjectId`'s video for `year` to `chatId`: right away if a fresh one is kept, otherwise it joins
 * the queue. A chat with a request already in the queue gets its place in line instead of a second one.
 * @param {{ subjectId, chatId, year?, preview?: boolean }} opts preview: an admin checking someone else
 * @returns {Promise<{status: 'sent'|'cached'|'not_enough'|'already_queued'|'failed', moods?: number, place?: number}>}
 */
async function deliver({ subjectId, chatId, year = state.year, preview = false }) {
  const tg = getTelegram();
  const place = placeOf(chatId);
  if (place >= 0) {
    await say(chatId, msgs.yearlyInLineMsg(place));
    return { status: 'already_queued', place };
  }
  const subject = await User.findById(subjectId).select('first_name username').lean();
  const stats = await yearStats(subjectId, year);
  if (!stats.enough) {
    await say(chatId, preview ? `${subject?.first_name || 'They'} only have ${stats.total} moods in ${year}; a video needs ${MIN_MOODS}.` : msgs.yearlyNotEnoughMsg(year, MIN_MOODS, stats.total), { inbox: true });
    return { status: 'not_enough', moods: stats.total };
  }
  const caption = preview ? msgs.yearlyAdminCaption(subject?.first_name || 'Their', year) : msgs.yearlyCaption(year, bot());

  const cached = await YearlyVideo.findOne({ user: subjectId, year }).lean();
  if (isFresh(cached, stats.total, chatId)) {
    if (isApp(chatId)) await toApp(chatId, cached.file_key, caption, year);
    else await tg.sendVideo(chatId, cached.file_id, { caption, parse_mode: 'HTML', supports_streaming: true });
    return { status: 'cached', moods: cached.moods, file_id: cached.file_id || null };
  }

  // checked again after the awaits above, so two quick taps still make only one request
  if (placeOf(chatId) >= 0) return { status: 'already_queued', place: placeOf(chatId) };
  return new Promise((resolve) => {
    const req = { chatId, subjectId, year, preview, caption, progress: null, resolve, name: subject?.first_name || subject?.username || 'Someone', asked_at: new Date(), percent: 0 };
    line.push(req);
    say(chatId, msgs.yearlyMakingMsg(year, 0, queued() - 1))
      .then((m) => { req.progress = m; work(); });
  });
}

// where this chat's request is, for the mini app's progress bar: null when it has none
function statusOf(chatId) {
  const place = placeOf(chatId);
  if (place < 0) return null;
  return place === 0 ? { place: 0, percent: current.percent } : { place, percent: 0 };
}

// logged so the admin sees who asked; logging never stops the video
const logRequest = (fields) => YearlyRequest.create(fields).catch((e) => { console.error('Year in Moods log failed:', e.message); return null; });

// from the bot or the mini app: the person's own video, if it's open to them
async function requestOwn(user, { year } = {}) {
  const y = year || state.year;
  const chatId = chatOf(user);
  if (!available(user)) {
    await say(chatId, msgs.yearlyNotYetMsg());
    await logRequest({ user: user._id, year: y, status: 'not_open', done_at: new Date() });
    return { status: 'not_open' };
  }
  const log = placeOf(chatId) >= 0 ? null : await logRequest({ user: user._id, year: y });
  const result = await deliver({ subjectId: user._id, chatId, year: y });
  if (log) {
    // asking again while theirs waits: the first request already covers it
    if (result.status === 'already_queued') await YearlyRequest.deleteOne({ _id: log._id }).catch(() => {});
    else await YearlyRequest.updateOne({ _id: log._id }, { status: result.status, moods: result.moods ?? null, file_id: result.file_id || null, done_at: new Date() }).catch(() => {});
  }
  return result;
}

// ---------- admin ----------

// who asked for their video in `year`, newest first, a page at a time
async function requestsView({ page = 1, limit = 20, year = state.year } = {}) {
  const total = await YearlyRequest.countDocuments({ year });
  const pages = Math.max(1, Math.ceil(total / limit));
  page = Math.min(pages, Math.max(1, parseInt(page, 10) || 1));
  const list = await YearlyRequest.find({ year }).sort({ asked_at: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
    .populate('user', 'id first_name last_name username').lean();
  // a request without its own copy can still use the video kept for that person
  const kept = new Set((await YearlyVideo.find({ year, user: { $in: list.map(r => r.user?._id).filter(Boolean) } }).select('user').lean()).map(v => String(v.user)));
  const askers = await YearlyRequest.distinct('user', { year });
  return {
    year, page, pages, total, people: askers.length,
    requests: list.map(r => ({
      id: r._id, status: r.status, moods: r.moods, asked_at: r.asked_at, done_at: r.done_at,
      user: r.user ? { id: r.user.id, name: [r.user.first_name, r.user.last_name].filter(Boolean).join(' ') || (r.user.id ? `id ${r.user.id}` : "App user"), username: r.user.username || null } : null,
      has_video: Boolean(r.file_id || (r.user && kept.has(String(r.user._id)))),
      user_id: r.user ? String(r.user._id) : null,
    })),
  };
}

// the admin gets the exact video that person got (or the one kept for them) in their own chat
async function sendRequestVideo(adminChatId, id) {
  const r = await YearlyRequest.findById(id).populate('user', 'first_name username').lean();
  if (!r) return { error: 'not_found' };
  const kept = r.user ? await YearlyVideo.findOne({ user: r.user._id, year: r.year }).lean() : null;
  const fileId = r.file_id || kept?.file_id;
  // an app account's video is a stored file: sent to the admin from there
  const storage = require('../storage');
  const stored = !fileId && kept?.file_key && storage.exists(kept.file_key) ? storage.pathOf(kept.file_key) : null;
  if (!fileId && !stored) return { error: 'no_video' };
  const name = r.user?.first_name || r.user?.username || 'Their';
  await getTelegram().sendVideo(adminChatId, fileId || { source: fs.createReadStream(stored) }, { caption: msgs.yearlyAdminCaption(name, r.year), parse_mode: 'HTML', supports_streaming: true });
  return { ok: true };
}
async function adminView() {
  const year = state.year;
  return {
    enabled: state.enabled,
    year,
    current_year: new Date().getFullYear(),
    min_year: 2020,
    max_year: new Date().getFullYear() + 1,
    announced: state.announcedYear === year,
    made: await YearlyVideo.countDocuments({ year }),
    in_queue: queued(),
    // for the admin's live view of the line
    queue: {
      now: current && {
        name: current.name, year: current.year, preview: current.preview, percent: current.percent, started_at: current.started_at,
        minutes: Math.floor((Date.now() - current.started_at) / 60000),
        quiet_minutes: Math.floor((Date.now() - (current.progress_at || current.started_at)) / 60000),
        stuck: Date.now() - (current.progress_at || current.started_at) >= STUCK_MS,
        restarts: current.restarts || 0,
      },
      waiting: line.map(r => ({ name: r.name, year: r.year, preview: r.preview, asked_at: r.asked_at })),
    },
    min_moods: MIN_MOODS,
  };
}

/**
 * @param {{ enabled?: boolean, year?: number }} patch
 * Turning it on for a year for the first time sends everyone the announcement (broadcast queue).
 */
async function updateSettings(adminId, { enabled, year } = {}) {
  const set = {};
  if (enabled !== undefined) { if (typeof enabled !== 'boolean') throw new Error('invalid_value'); set.yearly_enabled = enabled; }
  if (year !== undefined) { if (!Number.isInteger(year) || year < 2020 || year > new Date().getFullYear() + 1) throw new Error('invalid_value'); set.yearly_year = year; }
  if (!Object.keys(set).length) throw new Error('invalid_value');
  await AppConfig.updateOne({ key: 'main' }, set, { upsert: true });
  await load();
  let announced = false;
  if (state.enabled && state.announcedYear !== state.year) {
    const button = bot() ? { text: `✨ Get my ${state.year}`, url: `https://t.me/${bot()}?start=year` } : null;
    await require('../broadcast/service').create(adminId, { kind: 'text', text: msgs.yearlyAnnounceMsg(state.year), button, to_users: true, to_channel: false });
    await AppConfig.updateOne({ key: 'main' }, { yearly_announced_year: state.year });
    state.announcedYear = state.year;
    announced = true;
  }
  return { ...await adminView(), just_announced: announced };
}

// An admin's "Restart it" for a video that looks stuck: stops it and makes it again from the start,
// first in line. The person isn't told anything; their progress bar just starts over.
async function restartCurrent() {
  if (!current) throw new Error('nothing_running');
  current.restart = true;
  current.controller?.abort();
  return adminView();
}

// "Start fresh": forget every video made for this year, so the next request makes a new one
// (after a design change, for example). Nothing is sent to anyone.
async function resetYear(year = state.year) {
  const { deletedCount } = await YearlyVideo.deleteMany({ year });
  return { ...await adminView(), cleared: deletedCount };
}

async function start({ log = console.log } = {}) {
  // videos are deleted once sent; this clears any a crash or restart left half-made
  fs.rmSync(TMP, { recursive: true, force: true });
  // the line lives in memory: anyone still waiting when the server stopped never got theirs
  await YearlyRequest.updateMany({ status: 'waiting' }, { status: 'interrupted', done_at: new Date() }).catch(() => {});
  await load();
  log(`✨ Year in Moods ${state.enabled ? 'open to everyone' : 'admins only'} (${state.year})`);
}

module.exports = {
  chatOf, state, load, start, available, deliver, requestOwn, adminView, requestsView, sendRequestVideo, logRequest, updateSettings, resetYear, restartCurrent, statusOf, _setRenderer, REUSE_MS };
