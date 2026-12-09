# ممیزی تجربهٔ کاربر و جریان گفتوگو — Plugin Studio

تاریخ ممیزی: ۱۴۰۵/۰۹/۱۹ (برابر ۲۰۲۶-۱۲-۰۹)
نوع مأموریت: ممیزی فقط. هیچ فایل کد، تنظیم، قالب، تست یا رابطی در این مأموریت تغییر داده نشد. تنها فایل ایجادشده همین گزارش است.

## خلاصه (حداکثر ۱۵ خط)

- حالت گفتوگومحور **اجرا شده است**، ولی کامل به تجربهٔ هدف نرسیده است: commit `ae0ce5a`، پوشهٔ `lib/conversation/` با ۹ فایل و ۱۱ endpoint تحت `/api/conversations` وجود دارد.
- سه دلیل اصلی سردرگمی کاربر، با عدد:
  1. در عریض ۹۰۰px و بالاتر، ناوبری پیشرفتهٔ ۱۰ مقصدی با CSS اجباری نمایان میشود (`public/css/shell.css:85-90`) در حالی که ناوبری سادم توسط همان قانون `display:none` میشود — یعنی پیشفرض سادم روی دسکتاپ عملاً شکسته است.
  2. کارت پیشنمایش داخل چت فقط یک `<div id="conv-preview">` خالی است و هیچ ماژول پیشنمایشی در آن بارگذاری نمیشود (`public/js/conversation.js:22`)؛ پیشنمایش در صفحهٔ جداگانهٔ `/page-preview` قرار دارد.
  3. جریان زندهٔ ساخت به چت نمیرسد: سرور رویداد `conversation-step` منتشر میکند (`lib/conversation/pipeline.js:24`) ولی هیچ شنوندهای در `public/js/conversation.js` یا `public/js/app.js` آن را نمیخواند.
- از ۱۳ توانایی بخش ۵: **۴ مورد «هست و کار میکند»، ۸ مورد «نیمهکاره» و ۱ مورد «نیست»** است.
- بزرگترین مانع: تمام تعاملها هنوز حول «پروژه + صفحهها» طراحی شدهاند، نه حول «گفتوگو + کارتها»؛ پیشنمایش و اصلاح در همان چت پیاده نشدهاند و ناوبری پیشرفته در دسکتاپ قابل مشاهده است.
- بررسینشده: نمایش واقعی در مرورگر گوشی، push و Release واقعی GitHub (توکن محیطی تنظیم نشده؛ فقط `gh` وارد شده است)، اجرای واقعی مدل (سهمیه تمام شده)، و رفتار لمسی ۳۶۰px.

---

## ۲. وضعیت فعلی مخزن

### ۲٫۱ خروجی واقعی

`git status --short` → خروجی خالی (working tree تمیز قبل از ایجاد همین گزارش).

`git log --oneline -20`:

```
ae0ce5a Feature: Add conversation-first mode with auto build and GitHub delivery
458e26d Baseline: Before conversation-first mode
c7186a2 Feature: Add final UX improvements and marketplace delivery pack
1b9a418 Baseline: Phase 8 before final UX and delivery
8e5689c Feature: Add messaging bot and Iranian social automation family
ec50311 Baseline: Phase 7 before messaging bot family
95e22e1 Feature: Add developer tooling family
2a233d4 Baseline: Phase 6 before developer platform adapters
0557157 Feature: Add cross-platform AI capability layer
97b4cfc Baseline: Phase 5 before AI capability layer
57c7b12 Feature: Add VS Code, Obsidian and Figma plugin families
87f7335 Baseline: Phase 4 before developer platform adapters
c0ea065 Feature: Add browser extension family
8f0b1e7 Baseline: Phase 3 before browser extension family
930fb6f Feature: Add WordPress and WooCommerce plugin family
228a4aa Baseline: Phase 2 adapter engine before WordPress family
30da33a Architecture: Add universal plugin adapter engine
e8803d8 Baseline: Phase 1 healthy state before adapter engine
d9194dd Visual polish: stronger brand hierarchy, single primary CTA, dev-tool status, mobile safe-area
989725a Redesign Plugin Studio UI: brand system, shell, mobile nav and connected pages
```

### ۲٫۲ وضعیت فاز Conversation-First

| بررسی | نتیجه | مدرک |
|---|---|---|
| وجود پوشه | بله | `lib/conversation/` شامل `clarifier.js`, `conductor.js`, `engine-bridge.js`, `intake.js`, `messages.js`, `pipeline.js`, `plan-summary.js`, `store.js`, `test-engine.js` |
| endpointها | بله، ۱۱ مورد | `lib/routes.js:358-382`: `/api/conversations` و مسیرهای `message`, `answer`, `suggestion`, `approve-plan`, `stop`, `resume`, `approve-final`, `next-version`, `real-test`, `github` |
| commit | `ae0ce5a` | خروجی git log |
| ارزیابی | **نیمهکاره** | پیادهسازی گسترده هست، ولی پیشنمایش داخل چت و استریم زندهٔ ساخت پیاده نشدهاند؛ بخش ۵ و ۶ را ببینید |

### ۲٫۳ نتیجهٔ واقعی `npm test`

```
نتیجه: 451 Pass / 0 Fail
نتیجه: 24 Pass / 0 Fail
نتیجه: 7 Pass / 0 Fail
```
جمع: **۴۸۲ Pass / 0 Fail**. این اعداد از اجرای واقعی در ممیزی گرفته شدهاند. توجه: تستها عمدتاً با موتور آزمایشی اجرا میشوند و موفقیت آنها به معنای کارکرد جریان واقعی نیست.

### ۲٫۴ اولین بازکردن استودیو

درخواست HTTP به `/` + اجرای jsdom و بارگذاری `app.js` با سرور واقعی:

```
active pages: page-conversation
simple nav visible: true
advanced nav visible: false
simple nav labels: گفتوگو|پروژهها|تنظیمات
header brand target: projects
conv hint: ایده یا تغییر موردنظرت را بنویس.
topbar text: P Plugin Studioاستودیوی ساخت، آزمایش و انتشار افزونه پروژهٔ فعالافزونه وردپرس نمونه ذخیره شده · ۰۵:۳۷ اجرای سریع
```

