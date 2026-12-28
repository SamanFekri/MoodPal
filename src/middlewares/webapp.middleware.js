// Express middlewares for the API.
// Two ways in, same req.user afterwards:
//   - the Telegram mini app sends Telegram's signed initData (X-Telegram-Init-Data header), verified with the bot token
//   - the apps send "Authorization: Bearer <access token>" from /api/v1/auth/* (src/auth)
const { isDataAuthenticated } = require('../controllers/auth');
const User = require('../models/user');
const { verifyAccess } = require('../auth/tokens');
const sessions = require('../auth/sessions');
const { resolve } = require('../identity');

function touch(user) {
  // using the app counts as activity too
  if (!user.last_active_at || Date.now() - user.last_active_at.getTime() > 5 * 60 * 1000) {
    User.updateOne({ _id: user._id }, { last_active_at: new Date() }).catch(() => {});
  }
}

async function fromBearer(token) {
  const p = verifyAccess(token);
  if (!p) return { error: 'invalid_token' };
  const live = await sessions.isLive(p.sid);
  if (!live) return { error: 'session_ended' };
  // a merged account's session points at the account it became (src/identity/merge.js moves sessions)
  const user = await resolve(await User.findById(live.user || p.sub));
  if (!user || user.status !== 'active' && user.status !== undefined) return { error: 'unknown_user' };
  return { user, sessionId: p.sid };
}

async function fromInitData(initData) {
  if (!isDataAuthenticated(initData, process.env.BOT_TOKEN)) return { error: 'unauthenticated' };
  const params = new URLSearchParams(initData);
  const tgUser = JSON.parse(params.get('user'));
  const user = await User.findOne({ id: tgUser.id });
  if (!user) return { error: 'unknown_user' };
  return { user, telegram: tgUser };
}

const requireUser = async (req, res, next) => {
  try {
    const auth = req.get('authorization') || '';
    const bearer = /^Bearer\s+(.+)$/i.exec(auth)?.[1];
    const initData = req.get('x-telegram-init-data') || req.body?.initData;
    const r = bearer ? await fromBearer(bearer) : await fromInitData(initData);
    if (r.error) return res.status(401).json({ error: r.error });
    if (r.user.is_blocked) return res.status(403).json({ error: 'blocked' });
    req.user = r.user;
    req.authSessionId = r.sessionId || null;
    req.authVia = bearer ? 'token' : 'telegram';
    touch(r.user);
    next();
  } catch (error) {
    console.error('API auth error:', error);
    res.status(400).json({ error: 'bad_init_data' });
  }
};

const requireAdmin = (req, res, next) => {
  if (!req.user?.is_admin) return res.status(403).json({ error: 'forbidden' });
  next();
};

// the mini app's name for it, kept so every route works unchanged
const requireWebAppUser = requireUser;

module.exports = { requireUser, requireWebAppUser, requireAdmin, fromInitData };
