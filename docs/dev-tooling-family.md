# خانوادهٔ ابزارهای توسعه

این خانواده با Node.js ساخته و روی همین دستگاه (Termux) واقعاً اجرا می‌شود؛ بنابراین به‌جای شبیه‌ساز، **Runner محلی** دارد.

## subtypeها

| subtype | خروجی |
|---|---|
| `github-action-js` | اکشن JS با `action.yml`، `dist/` باندل‌شده و محیط Actions شبیه‌سازی‌شده |
| `github-action-composite` | اکشن composite فقط با `action.yml` |
| `github-workflow-template` | `.github/workflows/*.yml` با matrix |
| `gh-cli-extension` | مخزن `gh-<slug>` با فایل اجرایی هم‌نام (shell + نسخهٔ Node) |
| `node-cli-tool` | CLI با `bin`، help/version و تست `node:test` |
| `eslint-plugin` | rule + fixer + flat config + RuleTester |
| `prettier-plugin` | parser/printer |
| `vite-plugin` | hookهای Vite/Rollup |
| `npm-library` | خروجی ESM+CJS، types و `npm pack` واقعی |
| `node-automation-script` | اتوماسیون فایل با config و لاگ |

## Runner

`lib/adapters/dev-tooling/runner/`:

- فقط فرمان‌های ثابت از metadata هر subtype اجرا می‌شوند؛ هیچ فرمان دلخواهی از UI پذیرفته نمی‌شود.
- `spawn` با `shell:false`، `cwd` پوشهٔ پروژه، timeout پیش‌فرض ۶۰ ثانیه و سقف خروجی ۲۰۰KB.
- محیط **از صفر**: `PATH`، `HOME` و `TMPDIR` داخل پوشهٔ پروژه و فقط متغیرهای اعلام‌شده در Build Plan. `.env` استودیو و کلیدها به فرزند نمی‌رسند.
- خروجی به‌صورت SSE استریم می‌شود و دکمهٔ توقف کل درخت پروسه را می‌کشد (`detached` + kill گروه).
- هم‌زمان فقط یک اجرا برای هر پروژه (Job Manager).
- قبل از اجرا، فرمان، cwd و متغیرها در UI تأیید می‌شوند.

> **هشدار:** این کد روی همین دستگاه اجرا می‌شود؛ جداسازی پوشه sandbox امنیتی نیست.

### GitHub Action

محیط شبیه‌سازی‌شده: `INPUT_*`، `GITHUB_OUTPUT`، `GITHUB_ENV`، `GITHUB_STEP_SUMMARY` و `GITHUB_WORKSPACE` موقت. پس از اجرا، outputها و summary خوانده و نمایش داده می‌شوند. این معادل اجرای واقعی روی GitHub نیست. ابزار `act` نصب نشده و استفاده نمی‌شود.

## اجرای محلی و محدودیت‌ها

- `node-cli-tool`، `npm-library` و `github-action-js` در همین محیط واقعاً اجرا و تست شدند.
- `eslint-plugin`، `prettier-plugin` و `vite-plugin` فرمان‌های خود را فقط وقتی اجرا می‌کنند که وابستگی مربوطه در پروژه نصب شده باشد؛ در غیر این صورت **BLOCKED** واقعی گزارش می‌شود.
- `gh-cli-extension` فقط فرمان‌های بدون API را اجرا می‌کند؛ اگر `gh auth` نباشد دستورهای API مسدودند.
- runtime اکشن `node20` فرض شده است، چون دسترسی به مستندات رسمی GitHub در این محیط برقرار نبود؛ قبل از انتشار بررسی کنید.
- RuleTester API با `languageOptions` (flat config) فرض شده و چون eslint در پروژه نصب نیست، BLOCKED است.

## انتشار

- **GitHub Marketplace (Actions):** tag `v1` و release با `action.yml`؛ در این فاز فقط checklist.
- **npm:** `npm pack` واقعی ساخته می‌شود؛ `npm publish` اجرا نمی‌شود و وضعیت بر اساس `npm whoami` قابل بررسی است.
- **gh extension:** مخزن عمومی با نام `gh-<name>`.

تمام خروجی‌ها SHA-256 دارند و `node_modules`، `.env`، لاگ و فایل‌های داخلی استودیو در آن‌ها نیست.

## افزودن subtype جدید

metadata در `subtypes.js` (template، prompt، commands ثابت، testHooks، preview، package)، قالب در `templates/<id>/`، prompt در `prompts/`، و ثبت id در `config/project-types.json`.
