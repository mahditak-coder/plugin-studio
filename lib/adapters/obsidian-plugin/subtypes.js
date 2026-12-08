// subtypeهای Obsidian با metadata، پیش‌نمایش، ریسک و کلیدواژه‌های تشخیص.
export const SUBTYPES = {
  'obsidian-command': {
    id: 'obsidian-command', typeId: 'obsidian-plugin', family: 'obsidian', name: 'Command', description: 'فرمان ساده در Command Palette.',
    template: 'obsidian-command', prompt: 'obsidian-command.md',
    capabilities: ['vault-read'], defaultCapabilities: ['vault-read'], dependencies: [], buildStep: 'esbuild (اختیاری)',
    testHooks: ['manifest', 'main', 'commands', 'secret', 'package'],
    preview: { mode: 'simulator', page: 'commands' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['obsidian-community'], securityRisks: ['خواندن vault فقط با API رسمی'], acceptanceCriteria: ['manifest معتبر', 'command ثبت‌شده', 'main.js موجود'],
    keywords: ['آبسیدین', 'Obsidian', 'obsidian', 'فرمان', 'command'],
  },
  'obsidian-editor-tool': {
    id: 'obsidian-editor-tool', typeId: 'obsidian-plugin', family: 'obsidian', name: 'Editor Tool', description: 'تغییر یا پردازش متن انتخاب‌شده.',
    template: 'obsidian-editor-tool', prompt: 'obsidian-editor-tool.md',
    capabilities: ['editor-selection', 'markdown-processing'], defaultCapabilities: ['editor-selection'], dependencies: [], buildStep: 'esbuild (اختیاری)',
    testHooks: ['manifest', 'main', 'commands', 'confirm-bulk', 'secret', 'package'],
    preview: { mode: 'simulator', page: 'editor' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['obsidian-community'], securityRisks: ['تغییر متن فقط با تأیید کاربر'], acceptanceCriteria: ['editorCallback امن', 'پیش‌نمایش قبل از اعمال'],
    keywords: ['آبسیدین', 'متن انتخاب‌شده', 'ویرایشگر', 'editor'],
  },
  'obsidian-sidebar-view': {
    id: 'obsidian-sidebar-view', typeId: 'obsidian-plugin', family: 'obsidian', name: 'Sidebar View', description: 'نمای جانبی اختصاصی.',
    template: 'obsidian-sidebar-view', prompt: 'obsidian-sidebar-view.md',
    capabilities: ['custom-view', 'ribbon-icon', 'vault-read'], defaultCapabilities: ['custom-view', 'ribbon-icon'], dependencies: [], buildStep: 'esbuild (اختیاری)',
    testHooks: ['manifest', 'main', 'views', 'secret', 'package'],
    preview: { mode: 'simulator', page: 'sidebar' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['obsidian-community'], securityRisks: ['نمای جانبی فقط خواندن امن'], acceptanceCriteria: ['ItemView ثبت‌شده', 'ribbon icon'],
    keywords: ['آبسیدین', 'سایدبار', 'نمای جانبی', 'sidebar view'],
  },
  'obsidian-note-processor': {
    id: 'obsidian-note-processor', typeId: 'obsidian-plugin', family: 'obsidian', name: 'Note Processor', description: 'پردازش frontmatter، تگ، لینک و metadata.',
    template: 'obsidian-note-processor', prompt: 'obsidian-note-processor.md',
    capabilities: ['frontmatter', 'tags-links', 'markdown-processing', 'vault-read', 'vault-write'],
    defaultCapabilities: ['frontmatter', 'tags-links'], dependencies: [], buildStep: 'esbuild (اختیاری)',
    testHooks: ['manifest', 'main', 'commands', 'confirm-bulk', 'vault-path', 'secret', 'package'],
    preview: { mode: 'simulator', page: 'note' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['obsidian-community'], securityRisks: ['بازنویسی یادداشت فقط با پیش‌نمایش و تأیید'], acceptanceCriteria: ['frontmatter مرتب', 'تغییر پس از تأیید'],
    keywords: ['آبسیدین', 'frontmatter', 'تگ‌ها', 'لینک‌های یادداشت', 'metadata'],
  },
  'obsidian-daily-note-tool': {
    id: 'obsidian-daily-note-tool', typeId: 'obsidian-plugin', family: 'obsidian', name: 'Daily Note Tool', description: 'ابزار Daily Notes و قالب‌گذاری.',
    template: 'obsidian-daily-note-tool', prompt: 'obsidian-daily-note-tool.md',
    capabilities: ['daily-notes', 'vault-read', 'vault-write', 'markdown-processing'], defaultCapabilities: ['daily-notes'],
    dependencies: [], buildStep: 'esbuild (اختیاری)',
    testHooks: ['manifest', 'main', 'commands', 'confirm-bulk', 'vault-path', 'secret', 'package'],
    preview: { mode: 'simulator', page: 'note' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['obsidian-community'], securityRisks: ['ساخت فایل فقط پس از تأیید', 'مسیر داخل vault'],
    acceptanceCriteria: ['normalizePath و بررسی ..', 'تأیید قبل از ساخت'],
    keywords: ['آبسیدین', 'یادداشت روزانه', 'daily note', 'قالب'],
  },
  'obsidian-knowledge-tool': {
    id: 'obsidian-knowledge-tool', typeId: 'obsidian-plugin', family: 'obsidian', name: 'Knowledge Tool', description: 'تحلیل لینک‌ها، graph و ساختار vault.',
    template: 'obsidian-knowledge-tool', prompt: 'obsidian-knowledge-tool.md',
    capabilities: ['vault-read', 'tags-links'], defaultCapabilities: ['vault-read'], dependencies: [], buildStep: 'esbuild (اختیاری)',
    testHooks: ['manifest', 'main', 'commands', 'secret', 'package'],
    preview: { mode: 'simulator', page: 'note' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['obsidian-community'], securityRisks: ['تحلیل فقط خواندن'], acceptanceCriteria: ['بدون نوشتن فایل', 'گزارش واقعی'],
    keywords: ['آبسیدین', 'گراف', 'لینک‌ها', 'ساختار vault', 'دانش', 'vault'],
  },
  'obsidian-ai-assistant': {
    id: 'obsidian-ai-assistant', typeId: 'obsidian-plugin', family: 'obsidian', name: 'AI Assistant', description: 'چت، خلاصه‌سازی و پردازش یادداشت با AI.',
    template: 'obsidian-ai-assistant', prompt: 'obsidian-ai-assistant.md',
    capabilities: ['ai-api', 'vault-read', 'settings-tab', 'editor-selection'], defaultCapabilities: ['ai-api', 'settings-tab'],
    dependencies: ['سرویس هوش مصنوعی خارجی با کلید (توسط کاربر وارد می‌شود)'], buildStep: 'esbuild (اختیاری)',
    testHooks: ['manifest', 'main', 'commands', 'settings', 'secret', 'ai-confirm', 'package'],
    preview: { mode: 'simulator', page: 'settings' }, package: { formats: ['zip'], root: 'plugin' },
    publishTargets: ['obsidian-community'],
    securityRisks: ['کلید ماسک‌شده در تنظیمات', 'ارسال یادداشت فقط با تأیید', 'timeout و مدیریت 429'],
    acceptanceCriteria: ['requestUrl استفاده شود', 'تأیید قبل از ارسال', 'بدون نوشتن فایل'],
    keywords: ['آبسیدین', 'خلاصه', 'هوش مصنوعی', 'AI', 'چت'],
  },
};

export const SUBTYPE_IDS = Object.keys(SUBTYPES);
export function getSubtype(id) { return SUBTYPES[id] || null; }
export function subtypesForType(typeId) { return SUBTYPE_IDS.map((i) => SUBTYPES[i]).filter((s) => s.typeId === typeId); }
export function suggestSubtype(idea) {
  const text = String(idea || '').toLowerCase();
  let best = null, score = 0, hits = [];
  for (const s of Object.values(SUBTYPES)) {
    const base = ['آبسیدین', 'Obsidian', 'obsidian'];
    const h = [...new Set([...base, ...(s.keywords || [])])].filter((k) => text.includes(String(k).toLowerCase()));
    const w = h.join('').length, bw = hits.join('').length;
    if (h.length > score || (h.length === score && w > bw)) { best = s; score = h.length; hits = h; }
  }
  if (!best) return null;
  return { subtypeId: best.id, typeId: best.typeId, score, hits, confidence: Math.min(1, score / 3), reason: `کلیدواژه: ${hits.join('، ')}` };
}
