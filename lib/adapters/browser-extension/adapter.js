// Adapter مستقل افزونهٔ مرورگر: همان قرارداد ۱۳ متدی، بدون هیچ منطق مرورگری در هسته.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { BaseAdapter, result } from '../base-adapter.js';
import { config } from '../../config.js';
import { scaffoldWordPress, readProjectFile, listProjectFiles } from '../../scaffold.js';
import * as opencode from '../../opencode/adapter.js';
import { getManifest, updateManifest } from '../../core/project-manager.js';
import { registerCancel } from '../../core/job-manager.js';
import { isSafeSlug } from '../../util.js';
import { BROWSERS, getSubtype, subtypesForType, suggestSubtype } from './subtypes.js';
import { iconPng, ICON_SIZES } from './icon.js';
import { runBrowserTests } from './tests/index.js';
import { packageBrowser } from './packaging/index.js';
import { previewDescriptor, installInstructions } from './preview/index.js';
import manifest from './manifest.json' with { type: 'json' };
import { isRecipe, applyToProject, validateProject } from '../../ai/registry.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));

function envCheck(bin, args) {
  const r = spawnSync(bin, args, { shell: false, encoding: 'utf8', timeout: 15000 });
  return { ok: !r.error && r.status === 0, detail: (r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 200) };
}

function normalizeBrowsers(list) {
  const arr = Array.isArray(list) ? list : list ? [list] : [];
  return [...new Set(arr.map(String))].filter((b) => BROWSERS[b]);
}

function transformManifest(base, browser, slug) {
  const m = structuredClone(base);
  if (browser === 'firefox') {
    if (m.background?.service_worker) m.background = { scripts: [m.background.service_worker] };
    m.browser_specific_settings = { gecko: { id: `${slug}@plugin-studio.local`, strict_min_version: '109.0', data_collection_permissions: { required: ['none'] } } };
  }
  return m;
}

