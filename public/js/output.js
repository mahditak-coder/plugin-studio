// خروجی: ZIP واقعی با SHA-256 و GitHub با تأیید صریح قبل از push.
import { S, $, esc, icon, api, fmtBytes, fmtTime } from './core.js';
import { toast, confirmDialog, statusBadge, modal } from './ui.js';

function isBrowserProject() {
  return S.manifest?.target === 'browser-extension';
}

function bytesToBlob(b64) {
  const bin = atob(b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: 'application/zip' });
}

export function render() {
  renderRelease();
  const arts = S.zipArtifacts || [];
  if (arts.length) {
    $('zip-meta').innerHTML = arts.map((a, i) => `
      <div class="kv"><span class="k">${esc(a.browser)} · ${esc(a.fileName)}</span><span class="v">${fmtBytes(a.bytes)}</span></div>
      <div class="kv"><span class="k">SHA-256</span><span class="v hash">${esc(a.sha256)}</span></div>
      <button class="btn btn-sm" data-art="${i}" style="margin:6px 0 12px">${icon('download')}دانلود ${esc(a.browser)}</button>`).join('');
    $('zip-meta').querySelectorAll('[data-art]').forEach((b) => b.addEventListener('click', () => downloadArtifact(arts[Number(b.dataset.art)])));
    $('zip-build').disabled = !S.project;
    $('zip-download').disabled = true;
    $('zip-hint').textContent = 'برای هر مرورگر یک خروجی جدا ساخته شد. ZIPها پوشهٔ ریشه با slug دارند و فایلهای داخلی استودیو در آنها نیست.';
    return renderGh();
  }
  const z = S.zip;
  $('zip-meta').innerHTML = z ? `
    <div class="kv"><span class="k">نام فایل</span><span class="v">${esc(z.fileName)}</span></div>
    <div class="kv"><span class="k">اندازه</span><span class="v">${fmtBytes(z.bytes)}</span></div>
    <div class="kv"><span class="k">زمان ساخت</span><span class="v">${esc(fmtTime(z.builtAt))}</span></div>
    <div class="kv"><span class="k">SHA-256</span><span class="v hash">${esc(z.sha256)}</span></div>` : `<p class="hint">هنوز بستهٔ ZIPای ساخته نشده است.</p>`;
  $('zip-build').disabled = !S.project;
  $('zip-download').disabled = !z;
  $('zip-hint').textContent = 'پوشهٔ ریشه با slug پروژه. node_modules، .env، تاریخچه و لاگ داخلی حذف میشوند.';

  $('gh-auth').innerHTML = statusBadge(S.gh?.ok ? 'PASS' : 'FAIL', S.gh?.ok ? 'وارد شده' : 'وارد نشده');
  const p = S.ghPrepared;
  $('gh-meta').innerHTML = p ? `
    <div class="kv"><span class="k">حساب</span><span class="v">${esc(S.gh?.account || '—')}</span></div>
    <div class="kv"><span class="k">مخزن</span><span class="v">${esc(p.slug)}</span></div>
    <div class="kv"><span class="k">دسترسی</span><span class="v">${esc(p.visibility)}</span></div>
    <div class="kv"><span class="k">branch</span><span class="v">main</span></div>
    <div class="hint" style="margin-top:8px">فایلهای ارسالی (${p.files.length}):</div>
    <div class="log-box" style="margin-top:6px">${esc(p.files.join('\n'))}</div>` : `<p class="hint">برای دیدن جزئیات، «بررسی اتصال» را بزنید.</p>`;
  $('gh-prepare').disabled = !S.project;
  $('gh-push').disabled = !p?.auth?.ok || !S.project;
  $('gh-push').title = !S.gh?.ok ? 'علت: gh احراز هویت نشده است' : !p ? 'علت: ابتدا اتصال را بررسی کنید' : '';
  $('gh-hint').textContent = 'هیچ ارسالی بدون تأیید انجام نمیشود. force push وجود ندارد.';
}

