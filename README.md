# Plugin Studio

استودیوی محلی و موبایلمحور ساخت افزونهٔ وردپرس داخل Termux. کاربر در مرورگر گوشی آدرس `http://127.0.0.1:3000` را باز میکند، به فارسی درخواست میدهد و فایل واقعی، پیشنمایش، تست و ZIP میگیرد.

> **هشدار امنیتی:** جدابودن پوشهٔ `sandbox` یک مرز امنیتی نیست. کدی که OpenCode مینویسد را باید دقیقاً مانند یک برنامهٔ ناشناس و بیاعتماد در نظر بگیرید. استودیو فقط روی لوپبک گوش میدهد، اما کد تولیدشده با همان کاربر Termux اجرا میشود.

## پیشنیازها

بررسیشده در محیط ساخت:

| ابزار | نسخهٔ مشاهدهشده |
|---|---|
| Termux | 0.118.3 (بومی، نه proot) |
| معماری | `aarch64`، هستهٔ Android |
| node | v26.14.0 |
| npm | 12.2.3 |
| git | 2.56.1 |
| gh | 2.106.1 |
| php | 8.5.13 |
| zip | 3.0 |
| opencode | v2.4.5 |

اگر PHP موجود نباشد، تست `php -l` وضعیت **BLOCKED** میگیرد (هرگز PASS نمیشود). نصب: `pkg update && pkg install php`.

## شروع سریع در سه قدم

1. استودیو را باز کن: `http://127.0.0.1:3000`.
2. در صفحهٔ گفتوگو بنویس: «چه چیزی میخواهی بسازی؟» (مثلاً: «یک ربات تلگرام بساز که سفارش بگیرد»).
3. به سؤالهای کوتاه جواب بده، نقشه را تأیید کن، پیشنمایش را ببین و تأیید نهایی را بزن. سپس فایل نصب و مخزن GitHub آماده است.

اگر به صفحههای فنی نیاز داشتی، در تنظیمات «حالت پیشرفته» را روشن کن. جزئیات در `docs/conversation-mode.md`.

## نصب و اجرا

```bash
cd ~/plugin-studio
npm install          # فقط وابستگی محلی express، نصب بستهٔ سیستمی لازم نیست
cp .env.example .env # اختیاری
npm start
```

سپس در مرورگر گوشی: **http://127.0.0.1:3000**

سرور فقط به `127.0.0.1` گوش میدهد (هرگز `0.0.0.0`). اگر پورت 3000 اشغال بود:

```bash
PORT=3001 npm start
# آدرس: http://127.0.0.1:3001
# .env و ALLOWED_ORIGINS را هم متناسب با پورت جدید بگذارید
```

توقف: `Ctrl+C`. اجرای مجدد: `npm start` — پروژهها باقی میمانند چون روی دیسک ذخیره شدهاند.

### termux-wake-lock و Phantom Process Killer

اندروید ممکن است فرایند Termux را هنگام تولید طولانی متوقف کند. قبل از کار طولانی:

```bash
termux-wake-lock
```

همچنین در **Developer options → Phantom process killer** اندروید ۱۲+ گزینهٔ مربوطه را غیرفعال کنید (یا Termux را در لیست استثناءها بگذارید). پس از اتمام: `termux-wake-unlock`.

## رابط کاربری نسخهٔ ۲

رابط یک محیط کاری تکصفحهای است، نه landing page:

| مسیر | فایل |
|---|---|
| پوسته و صفحات | `public/index.html` |
| Design tokens | `public/css/tokens.css` |
| کامپوننتها | `public/css/components.css` |
| هدر، سایدبار و ناوبری موبایل | `public/css/shell.css` |
| استایل صفحات | `public/css/pages.css` |
| منطق و اتصال API | `public/js/*.js` |
| مجموعهٔ آیکون SVGinternal | `public/js/icons.js` |

- دسکتاپ: سایدبار راست ۲۴۰px، هدر باریک، پنل جزئیات سمت چپ در صفحهٔ ساخت، قابلجمعکردن.
- موبایل: هدر فشرده، bottom navigation با ۵ مقصد (پروژهها، ساخت، پیشنمایش، تست، خروجی)، منوی «بیشتر» شامل فایلها، GitHub، تنظیمات، وضعیت سرویسها و درباره.
- RTL برای متن، LTR و monospace برای کد، مسیر، slug و لاگ. فونت Vazirmatn با fallback فارسی.
- تمام وضعیتها (اتصال موتور، تستها، فعالسازی Playground، GitHub) از endpointهای واقعی میآیند؛ نشان سبز ثابت یا عدد ساختگی وجود ندارد.
- در هر صفحه فقط یک CTA اصلی (.btn-primary) وجود دارد؛ درخشش (glow) تنها اطراف همان دکمه و نشان تولید فعال است. نشان برند در هدر، صفحهٔ خالی، ساخت و خروجی تکرار میشود.
- دکمههای پیادهنشده (واردکردن پروژه، افزودن فایل، ووکامرس) غیرفعالاند و علت در رابط نوشته شده است.

### برند

