// قطعه‌کد AI برای افزونهٔ مرورگر: کلید فقط در background و storage.
export const browserBackground = String.raw`// لایهٔ AI {{NAME}} — کلید فقط در background خوانده می‌شود.
const ext = globalThis.extApi || (typeof browser !== 'undefined' ? browser : chrome);
const PS_AI_DEFAULTS = { psProvider: 'openai-compatible', psEndpoint: 'https://api.openai.com/v1/chat/completions', psModel: 'gpt-4o-mini', psApiKey: '', psTimeout: 30000 };

async function psAiSettings() {
  return Object.assign({}, PS_AI_DEFAULTS, await ext.storage.local.get(PS_AI_DEFAULTS));
}

async function psAiRequest(text, system) {
  const s = await psAiSettings();
  if (!s.psApiKey) return { ok: false, error: 'کلید API وارد نشده است. در تنظیمات افزونه وارد کنید.' };
  const last = await ext.storage.local.get({ psLastRequest: 0 });
  if (Date.now() - last.psLastRequest < 3000) return { ok: false, error: 'کمی صبر کنید (rate limit).' };
  await ext.storage.local.set({ psLastRequest: Date.now() });
  const input = String(text || '').slice(0, 12000);
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Number(s.psTimeout) || 30000);
    try {
      const res = await fetch(s.psEndpoint, {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.psApiKey },
        body: JSON.stringify({ model: s.psModel, messages: [...(system ? [{ role: 'system', content: String(system) }] : []), { role: 'user', content: input }] }),
      });
      if (res.status === 401 || res.status === 403) return { ok: false, error: 'کلید API نامعتبر است.' };
      if ((res.status === 429 || res.status >= 500) && attempt < 2) { await new Promise((r) => setTimeout(r, 500 * (attempt + 1))); continue; }
      if (!res.ok) return { ok: false, error: 'HTTP ' + res.status };
      const data = await res.json();
      const out = data?.choices?.[0]?.message?.content;
      return typeof out === 'string' && out.trim() ? { ok: true, text: out.slice(0, 8000) } : { ok: false, error: 'پاسخ نامعتبر' };
    } catch (e) {
      return { ok: false, error: e.name === 'AbortError' ? 'timeout' : String(e.message).slice(0, 200) };
    } finally { clearTimeout(timer); }
  }
  return { ok: false, error: 'تلاش‌ها ناموفق بود.' };
}

ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== 'ps-ai-request' || typeof msg.text !== 'string') return false;
  psAiRequest(msg.text).then(sendResponse);
  return true;
});

ext.contextMenus?.create?.({ id: 'ps-ai-menu', title: 'AI: خلاصه', contexts: ['selection'] });
ext.contextMenus?.onClicked?.addListener(async (info) => {
  if (info.menuItemId !== 'ps-ai-menu' || !info.selectionText) return;
  const r = await psAiRequest(String(info.selectionText));
  console.info('Plugin Studio AI:', r.ok ? r.text : r.error);
});
`;

export const browserOptionsHtml = String.raw`<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><title>AI · {{NAME}}</title>
<style>body{font:14px Vazirmatn,Tahoma,sans-serif;background:#0d121c;color:#e6edf3;margin:0;padding:20px;max-width:640px}
label{display:block;margin:12px 0 4px;font-size:12px;color:#98a6ba}input,select,textarea{width:100%;box-sizing:border-box;padding:9px;border-radius:8px;border:1px solid #253044;background:#070a0f;color:inherit;font:inherit}
button{margin-top:14px;padding:9px 14px;border:0;border-radius:8px;background:#7c5cfc;color:#fff;font:inherit;cursor:pointer}
pre{background:#121925;padding:10px;border-radius:8px;white-space:pre-wrap;max-height:200px;overflow:auto}.hint{color:#98a6ba;font-size:12px}.warn{color:#fcd34d;font-size:12px}</style>
</head>
<body>
<h3>تنظیمات هوش مصنوعی {{NAME}}</h3>
<p class="hint">کلید فقط در storage.local مرورگر ذخیره می‌شود و در content script در دسترس نیست.</p>
<label for="provider">Provider</label><input id="provider" dir="ltr">
<label for="endpoint">Endpoint</label><input id="endpoint" dir="ltr">
<label for="model">Model</label><input id="model" dir="ltr">
<label for="key">API Key (ماسک)</label><input id="key" type="password" autocomplete="off" dir="ltr">
<button id="save">ذخیره</button><button id="test" style="background:#253044">تست اتصال</button>
<pre id="out"></pre>
<div class="warn">هشدار: storage مرورگر رمزنگاری نشده است. در دستگاه مشترک استفاده نکنید.</div>
<script src="ai-options.js"></script>
</body></html>
`;

export const browserOptionsJs = String.raw`// تنظیمات AI: کلید ماسک و تست واقعی از طریق background.
const ext = globalThis.extApi || (typeof browser !== 'undefined' ? browser : chrome);
const D = { psProvider: 'openai-compatible', psEndpoint: 'https://api.openai.com/v1/chat/completions', psModel: 'gpt-4o-mini', psApiKey: '' };
const mask = (k) => (k ? '•'.repeat(Math.max(0, String(k).length - 4)) + String(k).slice(-4) : '');
const el = (id) => document.getElementById(id);

(async () => {
  const s = Object.assign({}, D, await ext.storage.local.get(D));
  el('provider').value = s.psProvider; el('endpoint').value = s.psEndpoint; el('model').value = s.psModel; el('key').value = mask(s.psApiKey);
})();

el('save').addEventListener('click', async () => {
  const current = await ext.storage.local.get({ psApiKey: '' });
  const raw = el('key').value.trim();
  const key = !raw || raw.includes('•') ? current.psApiKey : raw;
  await ext.storage.local.set({ psProvider: el('provider').value.trim().slice(0, 60), psEndpoint: el('endpoint').value.trim().slice(0, 300), psModel: el('model').value.trim().slice(0, 80), psApiKey: key });
  el('key').value = mask(key);
  el('out').textContent = 'ذخیره شد.';
});

el('test').addEventListener('click', async () => {
  el('out').textContent = 'در حال ارسال…';
  const r = await ext.runtime.sendMessage({ type: 'ps-ai-request', text: 'پاسخ بده: اتصال برقرار است' });
  el('out').textContent = r?.ok ? r.text : 'خطا: ' + (r?.error || 'پاسخی دریافت نشد');
});
`;
