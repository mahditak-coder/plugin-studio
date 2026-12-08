// binding ربات پیام‌رسان: کلید AI فقط از env یا فایل تنظیمات امن.
const aiService = String.raw`// لایهٔ AI {{NAME}} — کلید فقط از env خوانده می‌شود و هرگز لاگ نمی‌شود.
const TIMEOUT_MS = 30000;
async function ask({ text } = {}) {
  const key = process.env.PS_AI_API_KEY || '';
  if (!key) return { ok: false, error: 'کلید AI تنظیم نشده است (BLOCKED).' };
  const endpoint = process.env.PS_AI_ENDPOINT || 'https://api.openai.com/v1/chat/completions';
  if (!/^https:\/\//.test(endpoint)) return { ok: false, error: 'آدرس سرویس AI نامعتبر است.' };
  const model = process.env.PS_AI_MODEL || 'gpt-4o-mini';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: String(text || '').slice(0, 12000) }] }),
    });
    if (res.status === 401 || res.status === 403) return { ok: false, error: 'کلید AI نامعتبر است.' };
    if (res.status === 429) return { ok: false, error: 'محدودیت درخواست AI (429).' };
    if (res.status >= 500) return { ok: false, error: 'خطای سرور AI (' + res.status + ').' };
    if (!res.ok) return { ok: false, error: 'HTTP ' + res.status };
    const data = await res.json();
    const out = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '';
    return out ? { ok: true, text: String(out).slice(0, 8000) } : { ok: false, error: 'پاسخ نامعتبر' };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'timeout' : String(e.message).slice(0, 200) };
  } finally { clearTimeout(timer); }
}
module.exports = { ask };
`;

export default {
  id: 'messaging-bot', platform: 'messaging-bot',
  keyStore: 'متغیر محیطی PS_AI_API_KEY یا فایل تنظیمات امن سرور (هرگز در سورس)',
  files() { return [{ rel: 'src/services/ai.js', content: aiService }]; },
  inject() { return []; },
  manifestFiles() { return []; },
  readmeFiles() { return ['README.md']; },
  readme(ctx) {
    return `## حریم خصوصی هوش مصنوعی\nکلید AI فقط از متغیر محیطی PS_AI_API_KEY خوانده می‌شود و در پیام، لاگ یا ZIP چاپ نمی‌گردد. متن کاربر فقط پس از درخواست خودش به ${ctx.provider.host} ارسال می‌شود. بدون کلید، قابلیت AI با پیام BLOCKED بالا می‌آید و ربات از کار نمی‌افتد.`;
  },
  keyPatterns() { return [/process\.env\.PS_AI_API_KEY/, /PS_AI_ENDPOINT/]; },
  forbiddenLayers(ctx) {
    const bad = [];
    for (const rel of ctx.files.filter((f) => /flows\/|handlers\//.test(f))) {
      const src = ctx.read(rel);
      if (/Bearer\s+[A-Za-z0-9._-]{12,}|sk-[A-Za-z0-9]{16,}/.test(src)) bad.push({ rel, src, reason: 'کلید در flow/handler' });
    }
    return bad;
  },
  hostCheck() { return { ok: true, detail: 'درخواست از سرور ربات انجام می‌شود؛ host permission لازم نیست.' }; },
  permissions() { return [{ name: 'PS_AI_API_KEY', reason: 'قابلیت AI اختیاری' }]; },
};
