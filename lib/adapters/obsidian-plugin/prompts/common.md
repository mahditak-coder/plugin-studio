# قواعد Obsidian Plugin

- manifest.json با id برابر slug، name، version، minAppVersion و description.
- main.js به‌صورت CommonJS و سازگار با API رسمی obsidian.
- هیچ فایل vault بدون پیش‌نمایش و تأیید تغییر نکند؛ مسیر همیشه داخل vault و با normalizePath.
- مسیر مطلق یا شامل .. رد شود.
- secret در source نباشد؛ کلید در تنظیمات و ماسک نمایش داده شود.
- ارسال یادداشت به API خارجی فقط با اعلام و تأیید کاربر.
- styles.css فقط در صورت نیاز.
