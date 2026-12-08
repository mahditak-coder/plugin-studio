// Adapter واقعی خانوادهٔ وردپرس/ووکامرس: scaffold، prompt، تست و preview بر اساس subtype.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { BaseAdapter, result } from '../base-adapter.js';
import { config } from '../../config.js';
import { scaffoldWordPress, readProjectFile, findShortcode, listProjectFiles } from '../../scaffold.js';
import { buildZip } from '../../zipper.js';
import { runTests } from '../../tests.js';
import * as opencode from '../../opencode/adapter.js';
import { isSafeSlug } from '../../util.js';
import { getManifest, updateManifest } from '../../core/project-manager.js';
import { registerCancel } from '../../core/job-manager.js';
import { SUBTYPES, getSubtype, subtypesForType, suggestSubtype } from './subtypes.js';
import manifest from './manifest.json' with { type: 'json' };
import { isRecipe, applyToProject, validateProject } from '../../ai/registry.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const STATUS = ['PASS', 'FAIL', 'BLOCKED', 'NOT_RUN'];

function envCheck(bin, args) {
  const r = spawnSync(bin, args, { shell: false, encoding: 'utf8', timeout: 15000 });
  return { ok: !r.error && r.status === 0, detail: (r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 200) };
}

function phpFiles(slug) {
  const out = [];
  for (const rel of listProjectFiles(slug).filter((f) => f.endsWith('.php'))) {
    try { out.push({ rel, src: readProjectFile(slug, rel) }); } catch {}
  }
  return out;
}

function check(id, title, ok, detail, file = '', line = null) {
  return { id, title, status: ok ? 'PASS' : 'FAIL', detail: String(detail).slice(0, 2000), file, line };
}

