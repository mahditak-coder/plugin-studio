// subtypeهای Figma: Plugin و Widget با استراتژی مستقل.
export const SUBTYPES = {
  'figma-selection-tool': {
    id: 'figma-selection-tool', typeId: 'figma-plugin', family: 'figma', name: 'Selection Tool', description: 'پردازش nodeهای انتخاب‌شده.',
    template: 'figma-selection-tool', prompt: 'figma-selection-tool.md',
    capabilities: ['selection-access', 'node-update', 'plugin-ui'], defaultCapabilities: ['selection-access', 'plugin-ui'],
    dependencies: [], buildStep: 'esbuild (اختیاری)', hasUi: true, isWidget: false, networkDomains: [],
    testHooks: ['manifest', 'ui', 'messages', 'network', 'remote', 'secret', 'js-syntax', 'build'],
    preview: { mode: 'simulator', page: 'ui' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['figma-community'], securityRisks: ['نام لایه‌ها باید محدود و validate شود', 'پیام UI باید type whitelist داشته باشد'],
    acceptanceCriteria: ['manifest معتبر', 'ui.html موجود', 'postMessage با بررسی نوع'],
    keywords: ['فیگما', 'Figma', 'انتخاب', 'فریم', 'کامپوننت طراحی'],
  },
  'figma-layer-manager': {
    id: 'figma-layer-manager', typeId: 'figma-plugin', family: 'figma', name: 'Layer Manager', description: 'مرتب‌سازی نام و ساختار لایه‌ها.',
    template: 'figma-layer-manager', prompt: 'figma-layer-manager.md',
    capabilities: ['layer-management', 'node-update', 'selection-access'], defaultCapabilities: ['layer-management'],
    dependencies: [], buildStep: 'esbuild (اختیاری)', hasUi: false, isWidget: false, networkDomains: [],
    testHooks: ['manifest', 'messages', 'network', 'remote', 'secret', 'js-syntax', 'build'],
    preview: { mode: 'simulator', page: 'code' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['figma-community'], securityRisks: ['تغییر نام لایه نباید به خارج از انتخاب سرایت کند'],
    acceptanceCriteria: ['نام‌ها sanitize شوند', 'بدون UI'],
    keywords: ['فیگما', 'نام لایه‌ها', 'نام لایه', 'نام‌گذاری', 'مرتب کند', 'لایه'],
  },
  'figma-content-generator': {
    id: 'figma-content-generator', typeId: 'figma-plugin', family: 'figma', name: 'Content Generator', description: 'تولید متن یا محتوای نمونه.',
    template: 'figma-content-generator', prompt: 'figma-content-generator.md',
    capabilities: ['node-create', 'plugin-ui'], defaultCapabilities: ['node-create', 'plugin-ui'],
    dependencies: [], buildStep: 'esbuild (اختیاری)', hasUi: true, isWidget: false, networkDomains: [],
    testHooks: ['manifest', 'ui', 'messages', 'network', 'remote', 'secret', 'js-syntax', 'build'],
    preview: { mode: 'simulator', page: 'ui' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['figma-community'], securityRisks: ['متن ورودی UI باید طول‌محدود و validate شود'],
    acceptanceCriteria: ['متن با محدودیت ۵۰۰ نویسه', 'ui و main هماهنگ'],
    keywords: ['فیگما', 'متن نمونه', 'تولید متن', 'محتوا'],
  },
  'figma-design-token-tool': {
    id: 'figma-design-token-tool', typeId: 'figma-plugin', family: 'figma', name: 'Design Token Tool', description: 'استخراج یا اعمال رنگ، typography و spacing.',
    template: 'figma-design-token-tool', prompt: 'figma-design-token-tool.md',
    capabilities: ['design-tokens', 'plugin-ui', 'selection-access'], defaultCapabilities: ['design-tokens', 'plugin-ui'],
    dependencies: [], buildStep: 'esbuild (اختیاری)', hasUi: true, isWidget: false, networkDomains: [],
    testHooks: ['manifest', 'ui', 'messages', 'network', 'remote', 'secret', 'js-syntax', 'build'],
    preview: { mode: 'simulator', page: 'ui' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['figma-community'], securityRisks: ['خواندن fills باید محدود به انتخاب باشد'],
    acceptanceCriteria: ['tokenهای واقعی از selection', 'ui JSON امن'],
    keywords: ['فیگما', 'توکن‌های طراحی', 'design token', 'رنگ'],
  },
  'figma-export-tool': {
    id: 'figma-export-tool', typeId: 'figma-plugin', family: 'figma', name: 'Export Tool', description: 'خروجی assetها و اطلاعات طراحی.',
    template: 'figma-export-tool', prompt: 'figma-export-tool.md',
    capabilities: ['asset-export', 'plugin-ui', 'selection-access'], defaultCapabilities: ['asset-export', 'plugin-ui'],
    dependencies: [], buildStep: 'esbuild (اختیاری)', hasUi: true, isWidget: false, networkDomains: [],
    testHooks: ['manifest', 'ui', 'messages', 'network', 'remote', 'secret', 'js-syntax', 'build'],
    preview: { mode: 'simulator', page: 'ui' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['figma-community'], securityRisks: ['ids پیام باید در انتخاب فعلی validate شوند'],
    acceptanceCriteria: ['فقط nodeهای انتخاب‌شده', 'خطای export مدیریت شود'],
    keywords: ['فیگما', 'خروجی', 'export', 'asset'],
  },
  'figma-widget-basic': {
    id: 'figma-widget-basic', typeId: 'figma-plugin', family: 'figma', name: 'Widget Basic', description: 'Widget پایه (ساختار متفاوت از Plugin).',
    template: 'figma-widget-basic', prompt: 'figma-widget-basic.md',
    capabilities: ['figma-widget', 'node-create'], defaultCapabilities: ['figma-widget'],
    dependencies: ['build با esbuild برای JSX'], buildStep: 'esbuild (الزامی برای Widget)', hasUi: false, isWidget: true, networkDomains: [],
    testHooks: ['manifest', 'widget', 'network', 'remote', 'secret', 'build'],
    preview: { mode: 'blocked', reason: 'Widget فقط در Widget Editor فیگما قابل اجراست و شبیه‌سازی iframe معتبر نیست.' },
    package: { formats: ['zip'], root: 'widget' },
    publishTargets: ['figma-community'], securityRisks: ['Widget API با Plugin API مخلوط نشود'],
    acceptanceCriteria: ['widgetApi و containsWidget در manifest', 'build جدا', 'پیش‌نمایش BLOCKED'],
    keywords: ['فیگما', 'ویجت', 'widget'],
  },
  'figma-ai-assistant': {
    id: 'figma-ai-assistant', typeId: 'figma-plugin', family: 'figma', name: 'AI Assistant', description: 'تولید یا اصلاح متن و پیشنهاد طراحی با AI.',
    template: 'figma-ai-assistant', prompt: 'figma-ai-assistant.md',
    capabilities: ['ai-api', 'plugin-ui', 'network-access', 'client-storage'], defaultCapabilities: ['ai-api', 'plugin-ui', 'client-storage'],
    dependencies: ['سرویس هوش مصنوعی خارجی با کلید (توسط کاربر وارد می‌شود)'], buildStep: 'esbuild (اختیاری)',
    hasUi: true, isWidget: false, networkDomains: ['https://api.openai.com'],
    testHooks: ['manifest', 'ui', 'messages', 'network', 'remote', 'secret', 'js-syntax', 'build', 'ai-confirm'],
    preview: { mode: 'simulator', page: 'ui' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['figma-community'], securityRisks: ['کلید در clientStorage و ماسک', 'networkAccess فقط دامنهٔ لازم', 'ارسال فقط با اقدام کاربر', 'timeout و 429'],
    acceptanceCriteria: ['کلید hardcode نشده', 'networkAccess مطابق کد', 'پیام‌ها validate شوند'],
    keywords: ['فیگما', 'دستیار هوش مصنوعی', 'AI', 'متن', 'پیشنهاد طراحی'],
  },
};

export const SUBTYPE_IDS = Object.keys(SUBTYPES);
export function getSubtype(id) { return SUBTYPES[id] || null; }
export function subtypesForType(typeId) { return SUBTYPE_IDS.map((i) => SUBTYPES[i]).filter((s) => s.typeId === typeId); }
export function suggestSubtype(idea) {
  const text = String(idea || '').toLowerCase();
  let best = null, score = 0, hits = [];
  for (const s of Object.values(SUBTYPES)) {
    const base = ['فیگما', 'Figma', 'figma'];
    const h = [...new Set([...base, ...(s.keywords || [])])].filter((k) => text.includes(String(k).toLowerCase()));
    const w = h.join('').length, bw = hits.join('').length;
    if (h.length > score || (h.length === score && w > bw)) { best = s; score = h.length; hits = h; }
  }
  if (!best) return null;
  return { subtypeId: best.id, typeId: best.typeId, score, hits, confidence: Math.min(1, score / 3), reason: `کلیدواژه: ${hits.join('، ')}` };
}
