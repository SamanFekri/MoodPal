// Small crypto helpers for app logins: HS256 JWT access tokens, random opaque tokens and their hashes.
// Node's crypto only, no extra dependency.
const crypto = require('crypto');

let warned = false;
function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (!process.env.BOT_TOKEN) throw new Error('AUTH_SECRET (or BOT_TOKEN) is required for app logins');
  if (!warned && process.env.NODE_ENV === 'production') { warned = true; console.warn('AUTH_SECRET is not set; deriving it from BOT_TOKEN'); }
  return crypto.createHmac('sha256', process.env.BOT_TOKEN).update('moodpal-auth').digest('hex');
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');
const ACCESS_TTL = Number(process.env.ACCESS_TOKEN_TTL_SECONDS) || 15 * 60;

function signAccess({ userId, sessionId }, ttl = ACCESS_TTL) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify({ sub: String(userId), sid: String(sessionId), iat: now, exp: now + ttl, iss: 'moodpal' }));
  const sig = crypto.createHmac('sha256', secret()).update(`${head}.${body}`).digest('base64url');
  return { token: `${head}.${body}.${sig}`, expires_in: ttl };
}

// the payload, or null when the token is malformed, forged or expired
function verifyAccess(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [head, body, sig] = parts;
  const want = crypto.createHmac('sha256', secret()).update(`${head}.${body}`).digest();
  let got;
  try { got = Buffer.from(sig, 'base64url'); } catch { return null; }
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
  try {
    const h = JSON.parse(Buffer.from(head, 'base64url').toString());
    if (h.alg !== 'HS256') return null;
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!p.exp || p.exp < Math.floor(Date.now() / 1000) || p.iss !== 'moodpal') return null;
    return p;
  } catch { return null; }
}

const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const hash = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
// a 6 digit code people type from an email
const code6 = () => String(crypto.randomInt(0, 1e6)).padStart(6, '0');
const sameHash = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// HMAC signature for things like file URLs
const sign = (value) => crypto.createHmac('sha256', secret()).update(String(value)).digest('base64url');

module.exports = { signAccess, verifyAccess, randomToken, hash, code6, sameHash, sign, ACCESS_TTL };
