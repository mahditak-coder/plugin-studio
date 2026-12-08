// Studio Core: انتخاب Adapter، Build Plan، اجرای عملیات با ماشین وضعیت و ثبت کارها.
import { result } from '../adapters/base-adapter.js';
import WordPressAdapter from '../adapters/wordpress/adapter.js';
import { listTypes, getEnabledType, suggestType } from './type-registry.js';
import { capabilitiesForType, validateCapabilities } from './capability-registry.js';
import { getManifest, updateManifest, getPlan, savePlan, setStatus, appendActivity } from './project-manager.js';
import { start as startJob, cancel as cancelJob, isActive } from './job-manager.js';
import { assertTransition, canTransition, STATES } from './state-machine.js';
import { config } from '../config.js';
import { newSessionId } from '../util.js';

const adapters = { wordpress: () => new WordPressAdapter() };

export function listAdapters() {
  return Object.keys(adapters).map((id) => adapters[id]().getMetadata().artifacts[0]);
}
export function resolveAdapter(targetId) {
  const factory = adapters[targetId];
  return factory ? factory() : null;
}
export function resolveAdapterForProject(slug) {
  const m = getManifest(slug);
  const adapter = m ? resolveAdapter(m.target) : null;
  if (!adapter) throw new Error(`Adapterای برای ${m?.target || 'نامشخص'} وجود ندارد`);
  return adapter;
}

export function planPreview(idea) {
  const s = suggestType(idea);
  return s ? { typeId: s.type.id, score: s.score, confidence: s.confidence, name: s.type.name } : null;
}

// Build Plan واقعی و ذخیرهشدنی؛ فقط از رجیستریها و Adapter میآید.
export async function createPlan(slug, { idea, typeId, subtype, capabilities, language = 'fa' } = {}) {
  const m = getManifest(slug);
  if (!m) return result({ ok: false, status: 'FAIL', message: 'پروژه یافت نشد' });
  const type = getEnabledType(typeId || m.target);
  if (!type) return result({ ok: false, status: 'FAIL', message: 'نوع خروجی فعال یافت نشد' });
  if (!type.adapter || !adapters[type.adapter]) return result({ ok: false, status: 'BLOCKED', message: 'برای این نوع Adapterای وجود ندارد' });
  const sub = (type.subtypes || []).find((s) => s.id === (subtype || m.subtype) && s.enabled !== false);
  if (!sub) return result({ ok: false, status: 'FAIL', message: 'زیرنوع نامعتبر یا غیرفعال است' });
  const vc = validateCapabilities(type, capabilities || m.capabilities || []);
  if (!vc.ok) return result({ ok: false, status: 'FAIL', message: 'قابلیت نامجاز', errors: vc.rejected });

  const adapter = resolveAdapter(type.adapter);
  const env = await adapter.validateEnvironment();
  const caps = capabilitiesForType(type).filter((c) => vc.accepted.includes(c.id));
  const plan = {
    id: `plan_${Date.now().toString(36)}`,
    slug,
    createdAt: new Date().toISOString(),
    approvedAt: null,
    target: type.id,
    adapter: adapter.id,
    adapterVersion: adapter.version,
    subtype: sub.id,
    idea: String(idea || '').slice(0, 20000),
    capabilities: vc.accepted,
    language,
    files: ['plugin.php', 'includes/helpers.php', 'includes/shortcode.php', 'uninstall.php', 'readme.txt'],
    permissions: ['manage_options (برای صفحهٔ تنظیمات)', 'nonce verification'],
    dependencies: [],
    testMethod: type.testProvider,
    previewMethod: type.previewProvider,
    outputFormat: (type.packageFormats || [])[0] || 'zip',
    securityRisks: ['کد تولیدشده بیاعتماد است', 'ورودیها باید sanitize و خروجیها escape شوند'],
    acceptanceCriteria: ['Plugin Header معتبر', 'php -l بدون خطا', 'شورتکد کار کند', 'ZIP با پوشهٔ ریشهٔ slug'],
    environment: { ok: env.ok, status: env.status, details: env.details },
    capabilityDetails: caps,
    statuses: [],
  };
  savePlan(slug, plan);
  const next = canTransition(m.status, STATES.PLANNING) ? STATES.PLANNING : m.status;
  setStatus(slug, next, 'Build Plan ساخته شد');
  updateManifest(slug, { subtype: sub.id, capabilities: vc.accepted, language });
  appendActivity(slug, { kind: 'plan', message: `Build Plan ${plan.id} ساخته شد`, status: 'PASS' });
  return result({ ok: true, status: 'PASS', message: 'Build Plan ساخته و ذخیره شد', artifacts: [plan] });
}

