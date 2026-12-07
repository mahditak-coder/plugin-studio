// پیشنمایش با کلاینت رسمی Playground (startPlaygroundWeb)، با اعتبارسنجی origin/source.
import { S, $, esc, api, toast, enable } from './core.js';

const ORIGIN = 'https://playground.wordpress.net';
let client = null;
let iframe = null;

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64url(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function shortcodeOf() {
  const sc = S.preview?.shortcode || 'plugin_studio_hello';
  return /^[a-z][a-z0-9_-]{0,60}$/.test(sc) ? sc : 'plugin_studio_hello';
}

function postStep() {
  const sc = shortcodeOf();
  const code = `<?php require_once '/wordpress/wp-load.php'; ` +
    `$id = wp_insert_post(array('post_type'=>'page','post_status'=>'publish','post_title'=>'پیشنمایش Plugin Studio','post_content'=>'[${sc}]')); ` +
    `update_option('show_on_front','page'); update_option('page_on_front',$id); echo $id;`;
  return { step: 'runPHP', code };
}

function blueprintInstall(bytes, name) {
  return {
    $schema: 'https://playground.wordpress.net/blueprint-schema.json',
    landingPage: '/',
    preferredVersions: { php: '8.3', wp: 'latest' },
    steps: [
      { step: 'login', username: 'admin' },
      { step: 'installPlugin', pluginData: { resource: 'literal', name, contents: bytes }, options: { activate: true } },
      postStep(),
    ],
  };
}

function blueprintForTab() {
  const files = S.preview?.sourceFiles || {};
  const tree = { name: S.slug, files: {} };
  for (const [rel, content] of Object.entries(files)) {
    const parts = rel.split('/');
    let node = tree;
    for (const p of parts.slice(0, -1)) {
      node.files[p] = node.files[p] || { name: p, files: {} };
      node = node.files[p];
    }
    node.files[parts.at(-1)] = content;
  }
  return {
    $schema: 'https://playground.wordpress.net/blueprint-schema.json',
    landingPage: '/',
    steps: [
      { step: 'login', username: 'admin' },
      { step: 'writeFiles', writeToPath: `/wordpress/wp-content/plugins/${S.slug}`, filesTree: tree },
      { step: 'activatePlugin', pluginPath: `${S.slug}/plugin.php`, pluginName: S.project?.name || S.slug },
      postStep(),
    ],
  };
}

function report(text, bad = false) {
  $('preview-status').textContent = text;
  $('preview-status').classList.toggle('error', bad);
}

async function postResult(payload) {
  try { await api('/api/preview/result', { method: 'POST', body: { slug: S.slug, ...payload } }); } catch {}
}

export function onProject() {
  const on = !!S.project;
  enable('preview-update', on, on ? '' : 'ابتدا یک پروژه بسازید');
  enable('preview-reset', on && !!iframe, on ? 'ابتدا پیشنمایش را بهروزرسانی کنید' : 'ابتدا یک پروژه بسازید');
  enable('preview-newtab', on && !!S.preview, on ? 'ابتدا پیشنمایش را بهروزرسانی کنید' : 'ابتدا یک پروژه بسازید');
  $('preview-why').textContent = on ? 'علت غیرفعال بودن: هیچکدام — کلاینت رسمی Playground استفاده میشود.' : 'علت غیرفعال بودن: ابتدا یک پروژه بسازید.';
  if (!on) { iframe?.remove(); iframe = null; client = null; $('preview-host').innerHTML = ''; }
}

async function start(bytes, name) {
  report('در حال بارگیری کلاینت رسمی Playground…');
  $('preview-host').innerHTML = '';
  iframe = document.createElement('iframe');
  iframe.title = 'WordPress Playground';
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-downloads');
  iframe.setAttribute('allow', 'clipboard-read; clipboard-write');
  $('preview-host').appendChild(iframe);
  client = null;
  const { startPlaygroundWeb } = await import(`${ORIGIN}/client/index.js`);
  // پیامها فقط از مبدأ و پنجرهٔ iframe مورد انتظار پذیرفته میشوند.
  window.addEventListener('message', (ev) => {
    if (ev.origin !== ORIGIN || !iframe || ev.source !== iframe.contentWindow) return;
    if (typeof ev.data === 'string' && ev.data.length < 300) report(`پیام Playground: ${ev.data}`);
  });
  let installed = false, activated = false, bootError = null;
  client = await startPlaygroundWeb({
    iframe,
    remoteUrl: ORIGIN + '/',
    blueprint: blueprintInstall(bytes, name),
    onBlueprintStepCompleted: (...args) => {
      const raw = args[0];
      const step = typeof raw === 'string' ? raw : (raw?.step || raw?.name || '');
      if (step.includes('installPlugin')) installed = true;
      if (step.includes('activatePlugin')) activated = true;
    },
  });
  report('WordPress در حال بوت شدن است…');
  await client.goTo?.('/');
  try {
    const out = await client.run({ code: `<?php require_once '/wordpress/wp-load.php'; echo is_plugin_active('${S.slug}/plugin.php') ? '1' : '0'; echo '|' . do_shortcode('[${shortcodeOf()}]');` });
    const text = typeof out === 'string' ? out : (out?.text ?? JSON.stringify(out));
    activated = text.includes('1');
    report(`فعالسازی: ${activated ? 'بله' : 'خیر'} · خروجی شورتکد: ${text.slice(0, 300)}`);
    await postResult({ activated, plugin: `${S.slug}/plugin.php`, shortcode: shortcodeOf(), error: activated ? '' : 'افزونه فعال نشد' });
  } catch (e) {
    bootError = e.message;
    report(`بررسی فعالسازی ناموفق: ${e.message}`, true);
    await postResult({ activated: installed && activated, plugin: `${S.slug}/plugin.php`, shortcode: shortcodeOf(), error: bootError });
  }
  enable('preview-reset', true);
}

export async function update() {
  if (!S.slug) return;
  try {
    report('در حال ساخت ZIP موقت از سورس فعلی…');
    const d = await api('/api/preview/prepare', { method: 'POST', body: { slug: S.slug } });
    S.preview = d;
    onProject();
    await start(base64ToBytes(d.zipBase64), d.fileName);
  } catch (e) {
    report(`خطا: ${e.message}`, true);
    toast(e.message, true);
  }
}

export function reset() {
  if (!S.preview) return;
  $('preview-host').innerHTML = '';
  iframe = null;
  client = null;
  onProject();
  update();
}

export function openTab() {
  if (!S.preview) return;
  const url = `${ORIGIN}/?blueprint=${b64url(blueprintForTab())}`;
  window.open(url, '_blank', 'noopener');
  report('پیشنمایش در تب جدا باز شد. اگر iframe توسط مرورگر اندروید مسدود شده باشد، از این گزینه استفاده کنید.');
}

export function initPreview() {
  $('preview-update').addEventListener('click', update);
  $('preview-reset').addEventListener('click', reset);
  $('preview-newtab').addEventListener('click', openTab);
}
