// Studio Core: انتخاب Adapter، Build Plan، اجرای عملیات با ماشین وضعیت و ثبت کارها.
import { result } from '../adapters/base-adapter.js';
import WordPressAdapter from '../adapters/wordpress/adapter.js';
import BrowserExtensionAdapter from '../adapters/browser-extension/adapter.js';
import VSCodeAdapter from '../adapters/vscode-extension/adapter.js';
import ObsidianAdapter from '../adapters/obsidian-plugin/adapter.js';
import FigmaAdapter from '../adapters/figma-plugin/adapter.js';
import DevToolingAdapter from '../adapters/dev-tooling/adapter.js';
import MessagingBotAdapter from '../adapters/messaging-bot/adapter.js';
import { listTypes, getEnabledType, suggestType } from './type-registry.js';
import { capabilitiesForType, validateCapabilities } from './capability-registry.js';
import { getManifest, updateManifest, getPlan, savePlan, setStatus, appendActivity } from './project-manager.js';
import { start as startJob, cancel as cancelJob, isActive } from './job-manager.js';
import { assertTransition, canTransition, STATES } from './state-machine.js';
import { config } from '../config.js';
import { newSessionId } from '../util.js';

const adapters = {
  wordpress: () => new WordPressAdapter(),
  'browser-extension': () => new BrowserExtensionAdapter(),
  'vscode-extension': () => new VSCodeAdapter(),
  'obsidian-plugin': () => new ObsidianAdapter(),
  'figma-plugin': () => new FigmaAdapter(),
  'dev-tooling': () => new DevToolingAdapter(),
  'messaging-bot': () => new MessagingBotAdapter(),
};

export function listAdapters() {
  return Object.keys(adapters).map((id) => adapters[id]().getMetadata().artifacts[0]);
}
export function resolveAdapter(targetId) {
  const factory = adapters[targetId];
  return factory ? factory() : null;
}
function adapterForType(type) {
  return type?.adapter ? resolveAdapter(type.adapter) : null;
}
export function resolveAdapterForProject(slug) {
  const m = getManifest(slug);
  const adapter = m ? adapterForType(getEnabledType(m.target)) : null;
  if (!adapter) throw new Error(`Adapterای برای ${m?.target || 'نامشخص'} وجود ندارد`);
  return adapter;
}

// رجیستری غنی‌شده: اطلاعات subtypeهای Adapter روی config سوار می‌شود تا UI از یک منبع بخواند.
export function listTypesEnriched({ includeDisabled = false } = {}) {
  return listTypes({ includeDisabled }).map((t) => {
    const adapter = adapterForType(t);
    const meta = adapter && typeof adapter.getSubtypes === 'function' ? adapter.getSubtypes(t.id) : [];
    const byId = new Map(meta.map((s) => [s.id, s]));
    return {
      ...t,
      adapterAvailable: !!adapter,
      codeLanguages: typeof adapter?.getLanguages === 'function' ? adapter.getLanguages() : [],
      subtypes: (t.subtypes || []).map((s) => ({
        ...s,
        ...(byId.get(s.id) || {}),
        enabled: s.enabled !== false && !!byId.has(s.id),
      })),
    };
  });
}

export function planPreview(idea) {
  // پیشنهاد subtype از همهٔ Adapterها جمع و بهترین امتیاز انتخاب می‌شود.
  const weight = (x) => (x?.hits || []).join('').length;
  const candidates = [];
  for (const adapter of Object.values(adapters).map((f) => f())) {
    if (typeof adapter.suggestSubtype !== 'function') continue;
    const s = adapter.suggestSubtype(idea);
    if (!s) continue;
    const type = getEnabledType(s.typeId);
    candidates.push({ ...s, typeId: s.typeId, name: type?.name, subtypeName: adapter.getSubtype?.(s.subtypeId)?.name || s.subtypeId });
  }
  // نام صریح پلتفرم بر شواهد عمومی اولویت دارد.
  const platformHit = (c) => {
    const keys = (getEnabledType(c.typeId)?.keywords || []).map((k) => k.toLowerCase());
    return (c.hits || []).some((h) => keys.includes(String(h).toLowerCase()));
  };
  candidates.sort((a, b) => {
    if (a.typeId !== b.typeId) {
      const diff = (platformHit(b) ? 1 : 0) - (platformHit(a) ? 1 : 0);
      if (diff) return diff;
    }
    return b.score - a.score || weight(b) - weight(a);
  });
  // اگر امتیاز برابر و قدرت شواهد نزدیک باشد (نسبت >= 0.5) حدس نمی‌زنیم.
  const w0 = weight(candidates[0]), w1 = weight(candidates[1]);
  const closeTie = candidates.length > 1 && candidates[0].score === candidates[1].score &&
    platformHit(candidates[0]) === platformHit(candidates[1]) &&
    Math.min(w0, w1) / Math.max(1, Math.max(w0, w1)) >= 0.5;
  if (closeTie && candidates[0].typeId !== candidates[1].typeId) {
    // ایده به هر دو پلتفرم می‌خورد: حدس نزن، از کاربر بپرس.
    return {
      ambiguous: true, confidence: 0, typeId: null, subtypeId: null,
      reason: 'امتیاز دو پلتفرم برابر است؛ پلتفرم را خودتان انتخاب کنید.',
      candidates: candidates.slice(0, 2).map((c) => ({ typeId: c.typeId, subtypeId: c.subtypeId, score: c.score })),
    };
  }
  if (candidates[0]) return candidates[0];
  const s = suggestType(idea);
  return s ? { typeId: s.type.id, score: s.score, confidence: s.confidence, name: s.type.name, subtypeId: null } : null;
}

