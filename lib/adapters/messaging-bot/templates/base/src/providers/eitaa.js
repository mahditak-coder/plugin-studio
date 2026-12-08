// Eitaa: configurable؛ endpointها باید از env بیایند و هیچ سازگاری تلگرامی فرض نمی‌شود.
const { requestJson } = require('./http');

function create({ token, baseUrl, sendPath, updatesPath, webhookPath } = {}) {
  const root = baseUrl || process.env.EITAA_BASE_URL || '';
  if (!root || !/^https?:\/\//.test(root)) throw new Error('EITAA_BASE_URL تنظیم نشده است');
  const send = sendPath || process.env.EITAA_SEND_PATH || '';
  if (!send) throw new Error('EITAA_SEND_PATH تنظیم نشده است');
  const updates = updatesPath || process.env.EITAA_GETUPDATES_PATH || '';
  const hook = webhookPath || process.env.EITAA_WEBHOOK_PATH || '';
  const url = (p) => root.replace(/\/$/, '') + (p.startsWith('/') ? p : '/' + p);
  return {
    id: 'eitaa', baseUrl: root,
    async sendMessage(chatId, text) {
      return requestJson(url(send), { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body: { chat_id: chatId, text: String(text).slice(0, 4000) } });
    },
    async getUpdates(offset = 0) {
      if (!updates) throw new Error('EITAA_GETUPDATES_PATH تنظیم نشده است');
      return requestJson(url(updates) + `?offset=${Number(offset) || 0}`);
    },
    async setWebhook(publicUrl) {
      if (!hook) throw new Error('EITAA_WEBHOOK_PATH تنظیم نشده است');
      return requestJson(url(hook), { method: 'POST', body: { url: String(publicUrl) } });
    },
  };
}
module.exports = { create };
