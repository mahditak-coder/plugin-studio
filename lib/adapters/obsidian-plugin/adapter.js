// Adapter مستقل Obsidian با قرارداد کامل BaseAdapter.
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
import { getSubtype, subtypesForType, suggestSubtype, SUBTYPES } from './subtypes.js';
import { runObsidianTests } from './tests/index.js';
import { packageObsidian } from './packaging/index.js';
import { previewDescriptor, simulatorNote, INSTALL } from './preview/index.js';
import manifest from './manifest.json' with { type: 'json' };
import { isRecipe, applyToProject, validateProject } from '../../ai/registry.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const envCheck = (bin, args) => { const r = spawnSync(bin, args, { shell: false, encoding: 'utf8', timeout: 15000 }); return { ok: !r.error && r.status === 0, detail: (r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 200) }; };

export class ObsidianAdapter extends BaseAdapter {
  constructor() { super(manifest); this.id = manifest.id; this.version = manifest.version; this.dir = DIR; }

  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }
  getCapabilities() { return result({ ok: true, status: 'PASS', artifacts: [...new Set(Object.values(SUBTYPES).flatMap((s) => s.capabilities))] }); }
  getSubtypes(typeId) { return typeId && typeId !== 'obsidian-plugin' ? [] : subtypesForType('obsidian-plugin'); }
  getSubtype(id) { return getSubtype(id); }
  suggestSubtype(idea) { return suggestSubtype(idea); }
  getLanguages() { return ['js', 'ts']; }

  async validateEnvironment() {
    const checks = [{ name: 'node', ...envCheck('node', ['--version']) }, { name: 'esbuild', ...envCheck('esbuild', ['--version']), optional: true }, { name: 'tsc', ...envCheck('tsc', ['--version']), optional: true }];
    const ok = checks.filter((c) => !c.optional).every((c) => c.ok);
    return result({ ok, status: ok ? 'PASS' : 'BLOCKED', message: ok ? 'محیط Obsidian آماده است' : 'node موجود نیست', details: checks });
  }

  async validateProjectInput({ slug, name, subtype } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است', errors: ['slug باید انگلیسی کوچک و ایمن باشد'] });
    if (!String(name || '').trim()) return result({ ok: false, status: 'FAIL', message: 'نام پروژه خالی است' });
    if (subtype && !getSubtype(subtype)) return result({ ok: false, status: 'FAIL', message: 'subtype ناشناخته است' });
    return result({ ok: true, status: 'PASS', message: 'ورودی معتبر است' });
  }

  async createScaffold({ slug, name, subtype = 'obsidian-command', capabilities = [], aiProvider } = {}) {
    const input = await this.validateProjectInput({ slug, name, subtype });
    if (!input.ok) return input;
    const st = getSubtype(subtype);
    try {
      scaffoldWordPress(slug, name, path.join(this.dir, 'templates', 'base'));
      scaffoldWordPress(slug, name, path.join(this.dir, 'templates', st.template));
      const aiRecipes = (capabilities || []).filter(isRecipe);
      if (aiRecipes.length) {
        const ai = await applyToProject({ slug, platform: 'obsidian', recipes: aiRecipes, providerId: aiProvider });
        if (!ai.ok) return ai;
      }
      return result({ ok: true, status: 'PASS', message: `${listProjectFiles(slug).length} فایل برای ${st.name} ساخته شد`, artifacts: listProjectFiles(slug) });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async buildGenerationPrompt({ idea, plan, manifest: m } = {}) {
    const st = getSubtype(plan?.subtype || m?.subtype || 'obsidian-command');
    let text = '';
    for (const f of ['common.md', st.prompt]) { try { text += fs.readFileSync(path.join(this.dir, 'prompts', f), 'utf8') + '\n'; } catch {} }
    text += `# پروژه\n- subtype: ${st.name} (${st.id})\n- زبان: ${plan?.language || m?.language || 'js'}\n- درخواست: ${idea || ''}\n- ریسک‌ها: ${(plan?.securityRisks || st.securityRisks || []).join('؛ ')}\n- معیارها: ${(plan?.acceptanceCriteria || st.acceptanceCriteria || []).join('؛ ')}`;
    return result({ ok: true, status: 'PASS', message: 'پرومپت Obsidian ساخته شد', artifacts: [{ prompt: text }] });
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
    const out = await runObsidianTests({ slug, subtype: subtype || m?.subtype });
    out.checks.push(...validateProject({ slug, platform: 'obsidian', recipes: (m?.capabilities || []).filter(isRecipe) }));
    const ok = !out.checks.some((c) => c.status === 'FAIL');
    return result({ ok, status: ok ? 'PASS' : 'FAIL', message: out.checks.map((c) => `${c.status}:${c.id}`).join(' '), details: out.checks });
  }

  async test({ slug, subtype } = {}) {
    const m = getManifest(slug);
    const out = await runObsidianTests({ slug, subtype: subtype || m?.subtype });
    const summary = { PASS: 0, FAIL: 0, BLOCKED: 0, NOT_RUN: 0 };
    for (const c of out.checks) summary[c.status] = (summary[c.status] || 0) + 1;
    return result({ ok: summary.FAIL === 0, status: summary.FAIL ? 'FAIL' : 'PASS', message: JSON.stringify(summary), details: out.checks, artifacts: [{ report: { checks: out.checks, summary } }] });
  }

  async preparePreview({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const st = getSubtype(m?.subtype || 'obsidian-command');
      const sourceFiles = {};
      for (const rel of listProjectFiles(slug).filter((f) => /\.(js|json|css|md|ts)$/i.test(f))) sourceFiles[rel] = readProjectFile(slug, rel, 200000);
      return result({ ok: true, status: 'PASS', message: 'شبیه‌ساز Obsidian آماده شد', artifacts: [{
        subtype: st.id, family: 'obsidian', preview: previewDescriptor(st.id), sourceFiles,
        manifest: sourceFiles['manifest.json'] ? JSON.parse(sourceFiles['manifest.json']) : null,
        install: INSTALL, note: simulatorNote(),
      }] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async package({ slug } = {}) {
    try {
      const artifacts = await packageObsidian({ slug });
      updateManifest(slug, { package: { format: 'zip', lastBuild: new Date().toISOString() } });
      return result({ ok: true, status: 'PASS', message: `${artifacts.length} خروجی ساخته شد`, artifacts });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  getPublishTargets() {
    return result({ ok: true, status: 'PASS', artifacts: [
      { id: 'obsidian-community', name: 'Obsidian Community Plugins', status: 'NOT_CONFIGURED', auth: 'ثبت PR در obsidian-releases', url: 'https://docs.obsidian.md/Plugins/Releasing/Submit+your+plugin' },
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

export default ObsidianAdapter;
