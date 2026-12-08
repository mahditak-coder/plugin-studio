// رجیستری subtypeهای خانوادهٔ افزونهٔ مرورگر. مرورگر هدف گزینهٔ پروژه است، نه subtype.
export const BROWSERS = {
  chrome: { id: 'chrome', name: 'Chrome', engine: 'chromium', mv: 3, background: 'service_worker' },
  edge: { id: 'edge', name: 'Edge', engine: 'chromium', mv: 3, background: 'service_worker' },
  firefox: { id: 'firefox', name: 'Firefox', engine: 'gecko', mv: 3, background: 'scripts' },
};

export const SUBTYPES = {
  'browser-popup-basic': {
    id: 'browser-popup-basic', typeId: 'browser-extension', family: 'browser',
    name: 'پنجرهٔ Popup', description: 'پنجرهٔ ابزار ساده با UI و ذخیرهٔ وضعیت در storage.',
    template: 'browser-popup-basic', prompt: 'browser-popup-basic.md',
    capabilities: ['popup-ui', 'storage-local'], defaultCapabilities: ['popup-ui', 'storage-local'],
    browsers: ['chrome', 'edge', 'firefox'], dependencies: [], buildStep: null,
    permissions: [{ name: 'storage', reason: 'ذخیرهٔ تنظیمات popup' }], hostPermissions: [],
    testHooks: ['manifest', 'permissions', 'files', 'icons', 'js-syntax', 'no-remote-code', 'no-api-key'],
    preview: { mode: 'simulator', page: 'popup.html' }, package: { formats: ['zip'] },
    securityRisks: ['محتوای popup باید از innerHTML ناامن پرهیز کند', 'storage فقط دادهٔ غیرحساس نگه دارد'],
    acceptanceCriteria: ['manifest معتبر MV3', 'popup.html و popup.js موجود', 'تنظیمات در storage ذخیره شود'],
    keywords: ['مرورگر', 'کروم', 'chrome', 'تب', 'نوار ابزار', 'popup', 'پاپ‌آپ', 'پنجره'],
  },
  'browser-content-script': {
    id: 'browser-content-script', typeId: 'browser-extension', family: 'browser',
    name: 'Content Script', description: 'تزریق اسکریپت و تغییر کنترل‌شدهٔ صفحات هدف.',
    template: 'browser-content-script', prompt: 'browser-content-script.md',
    capabilities: ['content-script', 'storage-local', 'host-permissions'], defaultCapabilities: ['content-script'],
    browsers: ['chrome', 'edge', 'firefox'], dependencies: [], buildStep: null,
    permissions: [{ name: 'storage', reason: 'ذخیرهٔ تنظیمات نمایش' }],
    hostPermissions: [{ pattern: 'https://example.com/*', reason: 'دامنهٔ نمونه برای تزریق اسکریپت؛ کاربر آن را تغییر می‌دهد' }],
    testHooks: ['manifest', 'permissions', 'files', 'icons', 'js-syntax', 'no-remote-code', 'no-api-key', 'no-all-urls'],
    preview: { mode: 'simulator', page: 'content' }, package: { formats: ['zip'] },
    securityRisks: ['دسترسی به دامنهٔ هدف باید حداقلی باشد', 'DOM صفحهٔ میزبان باید با createElement/textContent تغییر کند'],
    acceptanceCriteria: ['matches محدود و بدون <all_urls>', 'content script بدون دسترسی به کلید', 'CSS فقط دامنهٔ هدف'],
    keywords: ['مرورگر', 'صفحه‌ای که باز است', 'صفحهٔ باز', 'تزریق', 'content script', 'عناصر مزاحم', 'پنهان'],
  },
  'browser-background-worker': {
    id: 'browser-background-worker', typeId: 'browser-extension', family: 'browser',
    name: 'Background Worker', description: 'Service worker، رویدادها و کارهای پس‌زمینه.',
    template: 'browser-background-worker', prompt: 'browser-background-worker.md',
    capabilities: ['background-service-worker', 'storage-local'], defaultCapabilities: ['background-service-worker'],
    browsers: ['chrome', 'edge', 'firefox'], dependencies: [], buildStep: null,
    permissions: [{ name: 'storage', reason: 'وضعیت شمارنده در پس‌زمینه' }], hostPermissions: [],
    testHooks: ['manifest', 'permissions', 'files', 'icons', 'js-syntax', 'no-remote-code', 'no-api-key'],
    preview: { mode: 'simulator', page: 'background' }, package: { formats: ['zip'] },
    securityRisks: ['service worker باید listenerها را درست ثبت کند', 'هیچ eval یا کد از راه دور'],
    acceptanceCriteria: ['background در manifest ثبت شده', 'برای Firefox به scripts تبدیل شود', 'رویدادها لاگ شوند'],
    keywords: ['مرورگر', 'پس‌زمینه', 'background', 'worker', 'رویداد'],
  },
  'browser-context-menu': {
    id: 'browser-context-menu', typeId: 'browser-extension', family: 'browser',
    name: 'منوی راست‌کلیک', description: 'افزودن گزینه به منوی زمینه و ذخیرهٔ لینک در فهرست.',
    template: 'browser-context-menu', prompt: 'browser-context-menu.md',
    capabilities: ['context-menu', 'storage-local', 'tabs-api'], defaultCapabilities: ['context-menu', 'storage-local'],
    browsers: ['chrome', 'edge', 'firefox'], dependencies: [], buildStep: null,
    permissions: [{ name: 'contextMenus', reason: 'ساخت گزینهٔ منوی راست‌کلیک' }, { name: 'storage', reason: 'ذخیرهٔ فهرست لینک‌ها' }],
    hostPermissions: [],
    testHooks: ['manifest', 'permissions', 'files', 'icons', 'js-syntax', 'no-remote-code', 'no-api-key'],
    preview: { mode: 'simulator', page: 'background' }, package: { formats: ['zip'] },
    securityRisks: ['URL ذخیره‌شده باید validate و به‌صورت متن نمایش داده شود', 'دسترسی tabs حداقلی بماند'],
    acceptanceCriteria: ['contextMenus.create با id یکتا', 'ذخیرهٔ لینک امن', 'بدون permission اضافی'],
    keywords: ['مرورگر', 'راست‌کلیک', 'منوی زمینه', 'context menu', 'لینک', 'ذخیره'],
  },
  'browser-options-page': {
    id: 'browser-options-page', typeId: 'browser-extension', family: 'browser',
    name: 'صفحهٔ تنظیمات', description: 'صفحهٔ options با storage.local و storage.sync و اعتبارسنجی.',
    template: 'browser-options-page', prompt: 'browser-options-page.md',
    capabilities: ['options-page', 'storage-local', 'storage-sync'], defaultCapabilities: ['options-page', 'storage-local'],
    browsers: ['chrome', 'edge', 'firefox'], dependencies: [], buildStep: null,
    permissions: [{ name: 'storage', reason: 'ذخیرهٔ تنظیمات محلی و همگام' }], hostPermissions: [],
    testHooks: ['manifest', 'permissions', 'files', 'icons', 'js-syntax', 'no-remote-code', 'no-api-key'],
    preview: { mode: 'simulator', page: 'options.html' }, package: { formats: ['zip'] },
    securityRisks: ['مقادیر storage باید در سمت استفاده validate شوند', 'خروجی در HTML همیشه با textContent'],
    acceptanceCriteria: ['options_ui در manifest', 'ذخیره و بازیابی تنظیمات', 'پیام موفقیت واقعی'],
    keywords: ['مرورگر', 'تنظیمات', 'options', 'صفحه تنظیمات'],
  },
  'browser-side-panel': {
    id: 'browser-side-panel', typeId: 'browser-extension', family: 'browser',
    name: 'پنل کناری', description: 'پنل کناری Chrome/Edge (در Firefox پشتیبانی نمی‌شود).',
    template: 'browser-side-panel', prompt: 'browser-side-panel.md',
    capabilities: ['side-panel', 'storage-local'], defaultCapabilities: ['side-panel', 'storage-local'],
    browsers: ['chrome', 'edge'], dependencies: [], buildStep: null,
    permissions: [{ name: 'sidePanel', reason: 'باز کردن پنل کناری' }, { name: 'storage', reason: 'وضعیت پنل' }],
    hostPermissions: [],
    testHooks: ['manifest', 'permissions', 'files', 'icons', 'js-syntax', 'no-remote-code', 'no-api-key'],
    preview: { mode: 'blocked', reason: 'پنل کناری زمینهٔ ویژهٔ مرورگر است و در iframe شبیه‌سازی نمی‌شود؛ باید در Chrome/Edge نصب واقعی شود.' },
    package: { formats: ['zip'] },
    securityRisks: ['sidePanel فقط در Chromium', 'این subtype با Firefox BLOCKED می‌شود'],
    acceptanceCriteria: ['side_panel.default_path موجود', 'در Firefox غیرفعال یا با هشدار', 'پیش‌نمایش BLOCKED صادقانه'],
    keywords: ['مرورگر', 'پنل کناری', 'side panel', 'نوار کنار'],
  },
  'browser-devtools-panel': {
    id: 'browser-devtools-panel', typeId: 'browser-extension', family: 'browser',
    name: 'پنل DevTools', description: 'پنل داخل ابزار توسعه‌دهنده.',
    template: 'browser-devtools-panel', prompt: 'browser-devtools-panel.md',
    capabilities: ['devtools-panel', 'storage-local'], defaultCapabilities: ['devtools-panel'],
    browsers: ['chrome', 'edge', 'firefox'], dependencies: [], buildStep: null,
    permissions: [{ name: 'storage', reason: 'ذخیرهٔ وضعیت پنل' }], hostPermissions: [],
    testHooks: ['manifest', 'permissions', 'files', 'icons', 'js-syntax', 'no-remote-code', 'no-api-key'],
    preview: { mode: 'blocked', reason: 'پنل DevTools فقط داخل ابزار توسعه‌دهنده باز می‌شود و در iframe شبیه‌سازی‌پذیر نیست.' },
    package: { formats: ['zip'] },
    securityRisks: ['دادهٔ صفحهٔ تحت بررسی باید محتاطانه نمایش داده شود'],
    acceptanceCriteria: ['devtools_page موجود', 'panel ایجاد شود', 'پیش‌نمایش BLOCKED'],
    keywords: ['مرورگر', 'devtools', 'ابزار توسعه', 'پنل'],
  },
  'browser-ai-assistant': {
    id: 'browser-ai-assistant', typeId: 'browser-extension', family: 'browser',
    name: 'دستیار هوش مصنوعی', description: 'خلاصه یا اقدام روی متن انتخاب‌شده؛ کلید فقط در storage و درخواست از background.',
    template: 'browser-ai-assistant', prompt: 'browser-ai-assistant.md',
    capabilities: ['ai-api', 'popup-ui', 'content-script', 'options-page', 'storage-local', 'context-menu', 'scripting-api'],
    defaultCapabilities: ['ai-api', 'popup-ui', 'options-page', 'storage-local'],
    browsers: ['chrome', 'edge', 'firefox'], dependencies: ['سرویس هوش مصنوعی خارجی با کلید API (توسط کاربر وارد می‌شود)'], buildStep: null,
    permissions: [
      { name: 'storage', reason: 'ذخیرهٔ کلید و تنظیمات به‌صورت محلی' },
      { name: 'contextMenus', reason: 'گزینهٔ خلاصه‌سازی متن انتخاب‌شده' },
      { name: 'activeTab', reason: 'دسترسی موقت به تب فعال هنگام کلیک' },
      { name: 'scripting', reason: 'خواندن متن انتخاب‌شده در تب فعال' },
    ],
    hostPermissions: [{ pattern: 'https://api.openai.com/*', reason: 'درخواست به سرویس مدل از background; آدرس در تنظیمات تغییرپذیر است' }],
    testHooks: ['manifest', 'permissions', 'files', 'icons', 'js-syntax', 'no-remote-code', 'no-api-key', 'ai-key-isolation'],
    preview: { mode: 'simulator', page: 'popup.html' }, package: { formats: ['zip'] },
    securityRisks: ['کلید نباید در content script در دسترس باشد', 'درخواست فقط از background', 'timeout و مدیریت خطا و rate limit', 'ذخیرهٔ کلید در مرورگر خطرناک است'],
    acceptanceCriteria: ['کلید hardcode نشده', 'content script به storage کلید دسترسی ندارد', 'wp_remote معادل fetch با timeout', 'options کلید را ماسک کند'],
    keywords: ['دستیار هوش مصنوعی', 'دستیار ai', 'چت ai', 'هوش مصنوعی', 'AI'],
  },
  'userscript-basic': {
    id: 'userscript-basic', typeId: 'browser-extension', family: 'userscript',
    name: 'Userscript', description: 'اسکریپت Tampermonkey/Violentmonkey با metadata block معتبر.',
    template: 'userscript-basic', prompt: 'userscript-basic.md',
    capabilities: ['userscript-metadata', 'storage-local'], defaultCapabilities: ['userscript-metadata'],
    browsers: [], dependencies: ['یک userscript manager مثل Tampermonkey یا Violentmonkey'], buildStep: null,
    permissions: [{ name: 'GM_setValue', reason: 'ذخیرهٔ تنظیمات از طریق manager' }], hostPermissions: [],
    testHooks: ['userscript-metadata', 'js-syntax', 'no-remote-code', 'no-api-key'],
    preview: { mode: 'blocked', reason: 'اجرای userscript نیازمند Tampermonkey/Violentmonkey است و در شبیه‌ساز داخلی قابل اجرا نیست.' },
    package: { formats: ['user-js'] },
    securityRisks: ['grantها حداقلی باشند', 'دادهٔ صفحه نامعتبر است و باید escape شود'],
    acceptanceCriteria: ['metadata block معتبر', '@match محدود', 'خروجی .user.js تکی'],
    keywords: ['یوزراسکریپت', 'userscript', 'تامپرمانکی', 'Tampermonkey', 'Violentmonkey', 'بازنویسی'],
  },
};

export const SUBTYPE_IDS = Object.keys(SUBTYPES);
export function getSubtype(id) { return SUBTYPES[id] || null; }
export function subtypesForType(typeId) { return SUBTYPE_IDS.map((id) => SUBTYPES[id]).filter((s) => s.typeId === typeId); }

export function suggestSubtype(idea) {
  const text = String(idea || '').toLowerCase();
  const base = ['مرورگر', 'browser'];
  let best = null, bestScore = 0, bestHits = [];
  for (const s of Object.values(SUBTYPES)) {
    const hits = [...new Set([...base, ...(s.keywords || [])])].filter((k) => text.includes(String(k).toLowerCase()));
    const w = hits.join('').length, bw = bestHits.join('').length;
    if (hits.length > bestScore || (hits.length === bestScore && w > bw)) { best = s; bestScore = hits.length; bestHits = hits; }
  }
  if (!best) return null;
  return { subtypeId: best.id, typeId: best.typeId, score: bestScore, hits: bestHits, confidence: Math.min(1, bestScore / 3), reason: `کلیدواژه: ${bestHits.join('، ')}` };
}
