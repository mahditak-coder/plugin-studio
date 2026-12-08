// اعتبارسنجی Obsidian: manifest، entry، فرمان‌ها، مسیر vault، secret و AI.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../../../config.js';
import { listProjectFiles, readProjectFile } from '../../../scaffold.js';

const mk = (id, title, ok, detail, file = '', line = null) =>
  ({ id, title, status: ok ? 'PASS' : 'FAIL', detail: String(detail).slice(0, 2500), file, line });

export function validateObsidian(slug, subtype) {
  const checks = [];
  const files = listProjectFiles(slug);
  let man;
  try { man = JSON.parse(readProjectFile(slug, 'manifest.json')); }
  catch (e) { return [mk('manifest', 'manifest.json معتبر', false, e.message, 'manifest.json')]; }
  const versionOk = /^\d+\.\d+\.\d+$/.test(String(man.version || ''));
  checks.push(mk('manifest', 'manifest.json معتبر', man.id === slug && !!man.name && versionOk && !!man.minAppVersion && !!man.description,
    `id=${man.id} · version=${man.version} · minAppVersion=${man.minAppVersion}`, 'manifest.json'));
  checks.push(mk('main', 'main.js موجود است', files.includes('main.js'), files.includes('main.js') ? 'موجود' : 'نیست', 'main.js'));

  let versions = null;
  try { versions = JSON.parse(readProjectFile(slug, 'versions.json')); } catch {}
  checks.push(mk('versions', 'versions.json شامل نسخه است', !!versions?.[man.version], versions ? JSON.stringify(versions) : 'نامعتبر', 'versions.json'));

  const all = files.filter((f) => /\.(js|json|css)$/i.test(f)).map((rel) => readProjectFile(slug, rel)).join('\n');
  const commands = [...all.matchAll(/addCommand\s*\(\s*\{[\s\S]{0,200}?id:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  const needsCommand = !['obsidian-sidebar-view'].includes(subtype);
  checks.push(mk('commands', 'فرمان‌ها ثبت شده‌اند', !needsCommand || commands.length > 0, commands.join(', ') || 'فرمانی یافت نشد', 'main.js'));
  checks.push(mk('unique-commands', 'شناسهٔ فرمان‌ها یکتاست', new Set(commands).size === commands.length, `${commands.length} فرمان`));

  if (subtype === 'obsidian-sidebar-view') {
    checks.push(mk('views', 'ItemView ثبت شده است', /registerView\s*\(/.test(all), /registerView\s*\(/.test(all) ? 'registerView موجود' : 'ثبت نشده', 'main.js'));
  }
  if (subtype === 'obsidian-ai-assistant') {
    checks.push(mk('settings', 'Settings Tab ثبت شده است', /PluginSettingTab/.test(all) && /addSettingTab/.test(all), 'PluginSettingTab'));
  }

  const writes = /vault\.(create|delete|rename)\s*\(/.test(all);
  if (writes) {
    const guarded = /normalizePath\s*\(/.test(all) && /includes\(\s*['"]\.\.['"]\s*\)/.test(all);
    checks.push(mk('vault-path', 'مسیر نوشتن داخل vault محدود است', guarded, guarded ? 'normalizePath + بررسی ..' : 'محافظ مسیر یافت نشد', 'main.js'));
  }
  const mutates = /vault\.(modify|create|delete)\s*\(/.test(all);
  if (mutates) {
    const confirmed = /Modal/.test(all) && /Setting/.test(all);
    checks.push(mk('confirm-bulk', 'تغییر فایل با پیش‌نمایش/تأیید انجام می‌شود', confirmed, confirmed ? 'Modal + Setting' : 'تأیید یافت نشد', 'main.js'));
  }

  const secrets = files.filter((rel) => /sk-[A-Za-z0-9]{16,}/.test(readProjectFile(slug, rel)));
  checks.push(mk('secret', 'secret در source نیست', secrets.length === 0, secrets.join(', ') || 'پاک'));

  if (subtype === 'obsidian-ai-assistant') {
    const confirmed = /ConfirmModal/.test(all) && /requestUrl\s*\(/.test(all) && /TIMEOUT_MS|timeout/.test(all);
    checks.push(mk('ai-confirm', 'AI: تأیید + requestUrl + timeout', confirmed, confirmed ? 'سازگار' : 'کمبود محافظ', 'main.js'));
    const masked = /function mask|•/.test(all) && /type\s*=\s*['"]password['"]/.test(all);
    checks.push(mk('ai-key-mask', 'کلید ماسک‌شده نمایش داده می‌شود', masked, masked ? 'ماسک' : 'نمایش کامل', 'main.js'));
  }

  const pack = ['main.js', 'manifest.json'].every((f) => files.includes(f)) && (files.includes('styles.css') || true);
  checks.push(mk('package', 'فایل‌های لازم برای نصب دستی موجودند', pack, 'main.js + manifest.json + styles.css اختیاری'));
  return checks;
}
