// هستهٔ ربات: rate limit، session، پاسخ امن و dispatch به flow.
const { config } = require('./config');
const store = require('./storage/json-store');
const { rateLimit } = require('./utils/rate-limit');
const { safeMessage } = require('./utils/errors');
const flow = require('./flows/active');
const { parseCommand } = require('./handlers/commands');
const { normalizeMessage } = require('./handlers/messages');
const { normalizeCallback } = require('./handlers/callbacks');

function createBot({ dryRun = false, provider = null, overrides = {} } = {}) {
  const cfg = { ...config(), ...overrides };
  return {
    cfg,
    async handle(raw) {
      const event = raw.callback_query ? normalizeCallback(raw) : normalizeMessage(raw);
      const replies = [];
      const key = `session-${event.userId}`;
      const reply = async (text, opts = {}) => {
        const clean = String(text).slice(0, 4000);
        replies.push({ text: clean, keyboard: opts.keyboard || null });
        if (!dryRun && provider) await provider.sendMessage(event.chatId, clean, opts);
      };
      if (!rateLimit(event.userId)) {
        await reply('تعداد پیام‌ها زیاد است؛ یک دقیقه بعد تلاش کنید.');
        return { replies, session: store.get(key) || {} };
      }
      if (event.type === 'message' && event.document) {
        if (event.document.size > 5 * 1024 * 1024) { await reply('حجم فایل بیش از ۵ مگابایت است.'); return { replies, session: store.get(key) || {} }; }
      }
      const session = store.get(key) || {};
      const ctx = {
        event, session, reply, cfg,
        command: event.type === 'message' ? parseCommand(event.text) : null,
        isAdmin: cfg.adminIds.includes(event.userId),
        saveSession: (next) => store.set(key, next || session),
        ai: require('./services/ai').ask,
      };
      try {
        await flow.handle(ctx);
      } catch (e) {
        console.error('[bot]', e.message);
        await reply(safeMessage(e));
      }
      return { replies, session: store.get(key) || {} };
    },
  };
}
module.exports = { createBot };
