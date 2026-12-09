// هستهٔ رابط: حالت، API، ناوبری و استریم واقعی از سرور.
import { icon } from './icons.js';

export const S = {
  advanced: typeof localStorage !== 'undefined' && localStorage.getItem('ps_advanced') === '1',
  page: (typeof localStorage !== 'undefined' && localStorage.getItem('ps_advanced') === '1') ? 'projects' : 'conversation',
  brand: null, projects: [], slug: null, project: null, files: [],
  chat: [], report: null, health: null, model: '', runtime: null, gh: null,
  preview: null, previewResult: null, busy: false, zip: null, viewport: 'mobile',
  stage: 0, activity: [], startedAt: null, elapsedTimer: null,
};

export const NAV_SIMPLE = [
  { id: 'conversation', label: 'گفتوگو', icon: 'send', group: 'main' },
  { id: 'projects', label: 'پروژهها', icon: 'folder', group: 'main' },
  { id: 'settings', label: 'تنظیمات', icon: 'settings', group: 'main' },
];

export const NAV = [
  { id: 'projects', label: 'پروژهها', icon: 'grid', group: 'main' },
  { id: 'build', label: 'ساخت', icon: 'zap', group: 'main' },
  { id: 'preview', label: 'پیشنمایش', icon: 'eye', group: 'main' },
  { id: 'tests', label: 'تست', icon: 'shield', group: 'main' },
  { id: 'output', label: 'خروجی', icon: 'package', group: 'main' },
  { id: 'files', label: 'فایلها', icon: 'folder', group: 'more' },
  { id: 'product', label: 'محصول', icon: 'package', group: 'more' },
  { id: 'settings', label: 'تنظیمات', icon: 'settings', group: 'more' },
  { id: 'services', label: 'وضعیت سرویسها', icon: 'activity', group: 'more' },
  { id: 'about', label: 'دربارهٔ استودیو', icon: 'info', group: 'more' },
];

export const TOKEN = document.querySelector('meta[name="csrf-token"]')?.content || '';
export const $ = (id) => document.getElementById(id);
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { icon };

export async function api(path, options = {}) {
  const init = { ...options, headers: { ...(options.headers || {}) } };
  if (init.method && !['GET', 'HEAD'].includes(init.method)) init.headers['X-CSRF-Token'] = TOKEN;
  if (init.body && typeof init.body !== 'string') {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(init.body);
  }
  const r = await fetch(path, init);
  const text = await r.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { error: text.slice(0, 800) }; }
  if (!r.ok) throw new Error(data.error || `خطای HTTP ${r.status}`);
  return data;
}

export function setPage(id) {
  document.body.classList.toggle('simple-mode', !S.advanced);
  if (!S.advanced && !NAV_SIMPLE.some((n) => n.id === id)) id = 'conversation';
  S.page = id;
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('hidden', p.id !== `page-${id}`));
  document.querySelectorAll('[data-nav]').forEach((b) => {
    if (b.classList.contains('nav-item') || b.closest('.bottom-nav')) b.setAttribute('aria-current', b.dataset.nav === id ? 'page' : 'false');
  });
  $('detail-panel')?.classList.toggle('open', id === 'build');
  window.scrollTo({ top: 0, behavior: 'instant' });
  window.dispatchEvent(new CustomEvent('ps-page', { detail: { id } }));
}

export function renderNav() {
  document.querySelectorAll('.nav-item').forEach((b) => {
    const n = NAV.find((x) => x.id === b.dataset.nav);
    if (n) b.innerHTML = `${icon(n.icon)}<span>${esc(n.label)}</span>`;
  });
  $('bottom-nav-host')?.replaceChildren();
  const simpleHost = document.querySelector('#simple-nav .bottom-nav');
  const host = S.advanced ? document.querySelector('.bottom-nav') : simpleHost;
  const list = S.advanced ? NAV.filter((n) => n.group === 'main') : NAV_SIMPLE;
  document.querySelector('.bottom-nav')?.classList.toggle('hidden', S.advanced ? false : true);
  document.querySelector('#simple-nav')?.classList.toggle('hidden', S.advanced ? true : false);
  if (host) host.innerHTML = list.map((n) => 
    `<button data-nav="${n.id}" aria-current="false">${icon(n.icon)}<span>${esc(n.label)}</span></button>`).join('') + (S.advanced ? `<button data-nav="more" id="more-btn">${icon('more')}<span>بیشتر</span></button>` : '');
  setPage(S.page);
}

export function applyBrand(b) {
  S.brand = b;
  document.documentElement.style.setProperty('--brand', b.colors.brand);
  document.documentElement.style.setProperty('--brand-hover', b.colors.brandHover);
  document.documentElement.style.setProperty('--accent', b.colors.accent);
  document.title = `${b.name} — ${b.tagline}`;
  document.querySelectorAll('[data-brand-name]').forEach((e) => e.textContent = b.name);
  document.querySelectorAll('[data-brand-tagline]').forEach((e) => e.textContent = b.tagline);
  const m = document.querySelector('.brand-mark');
  if (m) m.innerHTML = `<span class="mono" style="font-size:15px;font-weight:700">${esc(b.monogram)}</span>`;
}

export function initStream() {
  const es = new EventSource('/api/events');
  es.onmessage = (e) => {
    try {
      const d = JSON.parse(e.data);
      // فیلتر توسط مصرفکننده انجام میشود تا گفتوگوها مستقل بمانند.
      window.dispatchEvent(new CustomEvent('ps-event', { detail: d }));
    } catch {}
  };
  // EventSource بهصورت خودکار reconnect میکند؛ پس از بازگشت وضعیت از سرور بازیابی میشود.
  es.onopen = () => window.dispatchEvent(new CustomEvent('ps-stream-open'));
  es.onerror = () => window.dispatchEvent(new CustomEvent('ps-stream-lost'));
}

export function fmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
}
export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' });
}
export function fmtBytes(n) {
  if (!Number.isFinite(n)) return '—';
  return n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`;
}

export async function refreshProject() {
  if (!S.slug) return;
  const d = await api(`/api/projects/${encodeURIComponent(S.slug)}`);
  S.project = d.project; S.files = d.files || []; S.chat = d.chat || []; S.report = d.report || null;
  S.manifest = d.manifest || null; S.plan = d.plan || null; S.jobs = d.jobs || []; S.activity = d.activity || [];
  window.dispatchEvent(new CustomEvent('ps-data', { detail: { slug: S.slug } }));
}