نام، شعار، تکستنویس و رنگ اصلی در `config/brand.json` قرار دارد. سرور آن را از `/api/brand` میخواند و رابط بدون تغییر کد، متغیرهای CSS و عنوان را بهروز میکند. لوگوی داخلی ترکیب P، براکت و جرقه است و از بیرون بارگذاری نمیشود.

### endpointهای جدید

| متد | مسیر | کار |
|---|---|---|
| GET | `/api/brand` | تنظیمات برند |
| GET | `/api/health` | وضعیت واقعی موتور (`ready`, `generating`, `disconnected`, `error`) |
| PATCH | `/api/projects/:slug` | تغییر نام پروژه |
| DELETE | `/api/projects/:slug` | حذف پروژه (پس از تأیید) |

تمام endpointهای قبلی (`/api/bootstrap`, `/api/chat/*`, `/api/preview/*`, `/api/tests/run`, `/api/fix`, `/api/zip/:slug`, `/api/github/*`, `/api/events`) بدون تغییر کار میکنند. پاسخ `/api/preview/prepare` اکنون `sha256` و `builtAt` واقعی هم دارد.

## فاز ۲ — موتور عمومی Adapter

هستهٔ جدید از نوع افزونه بیاطلاع است و فقط Adapter مناسب را انتخاب میکند.

```
lib/core/          orchestrator, project-manager, job-manager, state-machine, type/capability registries
lib/adapters/      base-adapter, wordpress/, echo/ (نمونهٔ آزمایشی، غیرفعال)
lib/opencode/      adapter.js  (شیم سازگاری در lib/opencode-adapter.js)
config/            project-types.json, capabilities.json
schemas/           studio-project.schema.json
docs/              adapter-development.md
workspace/projects/<slug>/  studio.project.json, build-plan.json, jobs.json, activity.json
```

- `studio.project.json` هر پروژه با `schemaVersion: 1` ساخته میشود. پروژههای قدیمی بهطور خودکار مهاجرت میشوند و `project.json` آنها دستنخورده باقی میماند.
- Type Registry فقط انواع دارای Adapter و `enabled: true` را در رابط نشان می‌دهد؛ WordPress، WooCommerce و افزونهٔ مرورگر فعال‌اند.
- ماشین وضعیت چرخهٔ `DRAFT → … → READY → PUBLISHED` و وضعیتهای جانبی `FAILED/BLOCKED/CANCELLED/NEEDS_APPROVAL` را اعمال میکند و انتقال نامعتبر را رد میکند.
- هر عملیات تغییردهنده یک Job ثبتشده در `jobs.json` است و همزمان فقط یک Job در هر پروژه مجاز است.
- Build Plan از رجیستریها و Adapter ساخته، ذخیره و پیش از تولید توسط کاربر تأیید میشود. Wizard ساخت از `/api/project-types` و `/api/capabilities` میخواند و چیزی را hardcode نمیکند.
- قرارداد ساخت Adapter جدید در `docs/adapter-development.md` مستند است. `lib/adapters/echo/` نمونهٔ حداقلی تست معماری است و در رابط فعال نیست.

### APIهای جدید (سازگار باendpointهای قبلی)

`GET /api/project-types`, `GET /api/project-types/:id`, `GET /api/project-types/suggest`, `GET /api/capabilities`, `GET /api/adapters`, `GET|PATCH /api/projects/:slug/manifest`, `POST /api/projects/:slug/plan`, `POST /api/projects/:slug/{generate,validate,test,preview,package,cancel}`, `GET /api/projects/:slug/jobs`, `GET /api/projects/:slug/jobs/:jobId`.

آخرین `npm test`: **510 Pass / 0 Fail** (451 core + 44 conversation + 15 DOM). شامل تستهای فاز ۱ تا ۷ (WordPress، WooCommerce، مرورگر، VS Code، Obsidian، Figma، ابزارهای توسعه، لایهٔ AI، مهاجرت، همزمانی، مسیر ناامن، پایداری بعد از restart، تمام endpointهای قدیمی)، تستهای معماری گفتوگومحور (گفتوگوی خالی، عدم ایجاد پروژه پیش از تأیید، استقلال گفتوگوها، فهرست/تغییر نام/حذف) و تست DOM تجربهٔ چت (سه محور، صفحهٔ خالی، Drawer، پیشنمایش درونمکالمهای). جزئیات در `docs/manual-chat-ui-test.md`.

فضای کاری تمیز: `npm run workspace:clean` یک پشتیبان قابل بازیابی در `workspace/backups/` میسازد و سپس پروژهها و گفتوگوهای فعال را پاک میکند.

## فاز ۳ — خانوادهٔ WordPress و WooCommerce

اکنون WordPress Adapter یک خانوادهٔ کامل است و subtypeها را از `lib/adapters/wordpress/subtypes.js` مدیریت می‌کند.

### subtypeهای فعال