export class BrowserExtensionAdapter extends BaseAdapter {
  constructor() {
    super(manifest);
    this.id = manifest.id;
    this.version = manifest.version;
    this.dir = DIR;
  }

  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }
  getCapabilities() { return result({ ok: true, status: 'PASS', artifacts: [...new Set(Object.values(subtypesForType('browser-extension')).flatMap((s) => s.capabilities))] }); }
  getSubtypes(typeId) { return typeId && typeId !== 'browser-extension' ? [] : subtypesForType('browser-extension'); }
  getSubtype(id) { return getSubtype(id); }
  suggestSubtype(idea) { return suggestSubtype(idea); }
  getBrowsers() { return Object.values(BROWSERS); }

  async validateEnvironment() {
    const checks = [
      { name: 'node', ...envCheck('node', ['--version']) },
      { name: 'zip', ...envCheck('zip', ['-v']) },
    ];
    const webExt = envCheck('web-ext', ['--version']);
    checks.push({ name: 'web-ext', ...webExt, optional: true });
    const ok = checks.filter((c) => !c.optional).every((c) => c.ok);
    return result({ ok, status: ok ? 'PASS' : 'BLOCKED', message: ok ? 'محیط مرورگر آماده است' : 'node یا zip موجود نیست', details: checks });
  }

  async validateProjectInput({ slug, name, subtype } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است', errors: ['slug باید انگلیسی کوچک و ایمن باشد'] });
    if (!String(name || '').trim()) return result({ ok: false, status: 'FAIL', message: 'نام پروژه خالی است' });
    if (subtype && !getSubtype(subtype)) return result({ ok: false, status: 'FAIL', message: 'subtype ناشناخته است' });
    return result({ ok: true, status: 'PASS', message: 'ورودی معتبر است' });
  }

  // بررسی سازگاری انتخاب subtype + مرورگر قبل از Plan.
  async validateSelection({ subtype, browsers } = {}) {
    const st = getSubtype(subtype);
    if (!st) return result({ ok: false, status: 'FAIL', message: 'subtype ناشناخته است' });
    const list = normalizeBrowsers(browsers);
    if (st.id === 'userscript-basic') return result({ ok: true, status: 'PASS', message: 'یوزراسکریپت مستقل از مرورگر است', artifacts: [] });
    if (!list.length) return result({ ok: false, status: 'FAIL', message: 'حداقل یک مرورگر هدف انتخاب کنید', errors: ['chrome، edge یا firefox'] });
    const warnings = [];
    if (st.id === 'browser-side-panel' && list.includes('firefox')) {
      if (list.every((b) => b === 'firefox')) {
        return result({ ok: false, status: 'BLOCKED', message: 'پنل کناری در Firefox پشتیبانی نمی‌شود', errors: ['Chrome یا Edge را انتخاب کنید'] });
      }
      warnings.push('پنل کناری در Firefox پشتیبانی نمی‌شود؛ فقط برای Chrome/Edge بسته‌بندی می‌شود.');
    }
    return result({ ok: true, status: 'PASS', message: warnings.length ? 'با هشدار' : 'سازگار', details: warnings, artifacts: warnings });
  }

  describeBrowsers(browsers) {
    const list = normalizeBrowsers(browsers);
    return list.map((b) => ({
      id: b, name: BROWSERS[b].name,
      manifest: b === 'firefox' ? 'MV3 با background.scripts و gecko.id' : 'MV3 با background.service_worker',
      install: b === 'firefox' ? 'about:debugging → Load Temporary Add-on → manifest.json' : 'chrome://extensions (یا edge://extensions) → Developer mode → Load unpacked',
    }));
  }

  async createScaffold({ slug, name, subtype = 'browser-popup-basic', browsers = ['chrome'], capabilities = [], aiProvider } = {}) {
    const input = await this.validateProjectInput({ slug, name, subtype });
    if (!input.ok) return input;
    const st = getSubtype(subtype);
    const list = st.id === 'userscript-basic' ? [] : normalizeBrowsers(browsers);
    if (st.id !== 'userscript-basic' && !list.length) return result({ ok: false, status: 'FAIL', message: 'مرورگر هدف انتخاب نشده است' });
    try {
      const destRoot = path.join(config.workspaceDir, slug);
      const written = [];
      for (const src of [path.join(this.dir, 'templates', '_shared'), path.join(this.dir, 'templates', st.template)]) {
        if (!fs.existsSync(src)) continue;
        written.push(...scaffoldWordPress(slug, name, src));
      }
      if (st.id !== 'userscript-basic') {
        for (const size of ICON_SIZES) {
          const out = path.join(destRoot, 'assets', `icon-${size}.png`);
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, iconPng(size));
          written.push(`assets/icon-${size}.png`);
        }
        const raw = fs.readFileSync(path.join(destRoot, 'manifest.json'), 'utf8');
        const base = JSON.parse(raw);
        fs.mkdirSync(path.join(destRoot, 'manifests'), { recursive: true });
        for (const b of list) {
          fs.writeFileSync(path.join(destRoot, 'manifests', `manifest.${b}.json`), JSON.stringify(transformManifest(base, b, slug), null, 2) + '\n');
          written.push(`manifests/manifest.${b}.json`);
        }
        fs.writeFileSync(path.join(destRoot, 'manifest.json'), JSON.stringify(transformManifest(base, list[0], slug), null, 2) + '\n');
      }
      const aiRecipes = (capabilities || []).filter(isRecipe);
      if (aiRecipes.length) {
        const ai = await applyToProject({ slug, platform: st.id === 'userscript-basic' ? 'userscript' : 'browser-extension', recipes: aiRecipes, providerId: aiProvider });
        if (!ai.ok) return ai;
      }
      return result({ ok: true, status: 'PASS', message: `${written.length} فایل برای ${st.name} ساخته شد`, artifacts: [...new Set(written)] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async buildGenerationPrompt({ idea, plan, manifest: m } = {}) {
    const st = getSubtype(plan?.subtype || m?.subtype || 'browser-popup-basic');
    let text = '';
    for (const f of ['common.md', st.prompt]) {
      try { text += fs.readFileSync(path.join(this.dir, 'prompts', f), 'utf8') + '\n'; } catch {}
    }
    text += [
      '# پروژه',
      `- subtype: ${st.name} (${st.id})`,
      `- مرورگرهای هدف: ${(plan?.browsers || m?.browsers || ['chrome']).join(', ')}`,
      `- درخواست کاربر: ${idea || ''}`,
      `- permissionها: ${(plan?.permissions || []).map((p) => p.name || p).join(', ') || 'حداقلی'}`,
      `- ریسک‌ها: ${(plan?.securityRisks || st.securityRisks || []).join('؛ ')}`,
      `- معیارها: ${(plan?.acceptanceCriteria || st.acceptanceCriteria || []).join('؛ ')}`,
    ].join('\n');
    return result({ ok: true, status: 'PASS', message: 'پرومپت مرورگر ساخته شد', artifacts: [{ prompt: text }] });
  }

  async generate({ slug, cwd, message, sessionId, model, onEvent = () => {} } = {}) {
    if (!sessionId) return result({ ok: false, status: 'BLOCKED', message: 'شناسهٔ نشست وجود ندارد' });
    registerCancel(slug, () => opencode.stop(slug));
    const r = await opencode.run({ slug, cwd, message, sessionId, model, onEvent });
    if (!r.ok) return result({ ok: false, status: 'FAIL', message: r.error || 'تولید ناموفق', errors: [r.error || ''] });
    return result({ ok: true, status: 'PASS', message: 'کد تولید شد', artifacts: [{ text: r.text || '', sessionId: r.sessionId }] });
  }

  async validate({ slug, subtype } = {}) {
    const m = getManifest(slug);
    const out = await runBrowserTests({ slug, subtype: subtype || m?.subtype, browsers: m?.browsers || ['chrome'] });
    const ok = !out.checks.some((c) => c.status === 'FAIL');
    return result({ ok, status: ok ? 'PASS' : 'FAIL', message: out.checks.map((c) => `${c.status}:${c.id}`).join(' '), details: out.checks });
  }

  async test({ slug, subtype, browsers } = {}) {
    const m = getManifest(slug);
    const out = await runBrowserTests({ slug, subtype: subtype || m?.subtype, browsers: browsers || m?.browsers || ['chrome'] });
    out.checks.push(...validateProject({ slug, platform: (subtype || m?.subtype) === 'userscript-basic' ? 'userscript' : 'browser-extension', recipes: (m?.capabilities || []).filter(isRecipe) }));
    const summary = { PASS: 0, FAIL: 0, BLOCKED: 0, NOT_RUN: 0 };
    for (const c of out.checks) summary[c.status] = (summary[c.status] || 0) + 1;
    return result({ ok: summary.FAIL === 0, status: summary.FAIL ? 'FAIL' : 'PASS', message: JSON.stringify(summary), details: out.checks, artifacts: [{ report: { checks: out.checks, summary } }] });
  }

  async preparePreview({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const st = getSubtype(m?.subtype || 'browser-popup-basic');
      const sourceFiles = {};
      for (const rel of listProjectFiles(slug).filter((f) => /\.(js|html|css|json)$/i.test(f) && !f.startsWith('manifests/'))) {
        sourceFiles[rel] = readProjectFile(slug, rel, 200000);
      }
      const manifestJson = sourceFiles['manifest.json'] ? JSON.parse(sourceFiles['manifest.json']) : null;
      return result({ ok: true, status: 'PASS', message: 'محیط شبیه‌ساز آماده شد', artifacts: [{
        subtype: st.id, family: 'browser', browsers: m?.browsers || ['chrome'],
        preview: previewDescriptor(st.id), manifest: manifestJson, sourceFiles,
        install: this.describeBrowsers(m?.browsers || ['chrome']),
        installCommand: installInstructions(m?.browsers || ['chrome']),
        note: 'شبیه‌سازی داخلی، معادل نصب واقعی در مرورگر نیست',
      }] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async package({ slug, name, browsers } = {}) {
    try {
      const m = getManifest(slug);
      const artifacts = await packageBrowser({ slug, name, subtype: m?.subtype, browsers: browsers || m?.browsers || ['chrome'] });
      return result({ ok: true, status: 'PASS', message: `${artifacts.length} خروجی ساخته شد`, artifacts });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  getPublishTargets() {
    return result({ ok: true, status: 'PASS', artifacts: [
      { id: 'github', name: 'GitHub', visibility: 'private', requiresConfirmation: true },
      { id: 'chrome-web-store', name: 'Chrome Web Store', requiresConfirmation: true, available: false, reason: 'نیازمند حساب توسعه‌دهنده و بررسی دستی' },
    ] });
  }

  async cleanup({ slug } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است' });
    const removed = [];
    for (const name of fs.readdirSync(config.tmpDir)) {
      if (!name.startsWith(`stage-${slug}-`) && !name.startsWith(`zip-${slug}-`)) continue;
      const full = path.join(config.tmpDir, name);
      const st = fs.lstatSync(full);
      if (st.isSymbolicLink() || !st.isDirectory()) continue;
      fs.rmSync(full, { recursive: true, force: true });
      removed.push(name);
    }
    return result({ ok: true, status: 'PASS', message: `${removed.length} پوشهٔ موقت پاک شد`, artifacts: removed });
  }
}

export default BrowserExtensionAdapter;