محل تعیین پیشفرض:
- `public/js/core.js:5` → `advanced` از `localStorage.ps_advanced` (پیشفرض خاموش).
- `public/js/core.js:6` → `page` برابر `conversation` وقتی حالت پیشرفته خاموش است.
- `public/js/core.js:52-53` → `setPage` هر مقصد غیر سادم را در حالت سادم به `conversation` تغییر میدهد.
- `public/index.html:56` → `page-conversation` با کلاس `active` و `page-projects` بدون `hidden` در HTML اولیه؛ تا اجرای JS هر دو در DOM فعالاند.

**یافتهٔ بحرانی:** `public/css/shell.css:85-90` در عریض ≥۹۰۰px میگوید `.sidebar{display:flex}` و `.bottom-nav{display:none}` — بدون چک کردن حالت سادم. بنابراین در دسکتاپ: نوار سهگانهٔ سادم پنهان و سایدبار ۱۰ مقصدی پیشرفته نمایان میشود. این با هدف «فقط سه مقصد در نگاه اول» مغایر است. در jsdom، عناصر sidebar در DOM پر شدهاند: `محیط کار پروژهها ساخت پیشنمایش تست خروجی ابزارها فایلها تنظیمات وضعیت سرویسها دربارهٔ استودیو موتور آماده است`.

---

## ۳. فهرست کامل آنچه کاربر در حالت پیشفرض میبیند

منبع: `public/index.html` و همهٔ ماژولهای `public/js`. ردیفها مربوط به حالت سادم (پیشرفته خاموش)اند. حکمها فقط پنج مقدار مجاز دارند.

