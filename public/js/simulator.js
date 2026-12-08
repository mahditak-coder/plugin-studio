// شبیه‌ساز داخلی افزونهٔ مرورگر: shim حافظه‌ای و لاگ واقعی فراخوانی APIها.
// این شبیه‌سازی معادل نصب واقعی در مرورگر نیست.
import { $, esc, icon } from './core.js';

let frame = null;
let poll = null;

const SHIM = `
(function (g) {
  'use strict';
  var mem = { local: {}, sync: {} };
  var logs = g.__simLogs = [];
  function log(api, args, note) {
    var text = '';
    try { text = typeof args === 'string' ? args : JSON.stringify(args); } catch (e) { text = String(args); }
    logs.push({ at: Date.now(), api: api, text: String(text || '').slice(0, 400), note: note || '' });
    if (logs.length > 300) logs.shift();
  }
  function area(name) {
    return {
      get: function (keys) {
        var out = {};
        var store = mem[name];
        if (keys == null) { out = Object.assign({}, store); }
        else if (typeof keys === 'string') { if (keys in store) out[keys] = store[keys]; }
        else if (Array.isArray(keys)) { keys.forEach(function (k) { if (k in store) out[k] = store[k]; }); }
        else { Object.keys(keys).forEach(function (k) { out[k] = (k in store) ? store[k] : keys[k]; }); }
        log('storage.' + name + '.get', keys, 'returned');
        return Promise.resolve(out);
      },
      set: function (obj) {
        Object.assign(mem[name], obj || {});
        log('storage.' + name + '.set', obj, 'saved');
        return Promise.resolve();
      },
      remove: function (keys) {
        [].concat(keys || []).forEach(function (k) { delete mem[name][k]; });
        log('storage.' + name + '.remove', keys);
        return Promise.resolve();
      },
      clear: function () { mem[name] = {}; log('storage.' + name + '.clear', null); return Promise.resolve(); }
    };
  }
  var onMessage = [], onInstalled = [], onClicked = [], onStartup = [];
  var listeners = {
    'runtime.onMessage': onMessage,
    'runtime.onInstalled': onInstalled,
    'contextMenus.onClicked': onClicked,
    'runtime.onStartup': onStartup
  };
  function event(name) {
    return {
      addListener: function (fn) { listeners[name].push(fn); log(name + '.addListener', 'registered'); },
      removeListener: function (fn) { var a = listeners[name]; var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
    };
  }
  var chromeShim = {
    storage: { local: area('local'), sync: area('sync') },
    tabs: {
      query: function (q) { log('tabs.query', q, 'simulated'); return Promise.resolve([{ id: 1, active: true, url: 'https://example.com/page', title: 'Example' }]); },
      sendMessage: function (id, msg) { log('tabs.sendMessage', { id: id, msg: msg }); return Promise.resolve(null); }
    },
    runtime: {
      onMessage: event('runtime.onMessage'),
      onInstalled: event('runtime.onInstalled'),
      onStartup: event('runtime.onStartup'),
      sendMessage: function (msg) {
        log('runtime.sendMessage', msg, 'no network in simulator');
        return Promise.resolve({ ok: false, error: 'شبیه‌ساز شبکهٔ هوش مصنوعی را اجرا نمی‌کند؛ این فقط لاگ فراخوانی است.' });
      },
      openOptionsPage: function () { log('runtime.openOptionsPage', null); },
      getManifest: function () { return { manifest_version: 3, name: 'simulated' }; }
    },
    contextMenus: {
      create: function (o) { log('contextMenus.create', o); },
      onClicked: event('contextMenus.onClicked')
    },
    scripting: {
      executeScript: function (o) { log('scripting.executeScript', { target: o && o.target }, 'simulated'); return Promise.resolve([{ result: 'متن انتخاب‌شدهٔ نمونه' }]); }
    },
    action: { setBadgeText: function (o) { log('action.setBadgeText', o); } },
    sidePanel: { setPanelBehavior: function (o) { log('sidePanel.setPanelBehavior', o); return Promise.resolve(); } },
    devtools: { panels: { create: function (t, i, p) { log('devtools.panels.create', { title: t, page: p }); } } },
    i18n: { getMessage: function (k) { return k; } }
  };
  g.chrome = chromeShim;
  g.browser = g.browser || chromeShim;
  var origLog = console.log, origInfo = console.info, origWarn = console.warn, origErr = console.error;
  function cap(level, fn) {
    return function () {
      var args = Array.prototype.slice.call(arguments);
      logs.push({ at: Date.now(), api: 'console.' + level, text: args.map(function (a) { try { return typeof a === 'string' ? a : JSON.stringify(a); } catch (e) { return String(a); } }).join(' ').slice(0, 400) });
      fn.apply(console, args);
    };
  }
  console.log = cap('log', origLog); console.info = cap('info', origInfo);
  console.warn = cap('warn', origWarn); console.error = cap('error', origErr);
  setTimeout(function () { onInstalled.forEach(function (fn) { try { fn({ reason: 'install' }); } catch (e) { console.error(e); } }); }, 120);
})(typeof self !== 'undefined' ? self : window);
`;

