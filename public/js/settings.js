// تب تنظیمات: نمایش وضعیت واقعی سرویسها و مدل فعال.
import { S, $, esc, badges } from './core.js';

export function render() {
  const e = S.engine || {};
  const g = S.gh || {};
  const r = S.runtime || {};
  $('service-status').innerHTML = `
    <div>Node: ${esc(r.node || '—')} · معماری: ${esc(r.arch || '—')}</div>
    <div>OpenCode: ${esc(e.version || e.error || '—')}</div>
    <div>GitHub CLI: ${esc(g.ok ? 'وارد شده' : 'وارد نشده')}</div>
    <div>WordPress Playground: ${esc(S.playground || '—')} (بارگیری اولیه نیازمند اینترنت)</div>
    <div>آدرس استودیو: <code>${esc(location.origin)}</code> · فقط لوپبک</div>`;
  $('engine-status').innerHTML = `
    <div>وضعیت اتصال: <span class="${e.ok ? 'tag PASS' : 'tag FAIL'}">${esc(e.ok ? 'متصل' : 'خطا')}</span></div>
    <div>مدل فعال: <code>${esc(S.model || '—')}</code></div>
    ${e.error ? `<div class="error">${esc(e.error)}</div>` : ''}
    ${(S.models || []).length ? `<div>مدلهای موجود: <code>${esc(S.models.slice(0, 12).join(' '))}</code></div>` : ''}`;
  badges();
}

export function initSettings() {}