| محل | عنصر | متن دقیق روی صفحه | کاری که واقعاً میکند | endpoint / تابع | نیاز کاربر غیرفنی | حکم |
|---|---|---|---|---|---|---|
| هدر `index.html:21-24` | لوگو + نام | `P Plugin Studio` + شعار `استودیوی ساخت، آزمایش و انتشار افزونه` | لینک با `data-nav="projects"`؛ در حالت سادم `setPage` آن را به گفتوگو برمیگرداند | `setPage` در `core.js:52` | بله (هویت) | در چت بماند |
| هدر `index.html:25` | پروژهٔ فعال | `پروژهٔ فعال` + نام پروژه | فقط نمایش； در موبایل ≤۴۲۰px پنهان (`shell.css:83`) | `app.js:19` | خیر | فقط در حالت پیشرفته |
| هدر `index.html:28` | وضعیت ذخیره | `ذخیره شده · HH:MM` | نمایش زمان بهروزرسانی پروژه | `health.js` / `app.js` | خیر | فقط در حالت پیشرفته |
| هدر `index.html:29` | اجرای سریع | `اجرای سریع` | `setPage('build')` سپس فوکوس روی `chat-input`؛ در حالت سادم بیاثر چون صفحهٔ build مسدود است | `app.js:47` | خیر | از دید حذف شود (تکراری با ارسال در چت) |
| هدر `index.html:30` | منوی عملیات پروژه | آیکون `more` (aria-label: عملیات پروژه) | باز کردنDrawer شامل تغییر نام/کپی/ZIP/حذف | `projects.projectMenu` (`app.js:48-50`) | بله (مدیریت پروژه) | به کارتی داخل چت تبدیل شود |
| هدر `index.html:20` | دکمهٔ منو | آیکون `menu` (aria-label: باز کردن منو) | باز/بسته کردن سایدبار؛ در موبایل `display:none` | `app.js:46` | خیر | فقط در حالت پیشرفته |
| sidebar `index.html:38-52` | ۹ مقصد پیشرفته | `پروژهها، ساخت، پیشنمایش، تست، خروجی، فایلها، تنظیمات، وضعیت سرویسها، دربارهٔ استودیو` | ناوبری کامل； در دسکتاپ حتی در حالت سادم دیده میشود | `core.js:19-30,65-68` | خیر | فقط در حالت پیشرفته |
| صفحهٔ گفتوگو `index.html:57` | عنوان | `گفتوگو` + `ایدهات را بگو، استودیو بقیه کارها را انجام میدهد.` | توضیح صفحه | — | بله | در چت بماند |
| صفحهٔ گفتوگو `index.html:57` | دکمهٔ توقف | `توقف` | `POST /api/conversations/:slug/stop` | `conversation.js:39,53` | بله | در چت بماند |
| صفحهٔ گفتوگو `index.html:57` | دکمهٔ ادامه | `ادامه از همینجا` | `POST /api/conversations/:slug/resume` | `conversation.js:40` | بله | در چت بماند |
| صفحهٔ گفتوگو `index.html:58` | محل پیامها | خالی تا بارگذاری | رندر ۱۰ نوع کارت | `conversation.js:34` | بله | در چت بماند |
| صفحهٔ گفتوگو `index.html:59` | ورودی | placeholder: `ایدهات را با زبان ساده بنویس…` | ارسال ایده/پیام | `POST /api/conversations` یا `/message` | بله | در چت بماند |
| صفحهٔ گفتوگو `index.html:59` | راهنما | `ایدهات را با زبان ساده بنویس.` و بهروزرسانیها مانند `نقشه را تأیید یا اصلاح کن.` | راهنمای تکخطی | `conversation.js:36` | بله | در چت بماند |
| صفحهٔ گفتوگو `index.html:59` | دکمهٔ ارسال | `ارسال` | ارسال متن | `conversation.js:initConversation` | بله | در چت بماند |
| کارت متن `conversation.js:8` | متن کاربر/استودیو | متن پیام | نمایش ساده | `CARD.text` | بله | در چت بماند |
| کارت سؤال `conversation.js:10` | چیپها + ورودی آزاد | `سؤالهای کوتاه`، گزینهها، `پاسخ خود را بنویسید` | `POST .../answer` | `CARD.questions` | بله | در چت بماند |
| کارت پیشنهاد `conversation.js:11` | دو دکمه | `پذیرفتن پیشنهاد` / `ادامه با درخواست من` | `POST .../suggestion` | `CARD.suggestions` | بله | در چت بماند |
| کارت نقشه `conversation.js:12-18` | عنوان و دکمهها | `نقشهای ساخت`، `چیزی که از تو لازم میشود`، `این نسخه انجام نمیدهد`، `جزئیات فنی`، `تأیید و شروع ساخت`، `اصلاح درخواست` | تأیید نقشه / فوکوس ورودی； دکمهٔ `جزئیات فنی` **هیچ handlerای ندارد** | `CARD.plan`, `bind():49-60` | بله | در چت بماند |
| کارت پیشرفت `conversation.js:19` | فهرست گامها | `در حال ساخت`، نام گامهای فارسی، وضعیت فارسی، `جزئیات فنی`، `توقف` | نمایش از `buildSteps` ذخیرهشده، **نه استریم زنده** | `CARD.progress` | بله | در چت بماند |
| کارت خطا `conversation.js:21` | سه دکمه | `تلاش دوباره`، `توضیح بده چه میخواهی عوض شود`، `مشاهدهٔ جزئیات` | دکمهٔ `retry` و `tech` **هیچ handlerای ندارند** | `CARD.error`, `bind():49-60` | بله | در چت بماند |
| کارت پیشنمایش `conversation.js:22` | ناحیهٔ خالی + ۳ دکمه | `پیشنمایش`، `تأیید نهایی`، `درخواست تغییر`، `گزارش بررسیها` | ناحیهٔ `conv-preview` خالی است； دکمهها کار میکنند ولی محتوایی بارگذاری نمیشود | `CARD.preview` | بله | در چت بماند |
| کارت نهایی `conversation.js:23` | فیلدها | `آمادهٔ تحویل`، ` gh-repo`، `خصوصی/عمومی`، `1.0.0`، `ذخیره در GitHub و آمادهسازی دانلود` | `POST .../github` | `CARD.final` | بله | در چت بماند |
| کارت تحویل `conversation.js:24` | دکمهها و برچسب | `محصول آمده است`، `آمادهٔ دانلود. هنوز روی محیط واقعی تست نشده.`، `دانلود محصول`، `بازکردن مخزن GitHub`، `ساخت نسخهٔ بعدی`، `روی محیط واقعی تست کردم` | دانلود `/api/zip/:slug`، open repo، next-version، real-test | `CARD.delivery` | بله | در چت بماند |
| ناوبری موبایل `index.html:164` | ۳ مقصد | `گفتوگو، پروژهها، تنظیمات` | `setPage` | `core.js:13-17,70-76` | بله | در چت بماند |
| صفحهٔ پروژهها `index.html:62-72` | عنوان + دکمهها | `پروژههای من`، `ساخت با راهنما`، جستوجو، فیلتر، آمار | ساخت پروژهٔ قدیمی و Wizard | `projects.js` | بله (فهرست) | پشت «جزئیات فنی» برود |
| صفحهٔ ساخت `index.html:75-100` | چت دوم | `ساخت افزونه` + `قابلیت افزونهای که میخواهی بسازی…` + `/chat-send` + activity | چت قدیمی موازی با چت جدید | `/api/chat/send`, `/api/chat/stop` | خیر | فقط در حالت پیشرفته |
| صفحهٔ فایلها `index.html:102-112` | درخت + ویرایشگر | `فایلهای پروژه`، `جست وجوی فایل`، `کپی کد` | خواندن فایل | `/api/projects/:slug/file` | خیر | فقط در حالت پیشرفته |
| صفحهٔ پیشنمایش `index.html:114-132` | نوار ابزار + iframe | `پیشنمایش زنده`، `تازهسازی`، `بازنشانی`، `تب جدا`، `mobile/tablet/desktop` |پیشنمایش واقعی در صفحهٔ جدا | `/api/preview/prepare`, ماژولهای preview/simulator/devsim/terminal/botsim | بله ولی در جای اشتباه | به کارتی داخل چت تبدیل شود |
| صفحهٔ تست `index.html:134-138` | امتیاز + ردیفها | `مرکز تست`، `PASS/FAIL/BLOCKED/NOT_RUN`، `اجرای تستها`، `ارسال خطاها برای اصلاح` | نمایش نتایج فنی | `/api/tests/run`, `/api/fix` | خیر | پشت «جزئیات فنی» برود |
| صفحهٔ خروجی `index.html:140-151` | ZIP / GitHub / بستهٔ عرضه | `بستهٔ ZIP`، `GitHub`، `بستهٔ عرضه`، `SHA256SUMS`، `ساخت بستهٔ عرضه` | خروجیها و انتشار دستی | `/api/zip`, `/api/release`, `/api/github/*` | بله ولی در جای اشتباه | به کارتی داخل چت تبدیل شود |
| صفحهٔ محصول `index.html:153` | پروفایل | `پروفایل محصول` | ویرایش عنوان/توضیح/تگ | `/api/projects/:slug/manifest` | بله | پشت «جزئیات فنی» برود |
| صفحهٔ تنظیمات `index.html:155` | تنظیمات | `تنظیمات`، وضعیت موتور، GitHub، کلید آزمایشی، `حالت پیشرفته` | تنظیمات و toggle پیشرفته | `/api/ai/preview-key`, localStorage | بله | در چت بماند |
| صفحهٔ وضعیت سرویسها `index.html:156` | سرویسها | `وضعیت سرویسها` | نمایش وضعیت فنی | `/api/health` | خیر | فقط در حالت پیشرفته |
| صفحهٔ درباره `index.html:157` | درباره | `دربارهٔ استودیو` | متن ثابت | — | خیر | فقط در حالت پیشرفته |
| پنل جزئیات `index.html:160` | detail panel | خالی تا رویداد |فعالیت قدیمی ساخت | `build.js` | خیر | فقط در حالت پیشرفته |
| Drawer/Modal/Toast `index.html:166-168` | لایههای شناور | محتوا بسته به وضعیت | منوها، تأیید، پیام موقت | `ui.js` | بله (برای تأیید) | در چت بماند |

### عددهای بخش بخش ۳

