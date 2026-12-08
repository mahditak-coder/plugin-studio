// subtypeهای ابزار توسعه‌دهنده: خروجی Node.js که در همین محیط واقعاً اجرا می‌شود.
export const SUBTYPES = {
  'github-action-js': {
    id: 'github-action-js', typeId: 'dev-tooling', family: 'dev-tooling', name: 'GitHub Action (JS)',
    description: 'اکشن جاوااسکریپتی با action.yml، ورودی/خروجی و bundle با esbuild.',
    template: 'github-action-js', prompt: 'github-action-js.md', entry: 'dist/index.js',
    capabilities: ['action-inputs-outputs', 'action-github-token', 'action-job-summary', 'http-client', 'github-api'],
    defaultCapabilities: ['action-inputs-outputs'], dependencies: [], buildStep: 'node build.mjs (esbuild)',
    testHooks: ['package', 'action-yml', 'action-runtime', 'action-io', 'build', 'project-tests', 'no-eval', 'no-postinstall', 'secret'],
    commands: [{ id: 'simulate', label: 'اجرای محلی با محیط Actions', argv: ['node', 'dist/index.js'], actions: true, env: { INPUT_MAX_LINES: '500', INPUT_GITHUB_TOKEN: '' }, timeoutMs: 60000 }],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['github-marketplace'],
    securityRisks: ['GITHUB_TOKEN باید حداقلی باشد', 'ورودی‌ها validate شوند', 'dist باید قابل بازبینی باشد'],
    acceptanceCriteria: ['action.yml معتبر', 'inputها در کد خوانده شوند', 'outputها set شوند'],
    keywords: ['گیت‌هاب اکشن', 'اکشن', 'action', 'workflow', 'CI', 'وقتی PR باز شد'],
  },
  'github-action-composite': {
    id: 'github-action-composite', typeId: 'dev-tooling', family: 'dev-tooling', name: 'GitHub Action (Composite)',
    description: 'اکشن composite فقط با action.yml و stepهای shell/uses.',
    template: 'github-action-composite', prompt: 'github-action-composite.md', entry: 'action.yml',
    capabilities: ['action-inputs-outputs', 'action-github-token', 'action-job-summary'],
    defaultCapabilities: ['action-inputs-outputs'], dependencies: [], buildStep: null,
    testHooks: ['package', 'action-yml', 'action-runtime', 'action-io', 'no-eval', 'no-postinstall', 'secret'],
    commands: [{ id: 'validate', label: 'بررسی action.yml', argv: ['node', 'scripts/validate-action.mjs'], actions: true, timeoutMs: 30000 }],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['github-marketplace'],
    securityRisks: ['stepهای shell باید ورودی را quote کنند', 'بدون دسترسی اضافی'],
    acceptanceCriteria: ['runs.using: composite', 'inputs/outputs معتبر', 'shell مشخص'],
    keywords: ['اکشن composite', 'composite action', 'step shell', 'گیت‌هاب اکشن'],
  },
  'github-workflow-template': {
    id: 'github-workflow-template', typeId: 'dev-tooling', family: 'dev-tooling', name: 'Workflow Template',
    description: 'workflow آماده برای تست، lint، release یا deploy با matrix.',
    template: 'github-workflow-template', prompt: 'github-workflow-template.md', entry: '.github/workflows/ci.yml',
    capabilities: ['workflow-matrix', 'workflow-release'],
    defaultCapabilities: ['workflow-matrix'], dependencies: [], buildStep: null,
    testHooks: ['package', 'workflow-yml', 'no-eval', 'no-postinstall', 'secret'],
    commands: [{ id: 'validate', label: 'بررسی workflow', argv: ['node', 'scripts/validate-workflow.mjs'], timeoutMs: 30000 }],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['github-marketplace'],
    securityRisks: ['permissions باید حداقلی باشد', 'secretها در log چاپ نشوند'],
    acceptanceCriteria: ['YAML معتبر', 'matrix سه نسخه', 'permissions صریح'],
    keywords: ['workflow', 'matrix', 'روی هر push', 'تست‌های Node', 'CI'],
  },
  'gh-cli-extension': {
    id: 'gh-cli-extension', typeId: 'dev-tooling', family: 'dev-tooling', name: 'gh CLI Extension',
    description: 'افزونهٔ GitHub CLI با فایل اجرایی هم‌نام مخزن gh-.',
    template: 'gh-cli-extension', prompt: 'gh-cli-extension.md', entry: 'gh-{{SLUG}}',
    capabilities: ['cli-args-parsing', 'github-api', 'http-client'], defaultCapabilities: ['cli-args-parsing'],
    dependencies: ['gh CLI برای نصب و دسترسی API'], buildStep: null,
    testHooks: ['package', 'cli-help', 'gh-extension-name', 'no-eval', 'no-postinstall', 'secret'],
    commands: [
      { id: 'help', label: '--help', argv: ['bash', 'gh-{{SLUG}}', '--help'], timeoutMs: 20000 },
      { id: 'version', label: '--version', argv: ['bash', 'gh-{{SLUG}}', '--version'], timeoutMs: 20000 },
    ],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['gh-extension'],
    securityRisks: ['خروجی gh باید parse شود نه eval', 'توکن gh از خود CLI می‌آید'],
    acceptanceCriteria: ['نام اجرایی gh-<slug>', 'set -euo pipefail', 'بررسی وجود gh'],
    keywords: ['افزونهٔ gh', 'gh extension', 'دستور gh', 'گیت‌هاب کلاینت'],
  },
  'node-cli-tool': {
    id: 'node-cli-tool', typeId: 'dev-tooling', family: 'dev-tooling', name: 'Node CLI Tool',
    description: 'ابزار خط فرمان با bin، پارس آرگومان، help، version و کد خروج درست.',
    template: 'node-cli-tool', prompt: 'node-cli-tool.md', entry: 'bin/cli.js',
    capabilities: ['cli-args-parsing', 'cli-config-file', 'cli-update-check', 'file-watch', 'http-client'],
    defaultCapabilities: ['cli-args-parsing'], dependencies: [], buildStep: null,
    testHooks: ['package', 'cli-help', 'cli-version', 'cli-invalid', 'project-tests', 'no-eval', 'no-postinstall', 'secret'],
    commands: [
      { id: 'help', label: '--help', argv: ['node', 'bin/cli.js', '--help'], timeoutMs: 20000 },
      { id: 'version', label: '--version', argv: ['node', 'bin/cli.js', '--version'], timeoutMs: 20000 },
      { id: 'demo', label: 'اجرای نمونه (dry-run)', argv: ['node', 'bin/cli.js', '--dry-run', '--no-ai', './samples'], timeoutMs: 30000 },
      { id: 'tests', label: 'تست واحد', argv: ['node', '--test'], timeoutMs: 60000 },
    ],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['npm'],
    securityRisks: ['ورودی argv validate شود', 'نوشتن فایل فقط در مسیر هدف'],
    acceptanceCriteria: ['--help کد ۰', 'آرگومان نامعتبر غیرصفر', 'bin در package.json'],
    keywords: ['ابزار خط فرمان', 'CLI', 'دستور ترمینال', 'npx', 'خط فرمان'],
  },
  'eslint-plugin': {
    id: 'eslint-plugin', typeId: 'dev-tooling', family: 'dev-tooling', name: 'ESLint Plugin',
    description: 'پلاگین ESLint با rule، preset و RuleTester (flat config).',
    template: 'eslint-plugin', prompt: 'eslint-plugin.md', entry: 'lib/index.js',
    capabilities: ['eslint-rule', 'eslint-fixer', 'eslint-config-preset'], defaultCapabilities: ['eslint-rule', 'eslint-fixer'],
    dependencies: ['eslint (devDependency پروژه؛ برای اجرای RuleTester لازم است)'], buildStep: null,
    testHooks: ['package', 'eslint-structure', 'eslint-rule-meta', 'eslint-test', 'no-eval', 'no-postinstall', 'secret'],
    commands: [{ id: 'test', label: 'RuleTester', argv: ['node', 'tests/rule.test.js'], requires: 'eslint', timeoutMs: 60000 }],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['npm'],
    securityRisks: ['fixer نباید کد دلخواه تولید کند', 'rule نباید روی فایل‌های خارج از context کار کند'],
    acceptanceCriteria: ['meta.docs/type/messages', 'valid و invalid در RuleTester', 'flat config'],
    keywords: ['قانون ESLint', 'لینت', 'eslint', 'rule'],
  },
  'prettier-plugin': {
    id: 'prettier-plugin', typeId: 'dev-tooling', family: 'dev-tooling', name: 'Prettier Plugin',
    description: 'پلاگین Prettier برای یک زبان یا تغییر رفتار فرمت.',
    template: 'prettier-plugin', prompt: 'prettier-plugin.md', entry: 'lib/index.js',
    capabilities: [], defaultCapabilities: [], dependencies: ['prettier (devDependency پروژه)'], buildStep: null,
    testHooks: ['package', 'no-eval', 'no-postinstall', 'secret'],
    commands: [{ id: 'format', label: 'فرمت نمونه', argv: ['node', 'scripts/demo.mjs'], requires: 'prettier', timeoutMs: 60000 }],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['npm'],
    securityRisks: ['parser نباید کد را اجرا کند'],
    acceptanceCriteria: ['parser یا printer صادر شود', 'peerDependency prettier'],
    keywords: ['prettier', 'فرمت کد', 'formatter'],
  },
  'vite-plugin': {
    id: 'vite-plugin', typeId: 'dev-tooling', family: 'dev-tooling', name: 'Vite Plugin',
    description: 'پلاگین Vite/Rollup با hookهای transform، resolveId، load و configureServer.',
    template: 'vite-plugin', prompt: 'vite-plugin.md', entry: 'src/index.js',
    capabilities: ['vite-transform', 'vite-dev-server-hook'], defaultCapabilities: ['vite-transform'],
    dependencies: ['vite (devDependency پروژه)'], buildStep: null,
    testHooks: ['package', 'vite-structure', 'no-eval', 'no-postinstall', 'secret'],
    commands: [{ id: 'demo', label: 'اجرای نمونه transform', argv: ['node', 'scripts/demo.mjs'], requires: 'vite', timeoutMs: 60000 }],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['npm'],
    securityRisks: ['transform نباید کد کاربر را اجرا کند'],
    acceptanceCriteria: ['hookهای استاندارد', 'پلاگین شیء با name'],
    keywords: ['پلاگین vite', 'vite', 'rollup', 'هنگام build'],
  },
  'npm-library': {
    id: 'npm-library', typeId: 'dev-tooling', family: 'dev-tooling', name: 'npm Library',
    description: 'کتابخانهٔ npm با ESM و CJS، types، exports map و README.',
    template: 'npm-library', prompt: 'npm-library.md', entry: 'dist/index.js',
    capabilities: ['npm-dual-package', 'npm-types'], defaultCapabilities: ['npm-dual-package', 'npm-types'],
    dependencies: [], buildStep: 'node build.mjs (esbuild)',
    testHooks: ['package', 'npm-exports', 'npm-types', 'build', 'project-tests', 'npm-pack', 'no-eval', 'no-postinstall', 'secret'],
    commands: [
      { id: 'test', label: 'تست واحد', argv: ['node', '--test'], timeoutMs: 60000 },
      { id: 'build', label: 'build', argv: ['node', 'build.mjs'], timeoutMs: 60000 },
      { id: 'pack', label: 'npm pack --dry-run', argv: ['npm', 'pack', '--dry-run'], timeoutMs: 60000 },
    ],
    preview: { mode: 'runner' }, package: { formats: ['zip', 'npm-tgz'] }, publishTargets: ['npm'],
    securityRisks: ['files باید محدود باشد', 'postinstall ممنوع'],
    acceptanceCriteria: ['exports import/require', 'types موجود', 'npm pack فقط فایل لازم'],
    keywords: ['کتابخانه', 'پکیج npm', 'library', 'npm package'],
  },
  'node-automation-script': {
    id: 'node-automation-script', typeId: 'dev-tooling', family: 'dev-tooling', name: 'Node Automation',
    description: 'اسکریپت اتوماسیون برای فایل‌ها، API یا زمان‌بندی با فایل تنظیمات و لاگ.',
    template: 'node-automation-script', prompt: 'node-automation-script.md', entry: 'src/index.js',
    capabilities: ['file-watch', 'scheduled-run', 'http-client', 'cli-config-file'], defaultCapabilities: ['cli-config-file'],
    dependencies: [], buildStep: null,
    testHooks: ['package', 'automation-structure', 'project-tests', 'no-eval', 'no-postinstall', 'secret'],
    commands: [
      { id: 'dry-run', label: 'اجرای خشک', argv: ['node', 'src/index.js', '--config', 'config.example.json', '--dry-run'], timeoutMs: 30000 },
      { id: 'tests', label: 'تست واحد', argv: ['node', '--test'], timeoutMs: 60000 },
    ],
    preview: { mode: 'runner' }, package: { formats: ['zip'] }, publishTargets: ['npm'],
    securityRisks: ['مسیر فایل‌ها محدود شود', 'بدون حذف بدون تأیید'],
    acceptanceCriteria: ['config معتبر', 'log فایل', 'dry-run امن'],
    keywords: ['اسکریپت', 'خودکار', 'هر شب', 'روی فایل‌ها', 'automation'],
  },
};

export const SUBTYPE_IDS = Object.keys(SUBTYPES);
export function getSubtype(id) { return SUBTYPES[id] || null; }
export function subtypesForType(typeId) { return SUBTYPE_IDS.map((i) => SUBTYPES[i]).filter((s) => s.typeId === typeId); }
export function suggestSubtype(idea) {
  const text = String(idea || '').toLowerCase();
  const base = ['ابزار توسعه', 'developer tool', 'cli', 'اکشن'];
  let best = null, score = 0, hits = [];
  for (const s of Object.values(SUBTYPES)) {
    const h = [...new Set([...base, ...(s.keywords || [])])].filter((k) => text.includes(String(k).toLowerCase()));
    const w = h.join('').length, bw = hits.join('').length;
    if (h.length > score || (h.length === score && w > bw)) { best = s; score = h.length; hits = h; }
  }
  if (!best) return null;
  return { subtypeId: best.id, typeId: best.typeId, score, hits, confidence: Math.min(1, score / 3), reason: `کلیدواژه: ${hits.join('، ')}` };
}
