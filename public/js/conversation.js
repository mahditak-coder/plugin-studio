// محیط گفتوگویی اصلی: هر گفتوگو مستقل است، پیشنمایش در همان مکالمه نصب میشود.
import { S, $, esc, icon, api } from './core.js';
import { toast } from './ui.js';
import { mountPreview } from './conversation-preview.js';

const C = { slug: null, conv: null, busy: false, live: [], mounted: new Set() };
let liveHandler = null, renderTimer = null, liveRecover = null;
function cleanupLive() { if (liveHandler) window.removeEventListener('ps-event', liveHandler); liveHandler = null; clearTimeout(renderTimer); }
function schedule() { clearTimeout(renderTimer); renderTimer = setTimeout(render, 200); }
function attachLive() {
  cleanupLive();
  C.live = [];
  liveHandler = (e) => {
    const d = e.detail;
    if (!d || d.slug !== C.slug) return;
    if (d.kind === 'conversation-step') { C.live = [...C.live.filter((x) => x.name !== d.step), { name: d.step, status: d.status, detail: d.detail }]; schedule(); }
    else if (d.kind === 'run-output') { C.live = [...C.live.slice(-30), { name: d.stream || 'log', status: 'RUNNING', detail: String(d.text || '').slice(0, 300) }]; schedule(); }
    else if (d.kind === 'run-error') { C.live = [...C.live.slice(-30), { name: 'خطای مدل', status: 'FAIL', detail: String(d.text || '').slice(0, 300) }]; schedule(); }
    else if (d.kind === 'done' || d.kind === 'conversation-done') setTimeout(async () => { try { const slug = C.slug; C.conv = await api(`/api/conversations/${encodeURIComponent(slug)}`); if (C.slug === slug) { C.live = []; render(); } } catch {} }, 300);
  };
  window.addEventListener('ps-event', liveHandler);
  if (!liveRecover) {
    liveRecover = () => {
      if (!C.slug || C.busy) return;
      const slug = C.slug;
      api(`/api/conversations/${encodeURIComponent(slug)}`).then((c) => { if (C.slug === slug) { C.conv = c; render(); } }).catch(() => {});
    };
    window.addEventListener('ps-stream-open', liveRecover);
  }
}