- مقصدهای ناوبری سادم: **۳** (`core.js:13-17`)
- مقصدهای ناوبری پیشرفته: **۱۰** (`core.js:19-30`)
- عناصر قابل لمس در صفحهٔ اول موبایل: **۱۰** (لوگو، اجرای سریع، منوی پروژه، توقف، ادامه، ورودی، ارسال، ۳ آیکون ناوبری پایین؛ دکمهٔ منو در موبایل پنهان است)
- تعداد کل دکمهها در حالت پیشفرض (DOM، شامل کارتهای بارگذاردهشده): **۶** در صفحهٔ گفتوگو طبق خروجی jsdom؛ در HTML خام صفحهٔ گفتوگو ۳ دکمهٔ ثابت وجود دارد.
- تعداد حکمها: در چت بماند **۱۱**، به کارتی داخل چت تبدیل شود **۳**، پشت جزئیات فنی **۳**، فقط در حالت پیشرفته **۶**، از دید حذف شود **۱**.

(ردیفهای تکراری کارتهای متن/پیام در شمارش حکم یک بار محسوب شدند.)

---

## ۴. پیمایش دقیقهٔ اول

| مسیر | مسیر فعلی: لمس / تصمیم / جابهجایی صفحه | مشکل واقعی | مسیر هدف | فاصله |
|---|---|---|---|---|
| ۱٫ بازکردن تا اولین ایده | ۲ لمس (روی ورودی، ارسال) / ۰ تصمیم / ۱ صفحه (`conversation`) | در دسکتاپ سایدبار ۱۰ گزینه توجه را به خود جلب میکند (`shell.css:85-90`)؛ هدر سه دکمهٔ اضافی دارد | همان | حذف نویز هدر و سایدبار |
| ۲٫ ایده تا شروع ساخت | ۲ تا ۱۲ لمس (سؤالها + تأیید نقشه) / ۱ تصمیم (تأیید نقشه) / ۱ صفحه | ایدهٔ شفاف مستقیم به نقشه میرود (خوب)؛ ایدهٔ مبهم تا ۳ نوبت سؤال میدهد (`clarifier.js:3-4`) | همان | کم است |
| ۳٫ ساخت تا پیشنمایش | ۰ لمس / ۰ تصمیم / ۱ صفحه | کاربر «زنده» نمیبیند: رویداد `conversation-step` منتشر میشود ولی شنوندهٔ frontend هیچ است (`pipeline.js:24`, `app.js:66-69`)؛ تنها وقتی پیام نهایی اضافه میشود کارت پیشرفت ظاهر میشود | همان چت + کارت زنده | **زیاد** |
| ۴٫ پیشنمایش تا اصلاح | ۳ لمس (تغییر، تایپ، ارسال) / ۰ تصمیم / ۱ صفحه | دکمهٔ `درخواست تغییر` فقط ورودی را فوکوس میکند (`conversation.js:52`)؛ پیشنمایش جدید در همان کارت بارگذاری نمیشود (`conv-preview` خالی) | همان چت + پیشنمایش جدید | **زیاد** |
| ۵٫ تأیید تا GitHub | ۴ لمس (تأیید نهایی، تکمیل ۳ فیلد، ذخیره) / ۱ تصمیم / ۱ صفحه | فقط در صورتی پیش میرود که GitHub تنظیم شده باشد؛ در این محیط `GITHUB_TOKEN` خالی است و وضعیت BLOCKED میماند | ۲ لمس (تأیید + ذخیره) | متوسط |
| ۶٫ تأیید تا دانلود | ۱ لمس (دانلود محصول) / ۰ تصمیم / ۱ صفحه | کارت دانلود فقط بعد از موفقیت GitHub ساخته میشود (`conductor.js:...` جایی که `step='delivered'` فقط وقتی `out.ok`)؛ فایل `/api/zip` همان ZIP است، نه بستهٔ عرضه | همان چت، حتی بدون GitHub | متوسط |

---

## ۵. توانایی فعلی چت

| # | توانایی | وضعیت | مدرک |
|---|---|---|---|
| ۱ | گفتوگوی آزاد رفتوبرگشتی | **نیمهکاره** | `conductor.js:119-136`: پیام کاربر ذخیره میشود (`push` خط ۱۲۳) ولی برای مراحل `intake`/`building` هیچ پیام استودیو اضافه نمیشود (خط ۱۳۵ فقط `return`). |
| ۲ | سؤال شفافسازی | **هست و کار میکند** | `clarifier.js:buildQuestions`، تست `scripts/conversation-test.js` → «ایدهٔ مبهم سؤال میسازد — ۲ سؤال» Pass. |
| ۳ | دادن پیشنهاد | **هست و کار میکند** | `clarifier.js:buildSuggestions` حداکثر ۲، `CARD.suggestions` در `conversation.js:11` و endpoint `suggestion`. |
| ۴ | نقشهٔ ساده + تأیید قبل از ساخت | **هست و کار میکند** | `conductor.js:makePlan/approvePlan`؛ تست «پیش از تأیید نقشه کدی ساخته نشده» Pass. |
| ۵ | نمایش زندهٔ کار مدل داخل چت | **نیمهکاره** | سرور `emit(slug,{kind:'conversation-step'})` در `pipeline.js:24` میفرستد؛ `app.js:66-69` فقط `build.onEvent` و رویداد `done` را هندل میکند؛ `conversation.js` هیچ `ps-event` شنونده ندارد. رویدادها در سرور دور ریخته میشوند مگر در `conversation.json`. |
| ۶ | پیشنمایش داخل چت | **نیست** | `conversation.js:22` → `<div id="conv-preview" class="preview-host"></div>` خالی؛ هیچ import از `preview.js`/`simulator.js`/`devsim.js`/`terminal.js`/`botsim.js` در `conversation.js` وجود ندارد. پیشنمایش در `page-preview` (`index.html:114`) است. |
| ۷ | اصلاح و ساخت دوباره در همان چت | **نیمهکاره** | `conductor.js:128-132` چرخه را اجرا میکند ولی `conversation.js:52` دکمه فقط فوکوس میدهد و پیشنمایش جدید رندر نمیشود. |
| ۸ | توقف و ادامه | **نیمهکاره** | endpointها و دکمهها وجود دارند (`conversation.js:39-40`)، وضعیت در `pipeline.stop/resume` ذخیره میشود، ولی دکمهها تا بارگذاری مجدد وضعیت را نشان نمیدهند. |
| ۹ | ماندگاری بعد از reload و restart | **هست و کار میکند** | `lib/conversation/store.js` با `writeJsonAtomic` در `conversation.json`؛ تست DOM/گفتوگو Pass. |
| ۱۰ | فهرست گفتوگوها و برگشت | **نیمهکاره** | فهرست همان فهرست پروژههاست (`projects.js`)؛ لمس پروژه `openConversation` را صدا میزند (`projects.js`), ولی عنوان «گفتوگوها» و تاریخچهٔ هر گفتوگو در لیست دیده نمیشود. |
| ۱۱ | ذخیره در GitHub از چت | **نیمهکاره** | `routes.js:378` + `github-delivery.js:publish` پیادهاند؛ تست با HTTP ساختگی Pass؛ توکن محیطی تنظیم نشده و.push واقعی انجام نشده. |
| ۱۲ | بهروزرسانی همان مخزن | **نیمهکاره** | `github-delivery.js:64` پارامتر `existingRepo` دارد و endpoint آن را از `c.github.ok` میدهد (`routes.js:...`)؛ فقط ساختاری بررسی شده، تست واقعی وجود ندارد. |
| ۱۳ | دانلود خروجی از چت | **نیمهکاره** | `conversation.js:56` → `/api/zip/:slug`؛ کارت دانلود فقط بعد از GitHub موفق ظاهر میشود. |

