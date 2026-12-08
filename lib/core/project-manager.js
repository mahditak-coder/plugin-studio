// مدیریت پروژه مستقل از نوع: شامل مهاجرت پروژههای قدیمی بدون حذف اطلاعات.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { isSafeSlug, readJson, writeJsonAtomic } from '../util.js';

const dir = (slug) => path.join(config.workspaceDir, slug);
const manifestFile = (slug) => path.join(dir(slug), 'studio.project.json');
const oldFile = (slug) => path.join(dir(slug), 'project.json');
const activityFile = (slug) => path.join(dir(slug), 'activity.json');
const planFile = (slug) => path.join(dir(slug), 'build-plan.json');

// سازگاری با manifestهای فاز ۲ که target را 'wordpress' ذخیره کرده‌اند.
export function normalizeTarget(target) {
  if (!target) return 'wordpress-basic';
  if (target === 'wordpress') return 'wordpress-basic';
  if (target === 'woocommerce') return 'woocommerce-extension';
  return target;
}

export function productDefaults() {
  return { title: '', shortDescription: '', longDescription: '', features: [], requirements: [], version: '1.0.0', category: '', tags: [], demoUrl: '' };
}

function fallbackStatus(old) {
  const report = readJson(path.join(dir(old.slug), 'tests.json'), null);
  const chat = readJson(path.join(dir(old.slug), 'chat.json'), []) || [];
  if (report?.summary?.FAIL) return 'FAILED';
  if (report) return 'READY';
  if (chat.some((m) => m.role === 'assistant')) return 'GENERATED';
  return 'DRAFT';
}

// مهاجرت خودکار: فایل قدیمی project.json دستنخورده باقی میماند.
export function ensureManifest(slug) {
  if (!isSafeSlug(slug) || !fs.existsSync(oldFile(slug))) return null;
  const existing = readJson(manifestFile(slug), null);
  if (existing?.schemaVersion === 1) return existing;
  const old = readJson(oldFile(slug), {}) || {};
  const m = {
    schemaVersion: 1,
    name: old.name || slug,
    slug,
    target: normalizeTarget(old.type === 'wordpress' || !old.type ? 'wordpress-basic' : old.type),
    subtype: 'standard-plugin',
    capabilities: ['shortcode', 'settings-page', 'uninstall-cleanup'],
    language: 'fa',
    status: fallbackStatus({ slug }),
    adapterVersion: '1.0.0',
    createdAt: old.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    generation: { sessionId: old.sessionId || null, lastJobId: null },
    preview: { provider: 'wordpress-playground', status: 'not_ready' },
    package: { format: 'zip', lastBuild: null },
    migratedFrom: 'project.json',
    fixAttempts: old.fixAttempts || 0,
    product: productDefaults(),
  };
  writeJsonAtomic(manifestFile(slug), m);
  appendActivity(slug, { kind: 'migration', message: 'پروژهٔ قدیمی بدون حذف اطلاعات مهاجرت شد', status: 'PASS' });
  return m;
}

export function getManifest(slug) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  const m = readJson(manifestFile(slug), null) || ensureManifest(slug);
  if (!m) return null;
  let changed = false;
  if (!m.product) { m.product = productDefaults(); changed = true; }
  const normalized = normalizeTarget(m.target);
  if (normalized !== m.target) {
    m.target = normalized;
    changed = true;
  }
  if (changed) writeJsonAtomic(manifestFile(slug), m);
  return m;
}

export function updateManifest(slug, patch) {
  const m = getManifest(slug);
  if (!m) throw new Error('پروژه یافت نشد');
  const next = { ...m, ...patch, updatedAt: new Date().toISOString() };
  writeJsonAtomic(manifestFile(slug), next);
  return next;
}

export function setStatus(slug, status, reason = '') {
  const m = getManifest(slug);
  if (!m) throw new Error('پروژه یافت نشد');
  m.status = status;
  m.updatedAt = new Date().toISOString();
  if (reason) m.lastStatusReason = String(reason).slice(0, 400);
  writeJsonAtomic(manifestFile(slug), m);
  appendActivity(slug, { kind: 'state', message: `وضعیت: ${status}${reason ? ' — ' + reason : ''}`, status });
  return m;
}

export function appendActivity(slug, entry) {
  if (!isSafeSlug(slug)) return;
  const items = readJson(activityFile(slug), []) || [];
  items.push({ at: new Date().toISOString(), ...entry });
  writeJsonAtomic(activityFile(slug), items.slice(-500));
}
export function getActivity(slug) { return readJson(activityFile(slug), []) || []; }

export function savePlan(slug, plan) {
  writeJsonAtomic(planFile(slug), plan);
  return plan;
}
export function getPlan(slug) { return readJson(planFile(slug), null); }

export function updateProduct(slug, patch) {
  const m = getManifest(slug);
  const p = { ...productDefaults(), ...(m.product || {}) };
  const clean = (v, max) => String(v ?? '').slice(0, max);
  for (const k of ['title', 'shortDescription', 'longDescription', 'category', 'demoUrl', 'version']) if (k in patch) p[k] = clean(patch[k], k === 'longDescription' ? 4000 : 300);
  for (const k of ['features', 'requirements', 'tags']) if (Array.isArray(patch[k])) p[k] = patch[k].map((x) => clean(x, 200)).filter(Boolean).slice(0, 30);
  return updateManifest(slug, { product: p });
}
