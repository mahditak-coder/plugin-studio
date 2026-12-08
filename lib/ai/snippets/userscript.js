// قطعه‌کد AI برای userscript: GM_xmlhttpRequest و GM_setValue.
export const userscriptInline = String.raw`
/* ── لایهٔ AI {{NAME}} (Plugin Studio) ── */
(function () {
  'use strict';
  var DEFAULTS = { provider: 'openai-compatible', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', timeout: 30000 };
  var TIMEOUT = 30000;

  function settings() {
    return Object.assign({}, DEFAULTS, {
      endpoint: GM_getValue('ps_endpoint', DEFAULTS.endpoint),
      model: GM_getValue('ps_model', DEFAULTS.model),
      provider: GM_getValue('ps_provider', DEFAULTS.provider),
    });
  }
  function apiKey() { return String(GM_getValue('ps_api_key', '') || ''); }

  function request(text, onDone) {
    var key = apiKey();
    if (!key) { onDone({ ok: false, error: 'کلید API وارد نشده است.' }); return; }
    var s = settings();
    GM_xmlhttpRequest({
      method: 'POST', url: s.endpoint, timeout: TIMEOUT,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      data: JSON.stringify({ model: s.model, messages: [{ role: 'user', content: String(text).slice(0, 12000) }] }),
      onload: function (res) {
        if (res.status === 401 || res.status === 403) return onDone({ ok: false, error: 'کلید نامعتبر است.' });
        if (res.status === 429) return onDone({ ok: false, error: 'محدودیت درخواست (429).' });
        if (res.status >= 500 || res.status < 200 || res.status >= 300) return onDone({ ok: false, error: 'HTTP ' + res.status });
        try {
          var data = JSON.parse(res.responseText || '{}');
          var out = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '';
          onDone(out ? { ok: true, text: String(out).slice(0, 8000) } : { ok: false, error: 'پاسخ نامعتبر' });
        } catch (e) { onDone({ ok: false, error: 'JSON نامعتبر' }); }
      },
      onerror: function () { onDone({ ok: false, error: 'خطای شبکه' }); },
      ontimeout: function () { onDone({ ok: false, error: 'timeout' }); },
    });
  }

  function panel() {
    var old = document.getElementById('ps-ai-panel');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'ps-ai-panel';
    box.style.cssText = 'position:fixed;inset-inline-end:16px;bottom:16px;z-index:2147483647;width:300px;background:#0d121c;color:#e6edf3;border:1px solid #253044;border-radius:12px;padding:12px;font:13px Tahoma,sans-serif;direction:rtl';
    box.innerHTML = '<b>AI</b><div style="font-size:11px;color:#98a6ba;margin:4px 0">کلید در مرورگر ذخیره می‌شود.</div>' +
      '<input id="ps-key" type="password" placeholder="API key" style="width:100%;box-sizing:border-box;margin:4px 0;padding:6px">' +
      '<textarea id="ps-text" maxlength="12000" placeholder="متن…" style="width:100%;box-sizing:border-box;min-height:64px"></textarea>' +
      '<div style="display:flex;gap:6px;margin-top:4px"><button id="ps-run" style="flex:1">اجرا</button><button id="ps-close">بستن</button></div>' +
      '<pre id="ps-out" style="white-space:pre-wrap;max-height:120px;overflow:auto"></pre>';
    document.body.appendChild(box);
    box.querySelector('#ps-key').addEventListener('change', function (e) { var v = e.target.value.trim(); if (v) GM_setValue('ps_api_key', v); e.target.value = ''; });
    box.querySelector('#ps-close').addEventListener('click', function () { box.remove(); });
    box.querySelector('#ps-run').addEventListener('click', function () {
      var text = box.querySelector('#ps-text').value.trim();
      if (!text) return;
      box.querySelector('#ps-out').textContent = 'در حال ارسال…';
      request(text, function (r) { box.querySelector('#ps-out').textContent = r.ok ? r.text : 'خطا: ' + r.error; });
    });
  }

  var btn = document.createElement('button');
  btn.textContent = 'AI';
  btn.style.cssText = 'position:fixed;inset-inline-end:16px;bottom:16px;z-index:2147483647;padding:8px 12px;border-radius:999px;border:0;background:#7c5cfc;color:#fff;font:12px Tahoma;cursor:pointer';
  btn.addEventListener('click', panel);
  document.body.appendChild(btn);
})();
`;
