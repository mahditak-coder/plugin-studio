// مسیرهای API. تمام فرمانها از طریق ماژولهای مخصوص و با آرگومان آرایهای اجرا میشوند.
import crypto from 'node:crypto';
import { config } from './config.js';
import { emit } from './events.js';
import * as store from './store.js';
import { scaffoldWordPress, readProjectFile, findShortcode, listProjectFiles } from './scaffold.js';
import { buildZip } from './zipper.js';
import * as adapter from './opencode-adapter.js';
import { runTests } from './tests.js';
import * as github from './github.js';
import { safeText, isSafeSlug, newSessionId } from './util.js';
import { getBrand } from './brand.js';
import * as core from './core/orchestrator.js';
import * as pm from './core/project-manager.js';
import * as jobs from './core/job-manager.js';
import * as typeRegistry from './core/type-registry.js';
import * as capabilityRegistry from './core/capability-registry.js';

const previewCache = new Map();   // slug -> { zipBase64, fileName, shortcode, at }
const playgroundResult = new Map(); // slug -> نتیجهٔ واقعی Playground از مرورگر

const wrap = (fn) => (req, res) => {
  Promise.resolve(fn(req, res)).catch((e) => {
    emit(req.params?.slug || '', { kind: 'error', text: e.message });
    if (!res.headersSent) res.status(400).json({ error: safeText(e.message, 1000) });
  });
};

function needSlug(req) {
  const slug = String(req.params?.slug || req.body?.slug || '');
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  return slug;
}

