# خانوادهٔ ربات پیام‌رسان

خروجی: پروژهٔ Node.js برای ربات‌های Telegram، Bale، Eitaa و Generic HTTP Webhook.

## Providerها

| provider | وضعیت | توضیح |
|---|---|---|
| Telegram | SUPPORTED | Bot API رسمی؛ polling/webhook، inline keyboard و فایل |
| Bale | PARTIAL | سازگار با API تلگرام در حد امکان؛ baseUrl و پرداخت باید با مستندات رسمی بله تأیید شود |
| Eitaa | PARTIAL | configurable؛ بدون endpoint رسمی دقیق در پروژه اجرا نمی‌شود |
| Generic HTTP Webhook | SUPPORTED | schema ورودی و mapping خروجی قابل تنظیم |

هیچ ادعای سازگاری کامل برای بله/ایتا نمی‌شود. پرداخت بله/ایتا در این نسخه پیاده نشده و BLOCKED است.

## subtypeها

`bot-basic-reply`, `bot-support-desk`, `bot-shop-order`, `bot-paid-membership`, `bot-channel-manager`, `bot-group-moderator`, `bot-form-quiz`, `bot-ai-assistant`, `bot-file-processor`, `bot-wordpress-bridge`

## گرفتن token

- Telegram: `@BotFather` → `/newbot` → `TELEGRAM_BOT_TOKEN`
- Bale: توکن از توسعه‌دهندگان بله → `BALE_BOT_TOKEN` (+ `BALE_BASE_URL`)
- Eitaa: `EITAA_BOT_TOKEN` + `EITAA_BASE_URL` + مسیرهای send/getUpdates/webhook
- Generic: `GENERIC_WEBHOOK_URL` (+ template خروجی)

توکن فقط در `.env` محلی یا env سرور است؛ `.env` هرگز در ZIP/Git نیست و در لاگ چاپ نمی‌شود.

## Polling یا Webhook

`BOT_MODE=polling` برای Termux/VPS ساده. `BOT_MODE=webhook` نیازمند `WEBHOOK_URL` عمومی است؛ اگر ngrok/cloudflared نصب نیست BLOCKED با راهنما. هر دو هم‌زمان ممنوع.

## اجرای محلی در Termux

```bash
npm install
cp .env.example .env   # token را وارد کنید
npm test
node src/index.js --dry-run
node src/index.js
termux-wake-lock
```

## اجرا روی VPS

```bash
npm install --omit=dev
pm2 start src/index.js --name bot
# یا Docker:
docker build -t bot . && docker run --env-file .env bot
```

## امنیت

token از env، storage فایل‌محور path-safe، rate limit per-user، admin ids از env، پیام کاربر هرگز به shell نمی‌رود، خطای فنی فقط در log. کلید AI از `PS_AI_API_KEY` و بدون آن قابلیت AI BLOCKED است (بدون crash).

## WordPress / WooCommerce

`WP_URL` (https)، `WP_USER` و `WP_APP_PASSWORD` را در env بگذارید؛ ارتباط از REST API رسمی با timeout و مدیریت 401/429/5xx انجام می‌شود.

## شبیه‌ساز

صفحهٔ پیش‌نمایش یک چت موبایلی است که event را به flow واقعی پروژه می‌فرستد و پاسخ، keyboard، session و لاگ provider را نشان می‌دهد. برچسب صریح: «شبیه‌سازی داخلی، معادل اجرای واقعی در پیام‌رسان نیست».

## فروش و تحویل

ZIP سورس را بعد از تست به مشتری بدهید؛ مشتری `.env` خودش را می‌سازد. `.env` و دادهٔ مشتری هرگز در بسته نباشد.
