// صفحهٔ پروژهها: فهرست واقعی، آماری واقعی، ساخت و عملیات پروژه.
import { S, $, esc, icon, api, fmtDate, refreshProject } from './core.js';
import { toast, openDrawer, confirmDialog, emptyState, modal } from './ui.js';
import { statusLine } from './health.js';
import { setPage } from './core.js';

function slugify(s) {
  return String(s || '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^[-\d]+|[-]+$/g, '').slice(0, 48).replace(/-$/, '');
}

function projectState(p) {
  if (p.slug === S.slug && S.busy) return ['در حال تولید', 'badge-brand'];
  const r = S.slug === p.slug ? S.report : null;
  if (r?.summary?.FAIL) return ['دارای خطا', 'badge-error'];
  if (r && (r.summary.PASS || 0) > 0) return ['آمادهٔ تست', 'badge-success'];
  return ['پیشنویس', ''];
}

export const FRIENDLY = { 'wordpress-basic': 'افزونهٔ وردپرس', 'woocommerce-extension': 'افزونهٔ ووکامرس', 'messaging-bot': 'ربات پیامرسان', 'browser-extension': 'افزونهٔ مرورگر', 'vscode-extension': 'ابزار VS Code', 'obsidian-plugin': 'افزونهٔ Obsidian', 'figma-plugin': 'افزونهٔ Figma', 'dev-tooling': 'ابزار خط فرمان' };
const STEP_FA = { DRAFT: 'پیشنویس', PLANNING: 'در حال برنامهريزی', GENERATING: 'در حال ساخت', GENERATED: 'ساخته شد', VALIDATING: 'در حال بررسی', TESTING: 'در حال تست', PREVIEW_READY: 'پیشنمایش آماده', PACKAGING: 'آمادهسازی فایل', READY: 'آماده', PUBLISHED: 'تحویلشده', FAILED: ' نیازمند اصلاح', BLOCKED: 'منتظر رفع محدودیت' };
export function render() {
  const sel = $('project-filter');
  if (sel && sel.options.length <= 1 && S.types) { for (const t of S.types) { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; sel.appendChild(o); } }
  const q = ($('project-search')?.value || '').trim().toLowerCase();
  const fam = $('project-filter')?.value || '';
  const ps = S.projects.filter((p) => (!q || (p.name + ' ' + p.slug).toLowerCase().includes(q)) && (!fam || p.target === fam));
  const withReport = ps.filter((p) => p.slug === S.slug && S.report).length;
  $('project-stats').innerHTML = [
    [ps.length, 'پروژه'], [ps.filter((p) => p.slug === S.slug && S.report?.summary?.PASS).length, 'بررسی Pass'],
    [withReport ? 1 : 0, 'آمادهٔ خروجی'], [S.gh?.ok ? 1 : 0, 'GitHub متصل'],
  ].map(([v, l]) => `<div class="stat"><span class="value">${v}</span><span class="label">${esc(l)}</span></div>`).join('');

  const grid = $('project-grid');
  if (!ps.length) {
    grid.innerHTML = `<div style="grid-column:1/-1">${emptyState({
      title: 'اولین افزونهات را بساز',
      text: 'یک پروژهٔ خالی از قالب وردپرس شروع کن، سپس با نوشتن درخواست، فایلها را تولید کن.',
      svg: 'layers',
      action: `<button class="btn" id="empty-create">${icon('plus')}ساخت افزونه</button>`,
    })}<div class="grid grid-2" style="margin-top:16px">
      ${suggestion('کد شورتکد ساده', 'یک شورتکد ساده برای نمایش متن', true)}
      ${suggestion('ابزار مدیریت وردپرس', 'صفحهٔ تنظیمات با nonce و capability', true)}
      ${suggestion('قابلیت سفارشی ووکامرس', 'پشتیبانی از ووکامرس', false)}
    </div></div>`;
    $('empty-create')?.addEventListener('click', openCreate);
    grid.querySelectorAll('[data-suggest]').forEach((b) => b.addEventListener('click', () => openCreate(b.dataset.suggest)));
    return;
  }

  grid.innerHTML = ps.map((p) => {
    const [state, cls] = projectState(p);
    return `<article class="card card-hover project-card" data-slug="${esc(p.slug)}">
      <div class="row"><span class="project-icon">${icon('package')}</span><div style="min-width:0"><h3 class="project-name">${esc(p.name)}</h3><span class="project-slug">${esc(p.slug)}</span></div></div>
      <div class="project-meta"><span class="badge">${icon('layers')} ${esc(S.advanced ? (p.target || '—') : (FRIENDLY[p.target] || 'محصول'))}</span><span class="badge ${cls}">${esc(S.advanced ? state : (STEP_FA[p.status] || p.status || 'پیشنویس'))}</span></div>
      <div class="hint">آخرین تغییر: ${esc(fmtDate(p.updatedAt))} · ${esc(fmtDate(p.createdAt))}</div>
      <div class="project-footer"><button class="btn btn-sm" data-open="${esc(p.slug)}">ادامهٔ ساخت ${icon('arrow')}</button><button class="icon-btn" data-menu="${esc(p.slug)}" aria-label="عملیات ${esc(p.name)}">${icon('more')}</button></div>
    </article>`;
  }).join('');
  grid.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', async () => {
    await select(b.dataset.open); setPage('build');
  }));
  grid.querySelectorAll('[data-menu]').forEach((b) => b.addEventListener('click', () => projectMenu(b.dataset.menu)));
}

