// صفحات تنظیمات، وضعیت سرویسها و درباره: فقط اطلاعات واقعی.
import { S, $, esc, icon } from './core.js';
import { statusBadge } from './ui.js';

function kv(k, v) { return `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${esc(v ?? '—')}</span></div>`; }

export function renderSettings() {
  const b = S.brand || {};
  $('settings-content').innerHTML = `<div class="card">
    <div class="card-head"><h3 class="card-title">هویت استودیو</h3><span class="badge badge-brand">${esc(b.version || '1.0.0')}</span></div>
    ${kv('نام محصول', b.name)}${kv('شعار', b.tagline)}${kv('منبع برند', 'config/brand.json')}
    <div class="divider"></div>
    <div class="card-head"><h3 class="card-title">موتور تولید کد</h3></div>
    ${kv('مدل فعال', S.model || S.health?.model)}${kv('وضعیت', S.health?.state)}
    ${kv('آخرین بررسی', S.health?.checkedAt)}
    <p class="hint">برای تغییر مدل، متغیر OPENCODE_MODEL را در .env تنظیم کنید و استودیو را مجدداً اجرا کنید.</p>
    <div class="divider"></div>
    <p class="hint">بستن و بازکردن استودیو وضعیت پروژهها را حفظ میکند؛ فایلها در workspace/projects ذخیره میشوند.</p>
  </div>`;
}

export function renderServices() {
  const h = S.health || {}, e = h.engine || {}, r = S.runtime || {};
  $('services-content').innerHTML = `<div class="grid grid-2">
    <div class="card"><div class="card-head"><h3 class="card-title">موتور OpenCode</h3>${statusBadge(h.state === 'ready' ? 'PASS' : h.state === 'generating' ? 'RUNNING' : 'FAIL', h.state || '—')}</div>
      ${kv('نسخه', e.version)}${kv('مدل', h.model)}${kv('زمان بررسی', h.checkedAt)}
      ${e.error ? `<div class="log-box" style="margin-top:8px">${esc(e.error)}</div>` : ''}
      <p class="hint">پیام خطا دقیقاً از فرمان واقعی موتور است؛ پاسخ ساختگی وجود ندارد.</p></div>
    <div class="card"><div class="card-head"><h3 class="card-title">محیط اجرا</h3>${statusBadge('PASS', 'لوپبک')}</div>
      ${kv('Node', r.node)}${kv('معماری', r.arch)}${kv('آدرس استودیو', location.origin)}
      ${kv('WordPress Playground', 'playground.wordpress.net')}
      <p class="hint">اتصال فقط از 127.0.0.1 پذیرفته میشود.</p></div>
    <div class="card"><div class="card-head"><h3 class="card-title">GitHub CLI</h3>${statusBadge(S.gh?.ok ? 'PASS' : 'FAIL', S.gh?.ok ? 'متصل' : 'متصل نیست')}</div>
      ${kv('حساب', S.gh?.account)}${kv('دسترسی پیشفرض', 'private')}
      <p class="hint">برای اتصال: gh auth login</p></div>
    <div class="card"><div class="card-head"><h3 class="card-title">ذخیرهسازی</h3>${statusBadge('PASS', 'فایلمحور')}</div>
      ${kv('پروژهها', S.projects.length)}${kv('آخرین ذخیره', S.project?.updatedAt)}
      ${kv('پشتیبان', 'workspace/projects')}</div>
  </div>`;
}

export function renderAbout() {
  const b = S.brand || {};
  $('about-content').innerHTML = `<div class="card">
    <div class="row"><span class="project-icon">${icon('zap')}</span><div><h3 class="card-title">${esc(b.name)}</h3><p class="hint">${esc(b.tagline)}</p></div></div>
    <p>${esc(b.description)}</p>
    <div class="divider"></div>
    <h3 class="card-title">مرز امنیتی</h3>
    <p class="hint">جدابودن پوشهٔ sandbox امنیتی نیست. کد تولیدشده را باید مانند یک برنامهٔ ناشناس و بیاعتماد در نظر بگیرید.</p>
    <h3 class="card-title" style="margin-top:16px">اجرای پایدار روی اندروید</h3>
    <p class="hint">برای جلوگیری از توقف فرایند هنگام تولید طولانی، از termux-wake-lock استفاده کنید و Phantom Process Killer را در تنظیمات توسعهدهنده اندروید غیرفعال نمایید.</p>
    <h3 class="card-title" style="margin-top:16px">محدودیتها</h3>
    <p class="hint">ووکامرس و افزونهٔ مرورگر در نسخهٔ حاضر پیاده نشدهاند. Playground جایگزین تست روی هاست واقعی نیست.</p>
  </div>`;
}

export function renderInfo() { renderSettings(); renderServices(); renderAbout(); }