const OP_METHOD = {
  generate: 'generate', validate: 'validate', test: 'test', preview: 'preparePreview',
  package: 'package', cleanup: 'cleanup',
};
const OP_STATE = {
  generate: STATES.GENERATING, validate: STATES.VALIDATING, test: STATES.TESTING,
  preview: STATES.PREVIEW_READY, package: STATES.PACKAGING,
};

// تمام عملیات تغییردهنده از اینجا عبور میکنند: Adapter + Job + State + Activity.
export async function runOperation(slug, op, payload = {}, { onEvent = () => {} } = {}) {
  const method = OP_METHOD[op];
  if (!method) return result({ ok: false, status: 'FAIL', message: `عملیات ناشناخته: ${op}` });
  if (isActive(slug)) return result({ ok: false, status: 'BLOCKED', message: 'عملیات دیگری روی این پروژه در حال اجرا است' });
  const m = getManifest(slug);
  if (!m) return result({ ok: false, status: 'FAIL', message: 'پروژه یافت نشد' });
  const adapter = resolveAdapter(m.target);
  if (!adapter || typeof adapter[method] !== 'function') return result({ ok: false, status: 'BLOCKED', message: 'Adapter قابلیت مورد نیاز را پیاده نکرده است' });

  if (op === 'generate') {
    const plan = getPlan(slug);
    if (!plan) return result({ ok: false, status: 'BLOCKED', message: 'ابتدا Build Plan بسازید' });
    if (!plan.approvedAt) return result({ ok: false, status: 'BLOCKED', message: 'Build Plan تأیید نشده است' });
  }

  const target = OP_STATE[op];
  if (target && !canTransition(m.status, target)) {
    return result({ ok: false, status: 'BLOCKED', message: `انتقال وضعیت مجاز نیست: ${m.status} → ${target}` });
  }
  if (target) setStatus(slug, target, `شروع ${op}`);

  const jobResult = await startJob(slug, op, async ({ jobId, onEvent: emitEvent, isCancelled }) => {
    const extra = { ...payload, slug, manifest: m };
    if (op === 'generate') {
      extra.message = payload.message || (() => {
        const p = getPlan(slug);
        const prompt = adapter.buildGenerationPrompt({ idea: p?.idea, plan: p, manifest: m });
        return prompt.artifacts?.[0]?.prompt || p?.idea || '';
      })();
      extra.cwd = `${config.workspaceDir}/${slug}`;
      extra.sessionId = m.generation?.sessionId || newSessionId();
      if (!m.generation?.sessionId) updateManifest(slug, { generation: { ...(m.generation || {}), sessionId: extra.sessionId } });
      extra.model = payload.model || config.model;
    }
    const out = await adapter[method](extra);
    if (isCancelled()) return result({ ok: false, status: 'CANCELLED', message: 'توسط کاربر متوقف شد' });
    emitEvent({ kind: 'operation', operation: op, status: out.status, message: out.message });
    return out;
  }, { onEvent });

  const final = jobResult;
  const status = final.status || (final.ok ? 'PASS' : 'FAIL');
  if (target) {
    let next = status === 'PASS' ? {
      generate: STATES.GENERATED, validate: STATES.TESTING, test: STATES.PREVIEW_READY,
      preview: STATES.PACKAGING, package: STATES.READY,
    }[op] : status === 'CANCELLED' ? STATES.CANCELLED : status === 'BLOCKED' ? STATES.BLOCKED : STATES.FAILED;
    if (!canTransition(target, next)) next = STATES.FAILED;
    setStatus(slug, next, `پایان ${op}: ${status}`);
  }
  if (op === 'generate' && final.ok && final.jobId) {
    updateManifest(slug, { generation: { ...(getManifest(slug)?.generation || {}), lastJobId: final.jobId } });
  }
  if (op === 'package' && final.ok) {
    const art = final.artifacts?.find((a) => a.sha256);
    if (art) updateManifest(slug, { package: { format: 'zip', lastBuild: new Date().toISOString(), sha256: art.sha256 } });
  }
  return { ...final, jobId: final.jobId, status };
}

export function approvePlan(slug) {
  const m = getManifest(slug);
  const p = getPlan(slug);
  if (!p) return result({ ok: false, status: 'FAIL', message: 'Build Plan یافت نشد' });
  if (p.approvedAt) return result({ ok: true, status: 'PASS', message: 'Build Plan قبلاً تأیید شده است', artifacts: [p] });
  const from = m.status;
  const next = canTransition(from, STATES.NEEDS_APPROVAL) ? STATES.NEEDS_APPROVAL : from;
  setStatus(slug, next, 'Build Plan تأیید شد');
  p.approvedAt = new Date().toISOString();
  savePlan(slug, p);
  return result({ ok: true, status: 'PASS', message: 'Build Plan تأیید شد', artifacts: [p] });
}

export function cancelOperation(slug, jobId) { return cancelJob(slug, jobId); }
export { listTypes, getEnabledType, suggestType, capabilitiesForType };
