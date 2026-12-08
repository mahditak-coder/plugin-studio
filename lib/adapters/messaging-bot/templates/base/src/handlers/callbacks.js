// نرمال‌سازی callback_query.
function normalizeCallback(update) {
  const cb = update.callback_query || update;
  return {
    type: 'callback',
    userId: String(cb.from?.id || 'unknown'),
    chatId: String(cb.message?.chat?.id || 'unknown'),
    callbackId: String(cb.id || ''),
    data: typeof cb.data === 'string' ? cb.data.slice(0, 200) : '',
  };
}
module.exports = { normalizeCallback };
