// Drawer تاریخچهٔ گفتوگوها: مستقل، با نامگذاری و حذف تأییدشده.
import { $, esc, api, icon } from './core.js';
import { startNewChat, openConversation, currentSlug } from './conversation.js';
import { toast } from './ui.js';

const STAGE_FA = {
  EMPTY: 'جدید', DISCOVERY: 'در حال تحلیل', CLARIFICATION: 'نیازمند پاسخ', PLAN_READY: 'طرح آماده',
  AWAITING_APPROVAL: 'منتظر تأیید', BUILDING: 'در حال ساخت', TESTING: 'در حال تست', PREVIEW_READY: 'آمادهٔ بررسی',
  REVISION: 'در حال اصلاح', FINAL_APPROVAL: 'تأیید نهایی', PUBLISHING: 'در حال انتشار', DELIVERED: 'تحویلشده', FAILED: 'متوقف',
};

let open = false;

function setOpen(v) {
  open = v;
  $('history-drawer')?.classList.toggle('hidden', !v);
  $('history-overlay')?.classList.toggle('hidden', !v);
  if (v) load();
}

async function load() {
  const host = $('history-list');
  if (!host) return;
  host.innerHTML = '<p class="hint">در حال بارگذاری…</p>';
  try {
    const { items } = await api('/api/conversations');
    const current = currentSlug();
    host.innerHTML = items.length ? items.map((c) => `
      <div class="history-item ${c.slug === current ? 'open' : ''}">
        <button class="title" data-open="${esc(c.slug)}">${esc(c.title)}<span class="meta">${esc(STAGE_FA[c.stage] || c.stage || '')}</span></button>
        <button class="icon-btn" data-rename="${esc(c.slug)}" aria-label="تغییر نام" title="تغییر نام"></button>
        <button class="icon-btn" data-delete="${esc(c.slug)}" aria-label="حذف" title="حذف"></button>
      </div>`).join('') : '<p class="hint">هنوز گفتوگویی وجود ندارد. ایدهات را بنویس تا شروع کنیم.</p>';
    host.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', async () => {
      try { await openConversation(b.dataset.open); setOpen(false); } catch (e) { toast(e.message, 'error'); }
    }));
    host.querySelectorAll('[data-rename]').forEach((b) => {
      b.innerHTML = icon('edit');
      b.addEventListener('click', async () => {
        const title = window.prompt('نام گفتوگو:', '');
        if (!title?.trim()) return;
        try { await api(`/api/conversations/${encodeURIComponent(b.dataset.rename)}`, { method: 'PATCH', body: { title: title.trim() } }); await load(); }
        catch (e) { toast(e.message, 'error'); }
      });
    });
    host.querySelectorAll('[data-delete]').forEach((b) => {
      b.innerHTML = icon('trash');
      b.addEventListener('click', async () => {
        if (!window.confirm('این گفتوگو حذف شود؟ این عمل قابل بازگشت نیست.')) return;
        try {
          await api(`/api/conversations/${encodeURIComponent(b.dataset.delete)}`, { method: 'DELETE', body: { confirm: true } });
          if (currentSlug() === b.dataset.delete) startNewChat();
          await load();
        } catch (e) { toast(e.message, 'error'); }
      });
    });
  } catch (e) { host.innerHTML = `<p class="hint">بارگذاری تاریخچه ممکن نشد: ${esc(e.message)}</p>`; }
}

export function initHistory() {
  $('nav-toggle')?.addEventListener('click', () => setOpen(!open));
  $('history-close')?.addEventListener('click', () => setOpen(false));
  $('history-overlay')?.addEventListener('click', () => setOpen(false));
  $('history-new')?.addEventListener('click', () => { startNewChat(); setOpen(false); $('conv-input')?.focus(); });
  $('history-projects')?.addEventListener('click', async () => {
    const { setPage } = await import('./core.js');
    setPage('projects'); setOpen(false);
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) setOpen(false); });
  window.addEventListener('ps-history-refresh', () => { if (open) load(); });
}