### ۵٫۱ رویدادهای OpenCode واقعی — بررسی واقعی

فرمان اجراشده (بدون هیچ توکنی در خروجی):

```
opencode run --session ses_audit0001 --format json "سلام، چه چیزهایی می‌توانی بسازی؟"
```

خروجی واقعی (دو خط، کوتاهشده):

```json
{"type":"step_start","timestamp":1796782260249,"sessionID":"ses_audit0001","part":{"id":"prt_...","type":"step-start"}}
{"type":"error","timestamp":1796782260305,"sessionID":"ses_audit0001","error":{"type":"provider.free-limit","message":"Free usage limit reached...","status":429,"retryAfterMs":78540000}}
```

زمان: حدود ۱ ثانیه تا خطای ۴۲۹. پاسخ متنی نیامد.

از روی `lib/opencode/adapter.js:90-115`:

| رویداد | Handle میشود؟ | آنچه به مرورگر میرسد |
|---|---|---|
| `type:'text'` / `part.type:'text'` | بله (خط ۱۰۴-۱۰۹) | `{kind:'text',text:...}` → در `build.js` نمایش داده میشود |
| `part.type:'tool-use'` / `type:'tool_use'` | بله (خط ۱۱۰-۱۱۱) | `{kind:'log',...}` به عنوان متن خام_json در پنل فعالیت |
| `type:'step_start'` | بله (خط ۱۱۲-۱۱۳) | `{kind:'status',text:'مرحلهای تازه آغاز شد'}` |
| `type:'error'` | بله (خط ۹۷-۱۰۱) | `{kind:'error',text:خطای واقعی}` |
| `type:'done'` | بله (خط ۷۸) | `{kind:'done'}` |
| نوشتن/ویرایش فایل | **خیر** | هیچ تشخیصی در کد هیچ؛ اگر CLI چنین رویدادی بفرستد در `handleLine` نادیده گرفته میشود |
| اجرای فرمان | **خیر** | همان |
| متن استدلال (thinking/reasoning) | **خیر** | همان |
| سایر انواع part | **خیر** | همان |

نتیجه: تنها متن، لاگ ابزار، شروع مرحله، خطا و پایان به مرورگر میرسند. آنچه کاربر فاز هدف میخواهد («چه فایلی می نویسد، چه چیزی را بررسی میکند») در جریان واقعی دیده نمیشود.

---

## ۶. خودکاربودن مسیر ساخت

| حلقه | وضعیت فعلی | مانع | مدرک |
|---|---|---|---|
| ساخت پروژه ← scaffold | خودکار بعد از تأیید نقشه | — | `conductor.js:approvePlan` → `pipeline.runPipeline` |
| scaffold ← تولید کد | خودکار ولی **واقعی وجود ندارد** | در مسیر واقعی `pipeline.js` خط ۶۶-۶۷ نتیجهٔ FAIL با پیام «موتور کد در دسترس نیست» میدهد؛ موتور آزمایشی فقط در تست تزریق میشود | `pipeline.js:66-68`, `engine-bridge.js:setTestEngine` |
| تولید ← اعتبارسنجی/تست | خودکار ولی نتیجهٔ `NOT_RUN` است | چون کد واقعی تولید نشده | `pipeline.js:69-70` |
| FAIL ← ارسال خطاها ← اصلاح | **دستی/نیمهکاره** | حلقهٔ ۳ دوره فقط وقتی `step==='needs_decision'` و `fixRounds<3` تکرار میشود (`conductor.js:110-115`)؛ در مسیر واقعی خطا مربوط به سهمیه است و اصلاح معنایی ندارد؛ ارسال خطاها به موتور در pipeline واقعی وجود ندارد | `conductor.js:110-115`, `pipeline.js` |
| اصلاح ← بستهبندی | خودکار | — | `pipeline.js:package` |
| بستهبندی ← پیشنمایش | خودکار ولی پیشنمایش فقط یک متن ثابت است | `pipeline.js:74-75` → `{ok:true,message:'پیشنمایش آماده است.'}`؛ ماژول واقعی پیشنمایش فراخوانی نمیشود | همان |
| پیشنمایش ← تأیید نهایی | **دستی** (دکمه) ولی طبقهدف تأیید مجاز است | — | `conversation.js:22` |
| تأیید ← GitHub | **دستی و وابسته** | بعد از تأیید، فیلدهای مخزن/نسخه خواسته میشود | `conversation.js:23` |

خلاصه: زنجیرهٔ «خودکار» در تستها با موتور آزمایشی Pass است، ولی در اجرای واقعی مرحلهٔ تولید کد متوقف میشود و بقیهٔ حلقهها نتایج ساختگی/غیرواقعی میگیرند.

---

## ۷. GitHub و خروجی

### ۷٫۱ توکن و اعتبار

- `GITHUB_TOKEN` در محیط استودیو: **تنظیم نشده** (`[ -n "$GITHUB_TOKEN" ]` → خیر). مقدار آن چاپ نشد.
- `gh auth status` (فقط خواندنی): وارد شده به حساب `mahditak-coder`، scopes `gist, read:org, repo, workflow`.
- `gh api user --jq .login` → `mahditak-coder`.
- نتیجه: حساب gh وارد شده، ولی کد انتشار از `process.env.GITHUB_TOKEN`استفاده میکند (`github-delivery.js:64`)، بنابراین از دید استودیو اتصال GitHub **تنظیم نشده** است.