function suggestion(title, text, enabled) {
  return `<button class="suggestion" data-suggest="${esc(title)}" ${enabled ? '' : 'disabled'}>
    ${icon(enabled ? 'zap' : 'clock')}<span><strong>${esc(title)}</strong><span>${esc(text)}${enabled ? '' : ' · بهزودی'}</span></span></button>`;
}

export async function select(slug) {
  const d = await api(`/api/projects/${encodeURIComponent(slug)}`);
  S.slug = slug; S.project = d.project; S.files = d.files || []; S.chat = d.chat || []; S.report = d.report || null;
  S.manifest = d.manifest || null; S.plan = d.plan || null; S.jobs = d.jobs || []; S.activity = d.activity || [];
  $('active-project').textContent = d.project.name;
  window.dispatchEvent(new CustomEvent('ps-project', { detail: { slug } }));
  render();
}

export async function load() {
  try {
    const d = await api('/api/bootstrap');
    S.projects = d.projects || []; S.gh = d.github || null; S.runtime = d.runtime || null;
    S.busy = !!d.busy;
    try { S.types = (await api('/api/project-types')).types || []; } catch {}
    try { S.aiPreview = await api('/api/ai/preview-key'); } catch {}
    try { S.aiProviders = (await api('/api/ai/providers')).providers || []; } catch {}
    render();
    if (!S.slug && S.projects.length) await select(S.projects[0].slug);
    else if (S.slug) await refreshProject();
  } catch (e) { toast(e.message, 'error'); }
}

export function openCreate(preset = '') {
  const defaultName = preset || '';
  openDrawer('ساخت پروژهٔ جدید', `
    <form id="create-project-form">
      <label class="field"><span>نام فارسی پروژه</span><input class="input" id="new-name" value="${esc(defaultName)}" maxlength="120" required placeholder="مثلاً سلام استودیو"></label>
      <label class="field"><span>slug انگلیسی</span><input class="input mono" id="new-slug" maxlength="50" required dir="ltr" placeholder="my-first-plugin"></label>
      <p class="hint"> slug فقط حروف کوچک انگلیسی، عدد و خط تیره است. با تغییر نام، slug بهروز نمیشود.</p>
      <button class="btn btn-primary" type="submit" style="width:100%;margin-top:8px">${icon('plus')}ساخت پروژه</button>
    </form>`, (root, close) => {
    const name = root.querySelector('#new-name');
    const slug = root.querySelector('#new-slug');
    name.addEventListener('input', () => { if (!slug.dataset.touched) slug.value = slugify(name.value); });
    slug.addEventListener('input', () => { slug.dataset.touched = '1'; });
    root.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const d = await api('/api/projects/create', { method: 'POST', body: { name: name.value, slug: slug.value, type: 'wordpress' } });
        close(); toast('پروژه ساخته شد', 'success');
        await load(); await select(d.project.slug); setPage('build');
      } catch (err) { toast(err.message, 'error'); }
    });
  });
}

