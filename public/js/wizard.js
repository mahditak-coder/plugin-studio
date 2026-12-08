// Wizard ساخت: تمام گزینهها از Type/Capability Registry و Adapter میآیند، نه hardcode.
import { S, $, esc, icon, api } from './core.js';
import { openDrawer, toast } from './ui.js';

const state = { step: 1, idea: '', types: [], typeId: null, subtype: null, browsers: ['chrome'], caps: [], plan: null, project: null, suggestion: null, language: 'js', mode: 'quick', aiProvider: 'openai-compatible', aiSuggest: [], providers: [] };
const TITLES = ['ایده', 'پلتفرم', 'نوع افزونه', 'قابلیتها', 'Build Plan', 'تولید'];
let root = null;

function safeSlug() {
  return `plugin-${Date.now().toString(36).slice(-6)}`;
}

async function loadTypes() {
  const d = await api('/api/project-types');
  state.types = d.types || [];
  try { state.providers = (await api('/api/ai/providers')).providers || []; } catch {}
  if (!state.typeId && state.types[0]) state.typeId = state.types[0].id;
}

function type() { return state.types.find((t) => t.id === state.typeId) || null; }

async function suggest() {
  if (!state.idea.trim()) return;
  try {
    const d = await api(`/api/project-types/suggest?idea=${encodeURIComponent(state.idea)}`);
    state.suggestion = d;
    if (d.typeId && (!state.typeId || state.step === 1)) state.typeId = d.typeId;
    const a = await api(`/api/ai/suggest?idea=${encodeURIComponent(state.idea)}`);
    state.aiSuggest = (a.recipes || []).map((r) => r.id);
  } catch {}
}

function stepper() {
  return `<div class="stepper" style="margin-bottom:16px">${TITLES.map((t, i) => {
    const n = i + 1;
    return `<div class="step ${n === state.step ? 'active' : n < state.step ? 'done' : ''}"><span class="dot">${n < state.step ? '✓' : n}</span><span>${esc(t)}</span></div>`;
  }).join('')}</div>`;
}

