// Adapter ابزارهای توسعه: Node.js واقعی، Runner محلی و بسته‌بندی npm/Actions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { BaseAdapter, result } from '../base-adapter.js';
import { config } from '../../config.js';
import { scaffoldWordPress, listProjectFiles, readProjectFile } from '../../scaffold.js';
import * as opencode from '../../opencode/adapter.js';
import { getManifest, updateManifest } from '../../core/project-manager.js';
import { registerCancel } from '../../core/job-manager.js';
import { isSafeSlug } from '../../util.js';
import { getSubtype, subtypesForType, suggestSubtype, SUBTYPES } from './subtypes.js';
import { projectContext, genericChecks, actionChecks, workflowChecks, eslintChecks, npmChecks, cliChecks } from './validators/index.js';
import { packageDevTooling } from './packaging/index.js';
import { getCommands, run as runCommand, stop as stopCommand } from './runner/index.js';
import { isRecipe, applyToProject, validateProject } from '../../ai/registry.js';
import manifest from './manifest.json' with { type: 'json' };

const DIR = path.dirname(fileURLToPath(import.meta.url));
const envCheck = (bin, args) => { const r = spawnSync(bin, args, { shell: false, encoding: 'utf8', timeout: 15000 }); return { ok: !r.error && r.status === 0, detail: (r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 200) }; };

function buildPackage(slug, name, st) {
  const pkg = {
    name: slug, version: '1.0.0', description: `${st.name} ساخته‌شده با Plugin Studio`,
    license: 'MIT', engines: { node: '>=18' },
    scripts: { test: 'node --test', lint: 'node --check src/index.js' },
    files: ['README.md', 'LICENSE', 'CHANGELOG.md'],
  };
  if (st.id === 'gh-cli-extension') { pkg.name = `gh-${slug}`; pkg.scripts = { test: `bash gh-${slug} --help` }; pkg.files.push(`gh-${slug}`, 'src'); }
  if (st.id === 'github-action-js') { Object.assign(pkg, { main: 'dist/index.js', scripts: { build: 'node build.mjs', test: 'node --test' }, files: ['dist', 'action.yml', 'README.md'] }); }
  if (st.id === 'github-action-composite') { pkg.private = true; pkg.scripts = { test: 'node scripts/validate-action.mjs' }; pkg.files.push('action.yml', 'scripts'); }
  if (st.id === 'github-workflow-template') { pkg.private = true; pkg.scripts = { test: 'node scripts/validate-workflow.mjs' }; pkg.files.push('.github', 'scripts'); }
  if (st.id === 'node-cli-tool') { pkg.bin = { [slug]: 'bin/cli.js' }; pkg.scripts = { test: 'node --test' }; pkg.files.push('bin', 'lib'); }
  if (st.id === 'eslint-plugin') { pkg.name = `eslint-plugin-${slug}`; pkg.main = 'lib/index.js'; pkg.peerDependencies = { eslint: '>=9' }; pkg.scripts = { test: 'node tests/rule.test.js' }; pkg.files.push('lib', 'eslint.config.js'); }
  if (st.id === 'prettier-plugin') { pkg.name = `prettier-plugin-${slug}`; pkg.main = 'lib/index.js'; pkg.peerDependencies = { prettier: '>=3' }; pkg.scripts = { test: 'node scripts/demo.mjs' }; pkg.files.push('lib', 'scripts'); }
  if (st.id === 'vite-plugin') { pkg.name = `vite-plugin-${slug}`; pkg.main = 'src/index.js'; pkg.peerDependencies = { vite: '>=5' }; pkg.scripts = { test: 'node scripts/demo.mjs' }; pkg.files.push('src', 'scripts'); }
  if (st.id === 'npm-library') {
    Object.assign(pkg, {
      type: 'module', main: './dist/index.cjs', module: './dist/index.mjs', types: './src/index.d.ts',
      exports: { '.': { types: './src/index.d.ts', import: './dist/index.mjs', require: './dist/index.cjs' } },
      files: ['dist', 'src/index.d.ts', 'README.md', 'LICENSE'], sideEffects: false,
      scripts: { build: 'node build.mjs', test: 'node --test', lint: 'node --check src/index.js' },
    });
  }
  if (st.id === 'node-automation-script') { pkg.main = 'src/index.js'; pkg.files.push('src', 'config.example.json'); }
  pkg.displayName = name;
  return pkg;
}

