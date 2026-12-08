// background: تنها جایی که کلید خوانده می‌شود؛ fetch با timeout و مدیریت 429.
if (typeof importScripts === 'function') {
  try { importScripts('polyfill.js'); } catch (e) { /* نادیده */ }
}
const ext = globalThis.extApi || (typeof browser !== 'undefined' ? browser : chrome);
const ENDPOINT = 'https://api.openai.com/v1/chat/completions';
const TIMEOUT_MS = 20000;
let lastRequest = 0;

ext.contextMenus?.create?.({ id: 'ps-summarize', title: 'خلاصه با Plugin Studio', contexts: ['selection'] });

ext.contextMenus?.onClicked?.addListener(async (info) => {
  if (info.menuItemId !== 'ps-summarize' || !info.selectionText) return;
  const r = await summarize(String(info.selectionText).slice(0, 8000));
  console.info('Plugin Studio:', r.ok ? r.summary : r.error);
});

ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== 'summarize') return false;
  summarize(String(msg.text || '').slice(0, 8000)).then(sendResponse);
  return true; // پاسخ asynchronous
});

async function summarize(text) {
  if (!text.trim()) return { ok: false, error: 'متن خالی است.' };
  if (Date.now() - lastRequest < 3000) return { ok: false, error: 'کمی صبر کنید (rate limit).' };
  const { apiKey, model } = await ext.storage.local.get({ apiKey: '', model: 'gpt-4o-mini' });
  if (!apiKey) return { ok: false, error: 'کلید API تنظیم نشده است. صفحهٔ تنظیمات را باز کنید.' };
  lastRequest = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify({ model, messages: [
        { role: 'system', content: 'خلاصهٔ کوتاه فارسی بنویس.' },
        { role: 'user', content: text },
      ] }),
    });
    if (res.status === 429) return { ok: false, error: 'محدودیت درخواست سرویس (429).' };
    if (!res.ok) return { ok: false, error: `خطای سرویس: HTTP ${res.status}` };
    const data = await res.json();
    const summary = data?.choices?.[0]?.message?.content;
    return typeof summary === 'string' && summary.trim() ? { ok: true, summary: summary.slice(0, 4000) } : { ok: false, error: 'پاسخی از مدل دریافت نشد.' };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'درخواست زمان‌بندی‌شده لغو شد.' : 'خطای شبکه: ' + e.message };
  } finally { clearTimeout(timer); }
}