### ۷٫۲ پیادهسازی از روی کد

| عملیات | پیاده شده؟ | وضعیت تست | مدرک |
|---|---|---|---|
| ساخت مخزن جدید | بله | فقط HTTP ساختگی | `github-delivery.js:73-78`, `/user/repos` |
| push سورس | بله | فقط `runGit` ساختگی | `github-delivery.js:90-92` |
| بهروزرسانی همان مخزن | بله (پارامتر `existingRepo`) | بررسی ساختاری، تست واقعی وجود ندارد | `github-delivery.js:64,73-79` |
| tag نسخه | بله | ساختگی | `github-delivery.js:95-97` |
| Release | بله | ساختگی | `github-delivery.js:100-102` |
| Release asset | بله | ساختگی | `github-delivery.js:104-109` |

در این ممیزی **هیچ مخزنی ساخته نشد و هیچ pushای انجام نشد**.

### ۷٫۳ فهرست دقیق فایلها

از `github-delivery.js:8-24` (`BAD_FILE`) و `projectFiles`:

**به مخزن میرود:** سورس محصول، تستها، README، راهنمای نصب، CHANGELOG، `.env.example`، `studio.project.json`، `build-plan.json`، `PROJECT-BRIEF.md` و سایر فایلهایی که با الگوی حذف مطابقت ندارند.

**کنار گذاشته میشود (الگوی واقعی):** `node_modules`، `.git`، `.env`، `chat.json`، `tests.json`، `jobs.json`، `activity.json`، `conversation.json`، تمام فایلهای `*.log`.

**اسکن secret:** `github-delivery.js:11` الگوی `sk-`, `AIza`, `ghp_`, `BEGIN PRIVATE KEY`, `Bearer <long>`؛ در `publish` خط ۶۹-۷۱ در صورت یافتن، push متوقف میشود. تست مربوط آن Pass است.

### ۷٫۴ مسیر دانلود و انواع فایل

- از چت: `window.location.href = /api/zip/<slug>` (`conversation.js:56`) → ZIP نصب با پوشهٔ ریشهٔ slug.
- از صفحهٔ خروجی: `/api/zip/:slug` (ZIP نصب)، `/api/release/:slug` (بستهٔ عرضه شامل ZIP نصب +mdها + SHA256SUMS)، `?meta=1`، `?artifact=...`.
- انواع واقعی دیدهشده در کد: `.zip`، `.tgz` (npm-library)، `.user.js` (userscript)، `.vsix` (VS Code وقتی vsce موجود).

**یافته:** بستهٔ عرضه (`/api/release`) در چت قابل دانلود وجود ندارد؛ چت فقط ZIP نصب میدهد.

---

## ۸. واژههای فنی جلوی چشم کاربر

شمارش از طریق `grep` روی منابعی که حالت سادم رندر میکنند. «مرئی» یعنی واقعاً در حالت سادم قابل دیدن است؛ بقیه در DOM هست ولی توسط `setPage`/CSS پنهان است.

| واژه | محل دقیق | تکرار در سورس | مرئی در سادم | معادل سادهٔ پیشنهادی |
|---|---|---|---|---|
| `Adapter` | none در رابط سادم | 0 | خیر | «ابزار ساخت» (نیازی به دیدن نیست) |
| `subtype` | none در رابط سادم | 0 | خیر | «نوع محصول» |
| `capability` | none در رابط سادم | 0 | خیر | «قابلیت» |
| `registry` | none | 0 | خیر | — |
| `manifest` | `core.js:121` (متغیر JS، متن هیچ) | 2 | خیر | — |
| `provider` | none در متن | 0 | خیر | «سرویس» |
| `scaffold` | `conversation.js:26` (کلید تبدیل به فارسی) | 1 | خیر (تبدیل میشود) | «ساخت فایلها» |
| `Build Plan` | none در متن سادم | 0 | خیر | «نقشهٔ ساخت» |
| `PASS` | `conversation.js:19,27,60` (فقط مقایسه، نمایش فارسی) | 3 | خیر | «انجام شد» |
| `FAIL` | `conversation.js:27` | 1 | خیر | «خطا» |
| `BLOCKED` | `conversation.js:27,60` | 2 | خیر | «بررسینشده» |
| `NOT_RUN` | `conversation.js:27,60` | 2 | خیر | «در انتظار» |
| `SHA-256` | `index.html:147` | 1 | خیر (صفحه پنهان) | «اثر انگشت فایل» |
| `ZIP` | `index.html:143,147` | 2 | خیر (صفحه پنهان) | «فایل نصب» |
| `WORKSPACE` | `index.html:63` | 1 | خیر مگر دسکتاپ با باگ سایدبار | حذف یا «محیط کار» |
| `BUILD` | `index.html:76` | 1 | خیر مگر دسکتاپ | حذف |
| `RELEASE` | `index.html:141` | 1 | خیر مگر دسکتاپ | حذف |
| `GitHub` | `conversation.js:23,24` | 2 | **بله** | نام برند؛ قابل پذیرش ولی میشود «ذخیره آنلاین»گفت |
| `Plugin Studio` | هدر و نقشه | — | **بله** | نام برند |
| `opencode/hy4-flash-free` | `sidebar-engine` پرشده توسط `health.js` | متن دسکتاپ | بله در دسکتاپ | «موتور ساخت» |

نتیجه: در موبایل حالت سادم تقریباً تمیز است (تست DOM ۷/۷ Pass)، ولی در دسکتاپ سایدبار پیشرفته و مدل موتور دیده میشوند.

---

## ۹. کد مرده و تکراری

### ۹٫۱ ماژولها و CSS

همهٔ ماژولهای JS توسط `app.js` ایمپورت میشوند و بهطور بالقوه بارگذاری میشوند (`app.js:2-14`)؛ `preview.js` و `simulator.js`, `devsim.js`, `terminal.js`, `botsim.js` را ایمپورت میکند. **ماژول کاملاً بلااستفادهٔ قابل اثباتی یافت نشد.** چهار فایل CSS هم در `index.html:12-15` لینک و توسط کلاسهای موجود در index/JSاستفاده میشوند. تعداد خطوط در جدول زیر است.

