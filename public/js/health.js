// وضعیت واقعی موتور از /api/health، بدون مقدار ثابت و نشان سبز جعلی.
import { S, $, icon, esc } from './core.js';

const LABEL = {
  ready: 'موتور آماده است',
  generating: 'در حال ساخت افزونه',
  disconnected: 'اتصال به موتور قطع است',
  error: 'خطای موتور',
  checking: 'در حال بررسی موتور…',
};

export function renderHealth() {
  const h = S.health || { state: 'checking', engine: {}, model: S.model };
  const pill = `<span class="engine-pill ${esc(h.state)}"><i class="dot"></i>${esc(LABEL[h.state] || h.state)}</span>`;
  const buildStatus = $('build-status');
  if (buildStatus) buildStatus.outerHTML = pill.replace('class="engine-pill', 'id="build-status" class="engine-pill');
  const side = $('sidebar-engine');
  if (side) {
    side.innerHTML = `${esc(LABEL[h.state] || h.state)}<div class="hint mono">${esc(h.model || '')}</div>`;
  }
  const save = $('save-state');
  if (save && S.project?.updatedAt) {
    save.innerHTML = `<i class="dot"></i><span>ذخیره شده · ${esc(new Date(S.project.updatedAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }))}</span>`;
  }
}

export async function refreshHealth(showChecking = false) {
  if (showChecking) { S.health = { state: 'checking', model: S.model, engine: {} }; renderHealth(); }
  try {
    S.health = await (await fetch('/api/health')).json();
    S.model = S.health.model || S.model;
  } catch (e) {
    S.health = { state: 'disconnected', engine: { ok: false, error: e.message }, model: S.model };
  }
  renderHealth();
  window.dispatchEvent(new CustomEvent('ps-health'));
}

export function statusLine() {
  const h = S.health;
  if (!h) return 'در حال بررسی وضعیت…';
  if (h.state === 'generating') return 'در حال ساخت افزونه';
  if (h.state !== 'ready') return h.engine?.error || LABEL[h.state];
  const c = S.report?.summary || {};
  if ((c.FAIL || 0) > 0) return `${c.FAIL} خطا نیاز به بررسی دارد`;
  return LABEL.ready;
}