export function installRoutes(app) {
  let healthCache = { at: 0, value: null };

  app.get('/api/brand', wrap(async (req, res) => res.json(getBrand())));

  // Endpoint سبک سلامت موتور: وضعیت واقعی، بدون مقدار ثابت.
  app.get('/api/health', wrap(async (req, res) => {
    const now = Date.now();
    if (healthCache.value && now - healthCache.at < 5000) {
      const cached = { ...healthCache.value, cached: true };
      if (adapter.isBusy()) cached.state = 'generating';
      return res.json(cached);
    }
    const engine = await adapter.engineStatus();
    const busy = adapter.isBusy();
    let state = 'ready';
    if (busy) state = 'generating';
    else if (!engine.ok) state = /ENOENT|not found|not recognized/i.test(engine.error || '') ? 'disconnected' : 'error';
    const value = { state, engine, busy, model: config.model, checkedAt: new Date().toISOString(), cached: false };
    healthCache = { at: now, value };
    res.json(value);
  }));

  app.get('/api/bootstrap', wrap(async (req, res) => {
    const engine = await adapter.engineStatus();
    res.json({
      projects: store.listProjects(),
      engine,
      model: config.model,
      models: await adapter.listModels(),
      busy: adapter.isBusy(),
      active: adapter.activeSlugs(),
      github: await github.authStatus(),
      playground: config.playgroundRemote,
      runtime: { node: process.version, arch: process.arch, platform: process.platform },
    });
  }));

  app.post('/api/projects/create', wrap(async (req, res) => {
    const slug = String(req.body.slug || '').trim();
    const name = safeText(req.body.name, 120);
    const target = typeRegistry.getEnabledType(req.body.target || 'wordpress-basic') ? String(req.body.target || 'wordpress-basic') : 'wordpress-basic';
    const subtype = String(req.body.subtype || (target === 'woocommerce-extension' ? 'woocommerce-basic' : 'wordpress-basic'));
    const project = store.createProject({ slug, name, type: 'wordpress' });
    pm.updateManifest(slug, { target, subtype });
    const adapter = core.resolveAdapterForProject(slug);
    const scaffold = await adapter.createScaffold({ slug, name, subtype });
    if (!scaffold.ok) {
      store.removeProject(slug);
      return res.status(400).json({ error: scaffold.message, details: scaffold.errors });
    }
    const files = scaffold.artifacts;
    emit(slug, { kind: 'status', text: `پروژه ساخته شد: ${files.length} فایل از قالب ${subtype} کپی شد` });
    res.json({ project: store.getProject(slug), files, subtype, manifest: pm.getManifest(slug) });
  }));

  app.patch('/api/projects/:slug', wrap(async (req, res) => {
    const slug = needSlug(req);
    res.json({ project: store.renameProject(slug, req.body.name) });
  }));

  app.delete('/api/projects/:slug', wrap(async (req, res) => {
    const slug = needSlug(req);
    if (adapter.isBusy()) return res.status(409).json({ error: 'در حین تولید کد نمیتوان پروژه را حذف کرد' });
    store.removeProject(slug);
    res.json({ ok: true, slug });
  }));

  app.get('/api/projects/:slug', wrap(async (req, res) => {
    const slug = needSlug(req);
    const project = store.getProject(slug);
    if (!project) return res.status(404).json({ error: 'پروژه یافت نشد' });
    res.json({
      project, files: listProjectFiles(slug), chat: store.getChat(slug), report: store.getReport(slug),
      // افزودنی سازگار: هستهٔ جدید بدون شکستن مصرفکنندگان قدیمی
      manifest: pm.getManifest(slug), plan: pm.getPlan(slug),
      jobs: jobs.listJobs(slug), activity: pm.getActivity(slug),
    });
  }));

  app.get('/api/projects/:slug/file', wrap(async (req, res) => {
    const slug = needSlug(req);
    const rel = String(req.query.path || '');
    res.json({ path: rel, content: readProjectFile(slug, rel) });
  }));

  app.post('/api/chat/send', wrap(async (req, res) => {
    const slug = needSlug(req);
    const project = store.getProject(slug);
    if (!project) return res.status(404).json({ error: 'پروژه یافت نشد' });
    const message = safeText(req.body.message, 20000);
    if (!message.trim()) return res.status(400).json({ error: 'پیام خالی است' });
    if (message.trim().startsWith('-')) return res.status(400).json({ error: 'پیام نباید با - آغاز شود' });
    store.appendChat(slug, { role: 'user', text: message });
    const sessionId = project.sessionId || newSessionId();
    let collected = [];
    const result = await adapter.run({
      slug, cwd: project.dir, message, sessionId, model: config.model,
      onEvent: (ev) => {
        emit(slug, ev);
        if (ev.kind === 'text') collected.push(ev.text);
      },
    });
    if (result.sessionId && result.sessionId !== sessionId) store.setSession(slug, result.sessionId);
    else store.setSession(slug, sessionId);
    const text = result.ok ? (result.text || collected.join('') || '(پاسخی از موتور دریافت نشد)') : `خطای موتور: ${result.error}`;
    store.appendChat(slug, { role: result.ok ? 'assistant' : 'error', text });
    res.json(result);
  }));

  app.post('/api/chat/stop', wrap(async (req, res) => {
    const slug = needSlug(req);
    res.json({ stopped: adapter.stop(slug) });
  }));

  app.post('/api/preview/prepare', wrap(async (req, res) => {
    const slug = needSlug(req);
    const project = store.getProject(slug);
    const zip = await buildZip(slug, project?.name);
    const shortcode = findShortcode(slug);
    const sourceFiles = {};
    let total = 0;
    for (const rel of zip.files.filter((f) => /\.(php|txt|css|js|json)$/i.test(f))) {
      const content = readProjectFile(slug, rel, 200000);
      total += content.length;
      if (total > 1000000) break;
      sourceFiles[rel] = content;
    }
    previewCache.set(slug, { zipBase64: zip.base64, fileName: zip.fileName, shortcode, at: new Date().toISOString(), bytes: zip.bytes });
    emit(slug, { kind: 'status', text: `ZIP موقت پیشنمایش ساخته شد (${zip.bytes} بایت)` });
    res.json({
      fileName: zip.fileName, bytes: zip.bytes, shortcode, zipBase64: zip.base64, sourceFiles,
      sha256: crypto.createHash('sha256').update(Buffer.from(zip.base64, 'base64')).digest('hex'),
      builtAt: new Date().toISOString(), remote: config.playgroundRemote,
    });
  }));

  app.post('/api/preview/result', wrap(async (req, res) => {
    const slug = needSlug(req);
    playgroundResult.set(slug, {
      activated: !!req.body.activated,
      error: safeText(req.body.error, 2000),
      plugin: safeText(req.body.plugin, 200),
      shortcode: safeText(req.body.shortcode, 100),
      at: new Date().toISOString(),
    });
    res.json({ ok: true });
  }));

  app.post('/api/tests/run', wrap(async (req, res) => {
    const slug = needSlug(req);
    const project = store.getProject(slug);
    const report = await runTests(slug, { name: project?.name, playground: playgroundResult.get(slug) });
    store.saveReport(slug, report);
    emit(slug, { kind: 'status', text: `تستها اجرا شد: ${JSON.stringify(report.summary)}` });
    res.json(report);
  }));

  app.post('/api/fix', wrap(async (req, res) => {
    const slug = needSlug(req);
    const project = store.getProject(slug);
    if (!project) return res.status(404).json({ error: 'پروژه یافت نشد' });
    const attempt = store.bumpFix(slug);
    if (attempt > config.maxFixAttempts) return res.json({ ok: false, blocked: true, error: `حداکثر ${config.maxFixAttempts} تلاش اصلاح به پایان رسید.` });
    const report = store.getReport(slug);
    const message = `گزارش تست واقعی را بررسی کن و فقط فایلهای پروژه را اصلاح کن (تلاش ${attempt} از ${config.maxFixAttempts}):\n${JSON.stringify(report?.checks?.filter((c) => c.status !== 'PASS') || [], null, 2)}`;
    store.appendChat(slug, { role: 'user', text: message });
    let collected = [];
    const result = await adapter.run({ slug, cwd: project.dir, message, sessionId: project.sessionId, model: config.model, onEvent: (ev) => { emit(slug, ev); if (ev.kind === 'text') collected.push(ev.text); } });
    store.appendChat(slug, { role: result.ok ? 'assistant' : 'error', text: result.ok ? (result.text || collected.join('')) : `خطای موتور: ${result.error}` });
    res.json(result);
  }));

  app.get('/api/zip/:slug', wrap(async (req, res) => {
    const slug = needSlug(req);
    const project = store.getProject(slug);
    const zip = await buildZip(slug, project?.name);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${slug}.zip"`);
    res.sendFile(zip.zipPath);
  }));

  app.get('/api/github/prepare/:slug', wrap(async (req, res) => {
    const slug = needSlug(req);
    const project = store.getProject(slug);
    res.json(await github.prepare(slug, project?.name));
  }));

  app.post('/api/github/push', wrap(async (req, res) => {
    const slug = needSlug(req);
    if (req.body.confirm !== true) return res.status(400).json({ error: 'تأیید کاربر الزامی است' });
    const project = store.getProject(slug);
    res.json(await github.push(slug, project?.name));
  }));

  // ── Studio Core: رجیستریها و Adapter Engine ──
  app.get('/api/project-types', wrap(async (req, res) => {
    res.json({ types: core.listTypesEnriched({ includeDisabled: req.query.includeDisabled === '1' }) });
  }));
  app.get('/api/project-types/suggest', wrap(async (req, res) => {
    res.json(core.planPreview(String(req.query.idea || '')) || { typeId: null, confidence: 0 });
  }));
  app.get('/api/project-types/:id', wrap(async (req, res) => {
    const t = core.listTypesEnriched({ includeDisabled: true }).find((x) => x.id === req.params.id);
    if (!t) return res.status(404).json({ error: 'نوع یافت نشد' });
    res.json(t);
  }));
  app.get('/api/capabilities', wrap(async (req, res) => {
    if (req.query.type) {
      const t = typeRegistry.getType(String(req.query.type));
      if (!t) return res.status(404).json({ error: 'نوع یافت نشد' });
      return res.json({ capabilities: capabilityRegistry.capabilitiesForType(t) });
    }
    res.json({ capabilities: capabilityRegistry.listCapabilities() });
  }));
  app.get('/api/adapters', wrap(async (req, res) => res.json({ adapters: core.listAdapters() })));

  app.get('/api/projects/:slug/manifest', wrap(async (req, res) => {
    const slug = needSlug(req);
    const m = pm.getManifest(slug);
    if (!m) return res.status(404).json({ error: 'پروژه یافت نشد' });
    res.json(m);
  }));
  app.patch('/api/projects/:slug/manifest', wrap(async (req, res) => {
    const slug = needSlug(req);
    const m = pm.getManifest(slug);
    if (!m) return res.status(404).json({ error: 'پروژه یافت نشد' });
    const patch = {};
    if (req.body.name) patch.name = safeText(req.body.name, 120);
    if (req.body.language) patch.language = ['fa', 'en'].includes(req.body.language) ? req.body.language : 'fa';
    const type = typeRegistry.getEnabledType(m.target);
    if (req.body.subtype) {
      const sub = (type?.subtypes || []).find((s) => s.id === req.body.subtype && s.enabled !== false);
      if (!sub) return res.status(400).json({ error: 'زیرنوع نامعتبر است' });
      patch.subtype = sub.id;
    }
    if (req.body.capabilities) {
      const vc = capabilityRegistry.validateCapabilities(type, req.body.capabilities);
      if (!vc.ok) return res.status(400).json({ error: `قابلیت نامجاز: ${vc.rejected.join(', ')}` });
      patch.capabilities = vc.accepted;
    }
    res.json(pm.updateManifest(slug, patch));
  }));

  app.post('/api/projects/:slug/plan', wrap(async (req, res) => {
    const slug = needSlug(req);
    res.json(await core.createPlan(slug, req.body || {}));
  }));

  const operation = (op) => wrap(async (req, res) => {
    const slug = needSlug(req);
    if (op === 'generate' && req.body?.approve === true) core.approvePlan(slug);
    res.json(await core.runOperation(slug, op, req.body || {}));
  });
  app.post('/api/projects/:slug/generate', operation('generate'));
  app.post('/api/projects/:slug/validate', operation('validate'));
  app.post('/api/projects/:slug/test', operation('test'));
  app.post('/api/projects/:slug/preview', operation('preview'));
  app.post('/api/projects/:slug/package', operation('package'));
  app.post('/api/projects/:slug/cancel', wrap(async (req, res) => {
    res.json(core.cancelOperation(needSlug(req), req.body?.jobId || null));
  }));

  app.get('/api/projects/:slug/jobs', wrap(async (req, res) => {
    res.json({ jobs: jobs.listJobs(needSlug(req)) });
  }));
  app.get('/api/projects/:slug/jobs/:jobId', wrap(async (req, res) => {
    const slug = needSlug(req);
    const job = jobs.getJob(slug, req.params.jobId);
    if (!job) return res.status(404).json({ error: 'کار یافت نشد' });
    res.json(job);
  }));
}
