// حالت کلی، ارتباط API، SSE و ابزارهای رندر امن.
export const S = {
  projects: [], slug: null, project: null, files: [], chat: [],
  report: null, engine: null, model: '', busy: false, preview: null, gh: null,
};

export const TOKEN = document.querySelector('meta[name="csrf-token"]')?.content || '';
export const $ = (id) => document.getElementById(id);
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function api(path, options = {}) {
  const init = { ...options, headers: { ...(options.headers || {}) } };
  if (!['GET', 'HEAD'].includes(init.method || 'GET')) init.headers['X-CSRF-Token'] = TOKEN;
  if (init.body && typeof init.body !== 'string') {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(init.body);
  }
  const r = await fetch(path, init);
  const text = await r.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { error: text.slice(0, 1000) }; }
  if (!r.ok) throw new Error(data.error || `خطای HTTP ${r.status}`);
  return data;
}

let toastTimer;
export function toast(msg, bad = false) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  el.style.background = bad ? '#8b1e1e' : '#1f6feb';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4000);
}

export function setTab(name) {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${name}`));
}

export function initTabs() {
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
}

export function initStream() {
  const es = new EventSource('/api/events');
  es.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data);
      if (!S.slug || data.slug === S.slug) window.dispatchEvent(new CustomEvent('ps-event', { detail: data }));
    } catch {}
  };
  es.onerror = () => { S.streamDown = true; };
}

export function enable(id, on, reason = '') {
  const b = $(id);
  if (!b) return;
  b.disabled = !on;
  if (reason) b.title = on ? '' : `علت: ${reason}`;
}

export function empty(el, text) {
  el.innerHTML = `<div class="empty">${esc(text)}</div>`;
}

export function badges() {
  const engine = S.engine;
  const items = [
    [`سرویس: ${engine?.ok ? 'متصل' : 'خطا'}`, engine?.ok ? 'ok' : 'bad'],
    [`مدل: ${S.model || 'نامشخص'}`, ''],
    [`GitHub: ${S.gh?.ok ? 'وارد شده' : 'وارد نشده'}`, S.gh?.ok ? 'ok' : ''],
    [`عملیات: ${S.busy ? 'در جریان' : 'آزاد'}`, S.busy ? '' : 'ok'],
  ];
  $('badges').innerHTML = items.map(([t, c]) => `<span class="badge ${c}">${esc(t)}</span>`).join('');
}

export function hasProject() {
  return !!S.slug && !!S.project;
}