const CARD = {
  text: (m) => `<div class="msg ${m.role === 'user' ? 'user' : ''}"><div class="body">${esc(m.text)}</div></div>`,
  answer: (m) => `<div class="msg user"><div class="body">${esc(m.text)}</div></div>`,
  questions: (m) => `<div class="card"><div class="card-title">سؤالهای کوتاه</div>${(m.questions || []).map((q) => `<div style="margin:8px 0"><div>${esc(q.text)}</div><div class="chips">${(q.options || []).map((o) => `<button class="chip" data-answer="${esc(q.id)}" data-value="${esc(o)}">${esc(o)}</button>`).join('')}</div>${q.allowFreeText ? '<input class="input" data-free="' + esc(q.id) + '" placeholder="پاسخ خود را بنویسید" maxlength="300">' : ''}</div>`).join('')}</div>`,
  suggestions: (m) => `<div class="card"><div class="card-title">پیشنهاد استودیو</div>${(m.suggestions || []).map((s) => `<div class="row" style="justify-content:space-between"><span>${esc(s.text)}<span class="hint" style="display:block">${esc(s.reason)}</span></span><span class="row"><button class="btn btn-sm" data-sugg="accept" data-id="${esc(s.id)}">پذیرفتن پیشنهاد</button><button class="btn btn-sm ghost" data-sugg="continue">ادامه با درخواست من</button></span></div>`).join('')}</div>`,
  plan: (m) => `<div class="card"><div class="card-head"><h3 class="card-title">طرح پیشنهادی</h3><button class="btn btn-sm ghost" data-act="tech">جزئیات فنی</button></div>
    <p>${esc(m.card?.what || '')}</p>
    <ul>${(m.card?.capabilities || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    ${m.card?.inVersion1?.length ? `<p class="hint">در نسخهٔ اول: ${esc(m.card.inVersion1.join('، '))}</p>` : ''}
    ${m.card?.output ? `<p class="hint">خروجی نهایی: ${esc(m.card.output)}</p>` : ''}
    <p class="hint">چیزی که از تو لازم میشود: ${esc((m.card?.neededFromUser || []).join('، '))}</p>
    <p class="hint">این نسخه انجام نمیدهد: ${esc((m.card?.notDone || []).join('، '))}</p>
    <details><summary class="hint">فرضها و جزئیات</summary><pre class="log-box">${esc((m.card?.assumptions || []).join('\n'))}\n</pre></details>
    <p class="hint">اگر تأیید میکنی، ساخت را شروع میکنم. قبل از تأیید هیچ پروژهای ساخته نمیشود.</p>
    <div class="row"><button class="btn btn-primary" data-act="approve-plan">تأیید و شروع ساخت</button><button class="btn" data-act="edit-plan">اصلاح طرح</button><button class="btn ghost" data-act="continue-chat">ادامه گفتوگو</button></div></div>`,
  progress: (m) => `<div class="card"><div class="card-title">در حال ساخت</div>${(m.steps || S.conv?.buildSteps || []).map((s) => `<div class="activity-item"><span>${esc(stepFa(s.name))}</span><span class="badge ${s.status === 'PASS' ? 'badge-success' : s.status === 'RUNNING' ? 'badge-brand' : ''}">${esc(statusFa(s.status))}</span></div>`).join('')}<details><summary class="hint">جزئیات فنی</summary><pre class="log-box">${esc((m.steps || S.conv?.buildSteps || []).map((s) => `${stepFa(s.name)}: ${s.detail}`).join('\n'))}</pre></details></div>`,
  summary: (m) => `<div class="msg"><div class="body">${esc(m.text)}</div></div>`,
  error: (m) => `<div class="card"><div class="card-title">مشکل یا بررسی نشده</div><p>${esc(m.text)}</p><div class="row"><button class="btn btn-sm" data-act="explain">توضیح بده چه میخواهی عوض شود</button><button class="btn btn-sm ghost" data-act="tech">مشاهدهٔ جزئیات</button></div></div>`,
  preview: (m, i) => `<div class="card"><div class="card-head"><h3 class="card-title">پیشنمایش محصول</h3><button class="btn btn-sm ghost" data-act="expand-preview">بزرگ کردن</button></div>
    <div id="conv-preview-${i}" class="preview-host"></div>
    <p class="hint">پیشنمایش در همان گفتوگو قابل بررسی و اصلاح است.</p>
    <div class="row"><button class="btn btn-primary" data-act="approve-final">تأیید نهایی</button><button class="btn" data-act="change">درخواست اصلاح</button><button class="btn" data-act="download">دانلود فایل</button><button class="btn ghost" data-act="report">گزارش بررسیها</button></div></div>`,
  final: (m) => `<div class="card"><div class="card-title">آمادهٔ تحویل</div><p>${esc(m.text)}</p><div class="row"><input class="input" id="gh-repo" value="${esc(C.slug || '')}" maxlength="80" dir="ltr"><select class="select" id="gh-vis"><option value="private">خصوصی</option><option value="public">عمومی</option></select><input class="input" id="gh-ver" value="${esc(m.version || '1.0.0')}" dir="ltr"></div><div class="row" style="margin-top:8px"><button class="btn btn-primary" data-act="save-github">ذخیره در GitHub</button><button class="btn" data-act="download">دانلود فایل بدون GitHub</button></div><p class="hint">دانلود به GitHub نیاز ندارد؛ ذخیره در GitHub اختیاری است و فقط با تأیید تو انجام می‌شود.</p></div>`,
  delivery: (m) => `<div class="card"><div class="card-title">محصول آماده است</div><p>${esc(m.text)}</p><p class="hint">${C.conv?.realTest ? 'تست واقعی انجام شد' : 'آمادهٔ دانلود. هنوز روی محیط واقعی تست نشده.'}</p><div class="row"><button class="btn btn-primary" data-act="download">دانلود محصول</button><button class="btn" data-act="open-repo">بازکردن مخزن</button><button class="btn ghost" data-act="next-version">نسخهٔ بعدی</button></div>${!C.conv?.realTest ? '<button class="btn btn-sm" data-act="real-test" style="margin-top:8px">روی محیط واقعی تست کردم</button>' : ''}<ol class="hint">${(m.steps || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>`,
};
function stepFa(n) { return {
  message: 'پیام دریافت شد', analysis: 'در حال تحلیل ایده با هوش مصنوعی', ambiguity: 'در حال بررسی ابهامها',
  clarifying: 'سؤال برای تکمیل درخواست', planning: 'در حال آمادهسازی طرح', awaiting_plan: 'منتظر تأیید تو',
  approval: 'تأیید شد، آغاز ساخت', scaffold: 'آمادهسازی پروژه', generate: 'تولید فایلها',
  validate: 'بررسی و تست', test: 'اجرای تستها', fix: 'رفع خطاها', package: 'آمادهسازی خروجی',
  preview: 'آمادهسازی پیشنمایش', preview_ready: 'پیشنمایش آماده است', final: 'منتظر تأیید نهایی',
  github: 'در حال ساخت مخزن GitHub', revision: 'اعمال اصلاح', delivered: 'محصول آماده تحویل است',
  blocked: 'متوقفشده به علت خطا یا نیاز به ورودی',
}[n] || n; }
function statusFa(s) { return { PASS: 'انجام شد', RUNNING: 'در حال انجام', FAIL: 'خطا', BLOCKED: 'بررسی نشده', NOT_RUN: 'در انتظار', CANCELLED: 'متوقف شد' }[s] || s; }