| خانواده | subtype | قالب |
|---|---|---|
| WordPress | افزونهٔ ساده | `wordpress-basic` |
| WordPress | صفحهٔ تنظیمات | `wordpress-settings-plugin` |
| WordPress | ابزار مدیریت | `wordpress-admin-tool` |
| WordPress | اتصال API | `wordpress-api-integration` |
| WordPress | افزونهٔ هوش مصنوعی | `wordpress-ai-plugin` |
| WordPress | بلوک Gutenberg | `gutenberg-block-basic` |
| WooCommerce | افزونهٔ ساده | `woocommerce-basic` |
| WooCommerce | تخفیف خودکار | `woocommerce-discount` |
| WooCommerce | تغییر checkout | `woocommerce-checkout` |
| WooCommerce | فیلد محصول/سفارش | `woocommerce-product-fields` |
| WooCommerce | ابزار مدیریت سفارش | `woocommerce-order-tool` |
| WooCommerce | ایمیل یا اعلان سفارش | `woocommerce-email-notification` |

هر subtype دارای قالب، prompt، قابلیت‌های پیشنهادی، وابستگی‌ها، ریسک‌های امنیتی، معیارهای پذیرش، hookهای تست و استراتژی پیش‌نمایش/بسته‌بندی خودش است.

### چطور subtype انتخاب می‌شود

- در Wizard: ایده → خانواده (WordPress/WooCommerce) → subtype → قابلیت‌ها → Build Plan → تولید.
- پیشنهاد خودکار از `/api/project-types/suggest?idea=...` می‌آید و بر اساس keywordهای فارسی هر subtype امتیاز می‌دهد (مثلاً «تخفیف» و «ووکامرس» → `woocommerce-discount`، «بلاک/گوتنبرگ» → `gutenberg-block-basic`، «هوش مصنوعی/خلاصه» → `wordpress-ai-plugin`).
- پیشنهاد فقط پیشنهاد است؛ کاربر قبل از تولید آن را می‌بیند و می‌تواند تغییر دهد.
- Build Plan شامل subtype، دلیل پیشنهاد، وابستگی‌ها، روش تست/پیش‌نمایش، ریسک‌ها و معیارهای پذیرش است.

### محدودیت‌های Playground

- بارگیری اولیه به اینترنت نیاز دارد.
- برای subtypeهای WooCommerce، ووکامرس از مخزن رسمی وردپرس در Playground نصب می‌شود؛ اگر اینترنت یا دسترسی به wordpress.org نباشد، پیش‌نمایش با خطای واقعی متوقف می‌شود.
- Playground جایگزین تست روی هاست واقعی نیست. نصب و تست WooCommerce روی مرورگر در محیط ساخت بررسی نشد (BLOCKED).
- برای بلوک Gutenberg، assets آماده در scaffold هست و build اجباری نیست؛ اگر build سفارشی خواستید، در Build Plan ثبت می‌شود.

### نکات امنیتی AI Plugin

- کلید API فقط در option ذخیره می‌شود و در UI ماسک‌شده است؛ در کد hardcode نمی‌شود.
- درخواست با `wp_remote_post`، timeout، مدیریت خطای شبکه/HTTP و rate limit انجام می‌شود.
- هر درخواست AJAX با `check_ajax_referer` و `current_user_can` محافظت می‌شود.
- بدون کلید، خطای فارسی قابل‌فهم نمایش داده می‌شود؛ هیچ پاسخ ساختگی تولید نمی‌شود.
- پیش‌نمایش برای دیدن صفحهٔ تنظیمات نیازی به افشای کلید ندارد.

### تفاوت WordPress Plugin و WooCommerce Extension

- افزونهٔ وردپرس مستقل است و می‌تواند شورتکد، بلوک یا صفحهٔ مدیریت داشته باشد.
- Extension ووکامرس باید `class_exists( 'WooCommerce' )` را بررسی کند، در نبود آن admin notice بدهد و هوک‌ها را فقط بعد از دسترسی به WooCommerce ثبت کند.
- در ZIP هر دو یک پوشهٔ ریشه با slug دارند؛ نصب روی وردپرس از «افزونه‌ها → افزودن → بارگذاری» انجام می‌شود.

### ساخت ZIP و نصب روی وردپرس واقعی

1. در تب خروجی «ساخت ZIP» و سپس «دریافت ZIP» را بزنید (SHA-256 نمایش داده می‌شود).
2. در وردپرس: افزونه‌ها → افزودن → بارگذاری افزونه → ZIP را انتخاب و نصب کنید.
3. افزونه را فعال کنید. برای WooCommerce، ووکامرس باید از قبل نصب و فعال باشد.
4. دادهٔ داخلی استودیو (`studio.project.json`، `build-plan.json`، `jobs.json`، `activity.json`، چت و لاگ) در ZIP نیست.

### اضافه‌کردن subtype جدید

1. پوشهٔ قالب را در `lib/adapters/wordpress/templates/<id>/` بساز (Plugin Header، ABSPATH، uninstall، readme).
2. metadata را در `lib/adapters/wordpress/subtypes.js` اضافه کن (template، prompt، capabilities، testHooks، risks، acceptance، keywords).
3. prompt را در `prompts/<id>.md` بنویس.
4. id را در `config/project-types.json` در subtypeهای خانوادهٔ مربوط ثبت کن.
5. `node scripts/lint-templates.js` و `npm test` را اجرا کن.


## فاز ۴ — خانوادهٔ افزونهٔ مرورگر

دومین Adapter واقعی: `lib/adapters/browser-extension/` با همان قرارداد ۱۳ متدی و ساختار نتیجهٔ استاندارد. هیچ منطق مرورگری در `lib/core/` نوشته نشده است.

