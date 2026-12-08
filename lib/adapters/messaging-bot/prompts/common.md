# قواعد ربات پیام‌رسان

- token فقط از env؛ هیچ token یا secret در سورس، README یا لاگ نباشد.
- .env.example بساز؛ .env هرگز در ZIP/Git نباشد.
- storage فایل‌محور JSON با مسیر امن (safeJoin).
- webhook و polling هم‌زمان فعال نشوند.
- rate limit ساده per-user، admin ids از env.
- پیام کاربر هرگز به shell نرود.
- پیام‌های فارسی کوتاه و طبیعی؛ خطای فنی فقط در log.
- بله و ایتا PARTIAL هستند؛ سازگاری کامل ادعا نکن.
