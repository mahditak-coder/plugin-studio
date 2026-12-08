# راهنمای ساخت Adapter

Studio Core به پلتفرم مقصد (وردپرس، مرورگر، VS Code و…) وابسته نیست. هر پلتفرم توسط یک Adapter پیاده میشود.

## قرارداد

هر Adapter باید از `BaseAdapter` (`lib/adapters/base-adapter.js`) ارثبری کند و این متدها را پیاده نماید:

| متد | وظیفه |
|---|---|
| `getMetadata()` | اطلاعات شناسایی و نسخه |
| `getCapabilities()` | قابلیتهای قابلارائه |
| `validateEnvironment()` | بررسی ابزارهای لازم (با spawn و shell:false) |
| `validateProjectInput()` | اعتبارسنجی slug و ورودیها |
| `createScaffold()` | کپی قالب داخل پوشهٔ پروژه |
| `buildGenerationPrompt()` | ساخت پرومپت از Build Plan و ایده |
| `generate()` | تولید کد با OpenCode (نشست مستقل پروژه) |
| `validate()` | بررسی ساختاری و سینتکس |
| `test()` | تستهای پلتفرم |
| `preparePreview()` | آمادهسازی محیط پیشنمایش |
| `package()` | بستهبندی نهایی و محاسبهٔ SHA-256 |
| `getPublishTargets()` | مقصدهای انتشار (مثلاً GitHub) |
| `cleanup()` | پاکسازی فایلهای موقتی همان پروژه |

تمام متدها باید ساختار استاندارد برگردانند:

```js
{
  ok: true,
  status: 'PASS' | 'FAIL' | 'BLOCKED' | 'NOT_RUN' | 'RUNNING',
  message: 'توضیح کوتاه',
  details: [],
  artifacts: [],
  errors: []
}
```

(`result()` در `base-adapter.js` این ساختار را میسازد.)

## مراحل اضافهکردن Adapter

1. پوشهٔ `lib/adapters/<id>/` بساز و `manifest.json` و `adapter.js` در آن قرار بده.
2. کلاس Adapter را از `BaseAdapter` مشتق کن و تمام متدها را پیاده کن.
3. در `lib/core/orchestrator.js` در نقشهٔ `adapters`، شناسهٔ Adapter را به factory آن متصل کن.
4. نوع خروجی را در `config/project-types.json` با `adapter: "<id>"` و `enabled: true` ثبت کن.
5. قابلیتها را در `config/capabilities.json` با فیلد `targets` مشخص کن.
6. تست قرارداد را اجرا کن:

```bash
node -e "import('./lib/adapters/echo/adapter.js').then(async m=>{const {checkContract}=await import('./lib/adapters/base-adapter.js');console.log(checkContract(new m.EchoAdapter()))})"
```

## قوانین امنیتی

- Adapter هیچ فرمان دلخواری را از رابط دریافت نمیکند؛ تمام spawnها آرایهای و `shell:false`اند.
- تمام مسیرها با `safeJoin` به پوشهٔ همان پروژه محدود میشوند؛ مسیر مطلق، `..` و symlink رد میشوند.
- `.env`، متغیرهای محیطی، chat.json و لاگ داخلی هرگز وارد ZIP، چت یا پیشنمایش نمیشوند.
- عملیات مهم در `activity.json` ثبت میشوند و وضعیتها در `studio.project.json` و `jobs.json` پایداراند.

## نمونهٔ آزمایشی

`lib/adapters/echo/` یک Adapter حداقلی است که فقط قرارداد را اثبات میکند. عمداً در رجیستری انواع و رابط عمومی ثبت نشده و نباید بهعنوان قابلیت کاربری نمایش داده شود.

## مثال: افزودن subtype وردپرس

فرض کنید subtype «فیلد سفارشی نوشته» می‌خواهید:

1. `lib/adapters/wordpress/templates/post-meta-field/` با `plugin.php` (Plugin Header + ABSPATH)، `includes/meta.php` (متاباکس با nonce و capability)، `uninstall.php` و `readme.txt` بسازید.
2. در `lib/adapters/wordpress/subtypes.js`:

```js
'wordpress-post-meta': {
  id: 'wordpress-post-meta', typeId: 'wordpress-basic', family: 'wordpress',
  name: 'فیلد سفارشی نوشته', description: 'متاباکس با ذخیرهٔ امن.',
  template: 'post-meta-field', prompt: 'wordpress-post-meta.md',
  capabilities: ['admin-menu', 'security-nonce', 'uninstall-cleanup'],
  defaultCapabilities: ['security-nonce'],
  dependencies: [], buildStep: null,
  testHooks: ['header', 'abspath', 'uninstall', 'nonce', 'capability'],
  preview: { provider: 'wordpress-playground', landingPage: '/wp-admin/' },
  package: { format: 'zip' },
  securityRisks: ['nonce و capability در ذخیرهٔ meta'],
  acceptanceCriteria: ['متاباکس امن', 'uninstall پاکسازی'],
  keywords: ['فیلد نوشته', 'متاباکس', 'post meta'],
}
```

3. `prompts/wordpress-post-meta.md` را با قواعد این subtype بنویسید (common.md خودکار اضافه می‌شود).
4. id را در `config/project-types.json` زیر subtypeهای `wordpress-basic` ثبت کنید.
5. `node scripts/lint-templates.js && npm test` را اجرا کنید.

هستهٔ Studio هیچ تغییری لازم ندارد؛ فقط Adapter و رجیستری‌ها تغییر می‌کنند.

## مثال: Browser Extension Adapter

`lib/adapters/browser-extension/` دومین Adapter واقعی است و ثابت می‌کند هسته به پلتفرم وابسته نیست:

```
lib/adapters/browser-extension/
  adapter.js          # قرارداد ۱۳ متدی
  manifest.json       # metadata و capabilities
  subtypes.js         # ۹ subtype + تعریف مرورگرها + پیشنهاد
  prompts/            # common.md و یک prompt برای هر subtype
  templates/          # _shared/ و یک پوشه برای هر subtype
  validators/         # manifest، permission، remote code، API key، userscript
  tests/              # اجرای همهٔ بررسی‌ها
  preview/            # استراتژی شبیه‌ساز + دستور نصب
  packaging/          # ZIP جدا برای هر مرورگر یا فایل .user.js
```

### متدهای اختیاری فراتر از قرارداد

هسته فقط در صورت وجود این متدها را صدا می‌زند و هیچ‌کدام مخصوص مرورگر نیستند:

| متد | کار |
|---|---|
| `getSubtypes(typeId)` | subtypeهای قابل‌نمایش در Registry |
| `getSubtype(id)` | metadata یک subtype |
| `suggestSubtype(idea)` | پیشنهاد از متن فارسی |
| `validateSelection({subtype,browsers})` | بررسی سازگاری قبل از Build Plan |
| `describeBrowsers(browsers)` | تفاوت مرورگرها برای Build Plan |

### ثبت Adapter

تنها تغییر لازم در هسته، افزودن یک خط به نقشهٔ Adapterها در `lib/core/orchestrator.js` است:

```js
const adapters = {
  wordpress: () => new WordPressAdapter(),
  'browser-extension': () => new BrowserExtensionAdapter(),
};
```

سپس نوع خروجی را در `config/project-types.json` با `adapter: "browser-extension"` ثبت کنید. هیچ منطقی از پلتفرم داخل `lib/core/` نوشته نمی‌شود.

### نکات چندمرورگری

- تفاوت Chrome/Edge/Firefox در `subtypes.js` (`BROWSERS`) تعریف شده و Adapter هنگام scaffold، manifest هر مرورگر را می‌سازد.
- در `manifests/manifest.<browser>.json` نسخهٔ مخصوص هر مرورگر نگهداری می‌شود و بسته‌بندی از همان استفاده می‌کند.
- محدودیت‌های پلتفرم (مثل پنل کناری در Firefox) در `validateSelection` و Build Plan صریح اعلام می‌شوند.

## Adapterهای developer platform

Adapterهای `vscode-extension`، `obsidian-plugin` و `figma-plugin` دقیقاً همان الگوی Browser Adapter را دنبال می‌کنند:

- manifest مخصوص پلتفرم در `templates/base/` و تفاوت subtype در `templates/<subtype>/`؛ Adapter ابتدا base و سپس subtype را کپی می‌کند.
- فایل معرفی/تنظیمات پلتفرم (package.json VS Code، manifest Obsidian/Figma) توسط Adapter از metadata ساخته می‌شود.
- validatorها در `validators/index.js` و تست‌ها در `tests/index.js` هر Adapter مستقل‌اند.
- بسته‌بندی از helper عمومی `lib/adapters/shared/pack.js` استفاده می‌کند و خروجی چند-artifact را در `artifacts` برمی‌گرداند.
- پیش‌نمایش یک استراتژی صادقانه است: شبیه‌ساز داخلی یا BLOCKED با دلیل. Widget فیگما هرگز با Plugin معمولی مخلوط نمی‌شود.

برای افزودن subtype جدید، فقط فایل‌های همان Adapter و یک ردیف در `config/project-types.json` تغییر می‌کنند؛ `lib/core/` دست نمی‌خورد.

## اتصال AI به یک Adapter جدید

لایهٔ AI در `lib/ai` مشترک است. برای پلتفرم جدید:

1. یک binding در `lib/ai/bindings/<platform>.js` بسازید و آن را در `bindings/index.js` ثبت کنید.
2. در binding این‌ها را تعریف کنید:
   - `keyStore`: محل مجاز نگهداری کلید.
   - `files(ctx)`: فایل‌های ماژول AI که باید تزریق شوند.
   - `inject(ctx)`: اتصال ماژول به entry point (append/replace).
   - `manifestFiles` و `manifestPatch`: مجوز دامنهٔ provider و entry لازم.
   - `readmeFiles` و `readme`: متن حریم خصوصی افزونه.
   - `keyPatterns`: الگوهای اثبات ذخیره در لایهٔ درست.
   - `forbiddenLayers`: بررسی نبود کلید در لایه‌های ممنوع.
   - `hostCheck`: بررسی ثبت دامنهٔ provider در permission پلتفرم.
   - `permissions`: فهرست مجوزهای اضافه‌شده و دلیل.
3. در Adapter خود در `createScaffold` بعد از ساخت قالب این را صدا بزنید:

```js
import { isRecipe, applyToProject, validateProject } from '../../ai/registry.js';
const recipes = (capabilities || []).filter(isRecipe);
if (recipes.length) await applyToProject({ slug, platform: 'vscode', recipes, providerId: aiProvider });
```

4. در `test()` این را به گزارش اضافه کنید:

```js
out.checks.push(...validateProject({ slug, platform: 'vscode', recipes: (m?.capabilities || []).filter(isRecipe) }));
```

5. اگر پلتفرم جدید است، در `lib/ai/registry.js` تابع `platformForProject` را گسترش دهید.
6. capabilityهای recipe را در `config/capabilities.json` (با `group: "ai"`) و در `capabilities` نوع مربوطه اضافه کنید.
7. `npm test` را اجرا کنید؛ validatorهای مشترک timeout، خطاهای 401/429/5xx، حالت بدون کلید، نبود کلید hardcode، لایهٔ ممنوع، دامنهٔ provider و متن حریم خصوصی را بررسی می‌کنند.

## استفاده از Runner عمومی

Runner خانوادهٔ ابزارهای توسعه در `lib/adapters/dev-tooling/runner/` است و هر Adapter دیگری می‌تواند از الگوی آن استفاده کند:

```js
import { getCommands, run, stop } from '../dev-tooling/runner/index.js';
// در adapter:
getRunCommands(slug) { return getCommands(slug); }
run(args) { return run(args); }
stopRun(slug) { return stop(slug); }
```

فرمان‌ها فقط از metadata ثابت می‌آیند (`commands` در subtypes.js)، محیط فرزند از صفر ساخته می‌شود، و توقف از طریق Job Manager درخت پروسه را می‌کشد. مسیرهای `/api/projects/:slug/run*` عمومی‌اند و در صورت وجود متدهای `run`/`stopRun` روی هر Adapter کار می‌کنند.