function body() {
  const t = type();
  if (state.step === 1) return `
    <div class="row" style="margin-bottom:8px"><button class="chip" data-mode="quick" aria-pressed="${state.mode === 'quick'}">سریع</button><button class="chip" data-mode="advanced" aria-pressed="${state.mode === 'advanced'}">پیشرفته</button><span class="hint">حالت سریع فقط ایده را می‌گیرد؛ پیشرفته همهٔ گزینه‌ها را نشان می‌دهد.</span></div>
    <label class="field"><span>ایدهٔ خود را به فارسی بنویسید</span><textarea class="textarea" id="w-idea" rows="5" placeholder="مثلاً افزونهای بساز که با شورتکد متن سلام را نمایش دهد">${esc(state.idea)}</textarea></label>
    <p class="hint" id="w-suggest">${state.suggestion ? (state.suggestion.ambiguous ? 'پیشنهاد مبهم: ' + esc(state.suggestion.reason || '') + ' در مرحلهٔ بعد پلتفرم را انتخاب کنید.' : 'پیشنهاد: ' + esc(state.suggestion.subtypeName || state.suggestion.typeId || 'هیچ') + ' (اعتماد ' + Math.round((state.suggestion.confidence || 0) * 100) + '%) — در مرحلهٔ بعد قابل تغییر است.') : 'پس از نوشتن ایده، نوع مناسب پیشنهاد می‌شود.'}</p>`;
  if (state.step === 2) return `<div class="grid">${state.types.map((x) => `
    <button class="suggestion" data-type="${esc(x.id)}" ${x.enabled === false ? 'disabled' : ''}>
      ${icon(x.icon || 'package')}<span><strong>${esc(x.name)}</strong><span>${esc(x.description)}${x.enabled === false ? ' · بهزودی' : ''}</span></span></button>`).join('')}</div>`;
  if (state.step === 3) return `<div class="grid">${(t?.subtypes || []).map((s) => `
    <button class="suggestion" data-sub="${esc(s.id)}" ${s.enabled === false ? 'disabled' : ''}>
      ${icon('layers')}<span><strong>${esc(s.name || s.id)}</strong><span>${esc(s.description || (s.enabled === false ? 'به‌زودی' : 'زیرنوع فعال'))}${s.dependencies?.length ? ' · نیازمند: ' + esc(s.dependencies.join('، ')) : ''}</span></span></button>`).join('')}</div>${browserSection()}${languageSection()}`;
  if (state.step === 4) return `<div class="grid" id="w-caps">در حال بارگیری قابلیت‌ها…</div>`;
  if (state.step === 5) {
    const p = state.plan || {};
    return `<p class="hint">Build Plan ذخیره شد. با «بازگشت» می‌توانید ایده یا قابلیت‌ها را ویرایش کنید.</p>
      <div class="kv"><span class="k">نوع</span><span class="v">${esc(p.subtypeName || p.subtype || '—')}</span></div>
      <div class="kv"><span class="k">خانواده</span><span class="v">${esc(p.family || '—')}</span></div>
      <div class="kv"><span class="k">مرورگرها</span><span class="v">${esc((p.browsers || []).join(', ') || '—')}</span></div>
      <div class="kv"><span class="k">permissionها</span><span class="v">${esc((p.permissions || []).map((x) => x.name || x).join(', ') || '—')}</span></div>
      ${p.previewLimitations ? `<div class="why">محدودیت پیش‌نمایش: ${esc(p.previewLimitations)}</div>` : ''}
      ${(p.selectionWarnings || []).map((w) => `<div class="why">${esc(w)}</div>`).join('')}
      <div class="kv"><span class="k">دلیل پیشنهاد</span><span class="v">${esc(p.suggestion?.reason || 'انتخاب دستی')}</span></div>
      <div class="kv"><span class="k">وابستگی‌ها</span><span class="v">${esc((p.dependencies || []).join('، ') || 'ندارد')}</span></div>
      <div class="kv"><span class="k">پیش‌نمایش</span><span class="v">${esc(p.previewMethod || '—')}</span></div>
      <div class="kv"><span class="k">تست</span><span class="v">${esc(p.testMethod || '—')}</span></div>
      <div class="hint" style="margin-top:10px">ریسک‌های امنیتی:</div><ul class="hint">${(p.securityRisks || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <div class="hint">معیارهای پذیرش:</div><ul class="hint">${(p.acceptanceCriteria || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <details><summary class="hint" style="cursor:pointer">نمایش کامل JSON</summary><pre class="log-box">${esc(JSON.stringify(p, null, 2))}</pre></details>`;
  }
  return `<p class="hint">پس از تأیید، یک job واقعی با ردیابی وضعیت و لاگ آغاز میشود.</p><div id="w-run" class="status">آمادهٔ تولید</div>`;
}

function browserSection() {
  if (state.typeId !== 'browser-extension' || !state.subtype) return '';
  const st = type()?.subtypes?.find((x) => x.id === state.subtype);
  const warn = st?.id === 'browser-side-panel' && state.browsers.includes('firefox')
    ? '<p class="why">پنل کناری در Firefox پشتیبانی نمی‌شود؛ اگر فقط Firefox انتخاب شود، Build Plan BLOCKED می‌شود.</p>' : '';
  const list = [['chrome', 'Chrome'], ['edge', 'Edge'], ['firefox', 'Firefox']];
  return `<div class="card" style="margin-top:12px">
    <div class="card-title" style="margin-bottom:8px">مرورگر هدف (چند انتخابی)</div>
    <div class="grid grid-2">${list.map(([id, name]) => `<label class="suggestion"><input type="checkbox" data-browser value="${id}" ${state.browsers.includes(id) ? 'checked' : ''}> <span><strong>${name}</strong><span>${id === 'firefox' ? 'MV3 با background.scripts و gecko.id' : 'MV3 با service worker'}</span></span></label>`).join('')}</div>
    ${warn}
    <p class="hint">برای هر مرورگر انتخاب‌شده، هنگام بسته‌بندی یک فایل ZIP جدا ساخته می‌شود.</p>
  </div>`;
}

