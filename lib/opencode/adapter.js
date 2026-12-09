// اتصال واقعی به OpenCode نصبشده: spawn با آرایهٔ آرگومان و shell:false.
// هیچ پاسخ ساختگی وجود ندارد؛ خطای موتور دقیقاً همان چیزی است که CLI میدهد.
import { spawn } from 'node:child_process';
import { config } from '../config.js';
import { safeText } from '../util.js';

const active = new Map(); // slug -> { child, stopped }

function runCommand(args, { cwd, timeoutMs = 15000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn('opencode', args, { cwd, shell: false, env: process.env });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), timeoutMs);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, error: e.message }); });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, code, out: safeText(out, 20000), err: safeText(err, 20000) });
    });
  });
}

export async function engineStatus() {
  const r = await runCommand(['--version']);
  if (!r.ok) return { ok: false, version: null, error: r.error || r.err || r.out || 'موتور در دسترس نیست' };
  const m = r.out.match(/v?\d+\.\d+\.\d+/);
  return { ok: true, version: m ? m[0] : r.out.trim(), error: null };
}

export async function listModels() {
  const r = await runCommand(['models'], { timeoutMs: 20000 });
  if (!r.ok) return [];
  return r.out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 100);
}

function formatRetry(ms) {
  if (!ms || !Number.isFinite(Number(ms))) return '';
  const h = Math.floor(Number(ms) / 3600000);
  const m = Math.ceil((Number(ms) % 3600000) / 60000);
  return ` قابلتلاش مجدد پس از حدود ${h ? h + ' ساعت و ' : ''}${m} دقیقه.`;
}

function decodeEvent(line) {
  try { return JSON.parse(line); } catch { return null; }
}

// اجرای یک درخواست. onEvent(event) برای استریم فراخوانی میشود.
export function run({ slug, cwd, message, sessionId, model, auto = true, onEvent = () => {} }) {
  return new Promise((resolve) => {
    if (active.size > 0) {
      const e = { kind: 'error', text: 'یک عملیات تولید کد در حال اجرا است. همزمان فقط یک عملیات در سراسر استودیو مجاز است.' };
      onEvent(e);
      resolve({ ok: false, error: e.text });
      return;
    }
    // --auto اجازهٔ نوشتن فایل و اجرای ابزار را بدون پرسش تعاملی میدهد (بدون آن مدل فقط متن میفرستد).
    const args = ['run'];
    if (auto) args.push('--auto');
    args.push('--session', sessionId, '--format', 'json');
    if (model) args.push('--model', model);
    // متن کاربر به عنوان یک آرگومان جداگانه پاس میشود، هرگز وارد رشتهٔ شل نمیشود.
    args.push(message);

    const child = spawn('opencode', args, { cwd, shell: false, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    const state = { child, stopped: false, startedAt: Date.now() };
    active.set(slug, state);

    let buf = '';
    let textParts = [];
    let gotSession = sessionId;
    let lastError = null;
    let finished = false;

    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      active.delete(slug);
      onEvent({ kind: 'done', ok: result.ok, sessionId: gotSession });
      resolve(result);
    };

    const timer = setTimeout(() => {
      if (state.stopped) return;
      lastError = `مهلت اجرا (${config.timeoutMs} میلیثانیه) به پایان رسید.`;
      onEvent({ kind: 'error', text: lastError });
      try { child.kill('SIGTERM'); } catch {}
      finish({ ok: false, error: lastError, timedOut: true, sessionId: gotSession });
    }, config.timeoutMs);

    const handleLine = (line) => {
      const ev = decodeEvent(line);
      if (!ev) {
        onEvent({ kind: 'log', text: safeText(line, 4000) });
        return;
      }
      if (ev.sessionID && String(ev.sessionID).startsWith('ses')) gotSession = ev.sessionID;
      if (ev.type === 'error') {
        const em = ev.error?.message || 'خطای نامشخص موتور';
        lastError = em + formatRetry(ev.error?.retryAfterMs) + (ev.error?.status ? ` (status ${ev.error.status})` : '');
        onEvent({ kind: 'error', text: lastError });
        return;
      }
      const part = ev.part;
      if (part?.type === 'text' && typeof part.text === 'string') {
        textParts.push(part.text);
        onEvent({ kind: 'text', text: part.text.slice(-4000) });
      } else if (ev.type === 'text' && typeof ev.text === 'string') {
        textParts.push(ev.text);
        onEvent({ kind: 'text', text: ev.text.slice(-4000) });
      } else if (part?.type === 'tool-use' || ev.type === 'tool_use') {
        onEvent({ kind: 'log', text: safeText(JSON.stringify({ tool: part?.tool || ev.tool, state: part?.state || ev.state }), 2000) });
      } else if (ev.type === 'step_start') {
        onEvent({ kind: 'status', text: 'مرحلهای تازه آغاز شد' });
      }
    };

    child.stdout.on('data', (d) => {
      buf += d.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || '';
      for (const line of lines) if (line.trim()) handleLine(line.trim());
    });
    child.stderr.on('data', (d) => {
      const t = safeText(d.toString(), 4000);
      if (t.trim()) onEvent({ kind: 'log', text: t });
    });
    child.on('error', (e) => {
      lastError = `خطای اجرای opencode: ${e.message}`;
      onEvent({ kind: 'error', text: lastError });
      finish({ ok: false, error: lastError, sessionId: gotSession });
    });
    child.on('close', (code) => {
      if (buf.trim()) handleLine(buf.trim());
      if (state.stopped) {
        finish({ ok: false, error: 'توسط کاربر متوقف شد', stopped: true, sessionId: gotSession });
      } else if (code === 0 && !lastError) {
        finish({ ok: true, text: textParts.join('\n'), sessionId: gotSession });
      } else {
        const err = lastError || `opencode با کد ${code} خارج شد.`;
        if (!lastError) onEvent({ kind: 'error', text: err });
        finish({ ok: false, error: err, code, sessionId: gotSession });
      }
    });
  });
}

export function stop(slug) {
  const state = active.get(slug);
  if (!state) return false;
  state.stopped = true;
  try { state.child.kill('SIGTERM'); } catch {}
  setTimeout(() => { try { state.child.kill('SIGKILL'); } catch {} }, 1500).unref?.();
  return true;
}

export function isBusy() {
  return active.size > 0;
}

export function activeSlugs() {
  return [...active.keys()];
}
