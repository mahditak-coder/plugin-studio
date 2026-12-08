// صفحات تنظیمات، وضعیت سرویسها و درباره: فقط اطلاعات واقعی.
import { S, $, esc, icon, api } from './core.js';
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
    <label class="suggestion"><input type="checkbox" id="advanced-mode" ${S.advanced ? 'checked' : ''}><span><strong>حالت پیشرفته</strong><span>همهٔ صفحهها و گزینههای فنی را نشان میدهد.</span></span></label>
    <div class="divider"></div>
    <div class="card-head"><h3 class="card-title">کلید آزمایشی پیش‌نمایش AI</h3><span class="badge ${S.aiPreview?.configured ? 'badge-success' : ''}">${S.aiPreview?.configured ? 'تنظیم شده ' + esc(S.aiPreview.masked) : 'تنظیم نشده'}</span></div>
    <p class="hint">این کلید فقط برای پیش‌نمایش در خود استودیو است و در فضای محلی (workspace/ai-preview.json) ذخیره می‌شود؛ هرگز داخل پروژه، scaffold یا ZIP نمی‌رود.</p>
    <label class="field"><span>Provider</span><select id="ai-prev-provider" class="select">${(S.aiProviders || []).map((p) => `<option value="${esc(p.id)}" ${S.aiPreview?.providerId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    <label class="field"><span>کلید (ماسک می‌شود)</span><input id="ai-prev-key" type="password" class="input mono" autocomplete="off" placeholder="sk-..."></label>
    <div class="row"><button class="btn btn-sm" id="ai-prev-save">ذخیره</button><button class="btn btn-sm" id="ai-prev-test">تست واقعی</button><button class="btn btn-sm btn-danger" id="ai-prev-del">حذف کلید</button></div>
    <div class="log-box" id="ai-prev-out" style="margin-top:8px;min-height:2em">بدون کلید، پیش‌نمایش AI وضعیت BLOCKED می‌گیرد و پاسخ ساختگی نمی‌دهد.</div>
  </div>`;
  bindAiPreview();
  $('advanced-mode')?.addEventListener('change', (e) => { localStorage.setItem('ps_advanced', e.target.checked ? '1' : '0'); location.reload(); });
}

function bindAiPreview() {
  const save = $('ai-prev-save'), del = $('ai-prev-del'), test = $('ai-prev-test'), out = $('ai-prev-out');
  save?.addEventListener('click', async () => {
    try {
      S.aiPreview = await api('/api/ai/preview-key', { method: 'POST', body: { providerId: $('ai-prev-provider').value, key: $('ai-prev-key').value } });
      $('ai-prev-key').value = '';
      out.textContent = 'کلید آزمایشی ذخیره شد: ' + S.aiPreview.masked;
      renderSettings();
    } catch (e) { out.textContent = 'خطا: ' + e.message; }
  });
  del?.addEventListener('click', async () => {
    S.aiPreview = await api('/api/ai/preview-key', { method: 'DELETE' });
    out.textContent = 'کلید آزمایشی حذف شد.';
    renderSettings();
  });
  test?.addEventListener('click', async () => {
    out.textContent = 'در حال ارسال درخواست واقعی…';
    try {
      const r = await api('/api/ai/preview', { method: 'POST', body: { prompt: 'پاسخ کوتاه فارسی بده: اتصال برقرار است', providerId: $('ai-prev-provider').value } });
      out.textContent = r.ok ? 'پاسخ واقعی: ' + r.text : r.status + ': ' + r.message;
    } catch (e) { out.textContent = 'خطا: ' + e.message; }
  });
}

export function renderProduct() {
  const host = $('product-content');
  if (!host) return;
  if (!S.project) { host.innerHTML = '<p class="hint">ابتدا یک پروژه انتخاب کنید.</p>'; return; }
  const p = S.manifest?.product || {};
  const field = (id, label, value, area = false) => area
    ? `<label class="field"><span>${esc(label)}</span><textarea class="textarea" id="${id}">${esc(value || '')}</textarea></label>`
    : `<label class="field"><span>${esc(label)}</span><input class="input" id="${id}" value="${esc(value || '')}"></label>`;
  host.innerHTML = `<div class="card">
    ${field('pr-title', 'عنوان محصول', p.title)}
    ${field('pr-short', 'توضیح کوتاه', p.shortDescription)}
    ${field('pr-long', 'توضیح کامل', p.longDescription, true)}
    ${field('pr-features', 'ویژگی‌ها (هر خط یک مورد)', (p.features || []).join('\n'), true)}
    ${field('pr-requirements', 'پیش‌نیازها (هر خط یک مورد)', (p.requirements || []).join('\n'), true)}
    ${field('pr-version', 'نسخه (semver)', p.version || '1.0.0')}
    ${field('pr-category', 'دسته‌بندی', p.category)}
    ${field('pr-tags', 'تگ‌ها (با کاما)', (p.tags || []).join(', '))}
    ${field('pr-demo', 'آدرس دمو', p.demoUrl)}
    <button class="btn btn-primary" id="product-save">ذخیرهٔ پروفایل</button>
  </div>
  <div class="card" style="margin-top:16px"><div class="card-head"><h3 class="card-title">تاریخچهٔ فعالیت</h3><span class="badge">${(S.activity || []).length} رویداد</span></div>
    ${(S.activity || []).slice(-40).reverse().map((a) => `<div class="activity-item"><span class="activity-time">${esc(String(a.at || '').slice(11, 19))}</span><span>${esc(a.message || a.kind)} · ${esc(a.status || '')}</span></div>`).join('') || '<p class="hint">رویدادی ثبت نشده است.</p>'}
  </div>`;
  $('product-save').addEventListener('click', async () => {
    try {
      await api(`/api/projects/${encodeURIComponent(S.slug)}/manifest`, { method: 'PATCH', body: { product: {
        title: $('pr-title').value, shortDescription: $('pr-short').value, longDescription: $('pr-long').value,
        features: $('pr-features').value.split('\n').map((x) => x.trim()).filter(Boolean),
        requirements: $('pr-requirements').value.split('\n').map((x) => x.trim()).filter(Boolean),
        version: $('pr-version').value.trim() || '1.0.0', category: $('pr-category').value,
        tags: $('pr-tags').value.split(',').map((x) => x.trim()).filter(Boolean), demoUrl: $('pr-demo').value,
      } } });
      const d = await api(`/api/projects/${encodeURIComponent(S.slug)}`);
      S.manifest = d.manifest; S.activity = d.activity || [];
      renderProduct();
    } catch (e) { alert(e.message); }
  });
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
