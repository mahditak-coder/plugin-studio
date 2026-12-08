// شبیه‌ساز چت ربات: event به بک‌اند می‌فرستد و پاسخ واقعی flow را نشان می‌دهد.
import { S, $, esc, icon, api } from './core.js';
import { toast } from './ui.js';

let state = { messages: [], sessionKeys: [], log: [], busy: false };

function bubble(m) {
  const cls = m.from === 'user' ? 'msg user' : m.from === 'log' ? 'msg system' : 'msg';
  return `<div class="${cls}"><div class="who"><span>${m.from === 'user' ? 'کاربر' : m.from === 'log' ? 'Provider log' : 'ربات'}</span></div><div class="body" dir="${m.from === 'log' ? 'ltr' : 'auto'}">${esc(m.text)}</div>
    ${m.keyboard?.length ? `<div class="row" style="margin-top:6px">${m.keyboard.flat().map((b) => `<button class="chip" data-cb="${esc(b.callback_data || '')}">${esc(b.text || '')}</button>`).join('')}</div>` : ''}</div>`;
}

function render(host) {
  const provider = S.preview?.provider || {};
  host.innerHTML = `
    <div class="badge badge-warning" style="margin-bottom:8px">${icon('warning')}این شبیه‌ساز داخلی است و معادل اجرای واقعی در پیام‌رسان نیست.</div>
    <div class="row" style="margin-bottom:8px">
      <span class="badge ${provider.status === 'SUPPORTED' ? 'badge-success' : 'badge-warning'}">${esc(provider.name || 'provider')} · ${esc(provider.status || 'PARTIAL')}</span>
      <span class="badge">mode: ${esc(S.preview?.mode || 'polling')}</span>
      <span class="badge">session: ${state.sessionKeys.length ? esc(state.sessionKeys.join(', ')) : 'خالی'}</span>
    </div>
    <div class="grid grid-2" style="align-items:start">
      <div class="card" style="padding:12px">
        <div class="chat-log" id="bot-log" style="max-height:420px;min-height:260px">${state.messages.map(bubble).join('') || '<p class="hint">یک command بزنید یا پیام بنویسید.</p>'}</div>
        <div class="chips" style="margin-top:8px">${['/start', '/help', '/catalog', '/form'].map((c) => `<button class="chip" data-cmd="${c}">${c}</button>`).join('')}</div>
        <form id="bot-form" class="row" style="margin-top:8px"><input class="input" id="bot-text" placeholder="پیام…" style="flex:1" maxlength="1000"><button class="btn btn-primary" type="submit">ارسال</button></form>
      </div>
      <div class="card" style="padding:12px"><div class="card-title">لاگ فنی provider</div><div class="log-box" id="bot-logbox" style="max-height:420px">${esc(state.log.join('\n') || 'هنوز رویدادی نیست.')}</div></div>
    </div>`;
  host.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => send({ message: { from: { id: 1 }, chat: { id: 1 }, text: b.dataset.cmd } })));
  host.querySelectorAll('[data-cb]').forEach((b) => b.addEventListener('click', () => send({ callback_query: { id: 'cb1', from: { id: 1 }, message: { chat: { id: 1 } }, data: b.dataset.cb } })));
  host.querySelector('#bot-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = host.querySelector('#bot-text').value.trim();
    if (text) send({ message: { from: { id: 1 }, chat: { id: 1 }, text } });
  });
  const box = host.querySelector('#bot-log'); if (box) box.scrollTop = box.scrollHeight;
}

async function send(event) {
  if (state.busy) return;
  state.busy = true;
  state.messages.push({ from: 'user', text: event.callback_query ? `callback: ${event.callback_query.data}` : (event.message?.text || '') });
  try {
    const r = await api(`/api/projects/${encodeURIComponent(S.slug)}/simulate`, { method: 'POST', body: { event } });
    for (const rep of r.replies || []) state.messages.push({ from: 'bot', text: rep.text, keyboard: rep.keyboard });
    state.sessionKeys = r.sessionKeys || [];
    state.log.push(`${new Date().toLocaleTimeString('fa-IR')} → ${r.status} ${r.message || ''}`.trim());
    if (!r.ok) state.messages.push({ from: 'log', text: r.message || 'پاسخ نامعتبر' });
  } catch (e) {
    state.messages.push({ from: 'log', text: e.message });
    toast(e.message, 'error');
  } finally {
    state.busy = false;
    render($('preview-frame-host'));
  }
}

export function mountBotSim(host) { state = { ...state, messages: state.messages || [] }; render(host); }