### subtypeهای فعال (۹ مورد)

| subtype | کار |
|---|---|
| `browser-popup-basic` | پنجرهٔ popup با storage |
| `browser-content-script` | تزریق اسکریپت و تغییر صفحهٔ هدف |
| `browser-background-worker` | service worker و رویدادها |
| `browser-context-menu` | منوی راست‌کلیک و ذخیرهٔ لینک |
| `browser-options-page` | صفحهٔ تنظیمات با storage.local/sync |
| `browser-side-panel` | پنل کناری Chrome/Edge |
| `browser-devtools-panel` | پنل DevTools |
| `browser-ai-assistant` | خلاصه‌سازی متن انتخاب‌شده با AI |
| `userscript-basic` | اسکریپت Tampermonkey/Violentmonkey |

مرورگر هدف یک گزینهٔ پروژه است، نه subtype: **chrome، edge، firefox** و می‌توان چند مورد را انتخاب کرد. هنگام بسته‌بندی برای هر مرورگر یک ZIP جدا با نام `<slug>-<browser>-1.0.0.zip` ساخته می‌شود؛ userscript خروجی تک‌فایل `.user.js` دارد.

### تفاوت Chrome، Edge و Firefox

| مورد | Chrome / Edge | Firefox |
|---|---|---|
| Manifest | V3 | V3 |
| Background | `service_worker` | `scripts` |
| شناسه | — | `browser_specific_settings.gecko.id` |
| نصب | `chrome://extensions` / `edge://extensions` → Developer mode → Load unpacked | `about:debugging#/runtime/this-firefox` → Load Temporary Add-on |

پنل کناری در Firefox پشتیبانی نمی‌شود؛ اگر فقط Firefox انتخاب شود Build Plan **BLOCKED** می‌شود و در حالت ترکیبی هشدار صریح نمایش داده می‌شود. کد از polyfill سبک (`src/polyfill.js`) استفاده می‌کند تا `chrome` و `browser` هر دو کار کنند.

### روش نصب دستی

