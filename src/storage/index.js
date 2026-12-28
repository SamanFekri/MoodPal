// Files the API hands out (exports, Year in Moods videos for app users): kept on local disk under
// STORAGE_DIR and served from /files/<key> with a signed link that expires, so a link is the only key.
// Swap put/read for an S3-style bucket later without touching the callers.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { sign, sameHash } = require('../auth/tokens');

const dir = () => path.resolve(process.env.STORAGE_DIR || path.join(process.cwd(), 'data', 'files'));
const safeKey = (key) => /^[a-z0-9][a-z0-9._-]{0,120}$/i.test(String(key || '')) && !String(key).includes('..');

async function put(buffer, { name = 'file', ext = '' } = {}) {
  const clean = String(name).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'file';
  const key = `${Date.now().toString(36)}-${crypto.randomBytes(9).toString('hex')}-${clean}${ext && !clean.endsWith(ext) ? ext : ''}`;
  await fs.promises.mkdir(dir(), { recursive: true });
  await fs.promises.writeFile(path.join(dir(), key), buffer);
  return key;
}

function url(key, { ttlSeconds = 7 * 24 * 3600 } = {}) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `/files/${encodeURIComponent(key)}?exp=${exp}&sig=${sign(`${key}:${exp}`)}`;
}

function verify(key, exp, sig) {
  if (!safeKey(key) || !/^\d+$/.test(String(exp)) || Number(exp) < Date.now() / 1000) return false;
  return sameHash(String(sig || ''), sign(`${key}:${exp}`));
}

// GET /files/:key?exp=&sig=
function serve(req, res) {
  const { key } = req.params;
  if (!verify(key, req.query.exp, req.query.sig)) return res.status(403).json({ error: 'bad_link' });
  const file = path.join(dir(), key);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'not_found' });
  res.set('Cache-Control', 'private, max-age=300');
  res.sendFile(file);
}

const pathOf = (key) => (safeKey(key) ? path.join(dir(), key) : null);
const exists = (key) => Boolean(pathOf(key) && fs.existsSync(pathOf(key)));

const remove = (key) => (safeKey(key) ? fs.promises.unlink(path.join(dir(), key)).catch(() => {}) : Promise.resolve());

module.exports = { put, url, verify, serve, remove, safeKey, pathOf, exists };