function languageSection() {
  const langs = type()?.codeLanguages || [];
  if (langs.length < 2) return '';
  return `<div class="card" style="margin-top:12px"><div class="card-title" style="margin-bottom:8px">زبان پروژه</div>
    <select id="w-language" class="select">${langs.map((l) => `<option value="${l}" ${state.language === l ? 'selected' : ''}>${l === 'ts' ? 'TypeScript' : 'JavaScript'}</option>`).join('')}</select>
    <p class="hint">خروجی اجرایی آماده می‌ماند؛ فایل TypeScript برای توسعهٔ تایپ‌شده اضافه می‌شود.</p></div>`;
}

function actions() {
  const back = state.step > 1 ? '<button class="btn" data-act="back">بازگشت</button>' : '';
  const next = state.step < 6 ? '<button class="btn btn-primary" data-act="next">ادامه</button>' : '<button class="btn btn-primary" data-act="generate">تأیید و تولید</button>';
  return `<div class="modal-actions">${back}${next}</div>`;
}

function render() {
  root.innerHTML = `${stepper()}<div>${body()}</div>${actions()}`;
  root.querySelector('[data-act="back"]')?.addEventListener('click', () => { state.step--; render(); });
  root.querySelector('[data-act="next"]')?.addEventListener('click', next);
  root.querySelector('[data-act="generate"]')?.addEventListener('click', generate);
  root.querySelector('#w-idea')?.addEventListener('input', (e) => {
    state.idea = e.target.value;
    clearTimeout(state.suggestTimer);
    state.suggestTimer = setTimeout(async () => { await suggest(); render(); }, 350);
  });
  root.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => {
    state.typeId = b.dataset.type; state.subtype = null; state.step = 3; render();
  }));
  root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { state.mode = b.dataset.mode; render(); }));
  root.querySelector('#w-language')?.addEventListener('change', (e) => { state.language = e.target.value; });
  root.querySelectorAll('[data-browser]').forEach((b) => b.addEventListener('change', () => {
    state.browsers = [...root.querySelectorAll('[data-browser]:checked')].map((x) => x.value);
    render();
  }));
  root.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => {
    state.subtype = b.dataset.sub;
    if (state.typeId === 'browser-extension') { render(); } else { state.step = 4; render(); loadCaps(); }
  }));
  root.querySelectorAll('[data-cap]').forEach((b) => b.addEventListener('change', () => {
    state.caps = [...root.querySelectorAll('[data-cap]:checked')].map((x) => x.value);
  }));
}

