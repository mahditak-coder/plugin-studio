// اعتبارسنجی واقعی بستهٔ VS Code: package.json، contributes، فایل‌ها و امنیت.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../../../config.js';
import { listProjectFiles, readProjectFile } from '../../../scaffold.js';

const mk = (id, title, ok, detail, file = '', line = null, status = null) =>
  ({ id, title, status: status || (ok ? 'PASS' : 'FAIL'), detail: String(detail).slice(0, 3000), file, line });

export function collect(slug) {
  const root = path.join(config.workspaceDir, slug);
  const files = listProjectFiles(slug);
  const pkg = JSON.parse(readProjectFile(slug, 'package.json'));
  const text = files.filter((f) => /\.(js|ts|json|html|css|md)$/i.test(f)).map((rel) => ({ rel, src: readProjectFile(slug, rel) }));
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  return { root, files, pkg, text, exists };
}

export function validatePackage(slug, subtype) {
  const checks = [];
  let ctx;
  try { ctx = collect(slug); } catch (e) {
    return [mk('package-json', 'package.json معتبر', false, e.message, 'package.json')];
  }
  const { pkg, files, text, exists } = ctx;
  checks.push(mk('package-json', 'package.json معتبر', true, `${pkg.name}@${pkg.version}`, 'package.json'));
  checks.push(mk('engine', 'engines.vscode موجود', !!pkg.engines?.vscode, pkg.engines?.vscode || 'نیست', 'package.json'));
  const main = pkg.main || pkg.browser;
  const themeOnly = !!pkg.contributes?.themes && !main;
  const snippetsOnly = !!pkg.contributes?.snippets && !main;
  checks.push(mk('entry', 'entry معتبر (main/browser یا theme/snippets)', themeOnly || snippetsOnly || (main && exists(main)), main || (themeOnly ? 'theme' : snippetsOnly ? 'snippets' : 'نیست'), 'package.json'));

  const c = pkg.contributes || {};
  const compatible =
    (subtype === 'vscode-sidebar' ? c.viewsContainers && c.views : true) &&
    (subtype === 'vscode-snippets' ? c.snippets?.length : true) &&
    (subtype === 'vscode-theme' ? c.themes?.length : true) &&
    (subtype === 'vscode-language-tools' ? c.languages?.length : true) &&
    (subtype === 'vscode-command' || subtype === 'vscode-webview' || subtype === 'vscode-ai-assistant' || subtype === 'vscode-workspace-tool' ? c.commands?.length : true);
  checks.push(mk('contributes', 'contributes با subtype سازگار است', !!compatible, compatible ? 'سازگار' : 'کمبود contributes', 'package.json'));

  const declared = (c.commands || []).map((x) => x.command);
  const all = text.map((t) => t.src).join('\n');
  const missing = declared.filter((id) => !all.includes(`'${id}'`) && !all.includes(`"${id}"`));
  checks.push(mk('commands-registered', 'commandهای اعلام‌شده در کد ثبت شده‌اند', missing.length === 0, missing.join('\n') || `${declared.length} command`, 'extension.js'));

  const refs = [main, pkg.icon, ...(c.snippets || []).map((x) => x.path), ...(c.themes || []).map((x) => x.path), ...(c.viewsContainers?.activitybar || []).map((x) => x.icon)].filter(Boolean);
  const missingRefs = refs.filter((r) => !exists(String(r).replace(/^\.\//, '')));
  checks.push(mk('referenced-files', 'فایل‌های ارجاع‌شده موجودند', missingRefs.length === 0, missingRefs.join('\n') || 'همه موجود'));

  const acts = pkg.activationEvents || [];
  const broad = acts.includes('*') || acts.some((a) => a === 'onStartupFinished' && declared.length);
  checks.push(mk('activation', 'activationEvents بیش از حد گسترده نیست', !broad, acts.join(', ') || 'هیچ (به‌موقع)', 'package.json'));

  const secrets = text.filter((t) => /sk-[A-Za-z0-9]{16,}/.test(t.src) || /(apiKey|api_key|token)\s*[:=]\s*['"][^'"]{12,}['"]/.test(t.src));
  checks.push(mk('secret', 'secret در source hardcode نشده', secrets.length === 0, secrets.map((s) => s.rel).join(', ') || 'پاک'));

  if (subtype === 'vscode-ai-assistant') {
    const usesSecrets = all.includes('context.secrets') && all.includes('secrets.get');
    checks.push(mk('secret-storage', 'کلید از SecretStorage خوانده می‌شود', usesSecrets, usesSecrets ? 'context.secrets' : 'SecretStorage یافت نشد', 'extension.js'));
    const confirm = /showWarningMessage[\s\S]{0,400}ارسال|ارسال[\s\S]{0,400}showWarningMessage/.test(all);
    checks.push(mk('ai-confirm', 'قبل از ارسال به API تأیید گرفته می‌شود', confirm, confirm ? 'تأیید موجود' : 'تأیید یافت نشد', 'extension.js'));
    const noAuto = !/findFiles[\s\S]{0,400}fetch\(/.test(all);
    checks.push(mk('no-workspace-auto-send', 'ارسال خودکار workspace ممنوع', noAuto, noAuto ? 'سازگار' : 'احتمال ارسال خودکار'));
  }
  return checks;
}
