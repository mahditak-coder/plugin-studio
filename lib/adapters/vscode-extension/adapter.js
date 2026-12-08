// Adapter مستقل VS Code: همان قرارداد BaseAdapter، بدون منطق VS Code در هسته.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { BaseAdapter, result } from '../base-adapter.js';
import { config } from '../../config.js';
import { scaffoldWordPress, renderTokens, readProjectFile, listProjectFiles } from '../../scaffold.js';
import * as opencode from '../../opencode/adapter.js';
import { getManifest, updateManifest } from '../../core/project-manager.js';
import { registerCancel } from '../../core/job-manager.js';
import { isSafeSlug } from '../../util.js';
import { SUBTYPES, getSubtype, subtypesForType, suggestSubtype } from './subtypes.js';
import { platformIcon } from '../shared/png.js';
import { runVscodeTests } from './tests/index.js';
import { packageVscode } from './packaging/index.js';
import { previewDescriptor, readPreviewFiles, simulatorNote } from './preview/index.js';
import manifest from './manifest.json' with { type: 'json' };
import { isRecipe, applyToProject, validateProject } from '../../ai/registry.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));

function envCheck(bin, args) {
  const r = spawnSync(bin, args, { shell: false, encoding: 'utf8', timeout: 15000 });
  return { ok: !r.error && r.status === 0, detail: (r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 200) };
}

function activationEvents(st) {
  const c = st.contributes || {};
  const list = [
    ...(c.commands || []).map((x) => `onCommand:${x.command}`),
    ...Object.values(c.views || {}).flat().map((x) => `onView:${x.id}`),
    ...(c.languages || []).map((x) => `onLanguage:${x.id}`),
  ];
  return [...new Set(list)];
}

function categories(st) {
  if (st.id === 'vscode-theme') return ['Themes'];
  if (st.id === 'vscode-snippets') return ['Snippets'];
  if (st.id === 'vscode-language-tools') return ['Programming Languages'];
  return ['Other'];
}

