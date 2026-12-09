// طبقهبندی نیت پیام آزاد کاربر. فقط تصمیم میدهد «آیا این پیام دستور ساخت/تغییر است؟»
// هیچ نیتی بهتنهایی ساخت را آغاز نمیکند؛ تنها approvePlan / مسیر تغییر مجاز هستند.
const CHANGE = /بگذار|اضافه|حذف|تغییر|عوض|اصلاح|کم\s*کن|زیاد\s*کن|رنگ|عنوان|متن|دکمه|جدول|فرم|پیام|بزرگ|کوچک|پایین|بالا|چپ|راست|جابجا|دعوت|فعال\s*کن|غیرفعال|ویرایش|تصحیح|درست\s*کن|بهروز|بساز|ساختن/;
const QUESTION = /چطور|چگونه|چرا|چیست|چه\s*طور|آیا|کمک|توضیح|معنی|منظور|راهنما|میشود|میتوانم|سوال|پرسش|\؟/;
const STOP = /توقف|متوقف|لغو|دیگر\s*نه|دست\s*بکش/;
const GITHUB = /گیت\s*هاب|github|مخزن|ریپازیتور|پوش|push/i;
const OUTPUT = /دانلود|دریافت|zip|فایل\s*نهایی/iu;

export function classifyIntent(text) {
  const t = String(text || '').trim();
  if (!t) return 'empty';
  if (STOP.test(t) && !QUESTION.test(t)) return 'stop';
  // دستور تغییر بر اشارهٔ اتفاقی به «خروجی/مخزن» اولویت دارد.
  if (CHANGE.test(t) && !QUESTION.test(t)) return 'change';
  if (GITHUB.test(t) && !QUESTION.test(t)) return 'github';
  if (OUTPUT.test(t) && !QUESTION.test(t)) return 'output';
  if (QUESTION.test(t)) return 'advisory';
  return 'advisory';
}

export function isChangeIntent(text) {
  return classifyIntent(text) === 'change';
}
