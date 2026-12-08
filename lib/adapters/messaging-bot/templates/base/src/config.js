// تنظیمات فقط از env (و .env محلی که هرگز در ZIP نیست).
const fs = require('node:fs');
const path = require('node:path');
function loadEnv() {
  try {
    for (const line of fs.readFileSync(path.join(process.cwd(), '.env'), 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  } catch (e) { /* .env اختیاری است */ }
}
const TOKEN_ENV = { telegram: 'TELEGRAM_BOT_TOKEN', bale: 'BALE_BOT_TOKEN', eitaa: 'EITAA_BOT_TOKEN', 'generic-http-webhook': 'GENERIC_BOT_TOKEN' };
function config() {
  loadEnv();
  const provider = process.env.BOT_PROVIDER || 'telegram';
  const mode = process.env.BOT_MODE || 'polling';
  if (!TOKEN_ENV[provider]) throw new Error('BOT_PROVIDER نامعتبر است');
  if (!['polling', 'webhook'].includes(mode)) throw new Error('BOT_MODE باید polling یا webhook باشد');
  if (provider === 'eitaa' && (!process.env.EITAA_BASE_URL || !process.env.EITAA_SEND_PATH)) throw new Error('Eitaa نیازمند EITAA_BASE_URL و EITAA_SEND_PATH است');
  if (provider === 'generic-http-webhook' && !process.env.GENERIC_WEBHOOK_URL) throw new Error('GENERIC_WEBHOOK_URL لازم است');
  return {
    provider, mode, token: process.env[TOKEN_ENV[provider]] || '',
    adminIds: String(process.env.ADMIN_IDS || '').split(',').map((x) => x.trim()).filter(Boolean),
    webhookUrl: process.env.WEBHOOK_URL || '',
    webhookSecret: process.env.WEBHOOK_SECRET || '',
    port: Number(process.env.PORT) || 3000,
    aiKey: process.env.PS_AI_API_KEY || '',
    aiEndpoint: process.env.PS_AI_ENDPOINT || 'https://api.openai.com/v1/chat/completions',
    aiModel: process.env.PS_AI_MODEL || 'gpt-4o-mini',
    wpUrl: process.env.WP_URL || '',
    wpUser: process.env.WP_USER || '',
    wpPassword: process.env.WP_APP_PASSWORD || '',
  };
}
module.exports = { config, loadEnv };
