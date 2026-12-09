// خانه و تحویل: دو صفحهٔ سادهٔ حالت پیش‌فرض، فقط با دادهٔ واقعی پروژه‌ها.
import { S, $, esc, icon, setPage } from './core.js';
import { FRIENDLY } from './projects.js';

const ACTIVE = ['PLANNING', 'GENERATING', 'VALIDATING', 'TESTING', 'PACKAGING'];
const DONE = ['READY', 'PUBLISHED', 'PREVIEW_READY'];

function row(p) {
  return `<button class="item" data-open="${esc(p.slug)}">
    <div>${esc(p.name)}</div>
    <div class="meta">${esc(FRIENDLY[p.target] || 'محصول')} · ${esc(p.status || 'DRAFT')}</div>
  </button>`;
}

export function renderHome() {
  const host = $('home-content');
  if (!host) return;
  const sorted = [...(S.projects || [])].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const active = sorted.filter((p) => ACTIVE.includes(p.status));
  const done = sorted.filter((p) => DONE.includes(p.status));
  host.innerHTML = `
    <div class="home-hero">
      <h2>سلام 👋</h2>
      <p class="hint">ایده‌ات را به زبان ساده بگو؛ استودیو سؤال می‌پرسد، می‌سازد، تست می‌کند و فایل نهایی را می‌دهد.</p>
      <button class="btn btn-primary" id="home-new">${icon('plus')}ساخت محصول جدید</button>
      ${S.slug ? `<button class="btn" id="home-continue">ادامهٔ آخرین پروژه</button>` : ''}
    </div>
    <div class="section-head"><h2>در حال ساخت</h2></div>
    <div class="list">${active.map(row).join('') || '<p class="hint">چیزی در حال ساخت نیست.</p>'}</div>
    <div class="section-head"><h2>پروژه‌های اخیر</h2></div>
    <div class="list">${sorted.slice(0, 6).map(row).join('') || '<p class="hint">هنوز پروژه‌ای نساخته‌ای.</p>'}</div>
    <div class="section-head"><h2>محصولات تکمیل‌شده</h2></div>
    <div class="list">${done.map(row).join('') || '<p class="hint">محصولی تکمیل نشده است.</p>'}</div>`;

  $('home-new')?.addEventListener('click', () => { setPage('conversation'); setTimeout(() => $('conv-input')?.focus(), 50); });
  $('home-continue')?.addEventListener('click', async () => {
    setPage('conversation');
    const { openConversation } = await import('./conversation.js');
    await openConversation(S.slug);
  });
  host.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', async () => {
    const { select } = await import('./projects.js');
    await select(b.dataset.open);
    setPage('conversation');
    const { openConversation } = await import('./conversation.js');
    await openConversation(b.dataset.open);
  }));
}

export function renderDelivery() {
  const host = $('delivery-content');
  if (!host) return;
  const items = (S.projects || []).filter((p) => p.lastBuild || DONE.includes(p.status));
  host.innerHTML = items.length ? items.map((p) => `
    <div class="card">
      <div class="card-head"><h3 class="card-title">${esc(p.name)}</h3><span class="badge">${esc(FRIENDLY[p.target] || 'محصول')}</span></div>
      <div class="kv"><span class="k">وضعیت</span><span class="v">${esc(p.status || 'DRAFT')}</span></div>
      <div class="kv"><span class="k">آخرین فایل</span><span class="v">${esc(p.lastBuild || 'ساخته نشده')}</span></div>
      ${p.repoUrl ? `<div class="kv"><span class="k">مخزن</span><span class="v"><a href="${esc(p.repoUrl)}" target="_blank" rel="noopener">${esc(p.repoUrl.replace('https://github.com/', ''))}</a></span></div>` : ''}
      <div class="row" style="margin-top:8px">
        <button class="btn btn-primary btn-sm" data-dl="${esc(p.slug)}">${icon('download')}دریافت فایل</button>
        ${p.repoUrl ? `<a class="btn btn-sm" href="${esc(p.repoUrl)}" target="_blank" rel="noopener">${icon('github')}مخزن</a>` : ''}
      </div>
    </div>`).join('')
    : `<div class="empty"><h3>هنوز محصولی آماده نیست</h3><p>پس از ساخت و تأیید، فایل خروجی و لینک مخزن اینجا قرار می‌گیرد.</p><button class="btn" id="delivery-new">ساخت محصول</button></div>`;
  host.querySelectorAll('[data-dl]').forEach((b) => b.addEventListener('click', () => { window.location.href = `/api/zip/${encodeURIComponent(b.dataset.dl)}`; }));
  $('delivery-new')?.addEventListener('click', () => setPage('conversation'));
}
