// Sending email (login codes, account notices). EMAIL_PROVIDER picks how:
//   resend    RESEND_API_KEY, EMAIL_FROM
//   postmark  POSTMARK_TOKEN, EMAIL_FROM
//   log       prints to the console and keeps the last messages in memory (development, tests)
// Unset: email is off, and the email endpoints answer 503 email_not_configured. Telegram keeps working.
const outbox = [];

function provider() {
  const p = (process.env.EMAIL_PROVIDER || '').toLowerCase();
  if (p === 'log') return 'log';
  if (p === 'resend' && process.env.RESEND_API_KEY && process.env.EMAIL_FROM) return 'resend';
  if (p === 'postmark' && process.env.POSTMARK_TOKEN && process.env.EMAIL_FROM) return 'postmark';
  return null;
}
const configured = () => provider() !== null;

async function send({ to, subject, text, html }) {
  const p = provider();
  if (!p) throw Object.assign(new Error('email_not_configured'), { code: 'email_not_configured' });
  if (p === 'log') {
    outbox.push({ to, subject, text, html, at: new Date() });
    if (outbox.length > 50) outbox.shift();
    if (process.env.NODE_ENV !== 'test') console.log(`[email] to ${to}: ${subject}\n${text}`);
    return { id: `log-${outbox.length}` };
  }
  const req = p === 'resend'
    ? { url: 'https://api.resend.com/emails', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` }, body: { from: process.env.EMAIL_FROM, to: [to], subject, text, html } }
    : { url: 'https://api.postmarkapp.com/email', headers: { 'X-Postmark-Server-Token': process.env.POSTMARK_TOKEN, Accept: 'application/json' }, body: { From: process.env.EMAIL_FROM, To: to, Subject: subject, TextBody: text, HtmlBody: html, MessageStream: 'outbound' } };
  const res = await fetch(req.url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...req.headers }, body: JSON.stringify(req.body), signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw Object.assign(new Error(`email_failed ${res.status} ${detail}`), { code: 'email_failed' });
  }
  return res.json().catch(() => ({}));
}

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const T = {
  en: {
    code_subject: (c) => `${c} is your MoodPal code`,
    code_body: (c, link) => `Your MoodPal code is ${c}\n\nIt works for 10 minutes. ${link ? 'Enter it to add this email to your MoodPal account.' : 'Enter it to sign in.'}\nDidn't ask for it? Ignore this email; nothing changes.`,
    notice_subject: 'Your MoodPal account changed',
  },
  fa: {
    code_subject: (c) => `کد MoodPal شما: ${c}`,
    code_body: (c, link) => `کد MoodPal شما ${c} است\n\nتا ۱۰ دقیقه کار می‌کند. ${link ? 'آن را وارد کنید تا این ایمیل به حساب MoodPal شما اضافه شود.' : 'آن را وارد کنید تا وارد شوید.'}\nاگر شما درخواست نکرده‌اید، این ایمیل را نادیده بگیرید؛ چیزی تغییر نمی‌کند.`,
    notice_subject: 'حساب MoodPal شما تغییر کرد',
  },
  ru: {
    code_subject: (c) => `Ваш код MoodPal: ${c}`,
    code_body: (c, link) => `Ваш код MoodPal: ${c}\n\nОн действует 10 минут. ${link ? 'Введите его, чтобы добавить этот email к аккаунту MoodPal.' : 'Введите его, чтобы войти.'}\nНе запрашивали? Просто проигнорируйте письмо, ничего не изменится.`,
    notice_subject: 'Ваш аккаунт MoodPal изменён',
  },
};
const lang = (l) => (T[l] ? l : 'en');

const htmlOf = (text, code) => `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.5;color:#222">${
  esc(text).split('\n').map(l => (code && l.includes(code) ? l.replace(code, `<b style="font-size:28px;letter-spacing:4px">${code}</b>`) : l)).join('<br>')}</div>`;

function sendCode(to, code, { locale = 'en', intent = 'login' } = {}) {
  const t = T[lang(locale)];
  const text = t.code_body(code, intent === 'link');
  return send({ to, subject: t.code_subject(code), text, html: htmlOf(text, code) });
}

function sendNotice(to, text, { locale = 'en' } = {}) {
  return send({ to, subject: T[lang(locale)].notice_subject, text, html: htmlOf(text) });
}

module.exports = { configured, send, sendCode, sendNotice, outbox };
