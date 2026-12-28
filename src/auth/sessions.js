// Logged-in devices. Each login makes a session with a refresh token (we keep only its hash). Refreshing
// rotates it; presenting an old one again means it leaked, so the whole session is revoked.
const AuthSession = require('../models/auth_session');
const { signAccess, randomToken, hash } = require('./tokens');

const REFRESH_DAYS = Number(process.env.REFRESH_TOKEN_DAYS) || 60;
const expiry = () => new Date(Date.now() + REFRESH_DAYS * 864e5);

function cleanDevice(d = {}) {
  const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined);
  return { name: s(d.name, 80), platform: s(d.platform, 20), app_version: s(d.app_version, 20) };
}

async function issue(user, { via, device, ip } = {}) {
  const refresh = randomToken(48);
  const session = await AuthSession.create({
    user: user._id, refresh_hash: hash(refresh), via, device: cleanDevice(device), ip, last_used_at: new Date(), expires_at: expiry(),
  });
  const access = signAccess({ userId: user._id, sessionId: session._id });
  return { access_token: access.token, expires_in: access.expires_in, refresh_token: `${session._id}.${refresh}`, token_type: 'Bearer', session_id: String(session._id) };
}

class SessionError extends Error { constructor(code) { super(code); this.code = code; } }

async function refresh(refreshToken, { ip } = {}) {
  const [sid, secret] = String(refreshToken || '').split('.');
  if (!sid || !secret || !/^[a-f0-9]{24}$/i.test(sid)) throw new SessionError('invalid_refresh');
  const session = await AuthSession.findById(sid);
  if (!session || session.revoked_at) throw new SessionError('invalid_refresh');
  if (session.expires_at < new Date()) throw new SessionError('expired');
  const h = hash(secret);
  if (h !== session.refresh_hash) {
    // an older token used again: someone else has a copy. End the session for everyone.
    if (h === session.previous_hash) {
      await AuthSession.updateOne({ _id: session._id }, { revoked_at: new Date(), revoked_reason: 'reuse' });
      throw new SessionError('refresh_reused');
    }
    throw new SessionError('invalid_refresh');
  }
  const next = randomToken(48);
  // only rotates if nobody rotated it in between (two refreshes racing)
  const r = await AuthSession.updateOne({ _id: session._id, refresh_hash: h },
    { refresh_hash: hash(next), previous_hash: h, last_used_at: new Date(), expires_at: expiry(), ...(ip ? { ip } : {}) });
  if (!r.modifiedCount) throw new SessionError('invalid_refresh');
  const access = signAccess({ userId: session.user, sessionId: session._id });
  return { access_token: access.token, expires_in: access.expires_in, refresh_token: `${session._id}.${next}`, token_type: 'Bearer', session_id: String(session._id) };
}

async function revoke(sessionId, userId, reason = 'logout') {
  const q = { _id: sessionId, revoked_at: null };
  if (userId) q.user = userId;
  const r = await AuthSession.updateOne(q, { revoked_at: new Date(), revoked_reason: reason });
  return r.modifiedCount > 0;
}

const revokeAll = (userId, reason = 'logout_all', except = null) =>
  AuthSession.updateMany({ user: userId, revoked_at: null, ...(except ? { _id: { $ne: except } } : {}) }, { revoked_at: new Date(), revoked_reason: reason });

async function list(userId, currentId) {
  const rows = await AuthSession.find({ user: userId, revoked_at: null, expires_at: { $gt: new Date() } }).sort({ last_used_at: -1 }).lean();
  return rows.map(s => ({ id: String(s._id), via: s.via, device: s.device, last_used_at: s.last_used_at, created_at: s.createdAt, current: String(s._id) === String(currentId) }));
}

// still valid (not revoked or expired)? an access token outlives nothing it shouldn't
async function isLive(sessionId) {
  const s = await AuthSession.findById(sessionId).select('revoked_at expires_at user').lean();
  return s && !s.revoked_at && s.expires_at > new Date() ? s : null;
}

module.exports = { issue, refresh, revoke, revokeAll, list, isLive, SessionError };
