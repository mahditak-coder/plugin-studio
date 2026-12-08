# قواعد ابزار توسعه‌دهنده

- خروجی باید با Node.js قابل اجرا باشد؛ بدون eval، new Function، postinstall و دانلود کد در زمان اجرا.
- package.json با name/version/description/license/engines.node/scripts معتبر.
- تست با node:test داخلی، مگر subtype ابزار تست رسمی خودش را داشته باشد.
- secret در سورس نباشد؛ کلید AI فقط از env یا فایل تنظیمات ۶۰۰ خوانده شود.
- فرمان‌های Runner ثابت و از metadata بیایند، نه از UI.
- خروجی GitHub Action باید action.yml معتبر و dist قابل بازبینی داشته باشد.
