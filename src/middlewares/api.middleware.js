// Guards in front of the API: CORS, rate limits, app version, Idempotency-Key, JSON errors.
const cors = require('cors');
const IdempotencyKey = require('../models/idempotency_key');

// ALLOWED_ORIGINS="https://moodpal.app,https://admin.moodpal.app": only these (plus the server itself)
// may call the API from a browser. Unset: anyone, as before. The apps are not browsers: CORS doesn't apply.
function corsPolicy() {
  const list = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!list.length) return cors();
  return cors({
    origin: (origin, cb) => cb(null, !origin || list.includes(origin) || list.includes('*')),
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Telegram-Init-Data', 'Idempotency-Key', 'X-App-Version', 'X-App-Platform'],
    maxAge: 600,
  });
}

// a fixed window per client and bucket, in memory (one process; a shared store when there are more)
function rateLimit({ windowMs, max, bucket, key = (req) => req.ip }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    if (process.env.RATE_LIMIT === 'off') return next();
    const k = `${bucket}:${key(req)}`;
    const now = Date.now();
    let h = hits.get(k);
    if (!h || h.reset < now) { h = { n: 0, reset: now + windowMs }; hits.set(k, h); }
    h.n++;
    res.set('RateLimit-Limit', String(max));
    res.set('RateLimit-Remaining', String(Math.max(0, max - h.n)));
    if (h.n > max) {
      res.set('Retry-After', String(Math.ceil((h.reset - now) / 1000)));
      return res.status(429).json({ error: 'too_many_requests' });
    }
    next();
  };
}

// "1.10.2" > "1.9"
function compareVersions(a, b) {
  const pa = String(a).split('.').map(n => parseInt(n, 10) || 0), pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return Math.sign(d); }
  return 0;
}

// MIN_APP_VERSION=1.2.0: an app older than that (X-App-Version) gets 426 and asks to update.
// The mini app sends no version and is always current.
function minAppVersion(req, res, next) {
  const min = process.env.MIN_APP_VERSION;
  const v = req.get('x-app-version');
  if (min && v && compareVersions(v, min) < 0) return res.status(426).json({ error: 'upgrade_required', min_version: min });
  next();
}

// Idempotency-Key: the same POST sent twice (a retry on a bad connection) runs once; the retry gets the first answer
function idempotent(req, res, next) {
  const key = req.get('idempotency-key');
  if (!key || !req.user) return next();
  if (key.length > 100) return res.status(400).json({ error: 'bad_idempotency_key' });
  const route = `${req.method} ${req.baseUrl}${req.route?.path || req.path}`;
  IdempotencyKey.create({ user: req.user._id, key, route, status: null, body: null, done: false })
    .then(() => {
      const json = res.json.bind(res);
      res.json = (body) => {
        // only successes are remembered: a failure may be retried for real
        if (res.statusCode < 400) IdempotencyKey.updateOne({ user: req.user._id, key, route }, { status: res.statusCode, body, done: true }).catch(() => {});
        else IdempotencyKey.deleteOne({ user: req.user._id, key, route }).catch(() => {});
        return json(body);
      };
      next();
    })
    .catch(async (e) => {
      if (e?.code !== 11000) return next(e);
      const prev = await IdempotencyKey.findOne({ user: req.user._id, key, route }).lean();
      if (!prev?.done) return res.status(409).json({ error: 'request_in_progress' });
      res.set('Idempotent-Replayed', 'true');
      res.status(prev.status).json(prev.body);
    });
}

// errors that reach Express (bad JSON, too large, a thrown handler) answer in JSON on the API
function jsonErrors(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' });
  console.error('API error:', err);
  res.status(err?.status || 500).json({ error: 'server_error' });
}

module.exports = { corsPolicy, rateLimit, minAppVersion, idempotent, jsonErrors, compareVersions };