function emptyState(on) {
  $('conv-empty')?.classList.toggle('hidden', !on);
  $('conv-messages')?.classList.toggle('hidden', on);
  $('conv-starters')?.classList.toggle('hidden', !on);
  const hint = $('conv-hint');
  if (hint && on) hint.textContent = '';
}

export function startNewChat() {
  cleanupLive();
  C.slug = null; C.conv = null; C.live = []; C.mounted.clear();
  S.conv = null;
  const host = $('conv-messages');
  if (host) { host.innerHTML = ''; host.scrollTop = 0; }
  emptyState(true);
}

function render() {
  const host = $('conv-messages');
  if (!host) return;
  const c = C.conv;
  if (!c || !(c.messages || []).length) { emptyState(true); return; }
  emptyState(false);
  const nearBottom = host.scrollHeight - host.scrollTop - host.clientHeight < 140;
  host.innerHTML = c.messages.map((m, i) => (CARD[m.type] || CARD.text)(m, i)).join('')
    + (C.live.length ? `<div class="card"><div class="card-title">در حال انجام</div>${C.live.map((x) => `<div class="activity-item"><span>${esc(stepFa(x.name))}</span><span class="badge">${esc(statusFa(x.status))}</span><span class="hint">${esc(x.detail || '')}</span></div>`).join('')}</div>` : '');
  for (const [i, m] of c.messages.entries()) if (m.type === 'preview') mountPreviewFor(i);
  const hint = $('conv-hint');
  if (hint) hint.textContent = c.step === 'clarifying' ? 'به سؤالها پاسخ بده.' : c.step === 'awaiting_plan' ? 'طرح را تأیید یا اصلاح کن.' : c.step === 'awaiting_final' ? 'نام مخزن و نسخه را مشخص کن.' : c.step === 'stopped' ? 'برای ادامه، دکمهٔ ادامه را بزن.' : 'تغییر موردنظرت را با زبان ساده بنویس.';
  const stop = $('conv-stop'); if (stop) stop.classList.toggle('hidden', c.step !== 'building');
  const resume = $('conv-resume'); if (resume) resume.classList.toggle('hidden', c.step !== 'stopped');
  bind();
  if (nearBottom || c.messages[c.messages.length - 1]?.role === 'user') host.scrollTop = host.scrollHeight;
}

