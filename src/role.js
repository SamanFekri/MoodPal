// What this process does. ROLE (comma-separated) picks the parts; unset or "all" = everything, as before.
//   api     the HTTP server: mini app, /api, /api/v1, files (can run several copies)
//   bot     Telegram polling (exactly one copy: Telegram allows one poller per bot)
//   worker  scheduled jobs: reminders, weekly reviews, broadcasts, support alerts, Year in Moods,
//           backups, the channel post (one copy: the jobs claim their rows, but the yearly queue is in memory)
const ROLES = ['api', 'bot', 'worker'];
function roles() {
  const raw = String(process.env.ROLE || 'all').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if (!raw.length || raw.includes('all')) return new Set(ROLES);
  const bad = raw.filter(r => !ROLES.includes(r));
  if (bad.length) throw new Error(`Unknown ROLE ${bad.join(', ')}: use all, api, bot, worker (comma-separated)`);
  return new Set(raw);
}
const has = (role) => roles().has(role);
module.exports = { ROLES, roles, has };
