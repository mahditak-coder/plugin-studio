// پنل ترمینال Runner محلی: فرمان ثابت، تأیید، استریم SSE و توقف.
import { S, $, esc, icon, api } from './core.js';
import { toast, confirmDialog } from './ui.js';

let listener = null;
let running = false;

function append(stream, text) {
  const out = $('term-out');
  if (!out) return;
  const line = document.createElement('div');
  line.className = `term-line term-${stream}`;
  line.textContent = text;
  out.appendChild(line);
  out.scrollTop = out.scrollHeight;
}

function setRunning(value) {
  running = value;
  const runBtns = document.querySelectorAll('[data-run-cmd]');
  runBtns.forEach((b) => { b.disabled = value; });
  const stop = $('term-stop');
  if (stop) stop.disabled = !value;
  const badge = $('term-state');
  if (badge) badge.innerHTML = value ? '<span class="spinner"></span> در حال اجرا' : 'آماده';
}

async function runCommand(command) {
  if (running) return;
  const cmd = command;
  const ok = await new Promise((resolve) => {
    confirmDialog({
      title: 'تأیید اجرای فرمان',
      body: `<p>این کد روی همین دستگاه اجرا می‌شود؛ جداسازی پوشه sandbox امنیتی نیست.</p>
        <div class="kv"><span class="k">فرمان</span><span class="v">${esc(cmd.argv.join(' '))}</span></div>
        <div class="kv"><span class="k">cwd</span><span class="v">workspace/projects/${esc(S.slug)}</span></div>
        <div class="kv"><span class="k">متغیرها</span><span class="v">${esc(cmd.envKeys.join(', ') || 'PATH, HOME, TMPDIR')}</span></div>
        ${cmd.requires ? `<div class="why">نیازمند ${esc(cmd.requires)} در پروژه</div>` : ''}`,
      confirmText: 'اجرا', danger: false,
      onConfirm: async () => { resolve(true); },
    });
    const cancel = document.querySelector('[data-act="cancel"]');
    if (cancel) cancel.addEventListener('click', () => resolve(false), { once: true });
  });
  if (!ok) return;

  const out = $('term-out');
  if (out) out.replaceChildren();
  setRunning(true);
  listener = (e) => {
    const d = e.detail;
    if (!d || d.slug !== S.slug) return;
    if (d.kind === 'run-start') {
      append('system', `$ ${d.command}\ncwd: ${d.cwd}\nenv: ${(d.envKeys || []).join(', ') || 'PATH, HOME, TMPDIR'}`);
    } else if (d.kind === 'run-output') {
      append(d.stream || 'stdout', d.text);
    } else if (d.kind === 'job') {
      append('system', `\n[job ${d.status}]`);
    }
  };
  window.addEventListener('ps-event', listener);
  try {
    const r = await api(`/api/projects/${encodeURIComponent(S.slug)}/run`, { method: 'POST', body: { commandId: cmd.id, confirm: true } });
    append('system', `\n[پایان] ${r.status} · ${r.message}`);
    if (r.details?.length) {
      const box = $('term-artifacts');
      if (box) box.innerHTML = r.details.map((d) => `<div class="kv"><span class="k">${esc(d.name)}</span></div><pre class="log-box">${esc(d.value)}</pre>`).join('');
    }
    toast(r.ok ? 'فرمان با موفقیت اجرا شد' : `فرمان ناموفق: ${r.message}`, r.ok ? 'success' : 'error');
  } catch (e) {
    append('stderr', `\nخطا: ${e.message}`);
    toast(e.message, 'error');
  } finally {
    window.removeEventListener('ps-event', listener);
    listener = null;
    setRunning(false);
  }
}

export function mountTerminal(host, preview) {
  const commands = preview.commands || [];
  host.innerHTML = `
    <div class="badge badge-warning" style="margin-bottom:8px">${icon('warning')}این کد روی همین دستگاه اجرا می‌شود؛ جداسازی پوشه sandbox امنیتی نیست.</div>
    <div class="card">
      <div class="card-head"><h3 class="card-title">Runner محلی</h3><span id="term-state" class="badge">آماده</span></div>
      <div class="row">${commands.map((c) => `<button class="btn btn-sm" data-run-cmd="${esc(c.id)}">${icon('play')}${esc(c.label)}</button>`).join('') || '<p class="hint">فرمانی تعریف نشده است.</p'}<button class="btn btn-sm btn-danger" id="term-stop" disabled>${icon('stop')}توقف</button></div>
      <p class="hint">فقط فرمان‌های اعلام‌شده در Build Plan اجرا می‌شوند؛ فرمان دلخواه پذیرفته نمی‌شود. timeout پیش‌فرض ۶۰ ثانیه.</p>
      <div class="terminal" id="term-out" dir="ltr"></div>
      <div id="term-artifacts" style="margin-top:8px"></div>
    </div>`;
  host.querySelectorAll('[data-run-cmd]').forEach((b) => {
    const cmd = commands.find((c) => c.id === b.dataset.runCmd);
    b.addEventListener('click', () => runCommand(cmd));
  });
  $('term-stop').addEventListener('click', async () => {
    try { await api(`/api/projects/${encodeURIComponent(S.slug)}/run/stop`, { method: 'POST', body: {} }); append('system', '[درخواست توقف ارسال شد]'); }
    catch (e) { toast(e.message, 'error'); }
  });
  setRunning(false);
}