function bind() {
  document.querySelectorAll('#conv-messages [data-answer]').forEach((b) => b.addEventListener('click', async () => { await post('answer', { id: b.dataset.answer, value: b.dataset.value }); }));
  document.querySelectorAll('#conv-messages [data-free]').forEach((i) => i.addEventListener('change', async () => { if (i.value.trim()) await post('answer', { id: i.dataset.free, value: i.value.trim() }); }));
  document.querySelectorAll('#conv-messages [data-sugg]').forEach((b) => b.addEventListener('click', async () => { await post('suggestion', { action: b.dataset.sugg, id: b.dataset.id }); }));
  document.querySelectorAll('#conv-messages [data-act]').forEach((b) => b.addEventListener('click', async () => {
    const act = b.dataset.act;
    if (act === 'approve-plan') await post('approve-plan', {});
    if (act === 'edit-plan' || act === 'explain' || act === 'change' || act === 'continue-chat') { const i = $('conv-input'); if (i) i.focus(); }
    if (act === 'stop') await post('stop', {});
    if (act === 'approve-final') await post('approve-final', {});
    if (act === 'save-github') await post('github', { confirm: true, repoName: $('gh-repo')?.value.trim(), visibility: $('gh-vis')?.value, version: $('gh-ver')?.value });
    if (act === 'download') window.location.href = `/api/zip/${encodeURIComponent(C.slug)}`;
    if (act === 'open-repo' && C.conv?.github?.repo) window.open(C.conv.github.repo, '_blank', 'noopener');
    if (act === 'next-version') await post('next-version', {});
    if (act === 'real-test') await post('real-test', { confirmed: true });
    if (act === 'report') toast(`انجامشده: ${(C.conv?.buildSteps || []).filter((s) => s.status === 'PASS').length} · بررسینشده: ${(C.conv?.buildSteps || []).filter((s) => s.status === 'BLOCKED' || s.status === 'NOT_RUN').length}`);
    if (act === 'expand-preview') document.querySelector('.preview-host iframe')?.requestFullscreen?.();
    if (act === 'tech') { const d = b.closest('.card')?.querySelector('details'); if (d) d.open = !d.open; }
  }));
}

async function mountPreviewFor(index) {
  const key = C.slug + ':' + index;
  if (!C.slug || C.mounted.has(key)) return;
  C.mounted.add(key);
  const host = document.getElementById('conv-preview-' + index);
  if (!host) return;
  host.textContent = 'در حال آمادهسازی پیشنمایش…';
  try {
    const d = await api('/api/preview/prepare', { method: 'POST', body: { slug: C.slug } });
    S.preview = d;
    mountPreview(document.getElementById('conv-preview-' + index), d);
  } catch (e) {
    const el = document.getElementById('conv-preview-' + index);
    if (el) el.textContent = 'پیشنمایش آماده نشد: ' + e.message;
  }
}

async function post(path, body) {
  if (C.busy || !C.slug) return;
  C.busy = true;
  try {
    C.conv = await api(`/api/conversations/${encodeURIComponent(C.slug)}/${path}`, { method: 'POST', body });
    S.conv = C.conv;
    render();
  } catch (e) { toast(e.message, 'error'); return false; }
  finally { C.busy = false; }
  return true;
}

export async function openConversation(slug) {
  if (C.slug !== slug) { cleanupLive(); C.mounted.clear(); }
  C.slug = slug;
  C.conv = await api(`/api/conversations/${encodeURIComponent(slug)}`);
  S.conv = C.conv;
  attachLive();
  render();
}

export async function newConversation(text) {
  C.busy = true;
  try {
    C.conv = await api('/api/conversations', { method: 'POST', body: { idea: text } });
    C.slug = C.conv.slug;
    S.conv = C.conv;
    attachLive();
    render();
    window.dispatchEvent(new CustomEvent('ps-history-refresh'));
    return true;
  } catch (e) { toast(e.message, 'error'); return false; }
  finally { C.busy = false; }
}

export function currentSlug() { return C.slug; }

export function initConversation() {
  const send = $('conv-send');
  if (send && !send.innerHTML) send.innerHTML = icon('send');
  const form = $('conv-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('conv-input');
    const text = i.value.trim();
    if (!text) return;
    // متن فقط پس از موفقیت پاک میشود تا در خطای موقت حفظ بماند.
    const run = C.slug ? post('message', { text }) : newConversation(text);
    run.then((done) => { const el = $('conv-input'); if (done && el && el.value.trim() === text) el.value = ''; });
  });
  $('conv-stop')?.addEventListener('click', () => post('stop', {}));
  $('conv-resume')?.addEventListener('click', () => post('resume', {}));
  document.querySelectorAll('[data-starter]').forEach((b) => b.addEventListener('click', () => {
    const i = $('conv-input');
    if (i) { i.value = `${b.dataset.starter}: `; i.focus(); }
  }));
  emptyState(true);
}
