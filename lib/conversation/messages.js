// تبدیل نتایج فنی به پیام سادم فارسی و لیست واژه‌های ممنوع در حالت سادم.
export const SIMPLE_FORBIDDEN = [
  'Adapter', 'subtype', 'capability', 'registry', 'Job', 'job', 'manifest', 'provider',
  'scaffold', 'state', 'DRAFT', 'PLANNING', 'GENERATING', 'GENERATED', 'VALIDATING',
  'TESTING', 'PREVIEW_READY', 'PACKAGING', 'READY', 'PUBLISHED', 'FAILED', 'BLOCKED',
  'NOT_RUN', 'RUNNING', 'CANCELLED', 'NEEDS_APPROVAL', 'node_modules', 'SHA-256', 'ZIP',
];

export const STEP_FA = {
  intake: 'دریافت ایده', clarifying: 'پرسش‌ها', planning: 'ساخت نقشه',
  awaiting_plan: 'منتظر تأیید نقشه', building: 'در حال ساخت', preview: 'پیشنمایش آماده',
  change: 'درخواست تغییر', awaiting_final: 'تأیید نهایی', saving: 'در حال ذخیره',
  delivered: 'تحویل‌شده', stopped: 'متوقف‌شده', needs_decision: 'نیازمند تصمیم',
};

export function classifyResult({ ok, status } = {}) {
  if (status === 'BLOCKED' || status === 'NOT_RUN') return 'unchecked';
  if (ok === true || status === 'PASS') return 'accepted';
  return 'error';
}

// حداکثر سه جمله: چه شد، چرا، چه اثری دارد.
export function resultMessage(kind, title, detail = '') {
  const short = String(detail || '').replace(/\s+/g, ' ').slice(0, 160);
  if (kind === 'accepted') return `${title} بررسی شد و درست بود. ${short ? 'جزئیات: ' + short + '.' : ''} روی محصول اثر منفی ندارد.`;
  if (kind === 'error') return `${title} بررسی شد و مشکل دارد. ${short ? 'دلیل: ' + short + '.' : ''} تا رفع آن به مرحلهٔ بعد نمیرویم.`;
  return `${title} در این دستگاه بررسی نشد. ${short ? 'دلیل: ' + short + '.' : ''} محproduct ساخته میشود ولی این مورد در گزارش باقی میماند.`;
}

export function progressMessage({ done, total, label }) {
  return `${done} از ${total} گام تمام شد. ${label}`;
}

export function fileCountMessage(n) { return `${n} فایل ساخته شد.`; }
export function fixMessage(n) { return `${n} خطا پیدا و اصلاح شد.`; }
export function checkMessage(n) { return `${n} بررسی قبول شد.`; }

export function simpleText(text) {
  let s = String(text || '');
  for (const w of SIMPLE_FORBIDDEN) s = s.split(w).join(w === 'ZIP' ? 'فایل نصب' : w === 'SHA-256' ? 'اثر انگشت فایل' : '');
  return s.replace(/\s+/g, ' ').trim();
}

export function isTechnicalQuestion(text) {
  const t = String(text || '').toLowerCase();
  return /امنیت|nonce|ساختار فایل|تست|بسته|zip|نگهداری کلید|استاندارد کد|manifest|dependency|پیکربندی فنی/.test(t);
}