export class VSCodeAdapter extends BaseAdapter {
  constructor() {
    super(manifest);
    this.id = manifest.id;
    this.version = manifest.version;
    this.dir = DIR;
  }

  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }
  getCapabilities() { return result({ ok: true, status: 'PASS', artifacts: [...new Set(Object.values(SUBTYPES).flatMap((s) => s.capabilities))] }); }
  getSubtypes(typeId) { return typeId && typeId !== 'vscode-extension' ? [] : subtypesForType('vscode-extension'); }
  getSubtype(id) { return getSubtype(id); }
  suggestSubtype(idea) { return suggestSubtype(idea); }
  getLanguages() { return ['js', 'ts']; }

  async validateEnvironment() {
    const checks = [
      { name: 'node', ...envCheck('node', ['--version']) },
      { name: 'npm', ...envCheck('npm', ['--version']) },
      { name: 'tsc', ...envCheck('tsc', ['--version']), optional: true },
      { name: 'vsce', ...envCheck('vsce', ['--version']), optional: true },
    ];
    const ok = checks.filter((c) => !c.optional).every((c) => c.ok);
    return result({ ok, status: ok ? 'PASS' : 'BLOCKED', message: ok ? 'محیط VS Code آماده است' : 'node یا npm موجود نیست', details: checks });
  }

  async validateProjectInput({ slug, name, subtype } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است', errors: ['slug باید انگلیسی کوچک و ایمن باشد'] });
    if (!String(name || '').trim()) return result({ ok: false, status: 'FAIL', message: 'نام پروژه خالی است' });
    if (subtype && !getSubtype(subtype)) return result({ ok: false, status: 'FAIL', message: 'subtype ناشناخته است' });
    return result({ ok: true, status: 'PASS', message: 'ورودی معتبر است' });
  }

  async createScaffold({ slug, name, subtype = 'vscode-command', capabilities = [], aiProvider } = {}) {
    const input = await this.validateProjectInput({ slug, name, subtype });
    if (!input.ok) return input;
    const st = getSubtype(subtype);
    try {
      const written = [];
      written.push(...scaffoldWordPress(slug, name, path.join(this.dir, 'templates', 'base')));
      written.push(...scaffoldWordPress(slug, name, path.join(this.dir, 'templates', st.template)));
      const root = path.join(config.workspaceDir, slug);
      fs.mkdirSync(path.join(root, 'media'), { recursive: true });
      fs.writeFileSync(path.join(root, 'media', 'icon.png'), platformIcon(128));
      const pkg = this.buildPackage(slug, name, st);
      fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
      const aiRecipes = (capabilities || []).filter(isRecipe);
      if (aiRecipes.length) {
        const ai = await applyToProject({ slug, platform: 'vscode', recipes: aiRecipes, providerId: aiProvider });
        if (!ai.ok) return ai;
      }
      return result({ ok: true, status: 'PASS', message: `${listProjectFiles(slug).length} فایل برای ${st.name} ساخته شد`, artifacts: listProjectFiles(slug) });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  buildPackage(slug, name, st) {
    const tokens = renderTokens(slug, name);
    let raw = fs.readFileSync(path.join(this.dir, 'templates', 'package.base.json'), 'utf8');
    for (const [k, v] of Object.entries(tokens)) raw = raw.split(k).join(v);
    const pkg = JSON.parse(raw);
    pkg.displayName = name;
    pkg.description = `${st.name} برای VS Code ساخته‌شده با Plugin Studio.`;
    pkg.categories = categories(st);
    pkg.contributes = st.contributes || {};
    pkg.activationEvents = activationEvents(st);
    if (st.entry) pkg.main = './' + st.entry; else delete pkg.main;
    pkg.icon = 'media/icon.png';
    if (!st.entry) delete pkg.scripts.lint;
    if (st.id === 'vscode-ai-assistant') {
      pkg.categories = ['AI', 'Other'];
      pkg.extensionKind = ['workspace'];
    }
    return pkg;
  }

  async buildGenerationPrompt({ idea, plan, manifest: m } = {}) {
    const st = getSubtype(plan?.subtype || m?.subtype || 'vscode-command');
    let text = '';
    for (const f of ['common.md', st.prompt]) {
      try { text += fs.readFileSync(path.join(this.dir, 'prompts', f), 'utf8') + '\n'; } catch {}
    }
    text += `# پروژه\n- subtype: ${st.name} (${st.id})\n- زبان: ${plan?.language || m?.language || 'js'}\n- درخواست: ${idea || ''}\n- ریسک‌ها: ${(plan?.securityRisks || st.securityRisks || []).join('؛ ')}\n- معیارها: ${(plan?.acceptanceCriteria || st.acceptanceCriteria || []).join('؛ ')}`;
    return result({ ok: true, status: 'PASS', message: 'پرومپت VS Code ساخته شد', artifacts: [{ prompt: text }] });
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
    const out = await runVscodeTests({ slug, subtype: subtype || m?.subtype });
    out.checks.push(...validateProject({ slug, platform: 'vscode', recipes: (m?.capabilities || []).filter(isRecipe) }));
    const ok = !out.checks.some((c) => c.status === 'FAIL');
    return result({ ok, status: ok ? 'PASS' : 'FAIL', message: out.checks.map((c) => `${c.status}:${c.id}`).join(' '), details: out.checks });
  }

  async test({ slug, subtype } = {}) {
    const m = getManifest(slug);
    const out = await runVscodeTests({ slug, subtype: subtype || m?.subtype });
    const summary = { PASS: 0, FAIL: 0, BLOCKED: 0, NOT_RUN: 0 };
    for (const c of out.checks) summary[c.status] = (summary[c.status] || 0) + 1;
    return result({ ok: summary.FAIL === 0, status: summary.FAIL ? 'FAIL' : 'PASS', message: JSON.stringify(summary), details: out.checks, artifacts: [{ report: { checks: out.checks, summary } }] });
  }

  async preparePreview({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const st = getSubtype(m?.subtype || 'vscode-command');
      const pkg = JSON.parse(readProjectFile(slug, 'package.json'));
      const sourceFiles = readPreviewFiles(slug, listProjectFiles, readProjectFile);
      return result({ ok: true, status: 'PASS', message: 'شبیه‌ساز VS Code آماده شد', artifacts: [{
        subtype: st.id, family: 'vscode', preview: previewDescriptor(st.id), sourceFiles, manifest: pkg,
        install: `VS Code → Extensions → Install from VSIX یا F5`, note: simulatorNote(),
      }] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async package({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const out = await packageVscode({ slug, subtype: m?.subtype });
      return result({ ok: true, status: 'PASS', message: `${out.artifacts.length} خروجی ساخته شد${out.vsceAvailable ? '' : ' (VSIX رسمی BLOCKED: vsce نصب نیست)'}`, artifacts: out.artifacts });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  getPublishTargets() {
    return result({ ok: true, status: 'PASS', artifacts: [
      { id: 'vscode-marketplace', name: 'Visual Studio Marketplace', status: 'NOT_CONFIGURED', auth: 'vsce login <publisher>', url: 'https://marketplace.visualstudio.com/manage' },
      { id: 'open-vsx', name: 'Open VSX Registry', status: 'NOT_CONFIGURED', auth: 'ovsx publish -p <token>', url: 'https://open-vsx.org' },
    ] });
  }

  async cleanup({ slug } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است' });
    const removed = [];
    for (const name of fs.readdirSync(config.tmpDir)) {
      if (!name.startsWith(`stage-${slug}-`) && !name.startsWith(`zip-${slug}-`) && !name.startsWith(`vsix-${slug}-`)) continue;
      const full = path.join(config.tmpDir, name);
      if (fs.lstatSync(full).isDirectory()) { fs.rmSync(full, { recursive: true, force: true }); removed.push(name); }
    }
    return result({ ok: true, status: 'PASS', message: `${removed.length} پوشهٔ موقت پاک شد`, artifacts: removed });
  }
}

export default VSCodeAdapter;
