// تب گفتوگو: تاریخچهٔ ماندگار، استریم واقعی، توقف و خطاهای صریح.
import { S, $, esc, api, toast, empty, enable, badges } from './core.js';

let streamEl = null;

function line(entry) {
  const t = esc(entry.at || '').slice(0, 19).replace('T', ' ');
  return `<div class="msg ${esc(entry.role)}"><time>${t}</time><div class="body">${esc(entry.text)}</div></div>`;
}

export function render() {
  const log = $('chat-log');
  if (!S.chat?.length) empty(log, S.project ? 'تاریخچهای وجود ندارد. درخواست خود را بنویسید.' : 'ابتدا یک پروژه بسازید.');
  else log.innerHTML = S.chat.map(line).join('');
  log.scrollTop = log.scrollHeight;
}

export async function loadChat() {
  if (!S.slug) return;
  try {
    const d = await api(`/api/projects/${encodeURIComponent(S.slug)}`);
    S.chat = d.chat || [];
    S.project = d.project;
    render();
  } catch {}
}

export function onProject() {
  render();
  const on = !!S.project;
  enable('chat-send', on && !S.busy, !on ? 'ابتدا یک پروژه بسازید' : 'عملیات دیگری در حال اجرا است');
  enable('chat-stop', on && S.busy, !on ? 'ابتدا یک پروژه بسازید' : 'هیچ عملیاتی در حال اجرا نیست');
  $('chat-input').disabled = !on || S.busy;
  $('chat-why').textContent = on ? (S.engine?.ok ? 'علت غیرفعال بودن: هیچکدام — آماده است.' : `علت غیرفعال بودن: موتور خطا داد: ${S.engine?.error || 'نامشخص'}`) : 'علت غیرفعال بودن: ابتدا یک پروژه بسازید.';
  $('chat-status').textContent = `وضعیت: ${S.busy ? 'در حال تولید' : (S.engine?.ok ? 'متصل' : 'خطا')} · مدل: ${S.model}`;
}

export async function send(e) {
  e.preventDefault();
  if (!S.slug || S.busy) return;
  const message = $('chat-input').value.trim();
  if (!message) return;
  S.busy = true;
  $('chat-input').value = '';
  onProject();
  badges();
  streamEl = document.createElement('div');
  streamEl.className = 'msg stream';
  streamEl.innerHTML = '<time>در حال تولید…</time><div class="body"></div>';
  $('chat-log').appendChild(streamEl);
  try {
    const r = await api('/api/chat/send', { method: 'POST', body: { slug: S.slug, message } });
    if (!r.ok) toast(`خطای موتور: ${r.error}`, true);
    await loadChat();
  } catch (err) { toast(err.message, true); }
  finally {
    S.busy = false;
    streamEl?.remove();
    streamEl = null;
    onProject();
    badges();
  }
}

export async function stop() {
  try {
    await api('/api/chat/stop', { method: 'POST', body: { slug: S.slug } });
    toast('درخواست توقف ارسال شد');
  } catch (e) { toast(e.message, true); }
}

export function onEvent(detail) {
  if (detail.kind === 'text' && streamEl) {
    streamEl.querySelector('.body').textContent += detail.text;
    $('chat-log').scrollTop = $('chat-log').scrollHeight;
  } else if (detail.kind === 'error') {
    toast(detail.text, true);
  } else if (detail.kind === 'status' && detail.slug === S.slug) {
    const t = streamEl?.querySelector('time');
    if (t) t.textContent = detail.text;
  }
}

export function initChat() {
  $('chat-form').addEventListener('submit', send);
  $('chat-stop').addEventListener('click', stop);
}
