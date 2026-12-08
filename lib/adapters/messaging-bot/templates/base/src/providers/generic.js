// Generic HTTP webhook: schema ورودی و mapping خروجی قابل تنظیم.
const { requestJson } = require('./http');

function templateObject(template, values) {
  let text = String(template || '{"chat_id":"{{chatId}}","text":"{{text}}"}');
  for (const [k, v] of Object.entries(values)) text = text.split(`{{${k}}}`).join(JSON.stringify(String(v)).slice(1, -1));
  return JSON.parse(text);
}
function create({ token, webhookUrl, outgoingTemplate } = {}) {
  const url = webhookUrl || process.env.GENERIC_WEBHOOK_URL || '';
  if (!/^https?:\/\//.test(url)) throw new Error('GENERIC_WEBHOOK_URL تنظیم نشده است');
  const tpl = outgoingTemplate || process.env.GENERIC_OUTGOING_TEMPLATE || '{"chat_id":"{{chatId}}","text":"{{text}}"}';
  return {
    id: 'generic-http-webhook',
    async sendMessage(chatId, text) {
      const body = templateObject(tpl, { chatId, text: String(text).slice(0, 4000) });
      return requestJson(url, { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body });
    },
    async getUpdates() { throw new Error('Polling برای generic پشتیبانی نمی‌شود'); },
    async setWebhook() { throw new Error('Webhook از سمت سرویس مقصد تنظیم می‌شود'); },
  };
}
module.exports = { create, templateObject };
