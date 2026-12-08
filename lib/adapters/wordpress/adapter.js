// Adapter واقعی وردپرس: تمام منطق اختصاصی این پلتفرم در همینجا زندگی میکند.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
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
import manifest from './manifest.json' with { type: 'json' };

function envCheck(bin, args) {
  const r = spawnSync(bin, args, { shell: false, encoding: 'utf8', timeout: 15000 });
  return { ok: !r.error && r.status === 0, detail: (r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 200) };
}

export class WordPressAdapter extends BaseAdapter {
  constructor() {
    super(manifest);
    this.id = manifest.id;
    this.version = manifest.version;
  }

  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }

  getCapabilities() {
    return result({ ok: true, status: 'PASS', artifacts: manifest.capabilities || [] });
  }

  async validateEnvironment() {
    const checks = [
      { name: 'opencode', ...envCheck('opencode', ['--version']) },
      { name: 'php', ...envCheck('php', ['--version']) },
      { name: 'zip', ...envCheck('zip', ['-v']) },
    ];
    const ok = checks.every((c) => c.ok);
    return result({ ok, status: ok ? 'PASS' : 'BLOCKED', message: ok ? 'محیط وردپرس آماده است' : 'یکی از ابزارهای مورد نیاز موجود نیست', details: checks });
  }

  async validateProjectInput({ slug, name } = {}) {
    if (!isSafeSlug(slug)) return result({ ok: false, status: 'FAIL', message: 'slug نامعتبر است', errors: ['slug باید انگلیسی کوچک و ایمن باشد'] });
    if (!String(name || '').trim()) return result({ ok: false, status: 'FAIL', message: 'نام پروژه خالی است' });
    return result({ ok: true, status: 'PASS', message: 'ورودی معتبر است' });
  }

  async createScaffold({ slug, name } = {}) {
    const input = await this.validateProjectInput({ slug, name });
    if (!input.ok) return input;
    try {
      const files = scaffoldWordPress(slug, name);
      return result({ ok: true, status: 'PASS', message: `${files.length} فایل از قالب Adapter کپی شد`, artifacts: files });
    } catch (e) { return result({ ok: false, status: 'FAIL', message: e.message, errors: [e.message] }); }
  }

  async buildGenerationPrompt({ idea, plan, manifest: m } = {}) {
    const caps = (plan?.capabilities || m?.capabilities || []).join('، ') || 'شورتکد ساده';
    const files = (plan?.files || []).join('، ') || 'فایلهای استاندارد افزونه';
    const text = [
      `یک افزونهٔ وردپرس بساز. درخواست کاربر: ${idea || ''}`,
      `قابلیتها: ${caps}. فایلهای مورد نیاز: ${files}.`,
      'قواعد الزامی: Plugin Header معتبر، جلوگیری از اجرای مستقیم با ABSPATH، پیشوند یکتا،',
      'sanitize ورودیها، escape خروجیها، nonce و بررسی capability در صفحات تنظیمات، uninstall.php و readme.txt.',
      'فایلها را فقط داخل پوشهٔ پروژهٔ جاری بنویس و از ابزارهای دلخواه شل استفاده نکن.',
    ].join('\n');
    return result({ ok: true, status: 'PASS', message: 'پرومپت ساخته شد', artifacts: [{ prompt: text }] });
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

  async validate({ slug, name } = {}) {
    const report = await runTests(slug, { name, playground: null });
    const ok = !report.summary.FAIL;
    return result({ ok, status: ok ? 'PASS' : 'FAIL', message: JSON.stringify(report.summary), details: report.checks, artifacts: [{ report }] });
  }

  async test({ slug, name, playground } = {}) {
    const report = await runTests(slug, { name, playground });
    return result({ ok: !report.summary.FAIL, status: report.summary.FAIL ? 'FAIL' : 'PASS', message: JSON.stringify(report.summary), details: report.checks, artifacts: [{ report }] });
  }

  async preparePreview({ slug, name } = {}) {
    try {
      const zip = await buildZip(slug, name);
      const sourceFiles = {};
      let total = 0;
      for (const rel of zip.files.filter((f) => /\.(php|txt|css|js|json)$/i.test(f))) {
        const content = readProjectFile(slug, rel, 200000);
        total += content.length;
        if (total > 1000000) break;
        sourceFiles[rel] = content;
      }
      return result({ ok: true, status: 'PASS', message: 'ZIP موقت پیشنمایش ساخته شد', artifacts: [{
        fileName: zip.fileName, bytes: zip.bytes, zipBase64: zip.base64,
        sourceFiles, shortcode: findShortcode(slug), builtAt: new Date().toISOString(),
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
