# لایهٔ قابلیت AI چندپلتفرمی

AI داخل افزونهٔ تولیدشده یک **capability مشترک** است، نه یک subtype جداگانه. این لایه با موتور داخلی OpenCode که کد را تولید می‌کند اشتباه نشود.

```
lib/ai/
  registry.js          رجیستری و API عمومی لایه
  providers.json       تعریف ۶ provider
  recipes/index.js     ۱۰ recipe ترکیب‌پذیر
  bindings/            پیاده‌سازی هر پلتفرم (wordpress, browser-extension, userscript, vscode, obsidian, figma)
  snippets/            قطعه‌کدهای تزریق‌شده
  validators/          تست‌های امنیتی مشترک
  prompts/             بخش‌های مشترک پرومپت
  preview-key.js       کلید آزمایشی پیش‌نمایش (فقط محلی)
```

`lib/core` از AI بی‌خبر است. Adapterها از `lib/ai` استفاده می‌کنند و `lib/ai` هیچ وابستگی‌ای به Adapter خاصی ندارد.

## Providerها

| id | احراز هویت | streaming | vision | tool-calling | embeddings |
|---|---|---|---|---|---|
| openai-compatible | Authorization: Bearer | بله | بله | بله | بله |
| openrouter | Authorization: Bearer | بله | بله | بله | خیر |
| anthropic | x-api-key | بله | بله | بله | خیر |
| google-gemini | x-goog-api-key | بله | بله | بله | بله |
| ollama-local | بدون کلید | بله | خیر | خیر | بله |
| custom-endpoint | header دلخواه | خیر | خیر | خیر | خیر |

هیچ provider یا مدلی در کد افزونهٔ تولیدشده hardcode نیست؛ provider، endpoint و model از تنظیمات افزونه خوانده می‌شوند و مدیر نهایی می‌تواند تغییرشان دهد.

## Recipeها

`ai-summarize`, `ai-translate`, `ai-rewrite`, `ai-generate`, `ai-chat`, `ai-classify`, `ai-extract`, `ai-vision`, `ai-knowledge-base`, `ai-actions`

هر recipe دارای schema ورودی/خروجی ضمنی، prompt سیستم پیش‌فرض، حداکثر طول ورودی، پلتفرم‌های پشتیبان، دادهٔ ارسالی و UI حداقلی است. `ai-vision` فقط با provider دارای vision، و `ai-actions` فقط با تأیید کاربر اجرا می‌شود.

## Binding هر پلتفرم

| پلتفرم | محل کلید | محل فراخوانی | لایهٔ ممنوع |
|---|---|---|---|
| WordPress / WooCommerce | option یا ثابت wp-config | سرور با `wp_remote_post` | JS سمت کاربر |
| Browser Extension | `storage.local` | background | content script |
| Userscript | `GM_setValue` | userscript | — |
| VS Code | `SecretStorage` | extension host | webview |
| Obsidian | تنظیمات افزونه (ماسک) | `requestUrl` | — |
| Figma | `clientStorage` | main thread | UI thread |

## اصول امنیتی

- timeout پیش‌فرض ۳۰ ثانیه و قابل تنظیم.
- مدیریت 401/403/429/5xx و قطع شبکه با پیام فارسی.
- retry محدود (حداکثر ۲ بار) فقط برای 429/5xx در برخی bindingها.
- حالت بدون کلید: افزونه بالا می‌آید و پیام واضح می‌دهد؛ حالت نمایشی پیش‌فرض نیست.
- ارسال داده فقط پس از اقدام روشن کاربر؛ `ai-actions` فقط با تأیید.
- کلید در لاگ نوشته نمی‌شود و در UI ماسک است.
- متن حریم خصوصی در README افزونهٔ تولیدشده اضافه می‌شود.

## کلید آزمایشی پیش‌نمایش

از صفحهٔ تنظیمات استودیو می‌توانید کلید یک provider را فقط برای پیش‌نمایش وارد کنید:

- در `workspace/ai-preview.json` (gitignored) با دسترسی ۰۶۰۰ ذخیره می‌شود و هرگز داخل پروژه، scaffold یا ZIP نمی‌رود.
- در UI ماسک است و دکمهٔ حذف دارد.
- درخواست از بک‌اند استودیو پروکسی می‌شود.
- بدون کلید، پیش‌نمایش AI وضعیت **BLOCKED** می‌گیرد و هیچ پاسخ ساختگی تولید نمی‌شود.

## افزودن Recipe جدید

1. یک شیء به `recipes/index.js` اضافه کنید (id، name، requires، maxInput، systemPrompt، dataSent، ui، keywords).
2. در `validators/index.js` اگر بررسی خاصی لازم است اضافه کنید.
3. در `bindings/<platform>.js` در صورت نیاز UI یا قطعه‌کد مربوطه را اضافه کنید.
4. در `registry.js` بخش `DETECT` کلیدواژه‌های تشخیص را اضافه کنید.
5. id را در `config/capabilities.json` با `group: "ai"` ثبت و به `capabilities` نوع‌های مربوطه اضافه کنید.
6. `npm test` را اجرا کنید.

## افزودن Provider جدید

یک شیء به `providers.json` اضافه کنید: id، name، baseUrl، auth، streaming، vision، toolCalling، embeddings، defaultModels و host. سپس host را در bindingهای دارای permission (مرورگر/Figma) بررسی کنید.

## تست

`npm test` شامل تشخیص recipe، اعتبارسنجی AI برای هر ۶ پلتفرم، ساخت ZIP و بررسی نبود کلید آزمایشی در خروجی است. بخش‌های نیازمند مرورگر یا API واقعی در ماتریس پشتیبانی **PARTIAL/BLOCKED** ثبت شده‌اند.

## Binding ابزارهای توسعه

`lib/ai/bindings/dev-tooling.js` در این حالت:

- کلید را فقط از `PS_AI_API_KEY` یا `~/.config/<slug>/config.json` با permission ۶۰۰ می‌خواند و permission نامناسب را رد می‌کند.
- در GitHub Action، کلید از input/secrets گرفته و با `core.setSecret` ماسک می‌شود و در لاگ چاپ نمی‌گردد.
- گزینهٔ `--no-ai` در CLI وجود دارد.
- فایل تنظیمات واقعی (`config.json`) نباید در مخزن باشد؛ فقط `config.example.json` مجاز است.
