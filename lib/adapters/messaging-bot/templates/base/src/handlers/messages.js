// نرمال‌سازی event پیام (مستقل از provider).
function normalizeMessage(update) {
  const m = update.message || update.channel_post || update;
  const chat = m.chat || {};
  return {
    type: 'message',
    userId: String(m.from?.id || chat.id || 'unknown'),
    chatId: String(chat.id || m.chatId || 'unknown'),
    username: String(m.from?.username || '').slice(0, 60),
    text: typeof m.text === 'string' ? m.text.slice(0, 4000) : '',
    document: m.document ? { fileId: String(m.document.file_id || ''), name: String(m.document.file_name || 'file').slice(0, 120), size: Number(m.document.file_size) || 0, mime: String(m.document.mime_type || '') } : null,
  };
}
module.exports = { normalizeMessage };