// Build Plan واقعی و ذخیرهشدنی؛ فقط از رجیستریها و Adapter میآید.
export async function createPlan(slug, { idea, typeId, subtype, capabilities, language = 'fa', browsers } = {}) {
  const m = getManifest(slug);
  if (!m) return result({ ok: false, status: 'FAIL', message: 'پروژه یافت نشد' });
  const type = getEnabledType(typeId || m.target);
  if (!type) return result({ ok: false, status: 'FAIL', message: 'نوع خروجی فعال یافت نشد' });
  if (!type.adapter || !adapters[type.adapter]) return result({ ok: false, status: 'BLOCKED', message: 'برای این نوع Adapterای وجود ندارد' });
  const adapter = adapterForType(type);
  const subId = subtype || m.subtype || (typeof adapter.getSubtypes === 'function' ? adapter.getSubtypes(type.id)?.[0]?.id : null);
  const subMeta = typeof adapter.getSubtype === 'function' ? adapter.getSubtype(subId) : null;
  const sub = subMeta || (type.subtypes || []).find((s) => s.id === subId && s.enabled !== false);
  if (!sub) return result({ ok: false, status: 'FAIL', message: 'زیرنوع نامعتبر یا غیرفعال است' });
  const requestedCaps = capabilities?.length ? capabilities : (subMeta?.defaultCapabilities?.length ? subMeta.defaultCapabilities : m.capabilities);
  const vc = validateCapabilities(type, requestedCaps || []);
  if (!vc.ok) return result({ ok: false, status: 'FAIL', message: 'قابلیت نامجاز', errors: vc.rejected });

  const targetBrowsers = Array.isArray(browsers) ? browsers : (m.browsers || []);
  const selection = typeof adapter.validateSelection === 'function'
    ? await adapter.validateSelection({ subtype: sub.id, browsers: targetBrowsers })
    : null;
  if (selection && !selection.ok) return selection;
  const env = await adapter.validateEnvironment();
  const caps = capabilitiesForType(type).filter((c) => vc.accepted.includes(c.id));
  const suggestion = planPreview(idea);
  const files = subMeta?.template === 'gutenberg-block-basic'
    ? ['plugin.php', 'block.json', 'index.js', 'index.asset.php', 'render.php', 'uninstall.php', 'readme.txt']
    : ['plugin.php', 'includes/*.php', 'uninstall.php', 'readme.txt'];
  const plan = {
    id: `plan_${Date.now().toString(36)}`,
    slug,
    createdAt: new Date().toISOString(),
    approvedAt: null,
    target: type.id,
    adapter: adapter.id,
    adapterVersion: adapter.version,
    subtype: sub.id,
    subtypeName: subMeta?.name || sub.id,
    family: subMeta?.family || 'wordpress',
    idea: String(idea || '').slice(0, 20000),
    suggestion: suggestion ? { subtypeId: suggestion.subtypeId, reason: suggestion.reason, confidence: suggestion.confidence } : null,
    capabilities: vc.accepted,
    language,
    files,
    browsers: targetBrowsers,
    browserNotes: typeof adapter.describeBrowsers === 'function' ? adapter.describeBrowsers(targetBrowsers) : [],
    selectionWarnings: selection?.artifacts || [],
    permissions: subMeta?.permissions?.length ? subMeta.permissions : ['manage_options یا capability مناسب صفحهٔ مدیریت', 'nonce verification'],
    hostPermissions: subMeta?.hostPermissions || [],
    previewLimitations: subMeta?.preview?.mode === 'blocked' ? subMeta.preview.reason : null,
    dependencies: subMeta?.dependencies || [],
    buildStep: subMeta?.buildStep || null,
    testMethod: type.testProvider,
    testHooks: subMeta?.testHooks || [],
    previewMethod: type.previewProvider,
    previewStrategy: subMeta?.preview || { provider: type.previewProvider },
    packageStrategy: subMeta?.package || { format: 'zip' },
    outputFormat: (type.packageFormats || [])[0] || 'zip',
    securityRisks: subMeta?.securityRisks || ['کد تولیدشده بی‌اعتماد است'],
    acceptanceCriteria: subMeta?.acceptanceCriteria || ['Plugin Header معتبر', 'php -l بدون خطا', 'ZIP با پوشهٔ ریشهٔ slug'],
    environment: { ok: env.ok, status: env.status, details: env.details },
    capabilityDetails: caps,
    statuses: [],
  };
  savePlan(slug, plan);
  const next = canTransition(m.status, STATES.PLANNING) ? STATES.PLANNING : m.status;
  setStatus(slug, next, 'Build Plan ساخته شد');
  updateManifest(slug, { subtype: sub.id, capabilities: vc.accepted, language, ...(targetBrowsers.length ? { browsers: targetBrowsers } : {}) });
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
  const adapter = adapterForType(getEnabledType(m.target));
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
