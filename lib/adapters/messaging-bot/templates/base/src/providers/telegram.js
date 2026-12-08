// Telegram Bot API: polling، webhook، keyboard و فایل.
const fs = require('node:fs');
const path = require('node:path');
const { requestJson } = require('./http');

function create({ token, baseUrl = 'https://api.telegram.org' } = {}) {
  if (!token) throw new Error('token وارد نشده است');
  const root = String(baseUrl).replace(/\/$/, '');
  const url = (method) => `${root}/bot${token}/${method}`;
  return {
    id: 'telegram',
    async sendMessage(chatId, text, opts = {}) {
      const body = { chat_id: chatId, text: String(text).slice(0, 4000) };
      if (opts.keyboard) body.reply_markup = { inline_keyboard: opts.keyboard };
      return requestJson(url('sendMessage'), { method: 'POST', body });
    },
    async getUpdates(offset = 0) {
      const r = await requestJson(`${url('getUpdates')}?offset=${Number(offset) || 0}&timeout=25`);
      return Array.isArray(r.result) ? r.result : [];
    },
    async setWebhook(publicUrl) { return requestJson(url('setWebhook'), { method: 'POST', body: { url: String(publicUrl) } }); },
    async deleteWebhook() { return requestJson(url('deleteWebhook'), { method: 'POST', body: {} }); },
    async answerCallbackQuery(id, text) { return requestJson(url('answerCallbackQuery'), { method: 'POST', body: { callback_query_id: String(id), text: String(text).slice(0, 180) } }); },
    async sendDocument(chatId, filePath, caption = '') {
      const form = new FormData();
      form.append('chat_id', String(chatId));
      form.append('caption', String(caption).slice(0, 900));
      form.append('document', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
      const res = await fetch(url('sendDocument'), { method: 'POST', body: form });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    },
  };
}
module.exports = { create };
