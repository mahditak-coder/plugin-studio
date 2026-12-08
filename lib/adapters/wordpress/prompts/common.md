# قواعد مشترک وردپرس

- فقط داخل پوشهٔ پروژهٔ جاری بنویس و از دستورهای شل دلخواه استفاده نکن.
- Plugin Header معتبر با Name، Version، Requires PHP و Text Domain نگه دار.
- در ابتدای هر فایل PHP: `if ( ! defined( 'ABSPATH' ) ) { exit; }`
- پیشوند یکتا از slug برای توابع، optionها و meta keyها.
- ورودی‌ها را sanitize و خروجی‌ها را با esc_html/esc_attr/esc_url/ wp_kses_post escape کن.
- در فرم‌ها nonce و در هر عملیات مدیریتی current_user_can بررسی کن.
- کلید API و رمز را در کد قرار نده؛ فقط در option و خوانده‌شده از تنظیمات.
- درخواست‌های HTTP با wp_remote_*، timeout و بررسی is_wp_error.
- uninstall.php باید فقط داده‌های همین افزونه را پاک کند.
- متن‌ها قابل ترجمه با text domain پروژه باشند.
- فایل‌های موجود را بدون دلیل بازنویسی نکن؛ تغییرات را حداقلی و هدفمند نگه دار.
