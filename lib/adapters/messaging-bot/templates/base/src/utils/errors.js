// پیام امن به کاربر؛ جزئیات فقط در log محلی.
function safeMessage(err) {
  const known = ['کلید', 'token', '429', '401', '403'];
  const text = String(err && err.message ? err.message : err);
  if (known.some((k) => text.includes(k))) return 'سرویس پیام‌رسان در دسترس نیست یا محدودیت دارد؛ کمی بعد تلاش کنید.';
  return 'خطایی رخ داد. اگر ادامه داشت به پشتیبانی اطلاع دهید.';
}
module.exports = { safeMessage };
