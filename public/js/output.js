// تب خروجی: ZIP مستقل از GitHub و ارسال اختیاری با تأیید صریح.
import { S, $, esc, api, toast, enable } from './core.js';

export function onProject() {
  const on = !!S.project;
  enable('zip-btn', on, on ? '' : 'ابتدا یک پروژه بسازید');
  enable('gh-prepare', on && S.gh?.ok, !on ? 'ابتدا یک پروژه بسازید' : 'gh احراز هویت نشده است؛ gh auth login اجرا کنید');
  enable('gh-push', on && S.gh?.ok && !!S.ghPrepared, !on ? 'ابتدا یک پروژه بسازید' : !S.gh?.ok ? 'gh احراز هویت نشده است' : 'ابتدا فهرست فایلها را بررسی کنید');
  $('output-why').textContent = on ? (S.gh?.ok ? 'علت غیرفعال بودن: هیچکدام — ZIP و GitHub آمادهاند.' : 'ZIP آماده است؛ GitHub غیرفعال است: gh احراز هویت نشده است.') : 'علت غیرفعال بودن: ابتدا یک پروژه بسازید.';
}

export async function zip() {
  if (!S.slug) return;
  $('zip-info').textContent = 'در حال ساخت ZIP…';
  try {
    const r = await fetch(`/api/zip/${encodeURIComponent(S.slug)}`, { method: 'GET' });
    if (!r.ok) throw new Error((await r.text()).slice(0, 500));
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${S.slug}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $('zip-info').textContent = `ZIP دانلود شد: ${S.slug}.zip (${blob.size} بایت)`;
  } catch (e) { $('zip-info').textContent = `خطا: ${e.message}`; toast(e.message, true); }
}

export async function prepareGh() {
  if (!S.slug) return;
  $('gh-info').textContent = 'در حال بررسی gh auth status…';
  try {
    const d = await api(`/api/github/prepare/${encodeURIComponent(S.slug)}`);
    S.ghPrepared = d;
    $('gh-info').innerHTML = `
      <div>احراز هویت: ${d.auth.ok ? 'بله' : 'خیر'}</div>
      <div>مخزن: <span dir="ltr">${esc(d.slug)}</span> · نوع: ${esc(d.visibility)}</div>
      <div>فرمان: <code>${esc(d.command)}</code></div>
      <div>فهرست فایلهای ارسالی:</div>
      <pre><code>${esc(d.files.join('\n'))}</code></pre>
      ${d.blockedReason ? `<div class="error">${esc(d.blockedReason)}</div>` : ''}`;
    if (!d.auth.ok) $('gh-info').innerHTML += `<div class="hint">برای فعالسازی: <code>gh auth login</code></div>`;
  } catch (e) { $('gh-info').textContent = `خطا: ${e.message}`; toast(e.message, true); }
  onProject();
}

export async function pushGh() {
  if (!S.slug || !S.ghPrepared) return;
  const p = S.ghPrepared;
  if (!confirm(`مخزن ${p.slug} (${p.visibility}) با ${p.files.length} فایل ساخته و push شود؟\n\n${p.command}`)) return;
  $('gh-info').textContent = 'در حال ارسال…';
  try {
    const d = await api('/api/github/push', { method: 'POST', body: { slug: S.slug, confirm: true } });
    $('gh-info').textContent = d.ok ? `ارسال شد.\n${d.output}` : `خطا: ${d.error}`;
    toast(d.ok ? 'ارسال به GitHub کامل شد' : d.error, !d.ok);
  } catch (e) { $('gh-info').textContent = `خطا: ${e.message}`; toast(e.message, true); }
}

export function initOutput() {
  $('zip-btn').addEventListener('click', zip);
  $('gh-prepare').addEventListener('click', prepareGh);
  $('gh-push').addEventListener('click', pushGh);
}
