// Adapter ربات پیام‌رسان: ساخت پروژهٔ Node، شبیه‌ساز، Runner و بسته‌بندی.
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
import { isSafeSlug, safeJoin } from '../../util.js';
import { getSubtype, subtypesForType, suggestSubtype, SUBTYPES } from './subtypes.js';
import { getProvider, listProviders, suggestProvider } from './providers.js';
import { validateBot } from './validators/index.js';
import { packProject } from '../shared/pack.js';
import { getCommands, run as runBot, stop as stopBot } from './runner/index.js';
import { isRecipe, applyToProject, validateProject } from '../../ai/registry.js';
import manifest from './manifest.json' with { type: 'json' };

const DIR = path.dirname(fileURLToPath(import.meta.url));
const envCheck = (bin, args) => { const r = spawnSync(bin, args, { shell: false, encoding: 'utf8', timeout: 15000 }); return { ok: !r.error && r.status === 0, detail: (r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 200) }; };

function buildPackage(slug, name, st) {
  return {
    name: slug, version: '1.0.0', description: `${st.name} — ربات پیام‌رسان ساخته‌شده با Plugin Studio`,
    license: 'MIT', main: 'src/index.js', engines: { node: '>=18' },
    scripts: { start: 'node src/index.js', test: 'node --test', simulate: `node scripts/simulate.js ${st.fixture}`, lint: 'node --check src/index.js' },
    files: ['src', 'scripts', 'fixtures', '.env.example', 'README.md', 'LICENSE', 'Dockerfile'],
    displayName: name,
  };
}

