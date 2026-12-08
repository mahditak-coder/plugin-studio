// مرکز تست: امتیاز و ردیفها فقط از گزارش واقعی سرور.
import { S, $, esc, icon, api, refreshProject } from './core.js';
import { toast, statusBadge, confirmDialog } from './ui.js';

const DESC = {
  header: 'وجود Plugin Header معتبر و تگ آغازین PHP',
  structure: 'فایلهای اصلی، uninstall.php، readme.txt و includes/',
  php: 'بررسی سینتکس همهٔ فایلهای PHP با php -l',
  zip: 'ساخت ZIP و بررسی پوشهٔ ریشه و فایلهای مستثنی',
  playground: 'نصب و فعالسازی واقعی در Playground',
};

function score() {
  const r = S.report;
  if (!r?.checks?.length) return null;
  return Math.round((r.checks.filter((c) => c.status === 'PASS').length / r.checks.length) * 100);
}

export function render() {
  const r = S.report;
  const sc = score();
  $('test-score').textContent = sc === null ? '—' : `${sc}%`;
  const sum = r?.summary || {};
  $('test-summary').innerHTML = ['PASS', 'FAIL', 'BLOCKED', 'NOT_RUN'].map((k) => statusBadge(k, `${k}: ${sum[k] || 0}`)).join('');
  $('test-note').textContent = r ? `آمادگی فنی بر اساس ${r.checks.length} بررسی اجراشده · ${new Date(r.at).toLocaleString('fa-IR')}` : 'هنوز تستی اجرا نشده است.';
  const list = $('test-list');
  if (!r?.checks?.length) {
    list.innerHTML = `<div class="card" style="grid-column:1/-1"><p class="hint">برای دیدن نتایج، «اجرای همهٔ تستها» را بزنید. وضعیتها از سرور واقعی میآیند.</p></div>`;
  } else {
    const rows = r.checks.map((c, i) => ({ c, i }));
    const row = ({ c, i }) => `
    <details class="test-row" style="display:block"><summary style="display:flex;justify-content:space-between;gap:8px;align-items:center;cursor:pointer">
      <span><b>${esc(c.title)}</b><span class="hint" style="display:block">${esc(DESC[c.id] || '')} · ${c.ms != null ? `${c.ms} ms` : '—'}</span></span>${statusBadge(c.status)}
    </summary>
    ${c.file ? `<div class="kv"><span class="k">فایل</span><span class="v">${esc(c.file)}${c.line ? `:${esc(c.line)}` : ''}</span></div>` : ''}
    <div class="test-detail" data-detail="${i}"></div></details>`;
    const platform = rows.filter(({ c }) => !String(c.id).startsWith('ai-'));
    const aiRows = rows.filter(({ c }) => String(c.id).startsWith('ai-'));
    list.innerHTML = platform.map(row).join('') +
      (aiRows.length ? `<h3 class="card-title" style="margin:8px 0;grid-column:1/-1">تست‌های هوش مصنوعی</h3>` + aiRows.map(row).join('') : '');
  }
  list.querySelectorAll('[data-detail]').forEach((el) => { el.textContent = r.checks[+el.dataset.detail].detail || 'جزئیاتی ثبت نشد.'; });
  const attempts = S.project?.fixAttempts || 0;
  $('tests-run').disabled = !S.project || S.busy;
  $('tests-fix').disabled = !r || attempts >= 3 || S.busy;
  $('tests-fix').title = !r ? 'علت: ابتدا تستها را اجرا کنید' : attempts >= 3 ? `علت: حداکثر ۳ تلاش انجام شد (${attempts}/3)` : '';
}

export async function run() {
  if (!S.slug) return;
  const btn = $('tests-run');
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span>در حال اجرا…`;
  try {
    S.report = await api('/api/tests/run', { method: 'POST', body: { slug: S.slug } });
    render();
    toast(`تستها اجرا شد: ${S.report.summary.PASS} Pass`, 'success');
  } catch (e) { toast(e.message, 'error'); }
  finally { btn.innerHTML = `${icon('play')}اجرای همهٔ تستها`; render(); }
}

export async function fix() {
  if (!S.slug || !S.report) return;
  const failed = S.report.checks.filter((c) => c.status !== 'PASS').map((c) => `• ${c.title}: ${c.status}\n  ${c.detail?.split('\n')[0] || ''}`).join('\n');
  confirmDialog({ title: 'ارسال خطاها برای اصلاح',
    body: `<p>گزارش زیر به همان نشست OpenCode ارسال میشود (حداکثر ۳ تلاش):</p><div class="log-box">${esc(failed || 'هیچ خطایی ثبت نشده است')}</div>`,
    confirmText: 'ارسال برای اصلاح', danger: false, onConfirm: async () => {
      const r = await api('/api/fix', { method: 'POST', body: { slug: S.slug } });
      if (!r.ok) toast(r.error || 'اصلاح ناموفق', 'error'); else toast('پاسخ موتور در تاریخچه ذخیره شد', 'success');
      await refreshProject(); S.report = (await api(`/api/projects/${encodeURIComponent(S.slug)}`)).report || null; render();
    } });
}

export function initTests() {
  $('tests-run').innerHTML = `${icon('play')}اجرای همهٔ تستها`;
  $('tests-fix').innerHTML = `${icon('zap')}ارسال خطاها برای اصلاح`;
  $('tests-run').addEventListener('click', run);
  $('tests-fix').addEventListener('click', fix);
}
