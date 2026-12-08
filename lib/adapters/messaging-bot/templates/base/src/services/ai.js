// پوشش AI اختیاری: بدون کلید، BLOCKED با پیام فارسی و بدون crash.
async function ask() { return { ok: false, error: 'کلید AI تنظیم نشده است (BLOCKED).' }; }
module.exports = { ask };