| فایل | خط | فایل | خط |
|---|---|---|---|
| `public/js/wizard.js` | 203 | `public/js/highlight.js` | 24 |
| `public/js/simulator.js` | 198 | `public/js/icons.js` | 58 |
| `public/js/preview.js` | 177 | `public/js/health.js` | 47 |
| `public/index.html` | 171 | `public/js/tests.js` | 79 |
| `public/js/projects.js` | 168 | `public/js/app.js` | 73 |
| `public/js/output.js` | 165 | `public/js/conversation.js` | 106 |
| `public/js/devsim.js` | 159 | `public/js/ui.js` | 100 |
| `public/css/components.css` | 142 | `public/js/terminal.js` | 100 |
| `public/js/build.js` | 135 | `public/css/pages.css` | 119 |
| `public/js/info.js` | 129 | `public/css/shell.css` | 97 |
| `public/js/core.js` | 123 | `public/css/tokens.css` | 95 |
| `public/js/botsim.js` | 59 | | |

جمع کل خطوط frontend: **۲۷۹۱**.

### ۹٫۲ endpointهای بدون صدا از رابط

با مقایسهٔ `grep '/api/' public/js` و لیست endpointها:

- `/api/adapters` — هیچ فراخوانی در frontend یافت نشد.
- `/api/project-types/:id` — فقط `/api/project-types` و `/suggest` صدا زده میشوند.
- `/api/projects/:slug/cancel` — frontend صدایی هیچ (تنها `/chat/stop` و conversation stop).
- `/api/projects/:slug/jobs` و `/jobs/:jobId` — frontend هیچ.
- `/api/projects/:slug/package` — frontend هیچ (output از `/release` و `/zip` استفاده میکند).
- `/api/projects/:slug/preview`, `/test`, `/validate` — frontend هیچ (فقط conversation pipeline از Adapter بهطور مستقیم میخواند).
- `/api/projects/:slug/run/commands` — frontend هیچ (فقط `/run` و `/run/stop`).

### ۹٫۳ رابطهای بدون endpoint

`/api/conversations/:slug/change` در تست `scripts/conversation-test.js` تلاش میشود ولی در `lib/routes.js` وجود هیچ (تست با catch آن را رد میکند). بقیهٔ رابطها endpoint دارند.

### ۹٫۴ کارهای دو جا پیادهشده

| کار | محل ۱ | محل ۲ |
|---|---|---|
| چت | `page-build` + `/api/chat/send` (`index.html:82`, `build.js`) | `page-conversation` + `/api/conversations/:slug/message` |
| ساخت پروژه | Wizard و `POST /api/projects/create` (`wizard.js`) | `conductor.start` → همان endpoint |
| GitHub | `page-output` + `/api/github/prepare`,`/push` (`output.js`) | کارت چت + `/api/conversations/:slug/github` |
| پیشنمایش | `preview.js` + ماژولهای چهارگانه در `page-preview` | کارت `conv-preview` خالی در چت |
| بستهبندی | `/api/projects/:slug/release` + `/api/release/:slug` در output | `conductor.github` → `buildZip` |

---

## ۱۰. بررسی موتور واقعی (سبک)

- وضعیت: موتور **در دسترس است** و فرمان اجرا شد، ولی **سهمیهٔ مدل تمام شده** (خطای ۴۲۹ با `retryAfterMs` حدود ۷۸٫۵۴۰٫۰۰۰ms ≈ ۲۱٫۸ ساعت).
- پیام ارسالشده: `سلام، چه چیزهایی می‌توانی بسازی؟` — هیچ پروژهای ساخته نشد و هیچ کدی تولید نشد.
- نتیجه: پاسخ متنی نیامد؛ دو رویداد `step_start` و `error` برگشت؛ مدت تقریبی ۱ ثانیه.
- شکل رسیدن به مرورگر: همان رویداد توسط `opencode-adapter.js` به `{kind:'status'}` و `{kind:'error'}` تبدیل میشود و در صفحهٔ **ساخت قدیمی** (`build.js`) نمایش داده میشود، نه در چت سادم (`conversation.js` شنوندرهایی وجود ندارد).
- بنابراین حتی وقتی موتور پاسخ بدهد، کاربر حالت سادم آن را بهصورت زنده نخواهد دید.

---

## ۱۱. نمایش در موبایل

**بررسینشده:** مرورگر واقعی اندروید و تست لمسی ۳۶۰px در این محیط وجود ندارد. تحلیل ایستا بر اساس CSS و DOM:

- در عرض ۳۶۰px (`shell.css:78-84`): `nav-toggle` پنهان، `topbar-project` پنهان، `save-state` پنهان. باقی میماند: لوگو، `اجرای سریع`، دکمهٔ منوی پروژه، عنوان/زیرعنوان گفتوگو، دو دکمهٔ `توقف/ادامه از همینجا`، محل پیامها، ورودی و دکمهٔ ارسال، و ۳ دکمهٔ ناوبری سادم پایین.
- رقابت برای attention: **لوگو + ۲ دکمهٔ هدر + ۲ دکمهٔ بالای چت + ۳ دکمهٔ ناوبری + ورودی/ارسال** = ۸ نقطهٔ لمسی قبل از خواندن اولین پیام.
- دکمهٔ اصلی همزمان: در حالت خالی فقط `ارسال` با کلاس `btn-primary` است (`conversation.js:37-38`)؛ در مراحل `awaiting_plan/preview/awaiting_final/delivered` دکمهٔ ارسال secondary میشود تا دکمهٔ کارت تنها اصلی بماند. طبق تست DOM: **یک دکمهٔ اصلی**.
- مشکل ایستای دسکتاپ: در ≥۹۰۰px سایدبار ۱۰ مقصدی ظاهر و ناوبری سادم پنهان میشود (`shell.css:85-90`) — با هدف «فقط سه مقصد» ناسازگار.
- safe-area در composer رعایت شده (`shell.css` / `pages.css`: `env(safe-area-inset-bottom)`)، ولی تست واقعی نشده.

---

## ۱۲. پیشنهاد (فقط روی کاغذ — پیاده نشود)

### ۱۲٫۱ وایرفریم متنی موبایل

