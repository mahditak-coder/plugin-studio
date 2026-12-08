// Build Plan فنی را به یک کارت سادم فارسی تبدیل میکند (بدون فراخوانی دوبارهٔ موتور).
const FA = {
  'shortcode': 'شورتکد', 'settings-api': 'صفحهٔ تنظیمات', 'admin-menu': 'منوی مدیریت',
  'rest-api': 'اتصال داخلی', 'external-api': 'اتصال به سرویس بیرونی', 'ai-api': 'هوش مصنوعی',
  'security-nonce': 'محافظت فرمها', 'uninstall-cleanup': 'پاکسازی هنگام حذف',
  'woocommerce-hooks': 'قابلیتهای ووکامرس', 'coupons-discounts': 'تخفیف', 'order-meta': 'اطلاعات سفارش',
  'bot-commands': 'دستورهای ربات', 'bot-order-flow': 'ثبت سفارش', 'bot-catalog': 'فهرست محصولات',
  'bot-webhook': 'دریافت پیام', 'bot-polling': 'دریافت دورهای', 'ai-chat': 'گفتوگو با هوش مصنوعی',
  'gutenberg-block': 'بلوک ویرایشگر', 'side-panel': 'پنل کناری', 'webview-panel': 'پنل داخل ادیتور',
  'product-profile': 'پروفایل محصول', 'release-pack': 'بستهٔ عرضه',
};

export function capabilityLabel(id) { return FA[id] || String(id).replace(/-/g, ' '); }

export function summarizePlan(plan = {}, { assumptions = [], providerId, subtypeName } = {}) {
  const caps = (plan.capabilities || []).slice(0, 8).map(capabilityLabel);
  const title = plan.subtypeName || subtypeName || 'محصول درخواستی';
  const notDone = ['نصب روی هاست واقعی', 'تست روی دستگاه کاربر نهایی', 'ارسال به مارکتپلیس'];
  if (plan.previewLimitations) notDone.push(plan.previewLimitations);
  return {
    what: `یک ${title} بر اساس درخواست شما ساخته میشود.`,
    capabilities: caps.length ? caps : ['پیادهسازی پایه'],
    neededFromUser: providerId === 'messaging-bot' ? ['توکن ربات هنگام نصب'] : ['هیچ چیز لازم نیست؛ کد بدون تنظیمات اضافی کار میکند'],
    notDone,
    assumptions: [...new Set(assumptions)].slice(0, 8),
    technical: plan,
  };
}

export function renderSummaryCard(card) {
  return [
    '## چیزی که ساخته میشود', card.what, '',
    '## قابلیتها', ...card.capabilities.map((x) => `- ${x}`), '',
    '## چیزی که از تو لازم میشود', ...card.neededFromUser.map((x) => `- ${x}`), '',
    '## این نسخه انجام نمیدهد', ...card.notDone.map((x) => `- ${x}`), '',
    '## فرضهای استودیو', ...(card.assumptions.length ? card.assumptions.map((x) => `- ${x}`) : ['—']),
  ].join('\n');
}