export function projectMenu(slug) {
  const p = S.projects.find((x) => x.slug === slug);
  openDrawer('عملیات پروژه', `
    <p class="hint">${esc(p?.name || slug)}</p>
    <button class="nav-item" data-act="rename">${icon('edit')}<span>تغییر نام</span></button>
    <button class="nav-item" data-act="duplicate">${icon('copy')}<span>کپی پروژه</span></button>
    <button class="nav-item" data-act="zip">${icon('download')}<span>دریافت ZIP</span></button>
    <button class="nav-item" data-act="output">${icon('package')}<span>رفتن به خروجی</span></button>
    <div class="divider"></div>
    <button class="nav-item" data-act="delete">${icon('trash')}<span>حذف پروژه</span></button>`, (root, close) => {
    root.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
      const act = b.dataset.act;
      if (act === 'duplicate') {
        close();
        modal({ title: 'کپی پروژه', body: '<label class="field"><span>slug جدید</span><input class="input mono" id="dup-slug" dir="ltr" value="' + esc(slug + '-copy') + '"></label><label class="field"><span>نام</span><input class="input" id="dup-name" value="' + esc((p?.name || slug) + ' (کپی)') + '"></label>', onConfirm: async (w) => {
          await api(`/api/projects/${encodeURIComponent(slug)}/duplicate`, { method: 'POST', body: { slug: w.querySelector('#dup-slug').value.trim(), name: w.querySelector('#dup-name').value } });
          toast('پروژه کپی شد', 'success');
          await load();
        } });
        return;
      }
      if (act === 'zip') { close(); window.location.href = `/api/zip/${encodeURIComponent(slug)}`; return; }
      if (act === 'output') { close(); await select(slug); setPage('output'); return; }
      if (act === 'rename') {
        close();
        modal({ title: 'تغییر نام پروژه', body: `<label class="field"><span>نام جدید</span><input class="input" id="rename-val" value="${esc(p?.name || '')}"></label>`, onConfirm: async (w) => {
          const v = w.querySelector('#rename-val').value;
          await api(`/api/projects/${encodeURIComponent(slug)}`, { method: 'PATCH', body: { name: v } });
          toast('نام پروژه بهروز شد', 'success'); await load(); if (S.slug === slug) await select(slug);
        } });
        return;
      }
      if (act === 'delete') {
        close();
        confirmDialog({ title: 'حذف پروژه', body: `<p>پروژهٔ <b dir="ltr">${esc(slug)}</b> و تمام فایلها و تاریخچهٔ آن حذف میشود. این عمل قابل بازگشت نیست.</p>`, confirmText: 'حذف پروژه', onConfirm: async () => {
          await api(`/api/projects/${encodeURIComponent(slug)}`, { method: 'DELETE', body: { confirm: true } });
          if (S.slug === slug) { S.slug = null; S.project = null; S.report = null; }
          toast('پروژه حذف شد', 'success'); await load();
        } });
      }
    }));
  });
}

export function initProjects() {
  $('new-project-btn').innerHTML = `${icon('plus')}<span>ساخت افزونهٔ جدید</span>`;
  $('new-project-btn').addEventListener('click', () => openCreate());
  $('import-project-btn').innerHTML = `${icon('upload')}<span>واردکردن پروژه</span>`;
  $('import-hint').textContent = 'واردکردن در نسخهٔ حاضر پیاده نشده است.';
  $('project-search')?.addEventListener('input', render);
  $('project-filter')?.addEventListener('change', render);
}