```
┌──────────────────────────────┐
│ P  Plugin Studio      [⋯]   │   ← فقط لوگو و منوی گفتوگوها
├──────────────────────────────┤
│  گفتوگوها            [+]     │   ← فهرست، دکمهٔ «گفتوگوی جدید»
├──────────────────────────────┤
│  [پیام کاربر]                │
│  استودیو: برداشت من…         │
│  ┌ کارت سؤال ─────────────┐ │
│  │ کدام پیامرسان؟         │ │
│  │ [تلگرام][بله][دیگر]    │ │
│  └────────────────────────┘ │
│  ┌ نقشه ──────────────────┐ │
│  │ چیزی که ساخته میشود    │ │
│  │ قابلیتها…              │ │
│  │ [تأیید] [اصلاح]        │ │
│  └────────────────────────┘ │
│  ┌ ساخت زنده ─────────────┐ │
│  │ فایل: includes/...  ✓   │ │
│  │ بررسی: ۲۴ قبول          │ │
│  │ [توقف]                 │ │
│  └────────────────────────┘ │
│  ┌ پیشنمایش [تمامصفحه] ───┐ │
│  │ (iframe/شبیهساز)       │ │
│  │ [تأیید نهایی][تغییر]   │ │
│  └────────────────────────┘ │
│  ┌ تحویل ─────────────────┐ │
│  │ [دانلود][ذخیره در GitHub]│
│  └────────────────────────┘ │
├──────────────────────────────┤
│ [پیام…]              [ارسال]│   ← چسبیده به پایین + safe-area
├──────────────────────────────┤
│ گفتوگو | پروژهها | تنظیمات  │
└──────────────────────────────┘
```

پشت دکمهٔ `⋯`: فهرست گفتوگوها، تنظیمات، و «حالت پیشرفته».

### ۱۲٫۲ انواع پیام/کارت لازم

متن کاربر، متن استودیو، سؤال، پیشنهاد، نقشه، پیشرفت زنده (شامل نام فایل و نتیجهٔ بررسی)، خطا، بررسینشده، پیشنمایش (قابل تمامصفحه)، اصلاح، تأیید نهایی، ذخیرهٔ GitHub، تحویل/دانلود، یادآوری تست واقعی.

### ۱۲٫۳ تغییرات لازم به ترتیب اولویت

1. **بزرگ** — بارگذاری پیشنمایش واقعی داخل کارت چت. فایلها: `public/js/conversation.js`, `public/js/preview.js` (استفاده مجدد از `mountSimulator/mountDevSim/mountTerminal/mountBotSim`). ریسک: iframe و CSP در مرورگر اندروید.
2. **متوسط** — شنوندهٔ `ps-event` در `conversation.js` و تبدیل `conversation-step` به کارت زنده. فایلها: `public/js/conversation.js`, `lib/conversation/pipeline.js` (بدون تغییر منطق). ریسک: هدرزنی رویدادها در SSE.
3. **متوسط** — مخفی کردن سایدبار پیشرفته در حالت سادم و حذف دکمههای هدر (`اجرای سریع`, منوی پروژه, لوگوبهprojects). فایلها: `public/css/shell.css`, `public/js/core.js`, `public/js/app.js`, `public/index.html`. ریسک: کاربران پیشرفته نتوانند مسیر خود را گم کنند.
4. **متوسط** — فهرست گفتوگوها بهجای فهرست پروژهها در تب دوم. فایلها: `public/js/projects.js`, `public/js/conversation.js`, endpoint جدید `/api/conversations` (GET list). ریسک: مهاجرت پروژههای قدیمی.
5. **متوسط** — هندل کردن دکمههای `retry` و `tech` در `bind()` و فعالسازی «گزارش بررسیها». فایلها: `public/js/conversation.js`. ریسک: کم.
6. **بزرگ** — جریان GitHub بدون کلید محیطی: یا خواندن توکن gh CLI در بکاند یا تنظیم `GITHUB_TOKEN` از `.env` استودیو با راهنما. فایلها: `lib/github.js`, `lib/github-delivery.js`, `public/js/info.js`. ریسک: امنیت توکن.
7. **کوچک** — قراردادن دکمهٔ دانلود بستهٔ عرضه در کارت تحویل (`/api/release/:slug`). فایلها: `public/js/conversation.js`. ریسک: کم.
8. **کوچک** — اصلاح هدر `data-nav="projects"` به `conversation` در حالت سادم. فایل: `public/index.html`. ریسک: کم.

### ۱۲٫۴ چیزهایی که دستنخورده بمانند

- `lib/core/*` و تمام Adapterها: معماری کار میکند و تستها Passاند.
- تمام endpointهای موجود: حذف آنها پروژههای قبلی را میشکند.
- ماژولهای پیشنمایش موجود: دوبارهنویسی آنها اتلاف است؛ فقط باید در چت بارگذاری شوند.
- `conversation.json` و ماشین وضعیت: پایداری تست شده است.
- تستهای ۴۸۲گانه: هر تغییری باید آنها را حفظ کند.

### ۱۲٫۵ حداکثر ۵ سؤال لازم از کاربر

1. آیا هدف نهایی، حذف کامل صفحههای فنی از دید کاربر است یا فقط پنهان کردن آنها پشت «حالت پیشرفته»؟
2. در دسکتاپ، آیا سایدبار پیشرفته بهطور کامل حذف شود یا یک دکمهٔ «حالت پیشرفته» جایگزین آن گردد؟
3. پیشنمایش داخل چت باید iframe باشد یا تب جدا با دکمهٔ بازگشت به چت؟
4. منبع توکن GitHub: `.env` استودیو، gh CLI، یا واردکردن توسط کاربر در تنظیمات (با ذخیرهٔ امن)؟
5. آیا دانلود پیشفرض، ZIP نصب باشد یا بستهٔ عرضهٔ کامل؟

---

## سند مرجع

تمام یافتهها از سور فعلی خوانده شدند: `git status`, `git log`, `npm test`, `curl /`, `grep` روی `lib/routes.js` و `public/js`, و اجرای واقعی `opencode run`. هیچ ادعای مبتنی بر گزارش فازهای قبلی در این سند نیامده است. مواردی که قابل بررسی نبودند صریحاً «بررسینشده» علامت خوردهاند.
