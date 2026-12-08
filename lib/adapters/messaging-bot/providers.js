// Providerهای پیام‌رسان با وضعیت صادقانه. Telegram پایدار است؛ Bale/Eitaa PARTIAL.
export const PROVIDERS = {
  telegram: {
    id: 'telegram', name: 'Telegram', baseUrl: 'https://api.telegram.org',
    tokenEnv: 'TELEGRAM_BOT_TOKEN', status: 'SUPPORTED',
    webhook: true, polling: true, inlineKeyboard: true, files: true, payments: 'optional',
    docs: 'https://core.telegram.org/bots/api',
    notes: 'Bot API رسمی و پایدار. پرداخت فقط در صورت پیاده‌سازی واقعی و مستندات provider.',
  },
  bale: {
    id: 'bale', name: 'Bale / بله', baseUrl: 'https://tapi.bale.ai',
    tokenEnv: 'BALE_BOT_TOKEN', status: 'PARTIAL',
    webhook: true, polling: true, inlineKeyboard: true, files: true, payments: 'PARTIAL',
    docs: null,
    notes: 'طبق اعلام توسعه‌دهندگان بله با API تلگرام سازگار است، اما baseUrl و پرداخت باید با مستندات رسمی فعلی بله تأیید شوند. هیچ PASS ساختگی برای پرداخت نداریم.',
  },
  eitaa: {
    id: 'eitaa', name: 'Eitaa / ایتا', baseUrl: '',
    tokenEnv: 'EITAA_BOT_TOKEN', status: 'PARTIAL',
    webhook: true, polling: true, inlineKeyboard: false, files: false, payments: 'BLOCKED',
    docs: null,
    notes: 'endpointهای رسمی دقیق در پروژه ثبت نشده‌اند. baseUrl، sendMessagePath، getUpdatesPath و webhookPath از تنظیمات پروژه خوانده می‌شوند.',
    configurable: ['baseUrl', 'sendMessagePath', 'getUpdatesPath', 'webhookPath'],
  },
  'generic-http-webhook': {
    id: 'generic-http-webhook', name: 'Generic HTTP Webhook', baseUrl: '',
    tokenEnv: 'GENERIC_BOT_TOKEN', status: 'SUPPORTED',
    webhook: true, polling: false, inlineKeyboard: false, files: false, payments: 'BLOCKED',
    docs: null,
    notes: 'برای پیام‌رسان یا سرویس دلخواه؛ schema ورودی و mapping خروجی قابل تنظیم است.',
    configurable: ['webhookUrl', 'incomingSchema', 'outgoingTemplate'],
  },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS);
export function getProvider(id) { return PROVIDERS[id] || null; }
export function listProviders() { return PROVIDER_IDS.map((id) => ({ ...PROVIDERS[id] })); }

export function suggestProvider(idea) {
  const text = String(idea || '').toLowerCase();
  if (/ایتا|eitaa/.test(text)) return 'eitaa';
  if (/بله|bale/.test(text)) return 'bale';
  if (/تلگرام|telegram|بات|ربات/.test(text)) return 'telegram';
  if (/webhook|سرویس|api داخلی|crm/.test(text)) return 'generic-http-webhook';
  return null;
}
