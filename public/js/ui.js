// کامپوننتهای تعاملی: Toast، Modal، Drawer، Confirm، Badge و EmptyState.
import { $, esc, icon } from './core.js';

let toastTimer;
export function toast(message, kind = '') {
  const root = $('toast-root');
  root.innerHTML = `<div class="toast ${kind}" role="status"><span>${esc(message)}</span></div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { root.innerHTML = ''; }, 4200);
}

let activeModal = null;
export function closeModal() {
  if (!activeModal) return;
  activeModal.remove();
  activeModal = null;
  document.removeEventListener('keydown', onKey);
}

function onKey(e) {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Tab' && activeModal) {
    const f = [...activeModal.querySelectorAll('button,input,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled);
    if (!f.length) return;
    const first = f[0], last = f.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}

export function modal({ title, body, confirmText = 'تأیید', cancelText = 'انصراف', danger = false, onConfirm }) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <h3>${esc(title)}</h3><div class="modal-body">${body}</div>
    <div class="modal-actions"><button class="btn" data-act="cancel">${esc(cancelText)}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="ok">${esc(confirmText)}</button></div>
  </div>`;
  $('modal-root').appendChild(wrap);
  activeModal = wrap;
  document.addEventListener('keydown', onKey);
  wrap.querySelector('[data-act="cancel"]').addEventListener('click', closeModal);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeModal(); });
  wrap.querySelector('[data-act="ok"]').addEventListener('click', async () => {
    try { await onConfirm?.(wrap); closeModal(); } catch (e) { toast(e.message, 'error'); }
  });
  setTimeout(() => wrap.querySelector('[data-act="ok"]')?.focus(), 30);
  return wrap;
}

export function confirmDialog({ title, body, confirmText = 'تأیید', danger = true, onConfirm }) {
  return modal({ title, body, confirmText, danger, onConfirm });
}

let closeDrawerFn = null;
export function openDrawer(title, contentHtml, onMount) {
  closeDrawer();
  const root = $('drawer-root');
  root.innerHTML = `<div class="backdrop"></div><aside class="drawer open" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="drawer-head"><h3 class="card-title">${esc(title)}</h3><button class="icon-btn" data-close aria-label="بستن">${icon('close')}</button></div>
    <div>${contentHtml}</div></aside>`;
  const close = () => { root.innerHTML = ''; closeDrawerFn = null; document.removeEventListener('keydown', onEsc); };
  const onEsc = (e) => { if (e.key === 'Escape') close(); };
  closeDrawerFn = close;
  root.querySelector('.backdrop').addEventListener('click', close);
  root.querySelector('[data-close]').addEventListener('click', close);
  document.addEventListener('keydown', onEsc);
  onMount?.(root.querySelector('.drawer'), close);
}
export function closeDrawer() { closeDrawerFn?.(); }

export function openMoreMenu() {
  const items = [
    ['files', 'فایلها', 'folder'], ['settings', 'تنظیمات', 'settings'],
    ['services', 'وضعیت سرویسها', 'activity'], ['about', 'دربارهٔ استودیو', 'info'],
  ];
  openDrawer('بیشتر', items.map(([id, label, ic]) =>
    `<button class="nav-item" data-nav="${id}">${icon(ic)}<span>${esc(label)}</span></button>`).join(''),
    (root, close) => root.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => { close(); window.dispatchEvent(new CustomEvent('ps-go', { detail: b.dataset.nav })); })));
}

const STATUS_ICON = { PASS: 'success', FAIL: 'error', BLOCKED: 'warning', NOT_RUN: 'clock', RUNNING: 'spinner' };
const STATUS_CLASS = { PASS: 'badge-success', FAIL: 'badge-error', BLOCKED: 'badge-warning', NOT_RUN: '', RUNNING: 'badge-brand' };
export function statusBadge(status, label = status) {
  const ic = STATUS_ICON[status] || 'info';
  const inner = ic === 'spinner' ? '<span class="spinner"></span>' : icon(ic);
  return `<span class="badge ${STATUS_CLASS[status] || ''}">${inner}${esc(label)}</span>`;
}

export function emptyState({ title, text, action = '', svg = 'folder' }) {
  const art = `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
    <rect x="10" y="22" width="76" height="54" rx="10"/><path d="M10 38h76M22 30h.01M32 30h.01"/>
    <path d="M43 48h9a6 6 0 0 1 0 12h-9V48Zm0 12v14"/>
    <path d="m62 56 4 4-4 4M72 54v6"/></svg>`;
  return `<div class="empty">${art}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action}<div class="hint" style="margin-top:14px"><span data-brand-name>Plugin Studio</span></div></div>`;
}

export function disabledReason(reason) {
  return reason ? `<span class="hint">علت: ${esc(reason)}</span>` : '';
}
