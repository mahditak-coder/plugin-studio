// صفحهٔ ساخت: گفتوگوی واقعی، مراحل، زمان سپریشده و لاگ فنی قابلجمعکردن.
import { S, $, esc, icon, api, fmtTime, refreshProject } from './core.js';
import { toast } from './ui.js';
import { renderHealth, refreshHealth } from './health.js';

const STAGES = ['تعریف', 'تولید', 'بررسی', 'پیشنمایش', 'خروجی'];
const CHIPS = [
  ['یک شورتکد بساز', 'یک شورتکد ساده بساز که متن سلام از استودیوی من را نمایش دهد.'],
  ['صفحهٔ تنظیمات اضافه کن', 'یک صفحهٔ تنظیمات با بررسی capability و nonce اضافه کن.'],
  ['خطاها را اصلاح کن', 'گزارش تست واقعی را بررسی کن و خطاهای گزارششده را اصلاح کن.'],
  ['آمادهٔ خروجی کن', 'کد را تمیز کن و افزونه را برای خروجی آماده کن.'],
];

function stageStates() {
  const hasProject = !!S.project;
  const assistant = S.chat.some((m) => m.role === 'assistant');
  const failed = S.chat.some((m) => m.role === 'error');
  const report = S.report;
  const preview = S.previewResult;
  return [
    hasProject ? 'done' : 'active',
    S.busy ? 'active' : failed && !assistant ? 'failed' : assistant ? 'done' : 'active',
    S.busy && assistant ? 'blocked' : report ? (report.summary.FAIL ? 'failed' : 'done') : 'active',
    preview ? (preview.activated ? 'done' : 'failed') : 'blocked',
    S.zip ? 'done' : 'blocked',
  ];
}

export function renderStages() {
  const states = stageStates();
  $('stage-strip').innerHTML = STAGES.map((s, i) =>
    `<div class="step ${states[i]}"><span class="dot">${states[i] === 'done' ? '✓' : i + 1}</span><span>${esc(s)}</span></div>`).join('');
}

function bubble(m) {
  const who = m.role === 'user' ? 'شما' : m.role === 'error' ? 'خطای موتور' : m.role === 'test' ? 'نتیجهٔ تست' : 'OpenCode';
  const cls = m.role === 'user' ? 'user' : m.role === 'error' ? 'error' : m.role === 'test' ? 'test' : '';
  return `<div class="msg ${cls}"><div class="who"><span>${esc(who)}</span><time>${esc(fmtTime(m.at))}</time></div><div class="body">${esc(m.text)}</div></div>`;
}

export function renderChat() {
  const log = $('chat-log');
  if (!S.chat.length) {
    log.innerHTML = `<div class="empty" style="padding:24px"><h3>گفتوگوی تازهای شروع کن</h3><p>پروژهٔ فعال را با توضیح خواستهٔ خود به موتور بسپار.</p></div>`;
  } else log.innerHTML = S.chat.map(bubble).join('');
  log.scrollTop = log.scrollHeight;
}

export function renderActivity() {
  const box = $('activity-content');
  const elapsed = S.startedAt ? Math.floor((Date.now() - S.startedAt) / 1000) : 0;
  const status = S.busy ? 'در حال تولید' : (S.chat.at(-1)?.role === 'error' ? 'خطا' : 'آماده');
  const current = S.activity.findLast((a) => a.kind === 'status' || a.kind === 'log');
  box.innerHTML = `
    <div class="card-title" style="margin-bottom:8px">${esc(status)}</div>
    <div class="kv"><span class="k">مدت سپریشده</span><span class="v">${S.startedAt ? `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}` : '—'}</span></div>
    <div class="kv"><span class="k">مدل</span><span class="v">${esc(S.model || '—')}</span></div>
    <div class="kv"><span class="k">آخرین رویداد</span><span class="v" style="max-width:160px">${esc((current?.text || '—').slice(0, 60))}</span></div>
    ${S.busy ? '<div class="progress" style="margin:10px 0"><span style="width:35%"></span></div>' : ''}
    <details ${S.busy ? 'open' : ''}><summary class="hint" style="cursor:pointer">لاگ فنی (${S.activity.length})</summary><div class="log-box" style="margin-top:8px">${esc(S.activity.map((a) => `[${a.kind}] ${a.text}`).slice(-40).join('\n')) || '—'}</div></details>`;
}