export async function buildZip() {
  if (!S.slug) return;
  const btn = $('zip-build'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>در حال ساخت…';
  try {
    if (isBrowserProject()) {
      const d = await api(`/api/zip/${encodeURIComponent(S.slug)}?meta=1`);
      S.zipArtifacts = d.artifacts || [];
      toast(`${S.zipArtifacts.length} خروجی ساخته شد`, 'success');
      return;
    }
    const d = await api('/api/preview/prepare', { method: 'POST', body: { slug: S.slug } });
    S.zip = { fileName: d.fileName, bytes: d.bytes, sha256: d.sha256, builtAt: d.builtAt, base64: d.zipBase64 };
    toast('ZIP ساخته شد', 'success');
  } catch (e) { toast(e.message, 'error'); }
  finally { btn.innerHTML = `${icon('package')}ساخت ZIP`; render(); }
}

export function downloadZip() {
  if (!S.zip) return;
  const url = URL.createObjectURL(bytesToBlob(S.zip.base64));
  const a = document.createElement('a'); a.href = url; a.download = S.zip.fileName; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function downloadArtifact(a) {
  try {
    const q = a.browser === 'userscript' ? '' : `?browser=${encodeURIComponent(a.browser)}`;
    const r = await fetch(`/api/zip/${encodeURIComponent(S.slug)}${q}`);
    if (!r.ok) throw new Error((await r.text()).slice(0, 400));
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a'); el.href = url; el.download = a.fileName; el.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) { toast(e.message, 'error'); }
}

export async function prepareGh() {
  if (!S.slug) return;
  try {
    S.ghPrepared = await api(`/api/github/prepare/${encodeURIComponent(S.slug)}`);
    S.gh = S.ghPrepared.auth;
    render();
    if (!S.gh.ok) toast('gh احراز هویت نشده است', 'error');
  } catch (e) { toast(e.message, 'error'); }
}

export function pushGh() {
  if (!S.ghPrepared) return;
  const p = S.ghPrepared;
  confirmDialog({ title: 'تأیید ارسال به GitHub',
    body: `<div class="kv"><span class="k">مخزن مقصد</span><span class="v">${esc(p.slug)}</span></div>
      <div class="kv"><span class="k">نوع دسترسی</span><span class="v">${esc(p.visibility)}</span></div>
      <div class="kv"><span class="k">تعداد فایلها</span><span class="v">${p.files.length}</span></div>
      <div class="kv"><span class="k">فرمان</span><span class="v">${esc(p.command)}</span></div>
      <p class="hint" style="margin-top:12px">اطمینان حاصل کنید هیچ کلید یا اطلاعات حساسی در فایلها وجود ندارد. فقط پوشهٔ پروژه ارسال میشود.</p>`,
    confirmText: 'تأیید و ارسال', danger: true, onConfirm: async () => {
      const r = await api('/api/github/push', { method: 'POST', body: { slug: S.slug, confirm: true } });
      if (!r.ok) toast(r.error, 'error');
      else { modal({ title: 'ارسال کامل شد', body: `<div class="log-box">${esc(r.output)}</div>`, confirmText: 'بستن', cancelText: 'بستن', onConfirm: () => {} }); toast('ارسال به GitHub کامل شد', 'success'); }
    } });
}

function renderRelease() {
  const r = S.release;
  if (r) {
    $('release-meta').innerHTML = `<div class="kv"><span class="k">فایل</span><span class="v">${esc(r.fileName)}</span></div>
      <div class="kv"><span class="k">اندازه</span><span class="v">${fmtBytes(r.bytes)}</span></div>
      <div class="kv"><span class="k">SHA-256</span><span class="v hash">${esc(r.sha256)}</span></div>
      <div class="hint" style="margin-top:6px">محتوای بسته:</div><div class="log-box">${esc((r.files || []).join('\n'))}</div>`;
    const done = new Set((S.activity || []).filter((a) => a.kind === 'checklist' && a.checked).map((a) => a.id));
    $('release-checklist').innerHTML = (r.checklist || []).map((it) => `<label class="suggestion"><input type="checkbox" data-check="${esc(it.id)}" ${done.has(it.id) ? 'checked' : ''}><span><strong>${esc(it.text)}</strong><span>${esc(it.group)}</span></span></label>`).join('');
    $('release-checklist').querySelectorAll('[data-check]').forEach((b) => b.addEventListener('change', async () => {
      await api(`/api/projects/${encodeURIComponent(S.slug)}/checklist`, { method: 'POST', body: { id: b.dataset.check, checked: b.checked } });
      const d = await api(`/api/projects/${encodeURIComponent(S.slug)}`); S.activity = d.activity || [];
      renderRelease();
    }));
  } else {
    $('release-meta').innerHTML = '<p class="hint">هنوز بستهٔ عرضه‌ای ساخته نشده است.</p>';
    $('release-checklist').innerHTML = '';
  }
  $('release-download').disabled = !r;
  $('release-build').disabled = !S.project;
}

export async function buildRelease() {
  if (!S.slug) return;
  const b = $('release-build'); b.disabled = true; b.innerHTML = '<span class="spinner"></span>در حال ساخت…';
  try {
    S.release = await api(`/api/projects/${encodeURIComponent(S.slug)}/release`, { method: 'POST', body: {} });
    const d = await api(`/api/projects/${encodeURIComponent(S.slug)}`); S.activity = d.activity || [];
    toast('بستهٔ عرضه ساخته شد', 'success');
  } catch (e) { toast(e.message, 'error'); }
  finally { b.innerHTML = `${icon('package')}ساخت بستهٔ عرضه`; renderRelease(); }
}

export function downloadRelease() {
  if (!S.slug) return;
  window.location.href = `/api/release/${encodeURIComponent(S.slug)}`;
}

export function initOutput() {
  $('zip-build').innerHTML = `${icon('package')}ساخت ZIP`;
  $('zip-download').innerHTML = `${icon('download')}دریافت ZIP`;
  $('gh-prepare').innerHTML = `${icon('github')}بررسی اتصال`;
  $('gh-push').innerHTML = `${icon('upload')}ارسال به GitHub`;
  $('zip-build').addEventListener('click', buildZip);
  $('zip-download').addEventListener('click', downloadZip);
  $('gh-prepare').addEventListener('click', prepareGh);
  $('gh-push').addEventListener('click', pushGh);
  $('release-build').addEventListener('click', buildRelease);
  $('release-download').addEventListener('click', downloadRelease);
}
