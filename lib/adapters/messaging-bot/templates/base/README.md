# {{NAME}}

ربات پیام‌رسان Node.js ساخته‌شده با Plugin Studio.

## نصب

```bash
npm install
cp .env.example .env
# توکن را در .env وارد کنید (هرگز commit نشود)
npm test
node src/index.js --dry-run
node src/index.js            # polling
```

`.env` هرگز در ZIP یا Git نیست؛ فقط `.env.example` ارائه می‌شود.

## گرفتن توکن

- **Telegram:** از `@BotFather` → `/newbot` → توکن را در `TELEGRAM_BOT_TOKEN` بگذارید.
- **Bale:** از توسعه‌دهندگان بله توکن بگیرید و در `BALE_BOT_TOKEN` بگذارید؛ `BALE_BASE_URL` را با مستندات فعلی بله تأیید کنید (PARTIAL).
- **Eitaa:** endpointها را از مستندات رسمی ایتا در `EITAA_BASE_URL`، `EITAA_SEND_PATH`، `EITAA_GETUPDATES_PATH` و `EITAA_WEBHOOK_PATH` وارد کنید (PARTIAL؛ بدون endpoint واقعی اجرا نمی‌شود).
- **Generic:** `GENERIC_WEBHOOK_URL` و در صورت نیاز `GENERIC_OUTGOING_TEMPLATE`.

## Polling یا Webhook

- `BOT_MODE=polling` برای Termux و VPS ساده.
- `BOT_MODE=webhook` نیازمند `WEBHOOK_URL` عمومی است. اگر ngrok/cloudflared نصب نیست، ابتدا آن را نصب کنید یا از polling استفاده کنید. هم‌زمان فعال‌کردن هر دو مجاز نیست.

## اجرا در Termux

```bash
termux-wake-lock
node src/index.js
```

## اجرا روی VPS

```bash
npm install --omit=dev
pm2 start src/index.js --name {{SLUG}}
# یا:
docker build -t {{SLUG}} . && docker run --env-file .env {{SLUG}}
```

## امنیت

- توکن فقط از env خوانده می‌شود و در لاگ چاپ نمی‌شود.
- پیام کاربر هرگز به shell نمی‌رود.
- storage فایل‌محور و path-safe است.
- rate limit ساده per-user فعال است.
- خطاهای فنی فقط در log محلی، پیام کاربر امن و کوتاه است.
- admin ids از `ADMIN_IDS` خوانده می‌شوند.

## اتصال هوش مصنوعی

کلید AI را در `PS_AI_API_KEY` بگذارید (یا از فایل تنظیمات امن). بدون کلید، قابلیت AI با پیام BLOCKED بالا می‌آید و ربات از کار نمی‌افتد.

## اتصال WordPress/WooCommerce

`WP_URL`، `WP_USER` و `WP_APP_PASSWORD` (Application Password) را در env بگذارید. فقط از REST API رسمی و HTTPS استفاده کنید.

## محدودیت بله و ایتا

- بله: سازگاری با Telegram API اعلام شده اما baseUrl و پرداخت باید با مستندات رسمی فعلی تأیید شود (PARTIAL).
- ایتا: endpointهای رسمی در این پروژه ثبت نشده‌اند؛ configurable و PARTIAL است. هیچ ادعای سازگاری کامل نداریم.

## فروش و تحویل

ZIP سورس را پس از تست به مشتری بدهید؛ مشتری باید `.env` خودش را بسازد. `.env` و دادهٔ مشتری هرگز در بسته نباشد.
