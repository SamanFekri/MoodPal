// What the apps need besides the mini app's API: the inbox (messages the bot would have sent in
// Telegram), push devices, and deleting the account.
const mongoose = require('mongoose');
const InboxItem = require('../models/inbox_item');
const Device = require('../models/device');
const User = require('../models/user');
const sessions = require('../auth/sessions');
const storage = require('../storage');

const item = (i) => ({
  id: String(i._id), kind: i.kind, title: i.title, body: i.body, data: i.data || null,
  file: i.file?.key ? { name: i.file.name, type: i.file.type, url: storage.url(i.file.key) } : null,
  read: Boolean(i.read_at), created_at: i.createdAt,
});

// GET /me/inbox?before=<ISO>&limit=
const inbox = async (req, res) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  const filter = { user: req.user._id };
  const before = req.query.before ? new Date(req.query.before) : null;
  if (before && !isNaN(before)) filter.createdAt = { $lt: before };
  const [rows, unread] = await Promise.all([
    InboxItem.find(filter).sort({ createdAt: -1 }).limit(limit + 1).lean(),
    InboxItem.countDocuments({ user: req.user._id, read_at: null }),
  ]);
  const page = rows.slice(0, limit);
  res.json({ items: page.map(item), unread, has_more: rows.length > limit, next_before: rows.length > limit ? page[page.length - 1].createdAt : null });
};

// POST /me/inbox/read { ids: [...] } or { all: true }
const markRead = async (req, res) => {
  const filter = { user: req.user._id, read_at: null };
  if (!req.body?.all) {
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).filter(id => /^[a-f0-9]{24}$/i.test(String(id))).slice(0, 200);
    if (!ids.length) return res.status(400).json({ error: 'no_ids' });
    filter._id = { $in: ids };
  }
  const r = await InboxItem.updateMany(filter, { read_at: new Date() });
  res.json({ ok: true, marked: r.modifiedCount });
};

// POST /me/devices { platform: ios|android|web, push_token, app_version, locale }
const registerDevice = async (req, res) => {
  const b = req.body || {};
  if (!['ios', 'android', 'web'].includes(b.platform)) return res.status(400).json({ error: 'bad_platform' });
  const token = typeof b.push_token === 'string' && b.push_token.length <= 300 ? b.push_token : null;
  const set = { user: req.user._id, session: req.authSessionId || null, platform: b.platform, app_version: String(b.app_version || '').slice(0, 20) || null, locale: String(b.locale || '').slice(0, 10) || null, last_seen_at: new Date(), disabled_at: null };
  // a push token belongs to one phone: whoever registers it last owns it
  const d = token
    ? await Device.findOneAndUpdate({ push_token: token }, { $set: { ...set, push_token: token } }, { upsert: true, new: true })
    : await Device.create(set);
  res.json({ id: String(d._id) });
};

// DELETE /me/devices/:id — stop push to this device (on sign-out)
const removeDevice = async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const r = await Device.updateOne({ _id: req.params.id, user: req.user._id }, { disabled_at: new Date(), push_token: null });
  if (!r.matchedCount) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
};

/**
 * Deletes everything of a user: moods, friends, tests, chats, sessions, files... and the account.
 * App stores require it. Their Telegram can start fresh later (the bot makes a new account).
 */
async function deleteUser(userId) {
  const { REFS } = require('../identity/merge');
  const id = new mongoose.Types.ObjectId(String(userId));
  const counts = {};
  const seen = new Set();
  for (const [name, field] of REFS) {
    // the admin's broadcasts are history of what everyone got: they stay, without an author
    if (name === 'broadcast') { await require('../models/broadcast').updateMany({ created_by: id }, { $set: { created_by: null } }); continue; }
    const Model = require(`../models/${name}`);
    if (name === 'inbox_item') {
      const files = await Model.find({ user: id, 'file.key': { $ne: null } }).select('file.key').lean();
      await Promise.all(files.map(f => storage.remove(f.file.key)));
    }
    const r = await Model.deleteMany({ [field]: id });
    if (r.deletedCount) counts[`${name}.${field}`] = r.deletedCount;
    seen.add(name);
  }
  await require('../models/personality_profile').deleteMany({ user: id });
  await require('../models/idempotency_key').deleteMany({ user: id });
  await require('../models/auth_token').deleteMany({ $or: [{ user: id }, { other: id }, { approved_user: id }] });
  // accounts merged into this one go with it
  await User.deleteMany({ merged_into: id });
  await User.deleteOne({ _id: id });
  return counts;
}

// DELETE /me { confirm: "DELETE" }
const deleteMe = async (req, res) => {
  if (req.body?.confirm !== 'DELETE') return res.status(400).json({ error: 'confirm_required', hint: 'send { "confirm": "DELETE" }' });
  if (req.user.is_admin) return res.status(400).json({ error: 'admin_cannot_delete' });
  await sessions.revokeAll(req.user._id, 'account_deleted');
  const deleted = await deleteUser(req.user._id);
  res.json({ ok: true, deleted });
};

module.exports = { inbox, markRead, registerDevice, removeDevice, deleteMe, deleteUser };