- Chrome: `chrome://extensions` → Developer mode → **Load unpacked** → پوشهٔ افزونه.
- Edge: `edge://extensions` → Developer mode → **Load unpacked**.
- Firefox: `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → `manifest.json`.
- Userscript: در Tampermonkey/Violentmonkey فایل `.user.js` را نصب کنید.

### شبیه‌ساز و محدودیت‌ها

صفحهٔ پیش‌نمایش یک **شبیه‌ساز داخلی** است: popup/options در iframe با اندازهٔ واقعی، shim حافظه‌ای برای `chrome.storage/tabs/runtime/contextMenus` و لاگ واقعی فراخوانی APIها. در UI صریح نوشته شده: «شبیه‌سازی داخلی، معادل نصب واقعی در مرورگر نیست». پنل کناری، DevTools و userscript در شبیه‌ساز اجرا نمی‌شوند و وضعیت آن‌ها **BLOCKED** با ذکر علت است. موفقیت بصری ادعا نمی‌شود.

### امنیت کلید API در افزونهٔ مرورگر

- کلید فقط در صفحهٔ تنظیمات و در `storage.local` ذخیره می‌شود و در UI ماسک است.
- content script هرگز به کلید یا storage دسترسی ندارد؛ درخواست شبکه فقط از background با `fetch`، timeout، مدیریت ۴۲۹ و خطا انجام می‌شود.
- هشدار در README افزونه: storage مرورگر رمزنگاری نشده است.

### حداقل‌های امنیتی قالب‌ها

manifest معتبر MV3، آیکون‌های PNG تولیدشدهٔ محلی (۱۶/۴۸/۱۲۸)، permission حداقلی، بدون `eval`/کد از راه دور/CDN، CSP سازگار MV3، پاک‌سازی listenerها، و بررسی وجود WooCommerce برای افزونه‌های وردپرس.

### تغییر هستهٔ Studio

فقط **۳۳ خط** در `lib/core/orchestrator.js` تغییر کرد (۲۵ افزوده، ۸ حذف) و دلیل آن ثبت Adapter جدید و عبور داده‌های عمومی (برنامهٔ ساخت، مرورگرها، permissionها) بود؛ هیچ شرطی مخصوص مرورگر در هسته وجود ندارد. این تأیید می‌کند معماری فاز ۲ برای پلتفرم دوم کافی بوده است.


## فاز ۵ — خانوادهٔ پلتفرم‌های توسعه‌دهنده

سه Adapter مستقل و واقعی اضافه شد: **VS Code**، **Obsidian** و **Figma**. هر کدام قرارداد کامل ۱۳ متدی `BaseAdapter` را پیاده می‌کند و رجیستری نوع/قابلیت، scaffold، prompt، validator، test، preview و package مخصوص خودش را دارد.

| خانواده | subtypeها |
|---|---|
| VS Code (`vscode-extension`) | command، sidebar، webview، language tools، snippets، theme، AI assistant، workspace tool |
| Obsidian (`obsidian-plugin`) | command، editor tool، sidebar view، note processor، daily note tool، knowledge tool، AI assistant |
| Figma (`figma-plugin`) | selection tool، layer manager، content generator، design token tool، export tool، widget، AI assistant |

مجموع: **۲۲ subtype جدید** و ۶ خانوادهٔ فعال در کل (WordPress، WooCommerce، Browser، VS Code، Obsidian، Figma). ماتریس کامل در `docs/platform-support-matrix.md` است.

### زبان و build

- JavaScript یا TypeScript در Wizard قابل انتخاب است و در `studio.project.json` ذخیره می‌شود.
- خروجی اجرایی آماده (JS) در scaffold هست تا افزونه بدون build قابل بارگذاری باشد؛ فایل TypeScript، `tsconfig.json` و build script هم اضافه می‌شوند.
- در این محیط `tsc`، `esbuild` و `vsce` نصب نیستند؛ بررسی نوع و VSIX رسمی با وضعیت **BLOCKED** ثبت می‌شود (دستور نصب در گزارش تست می‌آید).
- Widget فیگما ساختار جدا دارد (`widgetApi`، `containsWidget`، build JSX) و بدون build قابل بسته‌بندی نیست؛ package آن **BLOCKED** است.

### نصب محلی

- **VS Code:** `vsce package` سپس Extensions → Install from VSIX، یا `F5` برای Development Host. (ZIP داخلی استودیو هم ساخته می‌شود.)
- **Obsidian:** پوشهٔ `<slug>` را در `<vault>/.obsidian/plugins/` بگذارید و در Community plugins فعال کنید؛ فایل‌های `main.js`، `manifest.json` و در صورت نیاز `styles.css`.
- **Figma:** Figma Desktop → Plugins → Development → **Import plugin from manifest…** → `manifest.json`.

### پیش‌نمایش و محدودیت‌ها

شبیه‌سازهای داخلی برای VS Code (webview/commands/sidebar/snippets/theme)، Obsidian (یادداشت/ویرایشگر/نمای جانبی/تنظیمات با vault مجازی حافظه‌ای) و Figma (UI در iframe با مدل انتخاب ساده و لاگ پیام) وجود دارند. آن‌ها صریحاً برچسب «شبیه‌سازی داخلی» دارند. Language Tools، Workspace Tool، Widget و پنل‌های DevTools/Side Panel وضعیت **BLOCKED** با دلیل ثبت می‌کنند. هیچ موفقیت بصری ادعا نمی‌شود.

### امنیت

- VS Code: کلید فقط در `SecretStorage`؛ تأیید قبل از ارسال محتوا به API؛ ارسال خودکار workspace ممنوع؛ نوشتن فایل با تأیید.
- Obsidian: vault فقط با API رسمی و مسیر `normalizePath` داخل vault؛ تغییر فایل با Modal پیش‌نمایش/تأیید؛ کلید ماسک‌شده در تنظیمات.
- Figma: پیام‌های UI/main با whitelist نوع و طول؛ `networkAccess` فقط دامنهٔ API لازم؛ کلید در `clientStorage`؛ timeout و مدیریت ۴۲۹.

### Publish Targetها

VS Marketplace، Open VSX، Obsidian Community Plugins و Figma Community تعریف شده‌اند (وضعیت `NOT_CONFIGURED`). انتشار خودکار بدون تأیید وجود ندارد.

### تغییرات هسته

فقط **۱۵ خط** در `lib/core/orchestrator.js` تغییر کرد (۱۴ افزوده، ۱ حذف): ثبت سه Adapter در نقشه و اولویت‌دادن به نام صریح پلتفرم در پیشنهاد subtype. هیچ منطق VS Code/Obsidian/Figma در هسته نیست.

### ساخت package

`GET /api/zip/:slug?meta=1` متادیتای همهٔ artifactها (نام، اندازه، SHA-256) را می‌دهد و `GET /api/zip/:slug` فایل را. نام‌ها: `<slug>-vscode-1.0.0.zip`، `<slug>-obsidian-1.0.0.zip`، `<slug>-figma-1.0.0.zip`. فایل‌های داخلی استودیو، `node_modules`، `.env`، چت و لاگ حذف می‌شوند و SHA-256 با زمان‌های ثابت فایل، بین buildها پایدار است.

### اضافه‌کردن subtype جدید

1. metadata در `subtypes.js` همان Adapter (template، prompt، capabilities، testHooks، preview، package، risks، acceptance، keywords).
2. پوشهٔ قالب در `templates/<subtype>/`.
3. prompt در `prompts/<subtype>.md`.
4. id در `config/project-types.json` زیر subtypeهای خانواده ثبت شود.
5. `npm test` را اجرا کنید. جزئیات بیشتر در `docs/adapter-development.md`.


## فاز ۶ — لایهٔ قابلیت AI چندپلتفرمی

هوش مصنوعی داخل افزونهٔ تولیدشده حالا یک capability مشترک روی هر ۶ خانواده است، نه subtype جداگانه. جزئیات کامل در `docs/ai-capability-layer.md`.

- **۶ provider:** openai-compatible، openrouter، anthropic، google-gemini، ollama-local، custom-endpoint.
- **۱۰ recipe:** summarize، translate، rewrite، generate، chat، classify، extract، vision، knowledge-base، actions.
- provider، endpoint و model در کد افزونه hardcode نمی‌شوند و از تنظیمات افزونه خوانده می‌شوند.
- محل کلید بر اساس پلتفرم: option/ثابت wp-config (وردپرس)، `storage.local` فقط در background (مرورگر)، `SecretStorage` (VS Code)، تنظیمات ماسک‌شده (Obsidian)، `clientStorage` (Figma)، `GM_setValue` (userscript).
- کلید در content script، webview، UI thread فیگما یا JS سمت کاربر وردپرس ممنوع است و تست مشترک این را بررسی می‌کند.
- تشخیص دو مرحله‌ای است: اول پلتفرم/subtype، سپس recipeها از متن. مثال «ابزار مدیریت سفارش ووکامرس که سفارش‌های مشکوک را علامت بزند» → `woocommerce-order-tool` + `ai-classify`.
- `ai-actions` فقط با تأیید کاربر اجرا می‌شود. حالت بدون کلید باعث crash نمی‌شود و حالت نمایشی پیش‌فرض وجود ندارد.

### کلید آزمایشی پیش‌نمایش

در تنظیمات استودیو می‌توانید کلید یک provider را فقط برای پیش‌نمایش وارد کنید. این کلید در `workspace/ai-preview.json` (gitignored، دسترسی ۰۶۰۰) ذخیره می‌شود، در UI ماسک است، دکمهٔ حذف دارد و هرگز داخل پروژه، scaffold یا ZIP نمی‌رود. بدون کلید، پیش‌نمایش AI وضعیت **BLOCKED** می‌گیرد و پاسخ ساختگی نمی‌دهد.

> **هشدار هزینه و حریم خصوصی:** هر فراخوانی AI ممکن است هزینه داشته باشد (تخمین: هر خلاصه‌سازی حدود یک درخواست با ۱ تا ۳ هزار توکن). متن انتخابی فقط پس از اقدام شما به provider ارسال می‌شود؛ کلید در لاگ نوشته نمی‌شود.

### ابزارهای build

`typescript@5.4.5`، `esbuild`، `@vscode/vsce` و `web-ext` به‌صورت devDependency محلی نصب شدند. `typescript` آخرین نسخه روی android-arm64 باینری native ندارد؛ نسخهٔ ۵.۴.۵ (JS خالص) استفاده شد. حجم `node_modules` حدود ۲۰۰ مگابایت است.

نتیجهٔ تست‌های قبلاً BLOCKED پس از نصب:

- VSIX رسمی با `vsce`: **ساخته شد** (نه BLOCKED).
- build Widget فیگما با `esbuild`: **PASS**.
- build Obsidian با `esbuild`: **PASS**.
- `web-ext lint` برای Firefox: **PASS با ۰ خطا**.
- `tsc --noEmit` برای پروژه‌های VS Code: **BLOCKED**، چون `node_modules` و `@types/vscode` داخل پروژه نصب نشده‌اند (نصب ابزار در استودیو کافی نیست). دستور: `npm install` در پوشهٔ پروژه.


## فاز ۷ — خانوادهٔ ابزارهای توسعه

یک Adapter جدید برای ابزارهای Node.js که برخلاف خانواده‌های قبلی، خروجی‌اش در همین محیط Termux **واقعاً اجرا می‌شود**. جزئیات در `docs/dev-tooling-family.md`.

- **۱۰ subtype:** GitHub Action (JS و Composite)، Workflow Template، gh CLI Extension، Node CLI، ESLint Plugin، Prettier Plugin، Vite Plugin، npm Library و Automation Script.
- **Runner محلی:** فقط فرمان‌های ثابت از metadata، `spawn` با `shell:false`، محیط از صفر (بدون `.env` استودیو)، timeout ۶۰ ثانیه، سقف خروجی، استریم SSE، توقف درخت پروسه و یک اجرا در هر پروژه.
- برای اکشن، محیط Actions (INPUT_*، GITHUB_OUTPUT/ENV/SUMMARY/WORKSPACE) شبیه‌سازی و خروجی‌ها خوانده می‌شوند؛ این معادل اجرای واقعی روی GitHub نیست.
- پنل ترمینال LTR با فونت mono، تأیید فرمان/cwd/متغیرها و نمایش artifactها.
- **هشدار:** کد روی همین دستگاه اجرا می‌شود؛ جداسازی پوشه sandbox امنیتی نیست.

### رفع BLOCKED ابزاری

- `@types/vscode` و `@types/node` در scaffold هستند و Adapter پیش از typecheck، در نبود `node_modules`، `npm install --no-audit --no-fund` را با `spawn` و `shell:false` داخل پروژه اجرا می‌کند.
- نتیجهٔ واقعی روی یک پروژهٔ VS Code: نصب ۴ بسته در ۶ ثانیه و **`tsc --noEmit` → PASS بدون خطا**.
- این مکانیزم عمومی در `lib/adapters/shared/install.js` است و برای بقیهٔ خانواده‌ها هم قابل استفاده است.
- در اجرای کامل `npm test` برای سرعت، نصب پروژه‌ها با `PS_SKIP_PROJECT_INSTALL=1` غیرفعال و جداگانه تست شد؛ وضعیت آن در صورت نبود وابستگی **BLOCKED** با دلیل است.


## فاز ۸ — خانوادهٔ ربات پیام‌رسان

Adapter جدید برای ربات‌های Node.js: Telegram، Bale، Eitaa و Generic HTTP Webhook. جزئیات در `docs/messaging-bot-family.md`.

- **۱۰ subtype:** پاسخ‌گوی ساده، پشتیبانی، فروشگاه، عضویت ویژه، مدیر کانال، مدیر گروه، فرم/آزمون، دستیار AI، پردازش فایل و پل وردپرس/ووکامرس.
- **۴ provider:** Telegram (SUPPORTED)، Bale (PARTIAL)، Eitaa (PARTIAL و configurable)، Generic HTTP Webhook (SUPPORTED).
- توکن فقط از env/.env محلی؛ `.env` هرگز در ZIP نیست. webhook و polling هم‌زمان فعال نمی‌شوند.
- شبیه‌ساز چت داخلی event را به flow واقعی پروژه می‌فرستد و پاسخ، دکمه‌ها، session و لاگ provider را نشان می‌دهد.
- Runner محلی برای `npm test`، `--dry-run`، شبیه‌سازی fixture و polling واقعی (با token) دارد.
- AI binding به `src/services/ai.js`: کلید فقط از env، بدون کلید BLOCKED و بدون crash.
- پرداخت بله/ایتا پیاده نشده و BLOCKED اعلام می‌شود؛ هیچ موفقیت ساختگی نداریم.


## اتصال واقعی به OpenCode

روش رسمی از `--help` نسخهٔ 2.4.5 استخراج شد (حدس زده نشده):

- `opencode run [flags] [<message...>]` با `--session`, `--model`, `--format json`
- `opencode serve` برای API v2 و `opencode api` برای درخواست به سرویس درحالاجرا
- `opencode --server <url>` و `--standalone` برای اتصال/جداسازی سرویس

استودیو از **روش CLI** استفاده میکند: `child_process.spawn('opencode', [...], { shell: false })`. متن کاربر بهعنوان یک آرگومان جدا ارسال میشود و هرگز وارد رشتهٔ فرمان شل نمیشود. `cwd` برابر پوشهٔ همان پروژه است و شناسهٔ نشست (`ses_...`) در `project.json` ذخیره میشود تا «ادامهٔ گفتوگو» همان افزونه را اصلاح کند. همزمان فقط یک عملیات تولید مجاز است (در غیر این صورت خطای واقعی نشان داده میشود). دکمهٔ توقف، timeout قابلتنظیم و نمایش وضعیت اتصال و مدل فعال وجود دارد.

**نکتهٔ مهم دربارهٔ وضعیت فعلی محیط:** هنگام ساخت پروژه، یک درخواست کوچک واقعی اجرا شد و موتور دقیقاً پیام زیر را داد:

```
Free usage limit reached. Connect a provider or subscribe to OpenCode Go
status 429 · retryAfterMs ≈ 37523000
```

یعنی CLI قابلدسترس و نشست ساخته شد، اما سهمیهٔ مدلهای رایگان تمام شده است (حدود ۱۰ ساعت). استودیو هیچ پاسخ ساختگی تولید نمیکند؛ دقیقاً همین خطا در چت و وضعیت سرویسها نمایش داده میشود. پس از اتصال یک ارائهدهنده یا بازگشت سهمیه، چت بدون تغییر کد کار میکند.

### تنظیم کلید API بدون افشا

کلیدها را در کد، UI یا `.env` پروژه نگذارید. از روش رسمی OpenCode استفاده کنید:

```bash
opencode auth login
```

یا متغیر محیطی مربوط به ارائهدهنده را در محیط Termux تنظیم کنید (مثلاً `ANTHROPIC_API_KEY=...` در `.env` home، نه در پوشهٔ پروژه). فایل `.env` استودیو در `.gitignore` است و فقط تنظیمات غیرحساسی مانند پورت و مدل را شامل میشود. `.env.example` الگوی کامل است.

## ساخت اولین افزونه

1. تب **پروژهها**، نام فارسی بدهید و slug انگلیسی امن (مثلاً `my-first-plugin`).
2. قالب `templates/wordpress-basic` کپی میشود و توکنها با slug جایگزین میشوند.
3. تب **گفتوگو** بنویسید:
   `یک افزونهٔ وردپرس بساز که با شورتکد [plugin_studio_hello] متن سلام از استودیوی من را نمایش بدهد.`
4. تب **فایلها**، **پیشنمایش**، **تست** و سپس **خروجی و GitHub**.

قالب شامل Plugin Header معتبر، جلوگیری از اجرای مستقیم (`ABSPATH`)، پیشوند و کلاس یکتا، `uninstall.php`، `readme.txt` استاندارد و پوشهٔ `includes/` است. در جاهای لازم `sanitize_text_field`، `esc_html`، `wp_verify_nonce` و `current_user_can('manage_options')` بهکار رفته است. slug و مسیرها اعتبارسنجی میشوند و خروجی از پوشهٔ پروژه بیرون نمیرود.

## پیشنمایش WordPress Playground

از **کلاینت رسمی** `startPlaygroundWeb` آدرس `https://playground.wordpress.net/client/index.js` استفاده میشود (نه صرفاً iframe عمومی). جریان:

