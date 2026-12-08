// شبیه‌ساز داخلی پلتفرم‌های developer. هیچ اجرای واقعی Extension Host انجام نمی‌شود.
import { esc, icon } from './core.js';

let mounted = null;

const NOTE = 'شبیه‌سازی داخلی؛ معادل اجرای واقعی در محیط اصلی نیست.';

function frameDoc(html, files, shim) {
  let out = String(html || '');
  out = out.replace(/<link[^>]*href=["']([^"']+)["'][^>]*>/gi, (m, h) => files[h] ? `<style>${String(files[h]).replace(/<\/style/gi, '<\\/style')}</style>` : m);
  out = out.replace(/<script[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (m, s) => files[s] ? `<script>${String(files[s]).replace(/<\/script/gi, '<\\/script')}</script>` : m);
  return out.replace(/<head([^>]*)>/i, `<head$1><script>${shim}</script>`);
}

const VSCODE_SHIM = `(function(){
  var logs=window.__simLogs=[];
  function log(api,text){logs.push({api:api,text:String(text||'').slice(0,300)});}
  window.acquireVsCodeApi=function(){return {postMessage:function(m){log('webview.postMessage',JSON.stringify(m));},getState:function(){return {};},setState:function(s){log('webview.setState',JSON.stringify(s));}};};
  window.__vscodeLog=log;
})();`;

const FIGMA_SHIM = `(function(){
  var logs=window.__simLogs=[];
  function log(api,text){logs.push({api:api,text:String(text||'').slice(0,300)});}
  var selection=[{id:'1:1',name:'Card / Header',type:'FRAME',width:320,height:80},{id:'1:2',name:'Button',type:'RECTANGLE',width:120,height:40}];
  window.parent.postMessage=function(m){log('ui → main',JSON.stringify(m));};
  window.__figmaSim={selection:selection,log:log};
  window.onmessage=function(e){ if(!e.data||!e.data.pluginMessage) return; log('main → ui',JSON.stringify(e.data.pluginMessage)); };
})();`;

function escBlock(rel, src) {
  return `<div class="kv"><span class="k mono">${esc(rel)}</span><span class="v">${esc(String(src).length)} نویسه</span></div>`;
}

function vscodeHtml(p) {
  const files = p.sourceFiles || {};
  const pkg = p.manifest || {};
  const page = p.preview?.page;
  if (page === 'webview' && files['media/webview.html']) {
    return `<div class="browser"><div class="browser-bar"><span class="browser-dots"><i></i><i></i><i></i></span><span class="browser-url">vscode-webview://panel</span></div>
      <iframe id="dev-frame" title="VS Code webview simulator" sandbox="allow-scripts" style="width:100%;height:420px;border:0;background:#1e1e1e"></iframe></div>
      <div class="log-box" id="dev-log" style="margin-top:8px"></div>
      <script type="application/json" id="dev-data">${esc(JSON.stringify({ html: files['media/webview.html'], files, shim: VSCODE_SHIM }))}</script>`;
  }
  if (page === 'commands') {
    const cmds = pkg.contributes?.commands || [];
    return `<div class="card"><div class="card-title">Command Palette (شبیه‌سازی)</div>
      ${cmds.map((c) => `<button class="nav-item" data-cmd="${esc(c.command)}">${icon('terminal')}<span>${esc(c.title)}</span><span class="mono" style="margin-inline-start:auto">${esc(c.command)}</span></button>`).join('') || '<p class="hint">Commandی ثبت نشده است.</p>'}
      <div class="log-box" id="dev-log" style="margin-top:8px">اجرای فرمان‌ها فقط لاگ می‌شود؛ کد افزونه در Extension Host اجرا نمی‌شود.</div></div>`;
  }
  if (page === 'sidebar') {
    return `<div class="card"><div class="card-title">Tree View (شکل ظاهری)</div><div class="list">
      ${['src/extension.js:12  // TODO: تنظیم provider', 'README.md:4  // TODO: مستندات'].map((t) => `<div class="item"><span class="mono" dir="ltr">${esc(t)}</span></div>`).join('')}
      </div><p class="hint">${esc(NOTE)} دادهٔ درخت از Extension Host واقعی نمی‌آید.</p></div>`;
  }
  if (page === 'snippets') {
    const rel = Object.keys(files).find((f) => f.includes('snippets/'));
    return `<div class="card"><div class="card-title">Snippets</div><p class="hint mono">${esc(rel || '')}</p><pre class="log-box" style="max-height:360px">${esc(files[rel] || '')}</pre></div>`;
  }
  if (page === 'theme') {
    const rel = Object.keys(files).find((f) => f.startsWith('themes/'));
    let theme = {};
    try { theme = JSON.parse(files[rel] || '{}'); } catch {}
    const c = theme.colors || {};
    return `<div class="card"><div class="card-title">${esc(theme.name || 'Theme')}</div>
      <div style="background:${esc(c['editor.background'] || '#070A0F')};color:${esc(c['editor.foreground'] || '#F4F7FB')};border-radius:10px;padding:14px;font-family:monospace;direction:ltr;text-align:left">
      <div style="color:${esc(theme.tokenColors?.[0]?.settings?.foreground || '#65748B')}">// comment</div>
      <div><span style="color:${esc(theme.tokenColors?.[1]?.settings?.foreground || '#C4B5FD')}">const</span> greeting = <span style="color:${esc(theme.tokenColors?.[2]?.settings?.foreground || '#7DD3FC')}">'hello'</span>;</div>
      <div><span style="color:${esc(theme.tokenColors?.[4]?.settings?.foreground || '#22D3EE')}">function</span> run() { <span style="color:${esc(theme.tokenColors?.[3]?.settings?.foreground || '#FCD34D')}">42</span> }</div></div></div>`;
  }
  return `<p class="hint">صفحهٔ شبیه‌سازی برای این subtype تعریف نشده است.</p>`;
}

function obsidianHtml(p) {
  const files = p.sourceFiles || {};
  const page = p.preview?.page;
  const note = `# یادداشت نمونه\n\n---\ntitle: نمونه\n---\n\nاین یک vault مجازی در حافظه است. هیچ فایلی نوشته نمی‌شود.\n\n- [ ] کار اول\n- [x] کار انجام‌شده\n\nتگ: #نمونه`;
  const css = files['styles.css'] || '';
  if (page === 'settings') {
    return `<div class="card"><div class="card-title">تنظیمات (نمونهٔ محلی)</div>
      <label class="field"><span>آدرس سرویس</span><input class="input mono" value="https://api.openai.com/v1/chat/completions" readonly></label>
      <label class="field"><span>کلید API (ماسک)</span><input class="input mono" type="password" value="••••••••1234" readonly></label>
      <p class="hint">کلید واقعی هرگز در شبیه‌ساز بارگذاری نمی‌شود. فرم واقعی توسط کد افزونه در Obsidian ساخته می‌شود.</p></div>`;
  }
  if (page === 'sidebar') {
    return `<div class="card"><div class="card-title">نمای جانبی (نمونه)</div>
      <div class="plugin-studio-row"><span>یادداشت‌ها</span><span class="mono">۱۲</span></div>
      <div class="plugin-studio-row"><span>تگ‌ها</span><span class="mono">۵</span></div>
      <p class="hint">${esc(NOTE)} داده از vault مجازی نمونه است.</p></div>`;
  }
  if (page === 'editor') {
    return `<div class="card"><div class="card-title">ویرایشگر</div><div class="plugin-studio-row"><span>انتخاب‌شده</span><span class="mono">۳۸ نویسه</span></div>
      <pre class="log-box">${esc('  متن انتخاب‌شده   با   فاصله‌های اضافه  ')}</pre>
      <p class="hint">قبل از اعمال، Modal تأیید در کد واقعی اجرا می‌شود؛ در شبیه‌ساز فقط نمایش است.</p></div>`;
  }
  return `<div class="card"><style>${String(css).replace(/<\/style/gi, '<\\/style')}</style><div class="card-title">یادداشت (vault مجازی)</div>
    <pre class="log-box" style="max-height:340px;direction:rtl;text-align:right;font-family:inherit">${esc(note)}</pre>
    <p class="hint">${esc(NOTE)}</p></div>`;
}

function figmaHtml(p) {
  const files = p.sourceFiles || {};
  const page = p.preview?.page;
  if (page === 'ui' && files['ui.html']) {
    return `<div class="browser"><div class="browser-bar"><span class="browser-dots"><i></i><i></i><i></i></span><span class="browser-url">figma-plugin://ui</span></div>
      <iframe id="dev-frame" title="Figma UI simulator" sandbox="allow-scripts" style="width:100%;height:460px;border:0;background:#2c2c2c"></iframe></div>
      <div class="log-box" id="dev-log" style="margin-top:8px"></div>
      <script type="application/json" id="dev-data">${esc(JSON.stringify({ html: files['ui.html'], files, shim: FIGMA_SHIM }))}</script>
      <p class="hint">${esc(NOTE)} مدل انتخاب ساده دو node دارد.</p>`;
  }
  return `<div class="card"><div class="card-title">اجرای کد main (شبیه‌سازی)</div>
    <div class="kv"><span class="k">selection</span><span class="v">Card / Header · Button</span></div>
    <div class="kv"><span class="k">documentAccess</span><span class="v">dynamic-page</span></div>
    <div class="log-box" style="margin-top:8px">${esc('code.js در شبیه‌ساز اجرا نمی‌شود؛ عملیات واقعی Figma API فقط داخل Figma ممکن است.')}</div>
    <p class="hint">${esc(NOTE)}</p></div>`;
}

export function unmountDevSim() { mounted = null; }

export function mountDevSim(host, preview) {
  unmountDevSim();
  const desc = preview.preview || {};
  if (desc.mode === 'blocked') {
    host.innerHTML = `<div class="preview-placeholder"><div>
      <span class="badge badge-warning">${icon('warning')}BLOCKED</span>
      <h3 class="card-title" style="margin-top:10px">پیش‌نمایش این subtype ممکن نیست</h3>
      <p class="hint">${esc(desc.reason || 'دلیل ثبت نشده')}</p>
      <div class="log-box" style="direction:ltr;text-align:left">${esc(preview.install || '')}</div></div></div>`;
    return;
  }
  const family = preview.family;
  const html = family === 'vscode' ? vscodeHtml(preview) : family === 'obsidian' ? obsidianHtml(preview) : figmaHtml(preview);
  host.innerHTML = `<div class="badge badge-warning" style="margin-bottom:8px">${icon('warning')}${esc(preview.note || NOTE)}</div>${html}`;
  mounted = host;

  const data = host.querySelector('#dev-data');
  const frame = host.querySelector('#dev-frame');
  const log = host.querySelector('#dev-log');
  if (data && frame) {
    try {
      const { html: pageHtml, files, shim } = JSON.parse(data.textContent);
      frame.srcdoc = frameDoc(pageHtml, files, shim);
      frame.addEventListener('load', () => {
        const read = () => {
          try {
            const logs = frame.contentWindow.__simLogs || [];
            log.textContent = logs.map((l) => `[${l.api}] ${l.text}`).join('\n') || 'فراخوانی APIای ثبت نشده است.';
          } catch (e) { log.textContent = 'دسترسی به iframe ممکن نشد: ' + e.message; }
        };
        read();
        setInterval(read, 700);
      });
    } catch (e) { if (log) log.textContent = e.message; }
  }
  host.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    const box = host.querySelector('#dev-log');
    if (box) box.textContent = `[command] ${b.dataset.cmd} اجرا شد (فقط لاگ، بدون Extension Host).`;
  }));
}