async function loadCaps() {
  const host = root.querySelector('#w-caps');
  if (!host) return;
  try {
    const d = await api(`/api/capabilities?type=${encodeURIComponent(state.typeId)}`);
    const all = d.capabilities || [];
    const defaults = all.filter((c) => c.default).map((c) => c.id);
    const aiDefaults = [...new Set([...state.aiSuggest, ...(String(state.subtype || '').endsWith('ai-assistant') ? ['ai-chat'] : [])])];
    if (!state.caps.length) state.caps = [...defaults, ...aiDefaults];
    const normal = all.filter((c) => c.group !== 'ai');
    const ai = all.filter((c) => c.group === 'ai');
    const card = (c) => `<label class="suggestion"><input type="checkbox" data-cap value="${esc(c.id)}" ${state.caps.includes(c.id) ? 'checked' : ''}><span><strong>${esc(c.name)}</strong><span>${esc(c.description)}</span></span></label>`;
    host.innerHTML = `${normal.map(card).join('') || '<p class="hint">قابلیت اختیاری برای این نوع وجود ندارد.</p>'}
      ${ai.length ? `<div class="card" style="margin-top:12px"><div class="card-head"><h3 class="card-title">هوش مصنوعی</h3><span class="badge badge-brand">قابل ترکیب با هر subtype</span></div>
      <label class="field"><span>Provider پیش‌فرض (مدیر افزونه می‌تواند عوض کند)</span><select id="w-ai-provider" class="select">${state.providers.map((p) => `<option value="${esc(p.id)}" ${state.aiProvider === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      ${ai.map(card).join('')}
      <p class="hint">افشای داده: متن/دادهٔ لازم فقط پس از اقدام کاربر به provider ارسال می‌شود. کلید در لایهٔ امن هر پلتفرم ذخیره می‌شود، نه در سورس.</p></div>` : ''}`;
    host.querySelectorAll('[data-cap]').forEach((b) => b.addEventListener('change', () => {
      state.caps = [...host.querySelectorAll('[data-cap]:checked')].map((x) => x.value);
    }));
    host.querySelector('#w-ai-provider')?.addEventListener('change', (e) => { state.aiProvider = e.target.value; });
  } catch (e) { host.textContent = e.message; }
}

async function next() {
  if (state.step === 1 && !state.idea.trim()) return toast('ایده را بنویسید', 'error');
  if (state.step === 1 && state.mode === 'quick') {
    if (!state.suggestion?.subtypeId) { toast('ایده برای انتخاب خودکار مبهم است؛ حالت پیشرفته را انتخاب کنید', 'error'); return; }
    state.typeId = state.suggestion.typeId;
    state.subtype = state.suggestion.subtypeId;
    state.step = 4; // ادامهٔ همان مسیر ساخت
  }
  if (state.step === 2 && !state.typeId) return toast('یک پلتفرم انتخاب کنید', 'error');
  if (state.step === 3 && !state.subtype) return toast('یک نوع انتخاب کنید', 'error');
  if (state.step === 3 && state.typeId === 'browser-extension' && !state.browsers.length) return toast('حداقل یک مرورگر هدف انتخاب کنید', 'error');
  if (state.step === 4) {
    try {
      const slug = safeSlug();
      const created = await api('/api/projects/create', { method: 'POST', body: { slug, name: state.idea.slice(0, 60) || 'افزونهٔ جدید', target: state.typeId, subtype: state.subtype, language: state.language, capabilities: state.caps, aiProvider: state.aiProvider, ...(state.typeId === 'browser-extension' ? { browsers: state.browsers } : {}) } });
      state.project = created.project;
      const d = await api(`/api/projects/${slug}/plan`, { method: 'POST', body: { idea: state.idea, typeId: state.typeId, subtype: state.subtype, capabilities: state.caps, language: state.language, aiProvider: state.aiProvider, ...(state.typeId === 'browser-extension' ? { browsers: state.browsers } : {}) } });
      if (!d.ok) throw new Error(d.message);
      state.plan = d.artifacts?.[0] || null;
      await api(`/api/projects/${slug}/manifest`, { method: 'PATCH', body: { capabilities: state.caps, subtype: state.subtype, language: state.language, aiProvider: state.aiProvider, ...(state.typeId === 'browser-extension' ? { browsers: state.browsers } : {}) } });
      await import('./projects.js').then((p) => p.load());
    } catch (e) { return toast(e.message, 'error'); }
  }
  state.step++; render();
  if (state.step === 4) loadCaps();
}

async function generate() {
  if (!state.project || !state.plan) return toast('Build Plan آماده نیست', 'error');
  const host = root.querySelector('#w-run');
  host.innerHTML = '<span class="spinner"></span>در حال تولید…';
  try {
    const r = await api(`/api/projects/${state.project.slug}/generate`, { method: 'POST', body: { approve: true } });
    if (!r.ok) throw new Error(r.message);
    host.textContent = `تولید آغاز شد · job ${r.jobId || '—'}`;
    await import('./projects.js').then((p) => p.load());
  } catch (e) { host.textContent = `خطا: ${e.message}`; toast(e.message, 'error'); }
}

export function openWizard() {
  state.step = 1; state.idea = ''; state.plan = null; state.project = null; state.caps = [];
  openDrawer('ساخت افزونه با راهنما', '<div id="wizard-root"></div>', async (drawer) => {
    root = drawer.querySelector('#wizard-root');
    try { await loadTypes(); render(); } catch (e) { root.textContent = e.message; }
  });
}

export function initWizard() {
  const btn = $('wizard-btn');
  if (btn) btn.addEventListener('click', openWizard);
}
