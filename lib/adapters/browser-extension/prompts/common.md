# قواعد مشترک افزونهٔ مرورگر

- Manifest V3 با manifest_version، name، version، description و icons.
- فقط permission لازم را اعلام کن؛ هر permission باید در کد استفاده شود.
- host_permissions را به دامنهٔ واقعی محدود کن؛ `<all_urls>` فقط با توضیح صریح.
- هیچ eval، new Function، کد از راه دور یا CDN خارجی ننویس (CSP MV3).
- برای دسترسی به API از polyfill سبک استفاده کن تا chrome و browser هر دو کار کنند.
- متن‌های صفحهٔ میزبان را با textContent/textNode بنویس؛ innerHTML ناامن ممنوع.
- listenerها را در بالاترین سطح ثبت کن و در غیرفعال‌شدن پاک کن.
- storage را برای دادهٔ غیرحساس استفاده کن؛ کلید API فقط در storage و فقط در background خوانده شود.
- فایل‌های ارجاع‌شده در manifest باید واقعاً وجود داشته باشند.