function inlineHtml(html, files) {
  let out = String(html || '');
  out = out.replace(/<link[^>]*href=["']([^"']+)["'][^>]*>/gi, (m, href) =>
    files[href] ? `<style>${String(files[href]).replace(/<\/style/gi, '<\\/style')}</style>` : m);
  out = out.replace(/<script[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (m, src) =>
    files[src] ? `<script>${String(files[src]).replace(/<\/script/gi, '<\\/script')}</script>` : `<!-- فایل ${esc(src)} یافت نشد -->`);
  if (/<head[^>]*>/i.test(out)) return out.replace(/<head([^>]*)>/i, `<head$1><script>${SHIM}</script>`);
  return `<script>${SHIM}</script>` + out;
}

function contentPage(files) {
  const poly = files['src/polyfill.js'] || '';
  const script = files['src/content.js'] || '';
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
body{font:14px Vazirmatn,Tahoma,sans-serif;background:#fff;color:#111;padding:16px;margin:0}
.ad-banner{background:#fee;border:1px dashed #f43f5e;padding:10px;margin:8px 0}
pre{background:#f4f4f5;padding:10px;border-radius:6px;direction:ltr;text-align:left}
h1{font-size:16px}
</style></head><body>
<h1>صفحهٔ آزمایشی (محلی)</h1>
<div class="ad-banner">تبلیغ نمونه که باید پنهان شود</div>
<p>متن معمولی صفحه.</p>
<pre><code>const hello = "world";</code></pre>
<script>${SHIM}</script><script>${poly}</script><script>${script}</script>
</body></html>`;
}

function backgroundPage(files) {
  const poly = files['src/polyfill.js'] || '';
  const script = files['src/background.js'] || '';
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"></head><body>
<p style="font:13px Tahoma">Background worker (شبیه‌سازی)</p>
<script>${SHIM}</script><script>${poly}</script><script>${script}</script></body></html>`;
}

function pageDocument(mode, files) {
  if (mode === 'content') return contentPage(files);
  if (mode === 'background') return backgroundPage(files);
  const name = mode === 'options' ? 'options.html' : 'popup.html';
  return inlineHtml(files[name] || '<p>فایل صفحه یافت نشد.</p>', files);
}

function renderLogs() {
  const box = $('sim-log');
  if (!box || !frame?.contentWindow) return;
  const logs = frame.contentWindow.__simLogs || [];
  box.textContent = logs.length
    ? logs.map((l) => `[${l.api}] ${l.text}${l.note ? '  // ' + l.note : ''}`).join('\n')
    : 'هنوز فراخوانی APIای ثبت نشده است.';
  box.scrollTop = box.scrollHeight;
}

export function unmountSimulator() {
  clearInterval(poll);
  poll = null;
  frame = null;
}

export function mountSimulator(host, preview) {
  unmountSimulator();
  const desc = preview.preview || {};
  if (desc.mode === 'blocked') {
    host.innerHTML = `<div class="preview-placeholder"><div>
      <span class="badge badge-warning">${icon('warning')}BLOCKED</span>
      <h3 class="card-title" style="margin-top:10px">${esc(preview.subtype)} در شبیه‌ساز اجرا نمی‌شود</h3>
      <p class="hint">${esc(desc.reason || 'دلیل ثبت نشده')}</p>
      <div class="log-box" style="text-align:left;direction:ltr">${esc((preview.installCommand || []).map((i) => `${i.browser}: ${i.command}`).join('\n'))}</div>
    </div></div>`;
    return;
  }
  const mode = desc.page === 'options.html' ? 'options' : desc.page === 'content' ? 'content' : desc.page === 'background' ? 'background' : 'popup';
  const doc = pageDocument(mode, preview.sourceFiles || {});
  const size = mode === 'popup' ? '360 × 480' : mode === 'options' ? 'کامل' : '420 × 520';
  host.innerHTML = `
    <div class="badge badge-warning" style="margin-bottom:8px">${icon('warning')}شبیه‌سازی داخلی، معادل نصب واقعی در مرورگر نیست</div>
    <div class="row" style="margin-bottom:8px">
      <button class="btn btn-sm" id="sim-reload">${icon('refresh')}اجرای مجدد</button>
      <button class="btn btn-sm" id="sim-clear">${icon('trash')}پاک‌کردن لاگ</button>
      <span class="hint mono">${esc(mode)} · ${esc(size)}</span>
    </div>
    <div class="sim-grid">
      <div class="sim-stage"><iframe id="sim-frame" title="Extension simulator" sandbox="allow-scripts allow-same-origin allow-forms" style="width:${mode === 'popup' ? '360px' : '100%'};height:${mode === 'popup' ? '480px' : '420px'}"></iframe></div>
      <div><div class="card-head"><h3 class="card-title">لاگ فراخوانی API</h3></div><div class="log-box" id="sim-log" style="max-height:420px"></div></div>
    </div>`;
  frame = $('sim-frame');
  frame.srcdoc = doc;
  frame.addEventListener('load', () => {
    renderLogs();
    clearInterval(poll);
    poll = setInterval(renderLogs, 600);
  });
  $('sim-reload').addEventListener('click', () => mountSimulator(host, preview));
  $('sim-clear').addEventListener('click', () => {
    if (frame?.contentWindow) frame.contentWindow.__simLogs = [];
    renderLogs();
  });
}
