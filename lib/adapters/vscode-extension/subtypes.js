// subtypeهای VS Code: هر مورد metadata، contributes، preview و ریسک خودش را دارد.
export const SUBTYPES = {
  'vscode-command': {
    id: 'vscode-command', typeId: 'vscode-extension', family: 'vscode',
    name: 'Command', description: 'یک یا چند Command در Command Palette.',
    template: 'vscode-command', prompt: 'vscode-command.md',
    capabilities: ['command-palette'], defaultCapabilities: ['command-palette'],
    dependencies: [], buildStep: 'tsc (اختیاری)', entry: 'extension.js',
    contributes: { commands: [{ command: '{{SLUG}}.hello', title: 'Plugin Studio: سلام' }] },
    testHooks: ['package-json', 'engine', 'entry', 'contributes', 'commands-registered', 'activation', 'secret'],
    preview: { mode: 'simulator', page: 'commands' }, package: { formats: ['zip', 'vsix'], root: 'extension' },
    publishTargets: ['vscode-marketplace', 'open-vsx'],
    securityRisks: ['Commandها نباید ورودی نامعتبر را اجرا کنند'],
    acceptanceCriteria: ['package.json معتبر', 'command در کد ثبت شده', 'activationEvents حداقلی'],
    keywords: ['وی اس کد', 'VS Code', 'vscode', 'ادیتور کد', 'Command Palette', 'فرمان'],
  },
  'vscode-sidebar': {
    id: 'vscode-sidebar', typeId: 'vscode-extension', family: 'vscode',
    name: 'Sidebar / Tree View', description: 'Activity Bar و Tree View سفارشی.',
    template: 'vscode-sidebar', prompt: 'vscode-sidebar.md',
    capabilities: ['activity-bar', 'tree-view'], defaultCapabilities: ['activity-bar', 'tree-view'],
    dependencies: [], buildStep: 'tsc (اختیاری)', entry: 'extension.js',
    contributes: {
      viewsContainers: { activitybar: [{ id: '{{SLUG}}-container', title: 'Plugin Studio', icon: 'media/icon.svg' }] },
      views: { '{{SLUG}}-container': [{ id: '{{SLUG}}.todoView', name: 'TODO' }] },
      commands: [{ command: '{{SLUG}}.refreshTree', title: 'Plugin Studio: نوسازی TODO', icon: '$(refresh)' }],
    },
    testHooks: ['package-json', 'engine', 'entry', 'contributes', 'commands-registered', 'activation', 'secret'],
    preview: { mode: 'simulator', page: 'sidebar' }, package: { formats: ['zip', 'vsix'], root: 'extension' },
    publishTargets: ['vscode-marketplace', 'open-vsx'],
    securityRisks: ['خواندن فایل‌های workspace باید فقط با توکن زبان VS Code باشد'],
    acceptanceCriteria: ['viewsContainers و views معتبر', 'TreeDataProvider ثبت شده'],
    keywords: ['سایدبار', 'sidebar', 'tree view', 'activity bar', 'وی اس کد'],
  },
  'vscode-webview': {
    id: 'vscode-webview', typeId: 'vscode-extension', family: 'vscode',
    name: 'Webview Panel', description: 'پنل Webview با HTML/CSS/JS.',
    template: 'vscode-webview', prompt: 'vscode-webview.md',
    capabilities: ['webview-panel'], defaultCapabilities: ['webview-panel'],
    dependencies: [], buildStep: 'tsc (اختیاری)', entry: 'extension.js',
    contributes: { commands: [{ command: '{{SLUG}}.openPanel', title: 'Plugin Studio: بازکردن پنل' }] },
    testHooks: ['package-json', 'engine', 'entry', 'contributes', 'commands-registered', 'activation', 'secret'],
    preview: { mode: 'simulator', page: 'webview' }, package: { formats: ['zip', 'vsix'], root: 'extension' },
    publishTargets: ['vscode-marketplace', 'open-vsx'],
    securityRisks: ['CSP سخت‌گیرانه برای webview', 'بدون پیام unsigned بین webview و extension'],
    acceptanceCriteria: ['webview HTML موجود', 'CSP تنظیم شده', 'command بازکردن پنل'],
    keywords: ['webview', 'پنل', 'وی اس کد', 'رابط داخل ادیتور'],
  },
  'vscode-language-tools': {
    id: 'vscode-language-tools', typeId: 'vscode-extension', family: 'vscode',
    name: 'Language Tools', description: 'completion، hover، diagnostics، formatter و code action.',
    template: 'vscode-language-tools', prompt: 'vscode-language-tools.md',
    capabilities: ['language-completion', 'hover-provider', 'diagnostics', 'formatter', 'code-actions'],
    defaultCapabilities: ['language-completion', 'hover-provider', 'diagnostics'],
    dependencies: [], buildStep: 'tsc (اختیاری)', entry: 'extension.js',
    contributes: {
      languages: [{ id: '{{SLUG}}-lang', extensions: ['.pslang'], aliases: ['Plugin Studio Lang'] }],
      commands: [{ command: '{{SLUG}}.format', title: 'Plugin Studio: مرتب‌سازی' }],
      configuration: { title: 'Plugin Studio', properties: { '{{SLUG}}.severity': { type: 'string', default: 'warning' } } },
    },
    testHooks: ['package-json', 'engine', 'entry', 'contributes', 'commands-registered', 'activation', 'secret'],
    preview: { mode: 'blocked', reason: 'Language Tools نیازمند Language Server/Extension Host واقعی است و در شبیه‌ساز اجرا نمی‌شود.' },
    package: { formats: ['zip', 'vsix'], root: 'extension' },
    publishTargets: ['vscode-marketplace', 'open-vsx'],
    securityRisks: ['پردازش فایل‌های بزرگ باید محدود باشد'],
    acceptanceCriteria: ['providerهای ثبت‌شده', 'زبان contributes', 'بدون activationEvent گسترده'],
    keywords: ['تکمیل خودکار', 'پیشنهاد کد', 'diagnostics', 'formatter', 'language tools', 'وی اس کد'],
  },
  'vscode-snippets': {
    id: 'vscode-snippets', typeId: 'vscode-extension', family: 'vscode',
    name: 'Snippets', description: 'بستهٔ snippet برای زبان‌های انتخابی.',
    template: 'vscode-snippets', prompt: 'vscode-snippets.md',
    capabilities: ['snippets'], defaultCapabilities: ['snippets'],
    dependencies: [], buildStep: null, entry: null,
    contributes: { snippets: [{ language: 'javascript', path: './snippets/javascript.json' }] },
    testHooks: ['package-json', 'engine', 'contributes', 'activation', 'secret'],
    preview: { mode: 'simulator', page: 'snippets' }, package: { formats: ['zip', 'vsix'], root: 'extension' },
    publishTargets: ['vscode-marketplace', 'open-vsx'],
    securityRisks: ['بدنهٔ snippet نباید کد مخرب پنهان کند'],
    acceptanceCriteria: ['فایل snippet موجود', 'contributes.snippets درست'],
    keywords: ['snippet', 'قطعه کد', 'میانبر کد', 'وی اس کد'],
  },
  'vscode-theme': {
    id: 'vscode-theme', typeId: 'vscode-extension', family: 'vscode',
    name: 'Color Theme', description: 'تم رنگی و syntax theme.',
    template: 'vscode-theme', prompt: 'vscode-theme.md',
    capabilities: ['color-theme'], defaultCapabilities: ['color-theme'],
    dependencies: [], buildStep: null, entry: null,
    contributes: { themes: [{ label: 'Plugin Studio Dark', uiTheme: 'vs-dark', path: './themes/dark.json' }] },
    testHooks: ['package-json', 'engine', 'contributes', 'activation', 'secret'],
    preview: { mode: 'simulator', page: 'theme' }, package: { formats: ['zip', 'vsix'], root: 'extension' },
    publishTargets: ['vscode-marketplace', 'open-vsx'],
    securityRisks: ['تم فقط دادهٔ رنگ است و نباید کد اجرا کند'],
    acceptanceCriteria: ['theme JSON معتبر', 'path موجود'],
    keywords: ['تم', 'theme', 'رنگ', 'syntax', 'وی اس کد'],
  },
  'vscode-ai-assistant': {
    id: 'vscode-ai-assistant', typeId: 'vscode-extension', family: 'vscode',
    name: 'AI Assistant', description: 'دستیار AI برای کد، فایل یا متن انتخاب‌شده.',
    template: 'vscode-ai-assistant', prompt: 'vscode-ai-assistant.md',
    capabilities: ['command-palette', 'secret-storage', 'workspace-access', 'file-system-access', 'ai-api', 'external-api'],
    defaultCapabilities: ['command-palette', 'secret-storage', 'ai-api'],
    dependencies: ['سرویس هوش مصنوعی خارجی با کلید (توسط کاربر در SecretStorage)'], buildStep: 'tsc (اختیاری)', entry: 'extension.js',
    contributes: {
      commands: [
        { command: '{{SLUG}}.setApiKey', title: 'Plugin Studio: ذخیرهٔ کلید API' },
        { command: '{{SLUG}}.explainSelection', title: 'Plugin Studio: توضیح انتخاب' },
      ],
      configuration: { title: 'Plugin Studio AI', properties: { '{{SLUG}}.endpoint': { type: 'string', default: 'https://api.openai.com/v1/chat/completions' }, '{{SLUG}}.model': { type: 'string', default: 'gpt-4o-mini' } } },
      menus: { 'editor/context': [{ command: '{{SLUG}}.explainSelection', group: 'navigation' }] },
    },
    testHooks: ['package-json', 'engine', 'entry', 'contributes', 'commands-registered', 'activation', 'secret', 'secret-storage'],
    preview: { mode: 'simulator', page: 'commands' }, package: { formats: ['zip', 'vsix'], root: 'extension' },
    publishTargets: ['vscode-marketplace', 'open-vsx'],
    securityRisks: ['کلید فقط در SecretStorage', 'قبل از ارسال محتوا به API اعلام و تأیید', 'ارسال خودکار workspace ممنوع', 'نوشتن فایل نیازمند تأیید', 'timeout و مدیریت خطا'],
    acceptanceCriteria: ['کلید در settings/source نیست', 'context.secrets استفاده شده', 'تأیید قبل از ارسال و نوشتن'],
    keywords: ['دستیار کدنویسی', 'AI', 'هوش مصنوعی', 'وی اس کد', 'خطاهای فایل'],
  },
  'vscode-workspace-tool': {
    id: 'vscode-workspace-tool', typeId: 'vscode-extension', family: 'vscode',
    name: 'Workspace Tool', description: 'تحلیل و مدیریت workspace.',
    template: 'vscode-workspace-tool', prompt: 'vscode-workspace-tool.md',
    capabilities: ['workspace-access', 'file-system-access', 'tree-view'], defaultCapabilities: ['workspace-access'],
    dependencies: [], buildStep: 'tsc (اختیاری)', entry: 'extension.js',
    contributes: { commands: [{ command: '{{SLUG}}.scanWorkspace', title: 'Plugin Studio: تحلیل workspace' }] },
    testHooks: ['package-json', 'engine', 'entry', 'contributes', 'commands-registered', 'activation', 'secret'],
    preview: { mode: 'blocked', reason: 'Workspace Tool نیازمند Workspace واقعی VS Code است و در شبیه‌ساز داده ندارد.' },
    package: { formats: ['zip', 'vsix'], root: 'extension' },
    publishTargets: ['vscode-marketplace', 'open-vsx'],
    securityRisks: ['ارسال فایل‌های workspace بدون تأیید ممنوع', 'فقط با توکن زبان VS Code خوانده شود'],
    acceptanceCriteria: ['activationEvent onCommand فقط', 'بدون ارسال خودکار داده'],
    keywords: ['workspace', 'تحلیل پروژه', 'مدیریت فایل', 'وی اس کد'],
  },
};

export const SUBTYPE_IDS = Object.keys(SUBTYPES);
export function getSubtype(id) { return SUBTYPES[id] || null; }
export function subtypesForType(typeId) { return SUBTYPE_IDS.map((i) => SUBTYPES[i]).filter((s) => s.typeId === typeId); }
export function suggestSubtype(idea) {
  const text = String(idea || '').toLowerCase();
  let best = null, score = 0, hits = [];
  for (const s of Object.values(SUBTYPES)) {
    const base = ['وی اس کد', 'VS Code', 'vscode'];
    const h = [...new Set([...base, ...(s.keywords || [])])].filter((k) => text.includes(String(k).toLowerCase()));
    const w = h.join('').length, bw = hits.join('').length;
    if (h.length > score || (h.length === score && w > bw)) { best = s; score = h.length; hits = h; }
  }
  if (!best) return null;
  return { subtypeId: best.id, typeId: best.typeId, score, hits, confidence: Math.min(1, score / 3), reason: `کلیدواژه: ${hits.join('، ')}` };
}