export class DevToolingAdapter extends BaseAdapter {
  constructor() { super(manifest); this.id = manifest.id; this.version = manifest.version; this.dir = DIR; }

  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }
  getCapabilities() { return result({ ok: true, status: 'PASS', artifacts: [...new Set(Object.values(SUBTYPES).flatMap((s) => s.capabilities))] }); }
  getSubtypes(typeId) { return typeId && typeId !== 'dev-tooling' ? [] : subtypesForType('dev-tooling'); }
  getSubtype(id) { return getSubtype(id); }
  suggestSubtype(idea) { return suggestSubtype(idea); }
  getLanguages() { return ['js', 'ts']; }
  getRunCommands(slug) { return getCommands(slug); }
  run(args) { return runCommand(args); }
  stopRun(slug) { return stopCommand(slug); }

  async validateEnvironment() {
    const checks = [{ name: 'node', ...envCheck('node', ['--version']) }, { name: 'npm', ...envCheck('npm', ['--version']) }, { name: 'esbuild', ...envCheck('esbuild', ['--version']), optional: true }, { name: 'tsc', ...envCheck('tsc', ['--version']), optional: true }];
    const ok = checks.filter((c) => !c.optional).every((c) => c.ok);
    return result({ ok, status: ok ? 'PASS' : 'BLOCKED', message: ok ? 'محیط Node آماده است' : 'node یا npm موجود نیست', details: checks });
  }

  async validateProjectInput({ slug, name, subtype } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است', errors: ['slug باید انگلیسی کوچک و ایمن باشد'] });
    if (!String(name || '').trim()) return result({ ok: false, status: 'FAIL', message: 'نام پروژه خالی است' });
    if (subtype && !getSubtype(subtype)) return result({ ok: false, status: 'FAIL', message: 'subtype ناشناخته است' });
    return result({ ok: true, status: 'PASS', message: 'ورودی معتبر است' });
  }

  async createScaffold({ slug, name, subtype = 'node-cli-tool', capabilities = [], aiProvider } = {}) {
    const input = await this.validateProjectInput({ slug, name, subtype });
    if (!input.ok) return input;
    const st = getSubtype(subtype);
    try {
      scaffoldWordPress(slug, name, path.join(this.dir, 'templates', 'base'));
      scaffoldWordPress(slug, name, path.join(this.dir, 'templates', st.template));
      const root = path.join(config.workspaceDir, slug);
      if (st.id === 'gh-cli-extension') {
        const from = path.join(root, 'gh-extension.sh');
        const to = path.join(root, `gh-${slug}`);
        if (fs.existsSync(from)) { fs.renameSync(from, to); fs.chmodSync(to, 0o755); }
      }
      fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(buildPackage(slug, name, st), null, 2) + '\n');
      const details = [];
      if (fs.existsSync(path.join(root, 'build.mjs')) && !spawnSync('esbuild', ['--version'], { shell: false }).error) {
        const b = spawnSync('node', ['build.mjs'], { cwd: root, shell: false, encoding: 'utf8', timeout: 120000, env: process.env });
        details.push({ name: 'build', status: b.status === 0 ? 'PASS' : 'FAIL', detail: (b.stdout || b.stderr || '').slice(-1200) });
      }
      const recipes = (capabilities || []).filter(isRecipe);
      if (recipes.length) {
        const ai = await applyToProject({ slug, platform: 'dev-tooling', subtype: st.id, recipes, providerId: aiProvider });
        details.push({ name: 'ai', status: ai.status, detail: ai.message });
        if (!ai.ok) return ai;
      }
      return result({ ok: true, status: 'PASS', message: `${listProjectFiles(slug).length} فایل برای ${st.name} ساخته شد`, details, artifacts: listProjectFiles(slug) });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async buildGenerationPrompt({ idea, plan, manifest: m } = {}) {
    const st = getSubtype(plan?.subtype || m?.subtype || 'node-cli-tool');
    let text = '';
    for (const f of ['common.md', st.prompt]) { try { text += fs.readFileSync(path.join(this.dir, 'prompts', f), 'utf8') + '\n'; } catch {} }
    text += `# پروژه\n- subtype: ${st.name} (${st.id})\n- زبان: ${plan?.language || m?.language || 'js'}\n- درخواست: ${idea || ''}\n- فرمان‌های مجاز Runner: ${(st.commands || []).map((c) => c.argv.join(' ')).join(' | ')}\n- ریسک‌ها: ${(plan?.securityRisks || st.securityRisks || []).join('؛ ')}`;
    return result({ ok: true, status: 'PASS', message: 'پرومپت ابزار توسعه ساخته شد', artifacts: [{ prompt: text }] });
  }

  async generate({ slug, cwd, message, sessionId, model, onEvent = () => {} } = {}) {
    if (!sessionId) return result({ ok: false, status: 'BLOCKED', message: 'شناسهٔ نشست وجود ندارد' });
    registerCancel(slug, () => opencode.stop(slug));
    const r = await opencode.run({ slug, cwd, message, sessionId, model, onEvent });
    if (!r.ok) return result({ ok: false, status: 'FAIL', message: r.error || 'تولید ناموفق', errors: [r.error || ''] });
    return result({ ok: true, status: 'PASS', message: 'کد تولید شد', artifacts: [{ text: r.text || '' }] });
  }

  runTests(slug, subtype) {
    const m = getManifest(slug);
    const st = getSubtype(subtype || m?.subtype || 'node-cli-tool');
    let ctx;
    try { ctx = projectContext(slug); } catch (e) { return [{ id: 'package', title: 'package.json معتبر', status: 'FAIL', detail: e.message, file: 'package.json', line: null }]; }
    const checks = [...genericChecks(ctx)];
    if (st.id === 'github-action-js' || st.id === 'github-action-composite') checks.push(...actionChecks(ctx, st.id));
    if (st.id === 'github-workflow-template') checks.push(...workflowChecks(ctx));
    if (st.id === 'eslint-plugin') checks.push(...eslintChecks(ctx));
    if (st.id === 'npm-library') checks.push(...npmChecks(ctx));
    if (st.id === 'gh-cli-extension' || st.id === 'node-cli-tool') checks.push(...cliChecks(ctx, st.id));

    const jsFiles = ctx.files.filter((f) => f.endsWith('.js'));
    const bad = jsFiles.filter((rel) => spawnSync('node', ['--check', path.join(ctx.root, rel)], { shell: false }).status !== 0);
    checks.push({ id: 'js-syntax', title: 'node --check روی همهٔ JS', status: bad.length ? 'FAIL' : 'PASS', detail: bad.join(', ') || `${jsFiles.length} فایل`, file: '', line: null });

    const hasTests = ctx.files.some((f) => /(^test\/|\.test\.js$)/.test(f));
    if (hasTests && st.id !== 'eslint-plugin') {
      const r = spawnSync('node', ['--test'], { cwd: ctx.root, shell: false, encoding: 'utf8', timeout: 120000 });
      checks.push({ id: 'project-tests', title: 'تست‌های خود پروژه (node:test)', status: r.status === 0 ? 'PASS' : 'FAIL', detail: ((r.stdout || '') + (r.stderr || '')).slice(-1500), file: '', line: null });
    }
    return checks;
  }

  async validate({ slug, subtype } = {}) {
    const out = this.runTests(slug, subtype);
    const ok = !out.some((c) => c.status === 'FAIL');
    return result({ ok, status: ok ? 'PASS' : 'FAIL', message: out.map((c) => `${c.status}:${c.id}`).join(' '), details: out });
  }

  async test({ slug, subtype } = {}) {
    const m = getManifest(slug);
    const st = subtype || m?.subtype;
    const out = this.runTests(slug, st);
    out.push(...validateProject({ slug, platform: 'dev-tooling', subtype: st, recipes: (m?.capabilities || []).filter(isRecipe) }));
    const summary = { PASS: 0, FAIL: 0, BLOCKED: 0, NOT_RUN: 0 };
    for (const c of out) summary[c.status] = (summary[c.status] || 0) + 1;
    return result({ ok: summary.FAIL === 0, status: summary.FAIL ? 'FAIL' : 'PASS', message: JSON.stringify(summary), details: out, artifacts: [{ report: { checks: out, summary } }] });
  }

  async preparePreview({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const st = getSubtype(m?.subtype || 'node-cli-tool');
      const sourceFiles = {};
      for (const rel of listProjectFiles(slug).filter((f) => /\.(js|mjs|cjs|ts|json|yml|yaml|md|sh)$/i.test(f))) {
        try { sourceFiles[rel] = readProjectFile(slug, rel, 200000); } catch {}
      }
      return result({ ok: true, status: 'PASS', message: 'Runner آماده شد', artifacts: [{
        subtype: st.id, family: 'dev-tooling', preview: { mode: 'runner' }, sourceFiles,
        commands: getCommands(slug), note: 'این کد روی همین دستگاه اجرا می‌شود؛ جداسازی پوشه sandbox امنیتی نیست.',
        install: 'ZIP را extract کنید و طبق README اجرا کنید.',
      }] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async package({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const artifacts = await packageDevTooling({ slug, subtype: m?.subtype });
      updateManifest(slug, { package: { format: 'zip', lastBuild: new Date().toISOString() } });
      return result({ ok: true, status: 'PASS', message: `${artifacts.length} خروجی ساخته شد`, artifacts });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  getPublishTargets() {
    return result({ ok: true, status: 'PASS', artifacts: [
      { id: 'github-marketplace', name: 'GitHub Marketplace (Actions)', status: 'NOT_CONFIGURED', requires: ['tag v1', 'release', 'action.yml'] },
      { id: 'npm', name: 'npm Registry', status: 'NOT_CONFIGURED', requires: ['npm login', 'npm publish'] },
      { id: 'gh-extension', name: 'gh extension', status: 'NOT_CONFIGURED', requires: ['مخزن عمومی gh-<name>'] },
    ] });
  }

  async cleanup({ slug } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است' });
    const removed = [];
    for (const name of fs.readdirSync(config.tmpDir)) {
      if (!name.startsWith(`stage-${slug}-`) && !name.startsWith(`zip-${slug}-`) && !name.startsWith(`npm-${slug}-`)) continue;
      const full = path.join(config.tmpDir, name);
      if (fs.lstatSync(full).isDirectory()) { fs.rmSync(full, { recursive: true, force: true }); removed.push(name); }
    }
    return result({ ok: true, status: 'PASS', message: `${removed.length} پوشهٔ موقت پاک شد`, artifacts: removed });
  }
}

export default DevToolingAdapter;
