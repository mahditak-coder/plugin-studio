// تب تست: نمایش وضعیت واقعی هر بررسی و ارسال گزارش برای همان نشست OpenCode.
import { S, $, esc, api, toast, enable } from './core.js';

const LABEL = { PASS: 'PASS', FAIL: 'FAIL', BLOCKED: 'BLOCKED', NOT_RUN: 'NOT_RUN' };

export function render() {
  const box = $('test-report');
  const r = S.report;
  if (!r?.checks?.length) {
    box.innerHTML = '<div class="empty">هنوز تستی اجرا نشده است.</div>';
    return;
  }
  box.innerHTML = `<div class="status">خلاصه: ${Object.entries(r.summary || {}).map(([k, v]) => `${esc(k)}=${v}`).join(' · ')}</div>` +
    r.checks.map((c) => `
      <div class="check">
        <div class="title"><span class="tag ${esc(c.status)}">${esc(LABEL[c.status] || c.status)}</span> ${esc(c.title)}</div>
        ${c.file ? `<div class="meta" dir="ltr">${esc(c.file)}${c.line ? ':' + esc(c.line) : ''}</div>` : ''}
        <div class="detail">${esc(c.detail || '')}</div>
      </div>`).join('');
}

export function onProject() {
  render();
  const on = !!S.project;
  enable('tests-run', on && !S.busy, !on ? 'ابتدا یک پروژه بسازید' : 'عملیات دیگری در حال اجرا است');
  const attempts = S.project?.fixAttempts || 0;
  const canFix = on && !!S.report && attempts < 3 && !S.busy;
  enable('tests-fix', canFix, !on ? 'ابتدا یک پروژه بسازید' : !S.report ? 'ابتدا تستها را اجرا کنید' : `حداکثر ۳ تلاش انجام شد (${attempts}/3)`);
  $('tests-why').textContent = on ? 'علت غیرفعال بودن: هیچکدام — وضعیتها واقعیاند.' : 'علت غیرفعال بودن: ابتدا یک پروژه بسازید.';
}

export async function run() {
  if (!S.slug) return;
  $('tests-run').textContent = 'در حال تست…';
  enable('tests-run', false);
  try {
    S.report = await api('/api/tests/run', { method: 'POST', body: { slug: S.slug } });
    render();
    toast(`تستها: ${JSON.stringify(S.report.summary)}`, S.report.summary.FAIL > 0);
  } catch (e) { toast(e.message, true); }
  finally {
    $('tests-run').textContent = 'تست';
    onProject();
  }
}

export async function fix() {
  if (!S.slug || !S.report) return;
  const failed = S.report.checks.filter((c) => c.status !== 'PASS').map((c) => `${c.title}: ${c.status}`).join('\n');
  if (!confirm(`گزارش زیر برای اصلاح به OpenCode فرستاده میشود:\n\n${failed}\n\nادامه؟`)) return;
  S.busy = true;
  onProject();
  try {
    const r = await api('/api/fix', { method: 'POST', body: { slug: S.slug } });
    if (r.blocked || !r.ok) toast(r.error || 'اصلاح ناموفق', true);
    else toast('گزارش ارسال و پاسخ موتور ذخیره شد');
    const d = await api(`/api/projects/${encodeURIComponent(S.slug)}`);
    S.project = d.project;
    S.chat = d.chat || [];
    S.report = d.report || null;
    render();
  } catch (e) { toast(e.message, true); }
  finally { S.busy = false; onProject(); }
}

export function initTests() {
  $('tests-run').addEventListener('click', run);
  $('tests-fix').addEventListener('click', fix);
}
