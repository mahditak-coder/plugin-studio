// پیش‌نمایش: Playground برای وردپرس و شبیه‌ساز داخلی برای مرورگر/VS Code/Obsidian/Figma.
import { S, $, esc, icon, api, fmtTime } from './core.js';
import { toast, statusBadge } from './ui.js';
import { mountSimulator } from './simulator.js';
import { mountDevSim } from './devsim.js';
import { mountTerminal } from './terminal.js';
import { mountBotSim } from './botsim.js';

const ORIGIN = 'https://playground.wordpress.net';
let client = null, iframe = null, mountedKey = null;

function base64ToBytes(b64) {
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64url(obj) {
  let s = '';
  for (const b of new TextEncoder().encode(JSON.stringify(obj))) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function shortcodeOf() {
  const sc = S.preview?.shortcode || 'plugin_studio_hello';
  return /^[a-z][a-z0-9_-]{0,60}$/.test(sc) ? sc : 'plugin_studio_hello';
}
function isWoo() { return String(S.preview?.subtype || '').startsWith('woocommerce'); }
function postStep() {
  const content = S.preview?.blockName ? `<!-- wp:${S.preview.blockName} {"title":"محصول نمونه","price":"۲۵۰٬۰۰۰"} /-->` : `[${shortcodeOf()}]`;
  const safe = content.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return { step: 'runPHP', code: `<?php require_once '/wordpress/wp-load.php'; $id = wp_insert_post(array('post_type'=>'page','post_status'=>'publish','post_title'=>'پیش‌نمایش Plugin Studio','post_content'=>'${safe}')); update_option('show_on_front','page'); update_option('page_on_front',$id); echo $id;` };
}
function landingPageFor() {
  const st = String(S.preview?.subtype || '');
  if (st === 'wordpress-ai-plugin' || st === 'wordpress-settings-plugin') return `/wp-admin/options-general.php?page=${S.slug}-settings`;
  if (st === 'wordpress-admin-tool') return `/wp-admin/admin.php?page=${S.slug}-tool`;
  if (st === 'woocommerce-order-tool') return `/wp-admin/admin.php?page=${S.slug}-orders`;
  if (st === 'woocommerce-checkout') return '/checkout/';
  return '/';
}
function blueprintInstall(bytes, name) {
  const steps = [{ step: 'login', username: 'admin' }];
  if (isWoo()) steps.push({ step: 'installPlugin', pluginData: { resource: 'wordpress.org/plugins', slug: 'woocommerce' }, options: { activate: true } });
  steps.push({ step: 'installPlugin', pluginData: { resource: 'literal', name, contents: bytes }, options: { activate: true } });
  steps.push(postStep());
  return { $schema: 'https://playground.wordpress.net/blueprint-schema.json', landingPage: landingPageFor(), preferredVersions: { php: '8.3', wp: 'latest' }, steps };
}
function blueprintForTab() {
  const tree = { name: S.slug, files: {} };
  for (const [rel, content] of Object.entries(S.preview?.sourceFiles || {})) {
    const parts = rel.split('/'); let node = tree;
    for (const p of parts.slice(0, -1)) { node.files[p] = node.files[p] || { name: p, files: {} }; node = node.files[p]; }
    node.files[parts.at(-1)] = content;
  }
  const steps = [{ step: 'login', username: 'admin' }];
  if (isWoo()) steps.push({ step: 'installPlugin', pluginData: { resource: 'wordpress.org/plugins', slug: 'woocommerce' }, options: { activate: true } });
  steps.push({ step: 'writeFiles', writeToPath: `/wordpress/wp-content/plugins/${S.slug}`, filesTree: tree });
  steps.push({ step: 'activatePlugin', pluginPath: `${S.slug}/plugin.php`, pluginName: S.project?.name || S.slug });
  steps.push(postStep());
  return { $schema: 'https://playground.wordpress.net/blueprint-schema.json', landingPage: landingPageFor(), steps };
}

function setStatus(text, badge = '') {
  $('preview-state').innerHTML = badge || `<span class="badge">${icon('clock')}${esc(text)}</span>`;
  $('preview-updated').textContent = S.preview?.builtAt || S.preview?.at ? `آخرین به‌روزرسانی: ${fmtTime(S.preview.builtAt || S.preview.at)}` : '';
}
async function postResult(payload) {
  try { await api('/api/preview/result', { method: 'POST', body: { slug: S.slug, ...payload } }); } catch {}
}

export function render() {
  const ready = !!S.preview;
  const family = ready ? S.preview.family : null;
  const desc = S.preview?.preview || {};
  $('preview-placeholder').classList.toggle('hidden', ready);
  $('preview-frame-host').classList.toggle('hidden', !ready);
  $('viewport-buttons').style.display = family ? 'none' : '';

  if (!ready) {
    $('preview-placeholder').innerHTML = `<div><h3 class="card-title">پیش‌نمایشی آماده نیست</h3><p class="hint">برای ساخت پیش‌نمایش، ابتدا افزونه را تولید و تست کنید، سپس «تازه‌سازی» را بزنید.</p></div>`;
    setStatus('آماده نشده');
    mountedKey = null;
  } else if (family) {
    if (desc.mode === 'blocked') setStatus(desc.reason || 'پیش‌نمایش ممکن نیست', statusBadge('BLOCKED', 'BLOCKED'));
    else setStatus('شبیه‌سازی داخلی', `<span class="badge badge-brand">${icon('terminal')}شبیه‌ساز</span>`);
    const key = `${S.preview.builtAt || ''}:${S.slug}:${S.preview.subtype}`;
    if (mountedKey !== key) {
      mountedKey = key;
      if (family === 'browser') mountSimulator($('preview-frame-host'), S.preview);
      else if (family === 'dev-tooling') mountTerminal($('preview-frame-host'), S.preview);
      else if (family === 'messaging-bot') mountBotSim($('preview-frame-host'));
      else mountDevSim($('preview-frame-host'), S.preview);
    }
  } else {
    mountedKey = null;
    const r = S.previewResult;
    if (r) setStatus(r.activated ? 'افزونه نصب و فعال شد' : r.error || 'فعال‌سازی ناموفق', statusBadge(r.activated ? 'PASS' : 'FAIL', r.activated ? 'فعال' : 'خطا'));
    else setStatus('در انتظار نتیجهٔ مرورگر', statusBadge('NOT_RUN', 'بررسی نشده'));
  }
  $('preview-refresh').disabled = !S.project;
  $('preview-reset').disabled = !ready;
  $('preview-newtab').disabled = !ready || !!family;
  $('preview-newtab').title = family ? 'علت: تب جدا فقط برای WordPress Playground است؛ نصب واقعی در محیط اصلی لازم است' : '';
  document.querySelectorAll('[data-vp]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vp === S.viewport)));
  $('preview-viewport').className = `viewport ${S.viewport}`;
  $('preview-mode').textContent = family ? (S.preview.subtype || family) : S.viewport;
}

async function start(bytes, name) {
  $('preview-frame-host').innerHTML = '';
  iframe = document.createElement('iframe');
  iframe.title = 'WordPress Playground';
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-downloads');
  $('preview-frame-host').appendChild(iframe);
  client = null;
  setStatus('در حال بارگیری کلاینت رسمی…');
  const { startPlaygroundWeb } = await import(`${ORIGIN}/client/index.js`);
  window.addEventListener('message', (ev) => {
    if (ev.origin !== ORIGIN || !iframe || ev.source !== iframe.contentWindow) return;
    if (typeof ev.data === 'string' && ev.data.length < 240) setStatus(`پیام Playground: ${ev.data}`);
  });
  let installed = false, activated = false;
  client = await startPlaygroundWeb({ iframe, remoteUrl: ORIGIN + '/', blueprint: blueprintInstall(bytes, name),
    onBlueprintStepCompleted: (...a) => {
      const s = typeof a[0] === 'string' ? a[0] : (a[0]?.step || a[0]?.name || '');
      if (s.includes('installPlugin')) installed = true;
      if (s.includes('activatePlugin')) activated = true;
    } });
  await client.goTo?.('/');
  try {
    const out = await client.run({ code: `<?php require_once '/wordpress/wp-load.php'; echo is_plugin_active('${S.slug}/plugin.php') ? '1' : '0'; echo '|' . do_shortcode('[${shortcodeOf()}]');` });
    const text = typeof out === 'string' ? out : (out?.text ?? JSON.stringify(out));
    activated = text.includes('1');
    S.previewResult = { activated, plugin: `${S.slug}/plugin.php`, shortcode: shortcodeOf(), error: activated ? '' : 'افزونه فعال نشد' };
    setStatus(`خروجی شورتکد: ${text.slice(0, 90)}`, statusBadge(activated ? 'PASS' : 'FAIL', activated ? 'فعال' : 'خطا'));
  } catch (e) {
    S.previewResult = { activated: installed && activated, plugin: `${S.slug}/plugin.php`, shortcode: shortcodeOf(), error: e.message };
    setStatus(`بررسی فعال‌سازی ناموفق: ${e.message}`, statusBadge('FAIL', 'خطا'));
  }
  await postResult(S.previewResult);
  render();
}

export async function refresh() {
  if (!S.slug) { toast('ابتدا یک پروژه بسازید', 'error'); return; }
  try {
    setStatus('در حال ساخت ZIP موقت از سورس فعلی…');
    const d = await api('/api/preview/prepare', { method: 'POST', body: { slug: S.slug } });
    S.preview = d;
    render();
    if (d.family) return; // شبیه‌ساز در render سوار می‌شود
    await start(base64ToBytes(d.zipBase64), d.fileName);
  } catch (e) { setStatus(`خطا: ${e.message}`, statusBadge('FAIL', 'خطا')); toast(e.message, 'error'); }
}

export function reset() {
  if (!S.preview) return;
  if (S.preview.family) { mountedKey = null; render(); toast('محیط آزمایشی بازنشانی شد'); return; }
  $('preview-frame-host').innerHTML = ''; iframe = null; client = null;
  S.previewResult = null; render(); refresh();
}
export function openTab() {
  if (!S.preview) return;
  if (S.preview.family) { toast('تب جدا فقط برای WordPress Playground است؛ نصب واقعی در محیط اصلی لازم است', 'error'); return; }
  window.open(`${ORIGIN}/?blueprint=${b64url(blueprintForTab())}`, '_blank', 'noopener');
  toast('پیش‌نمایش در تب جدا باز شد');
}
export function initPreview() {
  $('viewport-buttons').innerHTML = [['mobile', 'موبایل', 'mobile'], ['tablet', 'تبلت', 'tablet'], ['desktop', 'دسکتاپ', 'desktop']]
    .map(([id, label, ic]) => `<button class="btn btn-sm" data-vp="${id}" aria-pressed="false">${icon(ic)}${esc(label)}</button>`).join('');
  document.querySelectorAll('[data-vp]').forEach((b) => b.addEventListener('click', () => { S.viewport = b.dataset.vp; render(); }));
  $('preview-refresh').innerHTML = `${icon('refresh')}تازه‌سازی`;
  $('preview-reset').innerHTML = `${icon('layers')}بازنشانی`;
  $('preview-newtab').innerHTML = `${icon('external')}تب جدا`;
  $('preview-refresh').addEventListener('click', refresh);
  $('preview-reset').addEventListener('click', reset);
  $('preview-newtab').addEventListener('click', openTab);
}
