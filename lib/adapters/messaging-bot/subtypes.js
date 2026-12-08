// subtypeهای ربات پیام‌رسان با flow، قابلیت، fixture و معیار پذیرش مستقل.
const BASE = {
  typeId: 'messaging-bot', family: 'messaging-bot',
  testHooks: ['package', 'js-syntax', 'project-tests', 'env-example', 'token', 'provider', 'mode', 'storage-path', 'admin-ids', 'rate-limit', 'safe-errors', 'readme', 'persian'],
  preview: { mode: 'simulator' },
  package: { formats: ['zip'] },
  publishTargets: ['termux-polling', 'vps-service', 'docker', 'pm2', 'webhook-proxy', 'github'],
};

const defs = [
  ['bot-basic-reply', 'پاسخ‌گوی ساده', 'commandها، help، start و پیام پیش‌فرض', 'basic', ['bot-commands', 'bot-reply-keyboard', 'bot-inline-keyboard', 'bot-callback-query', 'bot-webhook', 'bot-polling'], ['bot-commands'], 'start', ['ربات', 'بات', 'پاسخ', 'منو', 'دکمه']],
  ['bot-support-desk', 'میز پشتیبانی', 'ثبت تیکت، وضعیت، پاسخ ادمین، برچسب و بستن', 'support', ['bot-ticketing', 'bot-admin-panel', 'bot-user-session', 'bot-commands'], ['bot-ticketing'], 'ticket', ['پشتیبانی', 'تیکت', 'پاسخ ادمین']],
  ['bot-shop-order', 'فروشگاه', 'کاتالوگ، سبد، ثبت سفارش، اطلاعات مشتری و اعلان ادمین', 'shop', ['bot-catalog', 'bot-cart', 'bot-order-flow', 'bot-admin-panel', 'bot-inline-keyboard'], ['bot-catalog', 'bot-cart', 'bot-order-flow'], 'order', ['فروش', 'محصول', 'سفارش', 'سبد خرید']],
  ['bot-paid-membership', 'عضویت ویژه', 'کنترل دسترسی، اعتبار، تمدید و یادآوری', 'membership', ['bot-paid-membership', 'bot-payment-request', 'bot-user-session', 'bot-admin-panel'], ['bot-paid-membership'], 'membership', ['عضویت ویژه', 'اشتراک', 'VIP']],
  ['bot-channel-manager', 'مدیر کانال', 'زمان‌بندی، انتشار، پیش‌نمایش، صف و گزارش', 'channel', ['bot-channel-posting', 'bot-post-scheduler', 'bot-admin-panel'], ['bot-channel-posting', 'bot-post-scheduler'], 'channel', ['کانال', 'زمان‌بندی پست', 'انتشار']],
  ['bot-group-moderator', 'مدیر گروه', 'قوانین، خوشامد، ضداسپم، اخطار و mute/ban', 'moderator', ['bot-group-moderation', 'bot-rate-limit', 'bot-admin-panel'], ['bot-group-moderation'], 'group', ['گروه', 'ادمین گروه', 'ضد اسپم']],
  ['bot-form-quiz', 'فرم و آزمون', 'فرم چندمرحله‌ای، نظرسنجی، ذخیرهٔ پاسخ و CSV', 'form', ['bot-form-flow', 'bot-quiz', 'bot-csv-export', 'bot-user-session'], ['bot-form-flow', 'bot-csv-export'], 'form', ['فرم', 'آزمون', 'نظرسنجی']],
  ['bot-ai-assistant', 'دستیار AI', 'چت، خلاصه، ترجمه، بازنویسی و تولید با recipeهای AI', 'ai', ['ai-chat', 'ai-summarize', 'ai-translate', 'ai-rewrite', 'ai-generate', 'bot-user-session', 'bot-rate-limit'], ['ai-chat'], 'ai', ['هوش مصنوعی', 'چت', 'خلاصه', 'ترجمه', 'بازنویسی']],
  ['bot-file-processor', 'پردازش فایل', 'دریافت، بررسی نوع/حجم، پردازش ساده و پاسخ فایل', 'file', ['bot-file-upload', 'bot-file-download', 'bot-user-session', 'bot-rate-limit'], ['bot-file-upload', 'bot-file-download'], 'file', ['فایل', 'PDF', 'تبدیل']],
  ['bot-wordpress-bridge', 'پل وردپرس/ووکامرس', 'سفارش، وضعیت، اعلان ادمین و REST امن', 'wordpress', ['bot-wordpress-api', 'bot-woocommerce-api', 'bot-admin-panel', 'http-client'], ['bot-wordpress-api', 'bot-woocommerce-api'], 'wordpress', ['وردپرس', 'ووکامرس', 'سفارش سایت']],
];

export const SUBTYPES = Object.fromEntries(defs.map(([id, name, description, flow, capabilities, defCaps, fixture, keywords]) => [id, {
  ...BASE, id, name, description, flow, template: id, prompt: `${id}.md`,
  capabilities, defaultCapabilities: defCaps, dependencies: [], buildStep: null,
  fixture: `fixtures/${fixture}.json`,
  commands: [
    { id: 'tests', label: 'npm test (node:test)', argv: ['node', '--test'], timeoutMs: 60000 },
    { id: 'dry-run', label: 'dry-run', argv: ['node', 'src/index.js', '--dry-run'], timeoutMs: 30000 },
    { id: 'simulate', label: 'شبیه‌سازی event', argv: ['node', 'scripts/simulate.js', `fixtures/${fixture}.json`], timeoutMs: 30000 },
    { id: 'poll', label: 'Polling واقعی (نیازمند token در .env)', argv: ['node', 'src/index.js'], timeoutMs: 60000, longRunning: true },
  ],
  securityRisks: ['token در سورس/لاگ نباشد', 'پیام کاربر هرگز به shell نرود', 'مسیر storage داخل پوشهٔ پروژه', 'rate limit per-user'],
  acceptanceCriteria: [`flow ${flow} پاسخ فارسی می‌دهد`, 'fixture در tests و simulator', 'بدون token واقعی همdry-run کار کند'],
  keywords,
}]));

export const SUBTYPE_IDS = Object.keys(SUBTYPES);
export function getSubtype(id) { return SUBTYPES[id] || null; }
export function subtypesForType(typeId) { return SUBTYPE_IDS.map((i) => SUBTYPES[i]).filter((s) => s.typeId === typeId); }
export function suggestSubtype(idea) {
  const text = String(idea || '').toLowerCase();
  const base = ['ربات', 'بات', 'bot'];
  let best = null, score = 0, hits = [];
  for (const s of Object.values(SUBTYPES)) {
    const h = [...new Set([...base, ...(s.keywords || [])])].filter((k) => text.includes(String(k).toLowerCase()));
    const w = h.join('').length, bw = hits.join('').length;
    if (h.length > score || (h.length === score && w > bw)) { best = s; score = h.length; hits = h; }
  }
  if (!best) return null;
  return { subtypeId: best.id, typeId: best.typeId, score, hits, confidence: Math.min(1, score / 3), reason: `کلیدواژه: ${hits.join('، ')}` };
}