1. از سورس فعلی، ZIP موقت ساخته میشود.
2. Blueprint با مرحلهٔ `installPlugin` و منبع `literal` (محتوای ZIP) همراه با `options.activate: true` اجرا میشود.
3. مرحلهٔ `runPHP` یک صفحهٔ نمونه با شورتکد موجود در سورس میسازد و آن را صفحهٔ اصلی میکند.
4. پیامهای `postMessage` فقط زمانی پذیرفته میشوند که `event.origin === https://playground.wordpress.net` و `event.source === iframe.contentWindow` باشد؛ هیچ دسترسیمستقیمی به DOM iframe cross-origin فرض نمیشود.
5. دکمههای **بهروزرسانی پیشنمایش** و **بازنشانی محیط آزمایشی** و گزینهٔ **بازکردن در تب جدا** (برای مواردی که مرورگر اندروید iframe را مسدود میکند) وجود دارد.

**محدودیتها:** بارگیری اولیه به اینترنت نیاز دارد. Playground جایگزین تست روی هاست واقعی نیست؛ فقط یک محیط آزمایشی موقتی در مرورگر است.

## تستها

دکمهٔ تست وضعیت صریح میدهد:

| بررسی | وضعیتها |
|---|---|
| Plugin Header | PASS / FAIL |
| ساختار پایه | PASS / FAIL |
| `php -l` | PASS / FAIL / **BLOCKED** (با راهنمای `pkg install php`) |
| ساخت ZIP و محتویات | PASS / FAIL |
| نصب و فعالسازی در Playground | PASS / FAIL / **NOT_RUN** |