// بررسی‌های مخصوص subtype؛ فقط روی فایل‌های واقعی پروژه اجرا می‌شوند.
function runHook(hook, slug) {
  const files = phpFiles(slug);
  const all = files.map((f) => f.src).join('\n');
  if (hook === 'abspath') {
    const bad = files.filter((f) => {
      if (f.rel === 'uninstall.php') return !/WP_UNINSTALL_PLUGIN/.test(f.src);
      if (f.rel.endsWith('index.asset.php')) return false;
      return !/defined\s*\(\s*['"]ABSPATH['"]\s*\)/.test(f.src);
    });
    const first = bad[0];
    const line = first ? first.src.split(/\r?\n/).findIndex((l) => /ABSPATH|WP_UNINSTALL/.test(l)) + 1 : null;
    return check('abspath', 'محافظت از اجرای مستقیم', bad.length === 0, bad.length ? `بدون محافظ: ${bad.map((b) => b.rel).join(', ')}` : 'همهٔ فایل‌ها محافظ دارند', first?.rel || '', line || null);
  }
  if (hook === 'woocommerce-guard') {
    const f = files.find((x) => /class_exists\s*\(\s*['"]WooCommerce['"]\s*\)/.test(x.src));
    return check('woocommerce-guard', 'بررسی وجود WooCommerce', !!f, f ? 'class_exists( WooCommerce ) یافت شد' : 'بررسی فعال‌بودن ووکامرس یافت نشد', f?.rel || '');
  }
  if (hook === 'ai-key') {
    const hard = files.find((x) => /sk-[A-Za-z0-9]{16,}/.test(x.src));
    const usesOption = /get_option\s*\(/.test(all);
    const usesPost = /wp_remote_post\s*\(/.test(all);
    const ok = !hard && usesOption && usesPost;
    return check('ai-key', 'کلید API hardcode نشده و درخواست امن است', ok,
      hard ? `کلید hardcode در ${hard.rel}` : `get_option=${usesOption} · wp_remote_post=${usesPost}`, hard?.rel || '');
  }
  if (hook === 'block-json') {
    let meta = null, err = '';
    try { meta = JSON.parse(readProjectFile(slug, 'block.json')); } catch (e) { err = e.message; }
    const nameOk = meta && typeof meta.name === 'string' && meta.name.startsWith(`${slug}/`);
    const registered = /register_block_type\s*\(/.test(all);
    const asset = fs.existsSync(path.join(config.workspaceDir, slug, 'index.asset.php'));
    const ok = !!meta && nameOk && registered && asset;
    return check('block-json', 'block.json معتبر و ثبت بلوک', ok,
      err ? `block.json نامعتبر: ${err}` : `name=${meta?.name || '—'} · register=${registered} · asset=${asset}`, 'block.json');
  }
  if (hook === 'nonce') {
    const f = files.find((x) => /wp_nonce_field|check_ajax_referer|wp_verify_nonce|settings_fields/.test(x.src));
    return check('nonce', 'محافظت nonce', !!f, f ? 'nonce در کد یافت شد' : 'nonce یافت نشد', f?.rel || '');
  }
  if (hook === 'capability') {
    const f = files.find((x) => /current_user_can\s*\(/.test(x.src));
    return check('capability', 'بررسی capability', !!f, f ? 'current_user_can یافت شد' : 'current_user_can یافت نشد', f?.rel || '');
  }
  if (hook === 'settings-api') {
    const f = files.find((x) => /register_setting\s*\(/.test(x.src));
    return check('settings-api', 'Settings API', !!f, f ? 'register_setting یافت شد' : 'register_setting یافت نشد', f?.rel || '');
  }
  if (hook === 'rest-route') {
    const f = files.find((x) => /register_rest_route\s*\(/.test(x.src) && /permission_callback/.test(x.src));
    return check('rest-route', 'REST route با permission_callback', !!f, f ? 'register_rest_route امن یافت شد' : 'REST route امن یافت نشد', f?.rel || '');
  }
  if (hook === 'header') return null; // توسط تست پایه پوشش داده می‌شود
  if (hook === 'uninstall') return null; // توسط تست پایه پوشش داده می‌شود
  return null;
}

export class WordPressAdapter extends BaseAdapter {
  constructor() {
    super(manifest);
    this.id = manifest.id;
    this.version = manifest.version;
    this.dir = DIR;
  }

  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }

  getCapabilities() {
    const caps = [...new Set(Object.values(SUBTYPES).flatMap((s) => s.capabilities))];
    return result({ ok: true, status: 'PASS', artifacts: caps });
  }

  // متدهای اختیاری فراتر از قرارداد پایه؛ هسته فقط در صورت وجود از آن‌ها استفاده می‌کند.
  getSubtypes(typeId) { return typeId ? subtypesForType(typeId) : Object.values(SUBTYPES); }
  getSubtype(id) { return getSubtype(id); }
  suggestSubtype(idea) { return suggestSubtype(idea); }

  async validateEnvironment() {
    const checks = [
      { name: 'opencode', ...envCheck('opencode', ['--version']) },
      { name: 'php', ...envCheck('php', ['--version']) },
      { name: 'zip', ...envCheck('zip', ['-v']) },
    ];
    const ok = checks.every((c) => c.ok);
    return result({ ok, status: ok ? 'PASS' : 'BLOCKED', message: ok ? 'محیط وردپرس آماده است' : 'یکی از ابزارهای مورد نیاز موجود نیست', details: checks });
  }

  async validateProjectInput({ slug, name, subtype } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است', errors: ['slug باید انگلیسی کوچک و ایمن باشد'] });
    if (!String(name || '').trim()) return result({ ok: false, status: 'FAIL', message: 'نام پروژه خالی است' });
    if (subtype && !getSubtype(subtype)) return result({ ok: false, status: 'FAIL', message: 'subtype ناشناخته است' });
    return result({ ok: true, status: 'PASS', message: 'ورودی معتبر است' });
  }

  async createScaffold({ slug, name, subtype = 'wordpress-basic', capabilities = [], aiProvider } = {}) {
    const input = await this.validateProjectInput({ slug, name, subtype });
    if (!input.ok) return input;
    const st = getSubtype(subtype) || getSubtype('wordpress-basic');
    try {
      const templateRoot = path.join(this.dir, 'templates', st.template);
      if (!fs.existsSync(templateRoot)) return result({ ok: false, status: 'FAIL', message: `قالب ${st.template} یافت نشد` });
      const files = scaffoldWordPress(slug, name, templateRoot);
      const aiRecipes = (capabilities || []).filter(isRecipe);
      if (aiRecipes.length) {
        const ai = await applyToProject({ slug, platform: 'wordpress', recipes: aiRecipes, providerId: aiProvider });
        if (!ai.ok) return ai;
      }
      return result({ ok: true, status: 'PASS', message: `${files.length} فایل برای ${st.name} کپی شد`, artifacts: files });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async buildGenerationPrompt({ idea, plan, manifest: m } = {}) {
    const st = getSubtype(plan?.subtype || m?.subtype || 'wordpress-basic') || getSubtype('wordpress-basic');
    let text = '';
    for (const file of ['common.md', st.prompt]) {
      try { text += fs.readFileSync(path.join(this.dir, 'prompts', file), 'utf8') + '\n'; } catch {}
    }
    const caps = (plan?.capabilities || m?.capabilities || []).join('، ') || (st.defaultCapabilities || []).join('، ');
    text += [
      `# پروژه`,
      `- نوع: ${st.name} (${st.id})`,
      `- درخواست کاربر: ${idea || ''}`,
      `- قابلیت‌ها: ${caps}`,
      `- وابستگی‌ها: ${(plan?.dependencies || st.dependencies || []).join('، ') || 'ندارد'}`,
      `- فایل‌های مورد نیاز: ${(plan?.files || []).join('، ') || 'فایل‌های استاندارد'}`,
      `- ریسک‌های امنیتی: ${(plan?.securityRisks || st.securityRisks || []).join('؛ ')}`,
      `- معیارهای پذیرش: ${(plan?.acceptanceCriteria || st.acceptanceCriteria || []).join('؛ ')}`,
    ].join('\n');
    return result({ ok: true, status: 'PASS', message: 'پرومپت subtype ساخته شد', artifacts: [{ prompt: text, subtype: st.id }] });
  }

  async generate({ slug, cwd, message, sessionId, model, onEvent = () => {} } = {}) {
    const m = getManifest(slug);
    const sid = sessionId || m?.generation?.sessionId || null;
    if (!sid) return result({ ok: false, status: 'BLOCKED', message: 'شناسهٔ نشستی وجود ندارد', errors: ['ابتدا پروژه را بسازید'] });
    registerCancel(slug, () => opencode.stop(slug));
    const r = await opencode.run({ slug, cwd, message, sessionId: sid, model, onEvent });
    if (r.sessionId && r.sessionId !== sid) updateManifest(slug, { generation: { sessionId: r.sessionId, lastJobId: null } });
    if (!r.ok) return result({ ok: false, status: 'FAIL', message: r.error || 'تولید ناموفق', errors: [r.error || ''] });
    return result({ ok: true, status: 'PASS', message: 'کد توسط OpenCode تولید شد', artifacts: [{ text: r.text || '' }] });
  }

  extraChecks(slug, subtype) {
    const st = getSubtype(subtype) || getSubtype('wordpress-basic');
    return (st.testHooks || []).map((h) => runHook(h, slug)).filter(Boolean).filter((c) => STATUS.includes(c.status));
  }

  async validate({ slug, name, subtype } = {}) {
    const m = getManifest(slug);
    const st = subtype || m?.subtype;
    const report = await runTests(slug, { name, playground: null, extraChecks: this.extraChecks(slug, st) });
    const ok = !report.summary.FAIL;
    return result({ ok, status: ok ? 'PASS' : 'FAIL', message: JSON.stringify(report.summary), details: report.checks, artifacts: [{ report }] });
  }

  async test({ slug, name, subtype, playground } = {}) {
    const m = getManifest(slug);
    const st = subtype || m?.subtype;
    const report = await runTests(slug, { name, playground, extraChecks: [...this.extraChecks(slug, st), ...validateProject({ slug, platform: 'wordpress', recipes: (m?.capabilities || []).filter(isRecipe) })] });
    return result({ ok: !report.summary.FAIL, status: report.summary.FAIL ? 'FAIL' : 'PASS', message: JSON.stringify(report.summary), details: report.checks, artifacts: [{ report }] });
  }

  async preparePreview({ slug, name } = {}) {
    try {
      const m = getManifest(slug);
      const st = getSubtype(m?.subtype || 'wordpress-basic') || getSubtype('wordpress-basic');
      const zip = await buildZip(slug, name);
      const sourceFiles = {};
      let total = 0;
      for (const rel of zip.files.filter((f) => /\.(php|txt|css|js|json)$/i.test(f))) {
        const content = readProjectFile(slug, rel, 200000);
        total += content.length;
        if (total > 1000000) break;
        sourceFiles[rel] = content;
      }
      const blockJson = sourceFiles['block.json'] ? (() => { try { return JSON.parse(sourceFiles['block.json']); } catch { return null; } })() : null;
      return result({ ok: true, status: 'PASS', message: 'ZIP موقت پیش‌نمایش ساخته شد', artifacts: [{
        fileName: zip.fileName, bytes: zip.bytes, zipBase64: zip.base64, sourceFiles,
        shortcode: findShortcode(slug), blockName: blockJson?.name || null,
        subtype: st.id, family: st.family, preview: st.preview, builtAt: new Date().toISOString(),
      }] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async package({ slug, name } = {}) {
    try {
      const zip = await buildZip(slug, name);
      const sha256 = crypto.createHash('sha256').update(Buffer.from(zip.base64, 'base64')).digest('hex');
      updateManifest(slug, { package: { format: 'zip', lastBuild: new Date().toISOString() } });
      return result({ ok: true, status: 'PASS', message: `${zip.fileName} ساخته شد`, artifacts: [{ ...zip, sha256 }] });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  getPublishTargets() {
    return result({ ok: true, status: 'PASS', artifacts: [{ id: 'github', name: 'GitHub', visibility: 'private', requiresConfirmation: true }] });
  }

  async cleanup({ slug } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است' });
    const removed = [];
    for (const prefix of [`stage-${slug}-`, `zip-${slug}-`]) {
      for (const name of fs.readdirSync(config.tmpDir)) {
        if (!name.startsWith(prefix)) continue;
        const full = path.join(config.tmpDir, name);
        const st = fs.lstatSync(full);
        if (st.isSymbolicLink() || !st.isDirectory()) continue;
        fs.rmSync(full, { recursive: true, force: true });
        removed.push(name);
      }
    }
    return result({ ok: true, status: 'PASS', message: `${removed.length} پوشهٔ موقت پاک شد`, artifacts: removed });
  }
}

export default WordPressAdapter;
