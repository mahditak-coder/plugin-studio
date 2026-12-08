// AI Assistant: کلید در clientStorage فقط، درخواست با timeout، پیام‌ها whitelist.
figma.showUI(__html__, { width: 380, height: 520, themeColors: true });
const KEY = 'plugin-studio.apiKey';
const ENDPOINT = 'https://api.openai.com/v1/chat/completions';
const TIMEOUT_MS = 20000;
let last = 0;

(async () => {
  const saved = await figma.clientStorage.getAsync(KEY);
  figma.ui.postMessage({ type: 'key-status', hasKey: typeof saved === 'string' && saved.length > 0 });
})();

async function request(text) {
  if (Date.now() - last < 3000) return { ok: false, error: 'کمی صبر کنید (rate limit).' };
  const key = await figma.clientStorage.getAsync(KEY);
  if (!key) return { ok: false, error: 'کلید API تنظیم نشده است.' };
  last = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: text.slice(0, 8000) }] }),
    });
    if (res.status === 429) return { ok: false, error: 'محدودیت درخواست (429).' };
    if (!res.ok) return { ok: false, error: 'HTTP ' + res.status };
    const data = await res.json();
    const out = data?.choices?.[0]?.message?.content;
    return typeof out === 'string' && out.trim() ? { ok: true, text: out.slice(0, 4000) } : { ok: false, error: 'پاسخ نامعتبر' };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'timeout' : String(e.message).slice(0, 200) };
  } finally { clearTimeout(timer); }
}

figma.ui.onmessage = async (msg) => {
  if (!msg || typeof msg.type !== 'string') return;
  switch (msg.type) {
    case 'save-key': {
      const key = typeof msg.key === 'string' ? msg.key.trim().slice(0, 300) : '';
      if (!key) return;
      await figma.clientStorage.setAsync(KEY, key);
      figma.ui.postMessage({ type: 'key-status', hasKey: true });
      break;
    }
    case 'delete-key':
      await figma.clientStorage.deleteAsync(KEY);
      figma.ui.postMessage({ type: 'key-status', hasKey: false });
      break;
    case 'generate': {
      const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 8000) : '';
      if (!text) { figma.ui.postMessage({ type: 'error', text: 'متن خالی است.' }); return; }
      const r = await request(text);
      figma.ui.postMessage(r.ok ? { type: 'result', text: r.text } : { type: 'error', text: r.error });
      break;
    }
    case 'close':
      figma.closePlugin();
      break;
    default:
      break;
  }
};
