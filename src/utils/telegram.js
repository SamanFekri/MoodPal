// Bot API client for code that runs outside the Telegraf update loop (e.g. the mini app API).
const { Telegram } = require('telegraf');

const { harden } = require('./telegram_resilience');

let client = null;
let guarded = null;

// Someone who signed up with email has no Telegram id. Every send*() to a missing chat id is skipped
// (resolves to null) instead of reaching Telegram, so no code path can fail because of such a user;
// what they should still get goes through src/notify (inbox, push, email).
function guard(t) {
  return new Proxy(t, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function' || typeof prop !== 'string' || !/^send|^copyMessage$|^forwardMessage$/.test(prop)) return value;
      return (chatId, ...args) => (chatId === undefined || chatId === null ? Promise.resolve(null) : value.call(target, chatId, ...args));
    },
  });
}

// retries short network failures and reports to src/health.js (see telegram_resilience.js)
const getTelegram = () => (guarded ||= guard(client ||= harden(new Telegram(process.env.BOT_TOKEN))));
// tests inject a fake
const setTelegram = (t) => { client = t; guarded = t ? guard(t) : null; };

module.exports = { getTelegram, setTelegram };
