// قطعه‌کد AI برای Figma: کلید در clientStorage؛ پیام‌ها whitelist؛ networkAccess از manifest.
export const figmaInline = String.raw`
/* ── لایهٔ AI {{NAME}} (Plugin Studio) ── */
(function () {
  var KEY = '{{SLUG}}.aiKey';
  var CFG = '{{SLUG}}.aiConfig';
  var TIMEOUT = 30000;
  var last = 0;

  async function config() {
    var saved = await figma.clientStorage.getAsync(CFG);
    return Object.assign({ provider: 'openai-compatible', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' }, saved || {});
  }
  async function request(text) {
    var c = await config();
    var key = await figma.clientStorage.getAsync(KEY);
    if (!key) return { ok: false, error: 'کلید API وارد نشده است.' };
    if (Date.now() - last < 3000) return { ok: false, error: 'کمی صبر کنید (rate limit).' };
    last = Date.now();
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, TIMEOUT);
    try {
      var res = await fetch(c.endpoint, {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: c.model, messages: [{ role: 'user', content: String(text).slice(0, 12000) }] })
      });
      if (res.status === 401 || res.status === 403) return { ok: false, error: 'کلید نامعتبر است.' };
      if (res.status === 429) return { ok: false, error: 'محدودیت درخواست (429).' };
      if (res.status >= 500) return { ok: false, error: 'خطای سرور ' + res.status };
      if (!res.ok) return { ok: false, error: 'HTTP ' + res.status };
      var data = await res.json();
      var out = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '';
      return out ? { ok: true, text: String(out).slice(0, 8000) } : { ok: false, error: 'پاسخ نامعتبر' };
    } catch (e) {
      return { ok: false, error: e.name === 'AbortError' ? 'timeout' : String(e.message).slice(0, 200) };
    } finally { clearTimeout(timer); }
  }

  var original = figma.ui.onmessage;
  figma.ui.onmessage = async function (msg) {
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'ps-ai-key') {
      var k = typeof msg.key === 'string' ? msg.key.trim().slice(0, 300) : '';
      if (!k) return;
      await figma.clientStorage.setAsync(KEY, k);
      figma.ui.postMessage({ type: 'ps-ai-status', hasKey: true });
      return;
    }
    if (msg.type === 'ps-ai-run') {
      var text = typeof msg.text === 'string' ? msg.text.slice(0, 12000) : '';
      if (!text.trim()) { figma.ui.postMessage({ type: 'ps-ai-error', text: 'متن خالی است.' }); return; }
      var r = await request(text);
      figma.ui.postMessage(r.ok ? { type: 'ps-ai-result', text: r.text } : { type: 'ps-ai-error', text: r.error });
      return;
    }
    if (typeof original === 'function') return original(msg);
  };

  figma.clientStorage.getAsync(KEY).then(function (k) {
    figma.ui.postMessage({ type: 'ps-ai-status', hasKey: !!k });
  });
})();
`;

export const figmaUi = String.raw`
<div id="ps-ai" style="margin-top:10px;padding-top:8px;border-top:1px solid #444">
  <label style="font-size:11px">کلید API (فقط یک بار)</label>
  <input id="ps-ai-key" type="password" style="width:100%;box-sizing:border-box;margin:4px 0" />
  <textarea id="ps-ai-text" maxlength="12000" placeholder="متن برای AI…" style="width:100%;box-sizing:border-box;min-height:60px"></textarea>
  <button id="ps-ai-go" style="width:100%;margin-top:4px">اجرای AI</button>
  <pre id="ps-ai-out" style="white-space:pre-wrap;max-height:120px;overflow:auto"></pre>
</div>
<script>
(function(){
  var out=document.getElementById('ps-ai-out');
  document.getElementById('ps-ai-go').addEventListener('click',function(){
    var text=document.getElementById('ps-ai-text').value.trim(); if(!text)return;
    if(!window.confirm('متن به سرویس AI ارسال شود؟'))return;
    out.textContent='در حال ارسال…'; parent.postMessage({pluginMessage:{type:'ps-ai-run',text:text}},'*');
  });
  document.getElementById('ps-ai-key').addEventListener('change',function(e){
    var key=e.target.value.trim(); if(!key)return; parent.postMessage({pluginMessage:{type:'ps-ai-key',key:key}},'*'); e.target.value='';
  });
  window.addEventListener('message',function(e){
    var m=e.data&&e.data.pluginMessage; if(!m||typeof m.type!=='string')return;
    if(m.type==='ps-ai-result')out.textContent=String(m.text||'').slice(0,4000);
    if(m.type==='ps-ai-error')out.textContent='خطا: '+String(m.text||'').slice(0,400);
    if(m.type==='ps-ai-status')out.textContent=m.hasKey?'کلید ذخیره شده است.':'کلید تنظیم نشده است.';
  });
})();
</script>
`;