گزارش شامل نام فایل، شمارهٔ خط و متن خطای واقعی است. دکمهٔ **ارسال خطاها برای اصلاح** گزارش را قبل از ارسال نشان میدهد و به همان نشست OpenCode میفرستد. حداکثر **۳ تلاش**؛ بعد از آن متوقف میشود.

## خروجی و GitHub

- ZIP بدون GitHub کار میکند و شامل پوشهٔ ریشهٔ `slug/` است.
- `node_modules`، `.env`، `chat.json`، `tests.json`، `project.json` و لاگها در ZIP نیستند.
- GitHub اختیاری: ابتدا `gh auth status` چک میشود، نام مخزن و نوع آن (پیشفرض `private`) و فهرست فایلها نمایش داده میشود و فقط پس از تأیید فرمان زیر اجرا میشود:

```bash
gh repo create <slug> --private --source=. --push
```

فقط پوشهٔ همان افزونه ارسال میشود، نه استودیو. force push وجود ندارد.

## محل ذخیره و پشتیبانگیری

```
workspace/projects/<slug>/plugin.php
workspace/projects/<slug>/includes/
workspace/projects/<slug>/uninstall.php
workspace/projects/<slug>/readme.txt
workspace/projects/<slug>/project.json   # متادیتا و sessionId
workspace/projects/<slug>/chat.json      # تاریخچه
workspace/projects/<slug>/tests.json     # آخرین گزارش
```