export function render() {
  renderChat(); renderStages(); renderActivity();
  const on = !!S.project;
  $('chat-input').disabled = !on || S.busy;
  $('chat-send').disabled = !on || S.busy || !$('chat-input').value.trim();
  $('chat-stop').disabled = !on || !S.busy;
  $('attach-btn').disabled = true;
  $('attach-hint').textContent = 'علت: افزودن فایل در نسخهٔ حاضر پیاده نشده است.';
  $('build-status').outerHTML = `<span id="build-status" class="engine-pill ${S.health?.state || 'checking'}"><i class="dot"></i>${esc(S.health?.state === 'generating' ? 'در حال ساخت افزونه' : S.health?.state === 'ready' ? 'موتور آماده است' : 'وضعیت موتور نامشخص')}</span>`;
}

export async function send(e) {
  e?.preventDefault();
  if (!S.slug || S.busy) return;
  const message = $('chat-input').value.trim();
  if (!message) return;
  S.busy = true; S.startedAt = Date.now(); S.activity = [];
  $('chat-input').value = '';
  refreshHealth(true); render();
  const stream = document.createElement('div');
  stream.className = 'msg stream';
  stream.innerHTML = '<div class="who"><span>OpenCode</span><time>در حال تولید…</time></div><div class="body"></div>';
  $('chat-log').appendChild(stream);
  try {
    const r = await api('/api/chat/send', { method: 'POST', body: { slug: S.slug, message } });
    if (!r.ok) toast(`خطای موتور: ${r.error}`, 'error');
    await refreshProject();
  } catch (err) { toast(err.message, 'error'); }
  finally {
    S.busy = false; S.startedAt = null;
    stream.remove();
    await refreshHealth(); render();
  }
}

export async function stop() {
  try { await api('/api/chat/stop', { method: 'POST', body: { slug: S.slug } }); toast('توقف ارسال شد'); }
  catch (e) { toast(e.message, 'error'); }
}

export function onEvent(d) {
  if (!S.busy) return;
  S.activity.push({ kind: d.kind, text: d.text || '', at: Date.now() });
  if (S.activity.length > 120) S.activity.shift();
  const stream = $('chat-log').querySelector('.msg.stream');
  if (d.kind === 'text' && stream) stream.querySelector('.body').textContent += d.text;
  if (d.kind === 'error') toast(d.text, 'error');
  renderActivity();
}

export function initBuild() {
  $('chat-chips').innerHTML = CHIPS.map(([label, text], i) => `<button class="chip" data-chip="${i}" ${S.project ? '' : 'disabled'}>${esc(label)}</button>`).join('');
  $('chat-chips').querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => {
    $('chat-input').value = CHIPS[+b.dataset.chip][1];
    $('chat-input').dispatchEvent(new Event('input')); $('chat-input').focus();
  }));
  $('chat-send').innerHTML = `${icon('send')}<span>ارسال</span>`;
  $('chat-stop').innerHTML = `${icon('stop')}<span>توقف</span>`;
  $('attach-btn').innerHTML = icon('plus');
  $('activity-toggle').innerHTML = icon('layers');
  $('activity-toggle').addEventListener('click', () => $('activity-card').classList.toggle('mobile-open'));
  $('chat-form').addEventListener('submit', send);
  $('chat-stop').addEventListener('click', stop);
  $('chat-input').addEventListener('input', () => {
    const n = $('chat-input').value.length;
    $('char-count').textContent = n > 16000 ? `${n} / 20000` : '';
    $('chat-send').disabled = !$('chat-input').value.trim() || !S.project || S.busy;
  });
  $('chat-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
  });
  setInterval(() => { if (S.busy) renderActivity(); }, 1000);
}
