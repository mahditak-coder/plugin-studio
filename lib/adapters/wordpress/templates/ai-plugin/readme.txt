=== {{NAME}} ===
Contributors: plugin-studio
Tags: ai, openai, summary
Requires at least: 6.0
Tested up to: 6.8
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later

خلاصه‌سازی نوشته‌ها با هوش مصنوعی برای {{NAME}}.

== Description ==

کلید API توسط مدیر سایت در Settings → {{NAME}} وارد می‌شود و در option ذخیره می‌گردد.
کلید هرگز در کد نیست و در رابط فقط ماسک‌شده نمایش داده می‌شود.
درخواست با wp_remote_post، timeout ۲۰ ثانیه و مدیریت خطا/rate limit انجام می‌شود.
هر درخواست AJAX با nonce و بررسی capability محافظت می‌شود.

== Installation ==

1. پوشهٔ {{SLUG}} را در wp-content/plugins آپلود کنید.
2. افزونه را فعال کنید.
3. کلید API را در Settings → {{NAME}} وارد کنید.

== Changelog ==

= 1.0.0 =
* نسخهٔ اولیه
