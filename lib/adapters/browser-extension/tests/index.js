// تست‌های واقعی خانوادهٔ مرورگر: manifest، permissionها، فایل‌ها، سینتکس و امنیت.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from '../../../config.js';
import { listProjectFiles, readProjectFile } from '../../../scaffold.js';
import {
  validateManifestObject, referencedFiles, checkPermissions, checkAllUrls, checkRemoteCode,
  checkApiKey, checkAiKeyIsolation, parseUserscriptMetadata, readTextFiles,
} from '../validators/manifest.js';
import { BROWSERS } from '../subtypes.js';

const mk = (id, title, ok, detail, file = '', line = null, status = null) =>
  ({ id, title, status: status || (ok ? 'PASS' : 'FAIL'), detail: String(detail).slice(0, 3000), file, line });

function lineOf(src, re) {
  const i = src.split(/\r?\n/).findIndex((l) => re.test(l));
  return i >= 0 ? i + 1 : null;
}

export async function runBrowserTests({ slug, name, subtype, browsers = ['chrome'] }) {
  const root = path.join(config.workspaceDir, slug);
  const files = listProjectFiles(slug);
  const textFiles = readTextFiles(root, files);
  const checks = [];
  const isUser = subtype === 'userscript-basic';

  if (isUser) {
    const rel = files.find((f) => f.endsWith('.user.js'));
    const src = rel ? readProjectFile(slug, rel) : '';
    const meta = parseUserscriptMetadata(src);
    checks.push(mk('userscript-metadata', 'metadata block یوزراسکریپت', meta.ok, meta.ok ? `match: ${meta.fields.match?.join(', ')}` : meta.error, rel || '', 1));
    const js = spawnSync('node', ['--check', path.join(root, rel || '')], { shell: false, encoding: 'utf8' });
    checks.push(mk('js-syntax', 'سینتکس یوزراسکریپت', !js.error && js.status === 0, (js.stderr || js.error?.message || '').slice(0, 500), rel || ''));
    const remote = checkRemoteCode([{ rel, src }]);
    checks.push(mk('no-remote-code', 'بدون eval و کد از راه دور', remote.length === 0, remote.join('\n') || 'پاک'));
    const keys = checkApiKey([{ rel, src }]);
    checks.push(mk('no-api-key', 'بدون کلید API hardcode', keys.length === 0, keys.join('\n') || 'پاک'));
    return { checks };
  }

  const manifestRels = files.filter((f) => f === 'manifest.json' || /^manifests\/manifest\.(chrome|edge|firefox)\.json$/.test(f));
  if (!manifestRels.length) checks.push(mk('manifest', 'manifest موجود است', false, 'manifest.json یافت نشد'));
  for (const rel of manifestRels) {
    const browser = rel === 'manifest.json' ? browsers[0] : rel.match(/manifest\.(\w+)\.json/)[1];
    let m = null, parseError = '';
    try { m = JSON.parse(readProjectFile(slug, rel)); } catch (e) { parseError = e.message; }
    const errors = parseError ? [`JSON نامعتبر: ${parseError}`] : validateManifestObject(m);
    checks.push(mk(`manifest-${browser}-${rel === 'manifest.json' ? 'root' : 'variant'}`, `manifest معتبر (${browser})`, errors.length === 0, errors.join('\n') || 'معتبر', rel, parseError ? lineOf(readProjectFile(slug, rel), /./) : null));
    if (!m) continue;
    const missing = referencedFiles(m).filter((r) => !fs.existsSync(path.join(root, r)));
    checks.push(mk(`files-${browser}`, `فایل‌های ارجاع‌شده موجودند (${browser})`, missing.length === 0, missing.join('\n') || 'همه موجود', rel));
    const iconsOk = ['16', '48', '128'].every((s) => m.icons?.[s] && fs.existsSync(path.join(root, m.icons[s])));
    checks.push(mk(`icons-${browser}`, `آیکون‌های ۱۶/۴۸/۱۲۸ (${browser})`, iconsOk, iconsOk ? 'موجود' : 'آیکون ناقص', rel));
    const permErrors = checkPermissions(m, textFiles.map((f) => f.src));
    checks.push(mk(`permissions-${browser}`, `permissionها استفاده‌شده و کافی‌اند (${browser})`, permErrors.length === 0, permErrors.join('\n') || 'سازگار', rel));
    const allUrls = checkAllUrls(m);
    checks.push(mk(`all-urls-${browser}`, '<all_urls> بدون توضیح نیست', allUrls.length === 0, allUrls.join('\n') || 'محدود', rel));
    if (browser === 'firefox') {
      const gecko = m.browser_specific_settings?.gecko?.id;
      checks.push(mk('firefox-gecko-id', 'Firefox دارای gecko.id', !!gecko, gecko || 'gecko.id موجود نیست', rel));
      const noWorker = !m.background?.service_worker && (m.background?.scripts?.length || !m.background);
      checks.push(mk('firefox-background', 'Firefox از background.scripts استفاده می‌کند', noWorker, noWorker ? 'سازگار' : 'service_worker در Firefox نامعتبر است', rel));
    }
  }

  const jsFiles = files.filter((f) => f.endsWith('.js'));
  const bad = [];
  for (const rel of jsFiles) {
    const r = spawnSync('node', ['--check', path.join(root, rel)], { shell: false, encoding: 'utf8' });
    if (r.status !== 0) bad.push(`${rel}: ${(r.stderr || '').split('\n').slice(0, 3).join(' ')}`);
  }
  checks.push(mk('js-syntax', 'node --check روی همهٔ JS', bad.length === 0, bad.join('\n') || `${jsFiles.length} فایل بدون خطا`));
  const remote = checkRemoteCode(textFiles);
  checks.push(mk('no-remote-code', 'بدون eval و کد از راه دور', remote.length === 0, remote.join('\n') || 'پاک'));
  const keys = checkApiKey(textFiles);
  checks.push(mk('no-api-key', 'بدون کلید API hardcode', keys.length === 0, keys.join('\n') || 'پاک'));
  const isolation = checkAiKeyIsolation(textFiles, subtype === 'browser-ai-assistant');
  checks.push(mk('ai-key-isolation', 'کلید در content script نیست', isolation.length === 0, isolation.join('\n') || 'ایزوله'));

  const sidePanelFirefox = subtype === 'browser-side-panel' && browsers.includes('firefox');
  checks.push(mk('side-panel-firefox', 'سازگاری پنل کناری با Firefox',
    !sidePanelFirefox, sidePanelFirefox ? 'پنل کناری در Firefox پشتیبانی نمی‌شود؛ باید Chrome/Edge انتخاب شود.' : 'سازگار',
    'manifest.json', null, sidePanelFirefox ? 'BLOCKED' : 'PASS'));

  const webExt = spawnSync('web-ext', ['--version'], { shell: false, encoding: 'utf8' });
  const wantsFirefox = (browsers || []).includes('firefox') && fs.existsSync(path.join(root, 'manifests', 'manifest.firefox.json'));
  if (webExt.error || webExt.status !== 0) {
    checks.push(mk('web-ext', 'lint رسمی با web-ext', false, 'web-ext نصب نیست. نصب محلی: npm install -D web-ext', '', null, 'BLOCKED'));
  } else if (!wantsFirefox) {
    checks.push(mk('web-ext', 'lint رسمی با web-ext', true, 'برای پروژهٔ غیر Firefox اجرا نشد؛ web-ext مخصوص Firefox است.', '', null, 'NOT_RUN'));
  } else {
    const copy = path.join(config.tmpDir, `webext-${slug}-${Date.now().toString(36)}`);
    fs.cpSync(root, copy, { recursive: true, filter: (src) => !src.includes('node_modules') });
    fs.copyFileSync(path.join(copy, 'manifests', 'manifest.firefox.json'), path.join(copy, 'manifest.json'));
    const r = spawnSync('web-ext', ['lint', '--source-dir', copy, '--output', 'text'], { shell: false, encoding: 'utf8', timeout: 180000 });
    fs.rmSync(copy, { recursive: true, force: true });
    checks.push(mk('web-ext', 'lint رسمی با web-ext (Firefox)', r.status === 0, (r.stdout || r.stderr || '').slice(-1800)));
  }
  return { checks };
}