نوشتن JSON بهصورت اتمیک (temp + rename) است. برای پشتیبانگیری:

```bash
tar -czf ~/plugin-studio-backup.tgz -C ~/plugin-studio workspace/projects
```

هیچ دیتابیس وجود ندارد. بستن و بازکردن استودیو تمام وضعیت را حفظ میکند.

## امنیت

- فقط `127.0.0.1`؛ CORS `*` ممنوع، Host و Origin محدود به لوپبک.
- محافظت CSRF با کوکی `HttpOnly; SameSite=Strict` و هدر `X-CSRF-Token`.
- کلیدها فقط در `process.env`؛ `.env` در `.gitignore`.
- path traversal، مسیر مطلق و symlink مسدوداند.
- هیچ فرمان shell دلخواری از UI پذیرفته نمیشود؛ تمام spawnها آرایهای و `shell:false`اند.
- خروجیهای لاگ و Markdown بهصورت متن escapeشده رندر میشوند.

## عیبیابی

```bash
npm test               # تست یکپارچه: سرور موقت، برند، سلامت، ساخت/خواندن/تست/ZIP/GitHub/تغییر نام/حذف
npm run check          # بررسی سینتکس ماژولها
npm run smoke          # آزمون دود واقعی (سرور باید درحال اجرا باشد)
opencode --version
opencode models
```

آخرین اجرای `npm test`: **436 Pass / 0 Fail**.

**BLOCKED در محیط ساخت:** اجرای مرورگر واقعی، گرفتن screenshot و اندازهگیری دقیق عرض ۳۶۰/۳۹۰/۷۶۸/۱۰۲۴/۱۴۴۰ پیکسل در این محیط Termux میسر نبود. رابط از طریق HTTP و تمام endpointها تست شد، اما بازطراحی بصری در مرورگر گوشی باید توسط کاربر تأیید شود؛ هیچ نتیجهٔ ساختگیای مبنی بر موفقیت بصری ثبت نشده است.

اگر چت خطای `Free usage limit reached` داد، همانطور که در بالا توضیح داده شد، مشکل از اتصال استودیو نیست بلکه سهمیهٔ ارائهدهنده است.
