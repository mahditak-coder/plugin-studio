// اعتبارسنجی‌های مشترک AI برای هر پلتفرم؛ binding جزئیات همان پلتفرم را می‌دهد.
const TEXT = /\.(js|cjs|mjs|ts|php|html|css|json|txt|md)$/i;
const mk = (id, title, ok, detail, status = null) => ({
  id, title, status: status || (ok ? 'PASS' : 'FAIL'), detail: String(detail).slice(0, 2000), file: '', line: null,
});

export function validateAiProject(ctx, binding) {
  const files = ctx.files.filter((f) => TEXT.test(f)).map((rel) => ({ rel, src: ctx.read(rel) }));
  const all = files.map((f) => f.src).join('\n');
  const checks = [];

  const keyLike = files.filter((f) => /sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._-]{20,}/.test(f.src));
  checks.push(mk('ai-no-key', 'هیچ کلید واقعی در سورس نیست', keyLike.length === 0, keyLike.map((f) => f.rel).join(', ') || 'پاک'));

  const patterns = binding.keyPatterns?.(ctx) || [];
  const storeOk = patterns.length > 0 && patterns.every((re) => re.test(all));
  checks.push(mk('ai-key-store', 'کلید در لایهٔ درست ذخیره می‌شود', storeOk, storeOk ? binding.keyStore : `الگوی ذخیره یافت نشد (${binding.keyStore})`));

  const violations = binding.forbiddenLayers?.(ctx) || [];
  checks.push(mk('ai-key-forbidden', 'کلید در لایهٔ ممنوع نیست', violations.length === 0, violations.map((v) => `${v.rel}: ${v.reason}`).join('\n') || 'پاک'));

  const host = binding.hostCheck?.(ctx) || { ok: true, detail: 'لازم نیست' };
  checks.push(mk('ai-host', 'دامنهٔ provider در مجوز پلتفرم ثبت شده', host.ok, host.detail));

  checks.push(mk('ai-timeout', 'timeout مشخص است', /AbortController|TIMEOUT|timeout|setTimeout/i.test(all), 'timeout/AbortController'));

  const errOk = /401/.test(all) && /429/.test(all) && /(5\d\d|status\s*>=\s*500|>= 500)/.test(all);
  checks.push(mk('ai-errors', 'خطاهای 401/429/5xx مدیریت می‌شوند', errOk, errOk ? 'مدیریت خطا موجود' : 'مدیریت ناقص'));

  const noKey = /کلید API وارد نشده|کلید API تنظیم نشده|no_key|missing_key|کلید API را/i.test(all);
  checks.push(mk('ai-no-key-state', 'حالت بدون کلید بدون crash', noKey, noKey ? 'پیام بدون کلید' : 'پیام حالت بدون کلید یافت نشد'));

  const demoDefault = /(demo|mock)\s*[:=]\s*true/i.test(all);
  checks.push(mk('ai-demo', 'حالت نمایشی پیش‌فرض نیست', !demoDefault, demoDefault ? 'demo/mock پیش‌فرض دیده شد' : 'بدون demo پیش‌فرض'));

  const actionsOk = !ctx.recipeIds.includes('ai-actions') || /تأیید|confirm|showWarningMessage|Modal/i.test(all);
  checks.push(mk('ai-actions-confirm', 'ai-actions فقط با تأیید', actionsOk, actionsOk ? 'تأیید موجود' : 'تأیید یافت نشد'));

  const readmeRel = (binding.readmeFiles?.(ctx) || []).find((r) => ctx.has(r));
  const privacy = readmeRel ? /حریم خصوصی هوش مصنوعی/.test(ctx.read(readmeRel)) : false;
  checks.push(mk('ai-privacy', 'متن حریم خصوصی در README افزونه', privacy, privacy ? readmeRel : 'یافت نشد'));

  const fromSettings = /provider/i.test(all) && /model/i.test(all) && /(get_option|storage|secrets|settings|loadData|clientStorage|GM_getValue)/i.test(all);
  checks.push(mk('ai-settings', 'provider و model از تنظیمات خوانده می‌شوند', fromSettings, fromSettings ? 'تنظیمات‌محور' : 'مقدار ثابت'));

  return checks;
}