export class MessagingBotAdapter extends BaseAdapter {
  constructor() { super(manifest); this.id = manifest.id; this.version = manifest.version; this.dir = DIR; }

  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }
  getCapabilities() { return result({ ok: true, status: 'PASS', artifacts: [...new Set(Object.values(SUBTYPES).flatMap((s) => s.capabilities))] }); }
  getSubtypes(typeId) { return typeId && typeId !== 'messaging-bot' ? [] : subtypesForType('messaging-bot'); }
  getSubtype(id) { return getSubtype(id); }
  suggestSubtype(idea) { return suggestSubtype(idea); }
  getProviders() { return listProviders(); }
  suggestProvider(idea) { return suggestProvider(idea); }
  getLanguages() { return ['js']; }
  getRunCommands(slug) { return getCommands(slug); }
  run(args) { return runBot(args); }
  stopRun(slug) { return stopBot(slug); }

  async validateEnvironment() {
    const checks = [{ name: 'node', ...envCheck('node', ['--version']) }, { name: 'npm', ...envCheck('npm', ['--version']) }];
    const ok = checks.every((c) => c.ok);
    return result({ ok, status: ok ? 'PASS' : 'BLOCKED', message: ok ? 'محیط ربات آماده است' : 'node یا npm موجود نیست', details: checks });
  }

  async validateProjectInput({ slug, name, subtype } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است', errors: ['slug باید انگلیسی کوچک و ایمن باشد'] });
    if (!String(name || '').trim()) return result({ ok: false, status: 'FAIL', message: 'نام پروژه خالی است' });
    if (subtype && !getSubtype(subtype)) return result({ ok: false, status: 'FAIL', message: 'subtype ناشناخته است' });
    return result({ ok: true, status: 'PASS', message: 'ورودی معتبر است' });
  }

  async createScaffold({ slug, name, subtype = 'bot-basic-reply', capabilities = [], aiProvider } = {}) {
    const input = await this.validateProjectInput({ slug, name, subtype });
    if (!input.ok) return input;
    const st = getSubtype(subtype);
    try {
      scaffoldWordPress(slug, name, path.join(this.dir, 'templates', 'base'));
      scaffoldWordPress(slug, name, path.join(this.dir, 'templates', st.template));
      const root = path.join(config.workspaceDir, slug);
      const flowSrc = path.join(root, 'src-flows-active.js');
      if (fs.existsSync(flowSrc)) {
        fs.mkdirSync(path.join(root, 'src', 'flows'), { recursive: true });
        fs.renameSync(flowSrc, path.join(root, 'src', 'flows', 'active.js'));
      }
      fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(buildPackage(slug, name, st), null, 2) + '\n');
      const recipes = (capabilities || []).filter(isRecipe);
      if (recipes.length) {
        const ai = await applyToProject({ slug, platform: 'messaging-bot', subtype: st.id, recipes, providerId: aiProvider });
        if (!ai.ok) return ai;
      }
      return result({ ok: true, status: 'PASS', message: `${listProjectFiles(slug).length} فایل برای ${st.name} ساخته شد`, artifacts: listProjectFiles(slug) });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async buildGenerationPrompt({ idea, plan, manifest: m } = {}) {
    const st = getSubtype(plan?.subtype || m?.subtype || 'bot-basic-reply');
    let text = '';
    for (const f of ['common.md', st.prompt]) { try { text += fs.readFileSync(path.join(this.dir, 'prompts', f), 'utf8') + '\n'; } catch {} }
    text += `# پروژه\n- subtype: ${st.name} (${st.id})\n- provider: ${m?.botProvider || 'telegram'}\n- mode: ${m?.botMode || 'polling'}\n- درخواست: ${idea || ''}\n- قابلیت‌ها: ${(plan?.capabilities || m?.capabilities || []).join('، ')}\n- ریسک‌ها: ${(plan?.securityRisks || st.securityRisks || []).join('؛ ')}`;
    return result({ ok: true, status: 'PASS', message: 'پرومپت ربات ساخته شد', artifacts: [{ prompt: text }] });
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
    const checks = validateBot(slug, subtype || m?.subtype, m?.botProvider);
    const ok = !checks.some((c) => c.status === 'FAIL');
    return result({ ok, status: ok ? 'PASS' : 'FAIL', message: checks.map((c) => `${c.status}:${c.id}`).join(' '), details: checks });
  }

  async test({ slug, subtype } = {}) {
    const m = getManifest(slug);
    const checks = validateBot(slug, subtype || m?.subtype, m?.botProvider);
    const jsFiles = listProjectFiles(slug).filter((f) => f.endsWith('.js'));
    const bad = jsFiles.filter((rel) => spawnSync('node', ['--check', path.join(config.workspaceDir, slug, rel)], { shell: false }).status !== 0);
    checks.push({ id: 'js-syntax', title: 'node --check همهٔ JS', status: bad.length ? 'FAIL' : 'PASS', detail: bad.join(', ') || `${jsFiles.length} فایل`, file: '', line: null });
    const r = spawnSync('node', ['--test'], { cwd: path.join(config.workspaceDir, slug), shell: false, encoding: 'utf8', timeout: 120000 });
    checks.push({ id: 'project-tests', title: 'npm test پروژهٔ تولیدی', status: r.status === 0 ? 'PASS' : 'FAIL', detail: ((r.stdout || '') + (r.stderr || '')).slice(-1500), file: '', line: null });
    checks.push(...validateProject({ slug, platform: 'messaging-bot', subtype: subtype || m?.subtype, recipes: (m?.capabilities || []).filter(isRecipe) }));
    const summary = { PASS: 0, FAIL: 0, BLOCKED: 0, NOT_RUN: 0 };
    for (const c of checks) summary[c.status] = (summary[c.status] || 0) + 1;
    return result({ ok: summary.FAIL === 0, status: summary.FAIL ? 'FAIL' : 'PASS', message: JSON.stringify(summary), details: checks, artifacts: [{ report: { checks, summary } }] });
  }

  async preparePreview({ slug } = {}) {
    try {
      const m = getManifest(slug);
      const st = getSubtype(m?.subtype || 'bot-basic-reply');
      const sourceFiles = {};
      for (const rel of listProjectFiles(slug).filter((f) => /\.(js|json|md|txt)$/i.test(f))) sourceFiles[rel] = readProjectFile(slug, rel, 200000);
      const provider = getProvider(m?.botProvider || 'telegram');
      return result({ ok: true, status: 'PASS', message: 'شبیه‌ساز ربات آماده شد', artifacts: [{
        subtype: st.id, family: 'messaging-bot', preview: { mode: 'simulator' }, sourceFiles,
        provider: { id: provider?.id, name: provider?.name, status: provider?.status, notes: provider?.notes },
        mode: m?.botMode || 'polling',
        commands: getCommands(slug),
        install: 'ZIP را extract کنید، .env بسازید و node src/index.js را اجرا کنید.',
        note: 'این شبیه‌ساز داخلی است و معادل اجرای واقعی در پیام‌رسان نیست.',
      }] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  // اجرای یک event در پروژه با فرمان ثابت scripts/simulate.js.
  async simulate({ slug, event } = {}) {
    try {
      if (!event || typeof event !== 'object' || JSON.stringify(event).length > 20000) return { ok: false, status: 'FAIL', message: 'event نامعتبر است', replies: [] };
      const root = path.join(config.workspaceDir, slug);
      const m = getManifest(slug);
      const dir = path.join(root, '.runner');
      fs.mkdirSync(dir, { recursive: true });
      const file = safeJoin(dir, 'event.json');
      fs.writeFileSync(file, JSON.stringify(event));
      const r = spawnSync('node', ['scripts/simulate.js', '.runner/event.json'], {
        cwd: root, shell: false, encoding: 'utf8', timeout: 30000,
        env: { PATH: process.env.PATH, HOME: path.join(root, '.home'), TMPDIR: path.join(root, '.tmp'), LANG: 'C.UTF-8', BOT_PROVIDER: m?.botProvider || 'telegram', BOT_MODE: m?.botMode || 'polling' },
      });
      let parsed = null;
      try { parsed = JSON.parse(r.stdout); } catch {}
      return { ok: r.status === 0 && !!parsed?.ok, status: r.status === 0 ? 'PASS' : 'BLOCKED', message: parsed?.error || '', replies: parsed?.replies || [], sessionKeys: parsed?.sessionKeys || [], raw: (r.stderr || '').slice(0, 500) };
    } catch (e) { return { ok: false, status: 'FAIL', message: e.message, replies: [] }; }
  }

  async package({ slug } = {}) {
    try {
      const artifact = await packProject({ slug, fileName: `${slug}-messaging-1.0.0.zip`, rootName: slug, exclude: ['data/', '.runner/'] });
      updateManifest(slug, { package: { format: 'zip', lastBuild: new Date().toISOString() } });
      return result({ ok: true, status: 'PASS', message: 'ZIP ساخته شد', artifacts: [artifact] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  getPublishTargets() {
    return result({ ok: true, status: 'PASS', artifacts: [
      { id: 'termux-polling', name: 'Local Termux polling', status: 'READY', requires: ['token در .env', 'node src/index.js'] },
      { id: 'vps-service', name: 'VPS Node.js service', status: 'NOT_CONFIGURED', requires: ['PM2 یا systemd'] },
      { id: 'docker', name: 'Docker', status: 'READY', requires: ['Dockerfile موجود', 'docker build/run'] },
      { id: 'pm2', name: 'PM2', status: 'NOT_CONFIGURED', requires: ['pm2 start src/index.js'] },
      { id: 'webhook-proxy', name: 'Webhook behind reverse proxy', status: 'BLOCKED', requires: ['URL عمومی (ngrok/cloudflared)'] },
      { id: 'github', name: 'GitHub Repository', status: 'NOT_CONFIGURED', requires: ['gh auth'] },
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

export default MessagingBotAdapter;
