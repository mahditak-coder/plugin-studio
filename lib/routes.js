// مسیرهای API. تمام فرمانها از طریق ماژولهای مخصوص و با آرگومان آرایهای اجرا میشوند.
import crypto from 'node:crypto';
import { config } from './config.js';
import { emit } from './events.js';
import * as store from './store.js';
import { readProjectFile, findShortcode, listProjectFiles } from './scaffold.js';
import * as adapter from './opencode-adapter.js';
import { runTests } from './tests.js';
import * as github from './github.js';
import { safeText, isSafeSlug, newSessionId } from './util.js';
import { getBrand } from './brand.js';
import * as ai from './ai/registry.js';
import * as aiPreview from './ai/preview-key.js';
import * as core from './core/orchestrator.js';
import * as pm from './core/project-manager.js';
import * as jobs from './core/job-manager.js';
import * as typeRegistry from './core/type-registry.js';
import * as capabilityRegistry from './core/capability-registry.js';
import { buildReleasePack } from './delivery.js';
import * as conductor from './conversation/conductor.js';
import * as convStore from './conversation/store.js';
import { setTestEngine } from './conversation/engine-bridge.js';
import { publish as githubPublish } from './github-delivery.js';
import { buildZip } from './zipper.js';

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
  const artifactCache = new Map();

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
    const defaultSubtype = {
      'wordpress-basic': 'wordpress-basic', 'woocommerce-extension': 'woocommerce-basic',
      'browser-extension': 'browser-popup-basic', 'vscode-extension': 'vscode-command',
      'obsidian-plugin': 'obsidian-command', 'figma-plugin': 'figma-selection-tool', 'dev-tooling': 'node-cli-tool', 'messaging-bot': 'bot-basic-reply',
    }[target] || 'wordpress-basic';
    const subtype = String(req.body.subtype || defaultSubtype);
    const browsers = Array.isArray(req.body.browsers)
      ? [...new Set(req.body.browsers.map(String))].filter((b) => ['chrome', 'edge', 'firefox'].includes(b))
      : [];
    const project = store.createProject({ slug, name, type: 'wordpress' });
    pm.updateManifest(slug, { target, subtype, ...(browsers.length ? { browsers } : {}), ...(req.body.aiProvider ? { aiProvider: String(req.body.aiProvider).slice(0, 60) } : {}), ...(req.body.botProvider ? { botProvider: String(req.body.botProvider).slice(0, 40) } : {}), ...(req.body.botMode ? { botMode: String(req.body.botMode).slice(0, 20) } : {}) });
    const adapter = core.resolveAdapterForProject(slug);
    const stMeta = adapter.getSubtype?.(subtype);
    const typeDef = typeRegistry.getEnabledType(target);
    const wantedCaps = Array.isArray(req.body.capabilities) && req.body.capabilities.length ? req.body.capabilities : (stMeta?.defaultCapabilities || []);
    const vc = capabilityRegistry.validateCapabilities(typeDef, wantedCaps);
    if (!vc.ok) { store.removeProject(slug); return res.status(400).json({ error: `قابلیت نامجاز: ${vc.rejected.join(', ')}` }); }
    pm.updateManifest(slug, { capabilities: vc.accepted });
    const scaffold = await adapter.createScaffold({ slug, name, subtype, browsers, capabilities: vc.accepted, aiProvider: req.body.aiProvider });
    if (!scaffold.ok) {
      store.removeProject(slug);
      return res.status(400).json({ error: scaffold.message, details: scaffold.errors });
    }
    const files = scaffold.artifacts;
    emit(slug, { kind: 'status', text: `پروژه ساخته شد: ${files.length} فایل از قالب ${subtype} کپی شد` });
    res.json({ project: store.getProject(slug), files, subtype, browsers, manifest: pm.getManifest(slug) });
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
    const adapter = core.resolveAdapterForProject(slug);
    const prep = await adapter.preparePreview({ slug, name: project?.name });
    if (!prep.ok) return res.status(400).json({ error: prep.message, details: prep.details });
    const art = prep.artifacts[0] || {};
    const at = new Date().toISOString();
    // پاسخ وردپرس دقیقاً همان شکل قبلی را حفظ می‌کند.
    if (adapter.id === 'wordpress') {
      const shortcode = findShortcode(slug);
      previewCache.set(slug, { zipBase64: art.zipBase64, fileName: art.fileName, shortcode, at, bytes: art.bytes });
      emit(slug, { kind: 'status', text: `ZIP موقت پیش‌نمایش ساخته شد (${art.bytes} بایت)` });
      return res.json({
        fileName: art.fileName, bytes: art.bytes, shortcode, zipBase64: art.zipBase64, sourceFiles: art.sourceFiles,
        sha256: crypto.createHash('sha256').update(Buffer.from(art.zipBase64, 'base64')).digest('hex'),
        builtAt: at, remote: config.playgroundRemote,
      });
    }
    emit(slug, { kind: 'status', text: 'محیط شبیه‌ساز افزونهٔ مرورگر آماده شد' });
    res.json({ ...art, builtAt: at, remote: null });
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
    const adapter = core.resolveAdapterForProject(slug);
    if (adapter.id === 'wordpress') {
      // مسیر قدیمی بدون تغییر برای پروژه‌های وردپرس/ووکامرس.
      const zip = await buildZip(slug, project?.name);
      if (req.query.meta === '1') {
        return res.json({ artifacts: [{ fileName: zip.fileName, bytes: zip.bytes, sha256: crypto.createHash('sha256').update(Buffer.from(zip.base64, 'base64')).digest('hex'), browser: 'wordpress' }] });
      }
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${slug}.zip"`);
      return res.sendFile(zip.zipPath);
    }
    const m = pm.getManifest(slug);
    const requested = String(req.query.browser || '');
    const browsers = requested ? [requested] : (m?.browsers || ['chrome']);
    const pack = await adapter.package({ slug, name: project?.name, browsers });
    if (!pack.ok) return res.status(400).json({ error: pack.message });
    if (req.query.meta === '1') {
      for (const a of pack.artifacts) artifactCache.set(`${slug}:${a.fileName}`, a);
      while (artifactCache.size > 60) artifactCache.delete(artifactCache.keys().next().value);
      // فقط متادیتا؛ محتوای باینری برای دانلود جداگانه نگه داشته می‌شود.
      return res.json({ artifacts: pack.artifacts.map(({ base64, content, zipPath, ...rest }) => rest) });
    }
    const art = (req.query.artifact && artifactCache.get(`${slug}:${req.query.artifact}`)) || (req.query.artifact ? (pack.artifacts.find((a) => a.fileName === String(req.query.artifact)) || pack.artifacts[0]) : pack.artifacts[0]);
    res.setHeader('Content-Type', art.contentType || 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${art.fileName}"`);
    if (art.content) return res.send(art.content);
    res.send(Buffer.from(art.base64, 'base64'));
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

  app.get('/api/ai/providers', wrap(async (req, res) => res.json({ providers: ai.providers() })));
  app.get('/api/ai/recipes', wrap(async (req, res) => res.json({ recipes: ai.recipes(), bindings: ai.listBindings() })));
  app.get('/api/ai/suggest', wrap(async (req, res) => res.json({ recipes: ai.detectRecipes(String(req.query.idea || '')) })));
  app.get('/api/ai/preview-key', wrap(async (req, res) => res.json(aiPreview.status())));
  app.post('/api/ai/preview-key', wrap(async (req, res) => res.json(aiPreview.set(req.body.providerId, req.body.key))));
  app.delete('/api/ai/preview-key', wrap(async (req, res) => res.json(aiPreview.clear())));
  app.post('/api/ai/preview', wrap(async (req, res) => res.json(await aiPreview.request({ prompt: req.body.prompt, providerId: req.body.providerId }))));

  app.post('/api/projects/:slug/simulate', wrap(async (req, res) => {
    const adapter = core.resolveAdapterForProject(needSlug(req));
    if (typeof adapter.simulate !== 'function') return res.status(400).json({ error: 'این Adapter شبیه‌ساز ندارد' });
    res.json(await adapter.simulate({ slug: req.params.slug, event: req.body.event }));
  }));

  app.get('/api/projects/:slug/run/commands', wrap(async (req, res) => {
    const adapter = core.resolveAdapterForProject(needSlug(req));
    if (typeof adapter.getRunCommands !== 'function') return res.json({ commands: [] });
    res.json({ commands: adapter.getRunCommands(req.params.slug) });
  }));
  app.post('/api/projects/:slug/run', wrap(async (req, res) => {
    const slug = needSlug(req);
    if (req.body.confirm !== true) return res.status(400).json({ error: 'تأیید اجرای فرمان الزامی است' });
    const adapter = core.resolveAdapterForProject(slug);
    if (typeof adapter.run !== 'function') return res.status(400).json({ error: 'این Adapter قابلیت اجرا ندارد' });
    res.json(await adapter.run({ slug, commandId: String(req.body.commandId || ''), onEvent: (ev) => emit(slug, ev) }));
  }));
  app.post('/api/projects/:slug/run/stop', wrap(async (req, res) => {
    const adapter = core.resolveAdapterForProject(needSlug(req));
    res.json(typeof adapter.stopRun === 'function' ? await adapter.stopRun(req.params.slug) : { ok: false, message: 'قابلیت توقف وجود ندارد' });
  }));

  app.post('/api/projects/:slug/duplicate', wrap(async (req, res) => {
    const source = needSlug(req);
    const target = String(req.body.slug || '').trim();
    res.json({ project: store.duplicateProject(source, target, safeText(req.body.name, 120)) });
  }));

  const releaseCache = new Map();
  app.post('/api/projects/:slug/release', wrap(async (req, res) => {
    const slug = needSlug(req);
    const out = await buildReleasePack(slug);
    releaseCache.set(slug, out.artifact);
    res.json({ fileName: out.artifact.fileName, bytes: out.artifact.bytes, sha256: out.artifact.sha256, files: out.artifact.files, checklist: out.checklist, product: out.product });
  }));
  app.get('/api/release/:slug', wrap(async (req, res) => {
    const slug = needSlug(req);
    const art = releaseCache.get(slug) || (await buildReleasePack(slug)).artifact;
    releaseCache.set(slug, art);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${art.fileName}"`);
    res.sendFile(art.zipPath);
  }));
  app.post('/api/projects/:slug/checklist', wrap(async (req, res) => {
    const slug = needSlug(req);
    const id = String(req.body.id || '').slice(0, 80);
    if (!id) return res.status(400).json({ error: 'id لازم است' });
    pm.appendActivity(slug, { kind: 'checklist', id, checked: !!req.body.checked, message: `چک‌لیست ${id}: ${req.body.checked ? 'انجام شد' : 'باز شد'}`, status: 'PASS' });
    res.json({ ok: true, activity: pm.getActivity(slug) });
  }));

  // ── Conversation-first mode ──
  app.post('/api/conversations', wrap(async (req, res) => {
    if (req.body.testEngine === true) { try { setTestEngine(await import('./conversation/test-engine.js').then((m) => m.default)); } catch {} }
    res.json(await conductor.start({ idea: req.body.idea }));
  }));
  app.get('/api/conversations', wrap(async (req, res) => res.json({ items: convStore.list() })));
  app.patch('/api/conversations/:slug', wrap(async (req, res) => res.json(convStore.rename(req.params.slug, req.body.title))));
  app.delete('/api/conversations/:slug', wrap(async (req, res) => {
    if (req.body?.confirm !== true) return res.status(400).json({ error: 'تأیید حذف لازم است' });
    convStore.remove(req.params.slug);
    res.json({ ok: true, slug: req.params.slug });
  }));
  app.get('/api/conversations/:slug', wrap(async (req, res) => {
    const slug = req.params.slug;
    res.json(conductor.get(slug) || await conductor.createForLegacy(slug));
  }));
  app.post('/api/conversations/:slug/message', wrap(async (req, res) => res.json(await conductor.message({ slug: req.params.slug, text: req.body.text }))));
  app.post('/api/conversations/:slug/answer', wrap(async (req, res) => res.json(await conductor.answer({ slug: req.params.slug, id: req.body.id, value: req.body.value }))));
  app.post('/api/conversations/:slug/suggestion', wrap(async (req, res) => res.json(await conductor.suggestion({ slug: req.params.slug, action: req.body.action, id: req.body.id }))));
  app.post('/api/conversations/:slug/approve-plan', wrap(async (req, res) => res.json(await conductor.approvePlan(req.params.slug))));
  app.post('/api/conversations/:slug/stop', wrap(async (req, res) => res.json(await conductor.stop(req.params.slug))));
  app.post('/api/conversations/:slug/resume', wrap(async (req, res) => res.json(await conductor.resume(req.params.slug))));
  app.post('/api/conversations/:slug/approve-final', wrap(async (req, res) => res.json(await conductor.approveFinal(req.params.slug))));
  app.post('/api/conversations/:slug/next-version', wrap(async (req, res) => res.json(await conductor.nextVersion(req.params.slug))));
  app.post('/api/conversations/:slug/real-test', wrap(async (req, res) => {
    if (req.body.confirmed !== true) return res.status(400).json({ error: 'تأیید کاربر لازم است' });
    res.json(await conductor.markRealTest(req.params.slug, true));
  }));
  app.post('/api/conversations/:slug/github', wrap(async (req, res) => {
    if (req.body.confirm !== true) return res.status(400).json({ error: 'تأیید کاربر لازم است' });
    const slug = req.params.slug;
    const c = conductor.get(slug);
    if (!c) return res.status(404).json({ error: 'گفتوگو یافت نشد' });
    if (c.step !== 'awaiting_final' && c.step !== 'delivered') return res.status(400).json({ error: 'تأیید نهایی نشده است' });
    const zip = await buildZip(slug, c.card?.what || c.idea?.slice(0, 80));
    const out = await githubPublish({ slug, repoName: req.body.repoName || slug, visibility: req.body.visibility || 'private', version: req.body.version || c.version || '1.0.0', conversation: c, zipPath: zip.zipPath, existingRepo: !!c.github?.ok });
    const changes = { github: out };
    if (out.ok) {
      changes.step = 'delivered';
      changes.zip = { fileName: zip.fileName, sha256: zip.sha256, bytes: zip.bytes };
      convStore.append(slug, {
        role: 'studio', type: 'delivery',
        text: out.message || 'سورس در GitHub ذخیره شد و فایل خروجی آماده است.',
        steps: ['مخزن GitHub ساخته شد.', 'سورس Commit و Push شد.', 'فایل نصب قابل دانلود است.'],
      });
    } else {
      convStore.append(slug, { role: 'studio', type: 'error', text: out.message || 'ذخیره در GitHub انجام نشد. فایل خروجی همچنان قابل دانلود است.' });
    }
    convStore.patch(slug, changes);
    pm.appendActivity(slug, { kind: 'github', message: out.message, status: out.status });
    res.json(out);
  }));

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
    if (req.body.browsers) {
      const list = Array.isArray(req.body.browsers) ? [...new Set(req.body.browsers.map(String))] : [];
      if (!list.length || list.some((b) => !['chrome', 'edge', 'firefox'].includes(b))) {
        return res.status(400).json({ error: 'مرورگر هدف نامعتبر است' });
      }
      patch.browsers = list;
    }
    if (req.body.product) return res.json(pm.updateProduct(slug, req.body.product));
    if (req.body.aiProvider) patch.aiProvider = String(req.body.aiProvider).slice(0, 60);
    if (req.body.botProvider) patch.botProvider = String(req.body.botProvider).slice(0, 40);
    if (req.body.botMode) patch.botMode = ['polling', 'webhook'].includes(req.body.botMode) ? req.body.botMode : 'polling';
    res.json(pm.updateManifest(slug, patch));
  }));

  app.post('/api/projects/:slug/plan', wrap(async (req, res) => {
    const slug = needSlug(req);
    const out = await core.createPlan(slug, req.body || {});
    if (out.ok) {
      const plan = pm.getPlan(slug);
      const m = pm.getManifest(slug);
      const recipes = ((req.body?.capabilities) || []).filter(ai.isRecipe);
      const section = ai.buildPlanSection({ platform: ai.platformForProject(m), recipes, providerId: req.body?.aiProvider, language: req.body?.language });
      if (plan && section) { plan.ai = section; pm.savePlan(slug, plan); out.artifacts = [plan]; }
    }
    res.json(out);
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
