// اعتبارسنجی ربات پیام‌رسان: ساختار، provider، mode، token، مسیر و امنیت.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from '../../../config.js';
import { listProjectFiles, readProjectFile } from '../../../scaffold.js';
import { getProvider } from '../providers.js';

const mk = (id, title, ok, detail, file = '', status = null) => ({ id, title, status: status || (ok ? 'PASS' : 'FAIL'), detail: String(detail).slice(0, 2000), file, line: null });

export function validateBot(slug, subtype, providerId) {
  const root = path.join(config.workspaceDir, slug);
  const files = listProjectFiles(slug);
  const pkg = JSON.parse(readProjectFile(slug, 'package.json'));
  const textFiles = files.filter((f) => /\.(js|json|md|txt)$/.test(f)).map((rel) => ({ rel, src: readProjectFile(slug, rel) }));
  const all = textFiles.map((t) => t.src).join('\n');
  const checks = [];
  checks.push(mk('package', 'package.json معتبر', !!pkg.name && !!pkg.version && !!pkg.scripts?.test, `${pkg.name}@${pkg.version}`));
  checks.push(mk('env-example', '.env.example موجود و .env در سورس نیست', files.includes('.env.example') && !files.includes('.env'), files.includes('.env') ? '.env دیده شد!' : '.env.example'));
  const tokenLike = textFiles.find((t) => /\d{6,}:[A-Za-z0-9_-]{20,}/.test(t.src) || /BOT_TOKEN\s*=\s*['"][^'"]+/.test(t.src));
  checks.push(mk('token', 'token hardcode نشده', !tokenLike, tokenLike?.rel || 'پاک'));
  const provider = getProvider(providerId || process.env.BOT_PROVIDER || 'telegram');
  checks.push(mk('provider', 'provider انتخاب‌شده معتبر است', provider && textFiles.some((t) => t.src.includes(`'${provider.id}'`)), provider?.id || 'نامعتبر'));
  const modeSrc = readProjectFile(slug, 'src/config.js');
  const modeOk = /['"]polling['"]/.test(modeSrc) && /['"]webhook['"]/.test(modeSrc) && /includes\(mode\)/.test(modeSrc);
  checks.push(mk('mode', 'polling و webhook هم‌زمان فعال نیستند', modeOk, modeOk ? 'mode یک مقدار enum است' : 'بررسی mode یافت نشد'));
  checks.push(mk('storage-path', 'storage مسیر امن دارد', /safeJoin/.test(all) && fs.existsSync(path.join(root, 'src/utils/path-safe.js')), 'safeJoin'));
  checks.push(mk('admin-ids', 'admin ids از env خوانده می‌شود', /ADMIN_IDS/.test(all) && /adminIds/.test(all), 'ADMIN_IDS'));
  checks.push(mk('rate-limit', 'rate limit وجود دارد', /rateLimit/.test(all) && fs.existsSync(path.join(root, 'src/utils/rate-limit.js')), 'rateLimit'));
  checks.push(mk('safe-errors', 'خطاهای کاربر امن‌اند', /safeMessage/.test(all), 'safeMessage'));
  checks.push(mk('readme', 'README نصب و اجرا دارد', /## نصب/.test(readProjectFile(slug, 'README.md')) && /npm test/.test(readProjectFile(slug, 'README.md')), 'README.md'));
  const broken = textFiles.filter((t) => /[\uFFFD]/.test(t.src));
  checks.push(mk('persian', 'متن‌های فارسی سالم‌اند', broken.length === 0, broken.map((t) => t.rel).join(', ') || 'سالم'));
  for (const f of ['src/handlers/commands.js', 'src/handlers/messages.js', 'src/handlers/callbacks.js']) {
    checks.push(mk('handler-' + path.basename(f, '.js'), `handler ${path.basename(f)} موجود است`, files.includes(f), f));
  }
  if (providerId === 'eitaa') {
    checks.push(mk('eitaa', 'Eitaa configurable است', /EITAA_BASE_URL/.test(all) && /EITAA_SEND_PATH/.test(all), 'env mapping'));
  }
  const billing = /requestMoney|payment/.test(all);
  checks.push(mk('payment', 'وضعیت پرداخت صادقانه است', !billing || /PARTIAL|پیاده نشده|BLOCKED/.test(all), billing ? 'PARTIAL/BLOCKED اعلام شده' : 'پیاده‌سازی پرداخت وجود ندارد'));
  return checks;
}
