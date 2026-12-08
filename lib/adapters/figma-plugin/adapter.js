// Adapter مستقل Figma: Plugin و Widget با استراتژی‌های جدا، بدون منطق Figma در هسته.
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
import { SUBTYPES, getSubtype, subtypesForType, suggestSubtype } from './subtypes.js';
import { runFigmaTests } from './tests/index.js';
import { packageFigma } from './packaging/index.js';
import { previewDescriptor, simulatorNote, INSTALL } from './preview/index.js';
import manifest from './manifest.json' with { type: 'json' };
import { isRecipe, applyToProject, validateProject } from '../../ai/registry.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const envCheck = (bin, args) => { const r = spawnSync(bin, args, { shell: false, encoding: 'utf8', timeout: 15000 }); return { ok: !r.error && r.status === 0, detail: (r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 200) }; };

export class FigmaAdapter extends BaseAdapter {
  constructor() { super(manifest); this.id = manifest.id; this.version = manifest.version; this.dir = DIR; }

  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }
  getCapabilities() { return result({ ok: true, status: 'PASS', artifacts: [...new Set(Object.values(SUBTYPES).flatMap((s) => s.capabilities))] }); }
  getSubtypes(typeId) { return typeId && typeId !== 'figma-plugin' ? [] : subtypesForType('figma-plugin'); }
  getSubtype(id) { return getSubtype(id); }
  suggestSubtype(idea) { return suggestSubtype(idea); }
  getLanguages() { return ['js', 'ts']; }

  async validateEnvironment() {
    const checks = [{ name: 'node', ...envCheck('node', ['--version']) }, { name: 'esbuild', ...envCheck('esbuild', ['--version']), optional: true }, { name: 'tsc', ...envCheck('tsc', ['--version']), optional: true }];
    const ok = checks.filter((c) => !c.optional).every((c) => c.ok);
    return result({ ok, status: ok ? 'PASS' : 'BLOCKED', message: ok ? 'محیط Figma آماده است' : 'node موجود نیست', details: checks });
  }

  async validateProjectInput({ slug, name, subtype } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است', errors: ['slug باید انگلیسی کوچک و ایمن باشد'] });
    if (!String(name || '').trim()) return result({ ok: false, status: 'FAIL', message: 'نام پروژه خالی است' });
    if (subtype && !getSubtype(subtype)) return result({ ok: false, status: 'FAIL', message: 'subtype ناشناخته است' });
    return result({ ok: true, status: 'PASS', message: 'ورودی معتبر است' });
  }

  buildManifest(name, st) {
    const m = { name, api: '1.0.0', main: 'code.js', editorType: ['figma'], documentAccess: 'dynamic-page' };
    if (st.hasUi) m.ui = 'ui.html';
    if (st.isWidget) { m.widgetApi = '1.0.0'; m.containsWidget = true; }
    m.networkAccess = { allowedDomains: st.networkDomains?.length ? st.networkDomains : ['none'] };
    return m;
  }

  async createScaffold({ slug, name, subtype = 'figma-selection-tool', capabilities = [], aiProvider } = {}) {
    const input = await this.validateProjectInput({ slug, name, subtype });
    if (!input.ok) return input;
    const st = getSubtype(subtype);
    try {
      scaffoldWordPress(slug, name, path.join(this.dir, 'templates', 'base'));
      scaffoldWordPress(slug, name, path.join(this.dir, 'templates', st.template));
      fs.writeFileSync(path.join(config.workspaceDir, slug, 'manifest.json'), JSON.stringify(this.buildManifest(name, st), null, 2) + '\n');
      const aiRecipes = (capabilities || []).filter(isRecipe);
      if (aiRecipes.length) {
        const ai = await applyToProject({ slug, platform: 'figma', recipes: aiRecipes, providerId: aiProvider });
        if (!ai.ok) return ai;
      }
      return result({ ok: true, status: 'PASS', message: `${listProjectFiles(slug).length} فایل برای ${st.name} ساخته شد`, artifacts: listProjectFiles(slug) });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async buildGenerationPrompt({ idea, plan, manifest: m } = {}) {
    const st = getSubtype(plan?.subtype || m?.subtype || 'figma-selection-tool');
    let text = '';
    for (const f of ['common.md', st.prompt]) { try { text += fs.readFileSync(path.join(this.dir, 'prompts', f), 'utf8') + '\n'; } catch {} }
    text += `# پروژه\n- subtype: ${st.name} (${st.id})\n- Widget: ${st.isWidget}\n- دامنه‌های شبکه: ${(st.networkDomains || []).join(', ') || 'هیچ'}\n- درخواست: ${idea || ''}\n- ریسک‌ها: ${(plan?.securityRisks || st.securityRisks || []).join('؛ ')}\n- معیارها: ${(plan?.acceptanceCriteria || st.acceptanceCriteria || []).join('؛ ')}`;
    return result({ ok: true, status: 'PASS', message: 'پرومپت Figma ساخته شد', artifacts: [{ prompt: text }] });
  }

  async generate({ slug, cwd, message, sessionId, model, onEvent = () => {} } = {}) {
    if (!sessionId) return result({ ok: false, status: 'BLOCKED', message: 'شناسهٔ نشست وجود ندارد' });
    registerCancel(slug, () => opencode.stop(slug));
    const r = await opencode.run({ slug, cwd, message, sessionId, model, onEvent });
    if (!r.ok) return result({ ok: false, status: 'FAIL', message: r.error || 'تولید ناموفق', errors: [r.error || ''] });
    return result({ ok: true, status: 'PASS', message: 'کد تولید شد', artifacts: [{ text: r.text || '' }] });
  }

  async validate({ slug, subtype } = {}) {
    const m = getManifest(slug);
    const out = await runFigmaTests({ slug, subtype: subtype || m?.subtype });
    out.checks.push(...validateProject({ slug, platform: 'figma', recipes: (m?.capabilities || []).filter(isRecipe) }));
    const ok = !out.checks.some((c) => c.status === 'FAIL');
    return result({ ok, status: ok ? 'PASS' : 'FAIL', message: out.checks.map((c) => `${c.status}:${c.id}`).join(' '), details: out.checks });
  }

  async test({ slug, subtype } = {}) {
    const m = getManifest(slug);
    const out = await runFigmaTests({ slug, subtype: subtype || m?.subtype });
    const summary = { PASS: 0, FAIL: 0, BLOCKED: 0, NOT_RUN: 0 };
    for (const c of out.checks) summary[c.status] = (summary[c.status] || 0) + 1;
    return result({ ok: summary.FAIL === 0, status: summary.FAIL ? 'FAIL' : 'PASS', message: JSON.stringify(summary), details: out.checks, artifacts: [{ report: { checks: out.checks, summary } }] });
  }

  async preparePreview({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const st = getSubtype(m?.subtype || 'figma-selection-tool');
      const sourceFiles = {};
      for (const rel of listProjectFiles(slug).filter((f) => /\.(js|json|html|css|ts|tsx|md)$/i.test(f))) sourceFiles[rel] = readProjectFile(slug, rel, 200000);
      return result({ ok: true, status: 'PASS', message: 'محیط Figma آماده شد', artifacts: [{
        subtype: st.id, family: 'figma', preview: previewDescriptor(st.id), sourceFiles,
        manifest: sourceFiles['manifest.json'] ? JSON.parse(sourceFiles['manifest.json']) : null,
        install: INSTALL, note: simulatorNote(),
      }] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async package({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const st = getSubtype(m?.subtype);
      if (st?.isWidget && !listProjectFiles(slug).includes('code.js')) {
        return result({ ok: false, status: 'BLOCKED', message: 'Widget بدون build قابل بسته‌بندی نیست', errors: ['esbuild نصب نیست یا npm run build اجرا نشده است'] });
      }
      const artifacts = await packageFigma({ slug, subtype: m?.subtype });
      updateManifest(slug, { package: { format: 'zip', lastBuild: new Date().toISOString() } });
      return result({ ok: true, status: 'PASS', message: `${artifacts.length} خروجی ساخته شد`, artifacts });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  getPublishTargets() {
    return result({ ok: true, status: 'PASS', artifacts: [
      { id: 'figma-community', name: 'Figma Community', status: 'NOT_CONFIGURED', auth: 'حساب Figma و بررسی دستی', url: 'https://help.figma.com/hc/en-us/articles/360039958914' },
    ] });
  }

  async cleanup({ slug } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است' });
    const removed = [];
    for (const name of fs.readdirSync(config.tmpDir)) {
      if (!name.startsWith(`stage-${slug}-`) && !name.startsWith(`zip-${slug}-`)) continue;
      const full = path.join(config.tmpDir, name);
      if (fs.lstatSync(full).isDirectory()) { fs.rmSync(full, { recursive: true, force: true }); removed.push(name); }
    }
    return result({ ok: true, status: 'PASS', message: `${removed.length} پوشهٔ موقت پاک شد`, artifacts: removed });
  }
}

export default FigmaAdapter;
