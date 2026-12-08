// بستهٔ عرضه: ZIP نصب + راهنما + توضیح محصول + چک‌لیست + SHA256SUMS.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config } from './config.js';
import { getManifest, getActivity, appendActivity, productDefaults, updateProduct } from './core/project-manager.js';
import { packProject, sha256 } from './adapters/shared/pack.js';

const PLATFORM = (m) => {
  if (m.target === 'wordpress-basic' || m.target === 'woocommerce-extension') return m.subtype?.startsWith('woocommerce') ? 'woocommerce' : 'wordpress';
  if (m.target === 'messaging-bot') return 'messaging-bot';
  if (m.target === 'browser-extension') return 'browser';
  if (m.target === 'vscode-extension') return 'vscode';
  if (m.target === 'obsidian-plugin') return 'obsidian';
  if (m.target === 'figma-plugin') return 'figma';
  if (m.target === 'dev-tooling') return 'dev-tooling';
  return 'generic';
};

const PLATFORM_FA = { wordpress: 'وردپرس', woocommerce: 'ووکامرس', 'messaging-bot': 'ربات پیام‌رسان', browser: 'افزونهٔ مرورگر', vscode: 'VS Code', obsidian: 'Obsidian', figma: 'Figma', 'dev-tooling': 'ابزار توسعه', generic: 'عمومی' };

export function productOf(m) {
  const p = { ...productDefaults(), ...(m.product || {}) };
  if (!p.title) p.title = m.name || m.slug;
  if (!p.shortDescription) p.shortDescription = `${PLATFORM_FA[PLATFORM(m)]} ساخته‌شده با Plugin Studio`;
  if (!p.longDescription) p.longDescription = p.shortDescription + `\n\nاین محصول با Plugin Studio ساخته شده و شامل سورس کامل است.`;
  if (!p.features.length) p.features = (m.capabilities || []).slice(0, 12).map((c) => `قابلیت: ${c}`);
  if (!p.requirements.length) p.requirements = PLATFORM(m).startsWith('wordpress') || PLATFORM(m) === 'woocommerce' ? ['WordPress 6.0 یا بالاتر', 'PHP 7.4 یا بالاتر'] : PLATFORM(m) === 'messaging-bot' ? ['Node.js 18 یا بالاتر', 'توکن ربات'] : ['Node.js 18 یا بالاتر'];
  if (!p.category) p.category = PLATFORM_FA[PLATFORM(m)];
  if (!p.tags.length) p.tags = [m.target, m.subtype].filter(Boolean);
  return p;
}

export function buildChecklist(m) {
  const p = PLATFORM(m);
  const items = [
    ['name', 'نام محصول و نسخه مشخص است'],
    ['short', 'توضیح کوتاه و کامل نوشته شده'],
    ['shots', 'اسکرین‌شات‌ها آماده‌اند (استودیو فقط یادآوری می‌کند)'],
    ['demo', 'دمو یا ویدیو در صورت وجود'],
    ['category', 'دسته‌بندی و تگ انتخاب شده'],
    ['zip', 'فایل ZIP تمیز است و SHA-256 ثبت شده'],
    ['readme', 'README نصب تست شده'],
  ];
  if (p === 'wordpress' || p === 'woocommerce') items.push(
    ['wp-header', 'Plugin Header کامل و نسخه درست'],
    ['wp-readme', 'readme.txt استاندارد موجود است'],
    ['wp-compat', 'سازگاری با آخرین نسخهٔ وردپرس/ووکامرس اعلام شده'],
    ['wp-requires', 'پیش‌نیاز PHP و ووکامرس ذکر شده'],
    ['wp-i18n', 'متن‌های قابل ترجمه با text domain'],
    ['wp-uninstall', 'uninstall.php وجود دارد'],
  );
  if (p === 'messaging-bot') items.push(
    ['bot-env', '.env.example کامل است و توکن hardcode نیست'],
    ['bot-token', 'راهنمای گرفتن توکن و polling/webhook هست'],
    ['bot-vps', 'راهنمای نصب روی VPS و PM2 هست'],
    ['bot-node', 'پیش‌نیاز Node ذکر شده'],
  );
  if (p === 'browser' || p === 'vscode' || p === 'obsidian' || p === 'figma') items.push(
    ['load', 'روش نصب محلی در پلتفرم نوشته شده'],
    ['manifest', 'manifest/package معتبر است'],
  );
  items.push(
    ['freelance-src', 'فریلنسری: سورس کامل تحویل داده می‌شود'],
    ['freelance-install', 'فریلنسری: راهنمای نصب و فایل تنظیمات نمونه'],
    ['freelance-list', 'فریلنسری: فهرست اقلام تحویلی مشخص است'],
  );
  return items.map(([id, text], i) => ({ id, text, group: i < 7 ? 'مشترک' : i < 13 ? PLATFORM_FA[p] : 'فریلنسری' }));
}

function installGuide(m, p) {
  const name = m.name || m.slug;
  const base = [`# راهنمای نصب ${name}`, '', `نسخه: ${m.product?.version || '1.0.0'}`, `پلتفرم: ${PLATFORM_FA[PLATFORM(m)]}`, ''];
  if (p === 'wordpress' || p === 'woocommerce') base.push(
    '## پیش‌نیاز', '- WordPress 6.0+', '- PHP 7.4+', ...(p === 'woocommerce' ? ['- WooCommerce فعال'] : []), '',
    '## نصب', '1. فایل ZIP نصب را از بخش «افزونه‌ها → افزودن → بارگذاری افزونه» نصب کنید.', '2. افزونه را فعال کنید.', '3. به تنظیمات افزونه بروید.',
    '', '## عیب‌یابی', '- اگر نصب خطا داد، ZIP را دوباره از استودیو بسازید.', '- اگر ووکامرس فعال نیست، ابتدا آن را نصب کنید.');
  else if (p === 'messaging-bot') base.push(
    '## پیش‌نیاز', '- Node.js 18+', '- توکن ربات',
    '', '## نصب', '1. ZIP را extract کنید.', '2. `cp .env.example .env` و توکن را وارد کنید.', '3. `npm install && node src/index.js --dry-run`', '4. `node src/index.js` برای polling.',
    '', '## عیب‌یابی', '- اگر ربات پاسخ نمی‌دهد، توکن و اتصال اینترنت را بررسی کنید.', '- برای webhook یک URL عمومی لازم است؛ در غیر این صورت polling.');
  else if (p === 'browser') base.push('## نصب', '1. ZIP را extract کنید.', '2. در Chrome/Edge: `chrome://extensions` → Developer mode → Load unpacked.', '3. در Firefox: `about:debugging` → Load Temporary Add-on → manifest.json.', '', '## عیب‌یابی', '- manifest را بررسی کنید.', '- permissionهای لازم را فعال کنید.');
  else if (p === 'vscode') base.push('## نصب', '1. ZIP را extract کنید.', '2. `npm install && npm run compile` (اختیاری).', '3. VS Code → Extensions → Install from VSIX یا `F5` برای Development Host.', '', '## عیب‌یابی', '- اگر command ظاهر نشد، package.json و activationEvents را بررسی کنید.');
  else if (p === 'obsidian') base.push('## نصب', '1. پوشهٔ افزونه را در `<vault>/.obsidian/plugins/` بگذارید.', '2. در Settings → Community plugins فعال کنید.', '', '## عیب‌یابی', '- اگر خطا داد، manifest.json و main.js را بررسی کنید.');
  else if (p === 'figma') base.push('## نصب', '1. Figma Desktop → Plugins → Development → Import plugin from manifest.', '2. `manifest.json` را انتخاب کنید.', '', '## عیب‌یابی', '- اگر UI باز نشد، networkAccess و فایل ui.html را بررسی کنید.');
  else if (p === 'dev-tooling') base.push('## پیش‌نیاز', '- Node.js 18+', '', '## نصب', '1. ZIP را extract کنید.', '2. `npm install` (اختیاری)', '3. `npm test`', '4. `node src/index.js --help` یا فرمان پروژه.', '', '## عیب‌یابی', '- اگر فرمان خطا داد، dependencyهای package.json را نصب کنید.');
  else base.push('## نصب', 'ZIP را extract و README پروژه را دنبال کنید.');
  return base.join('\n') + '\n';
}

function productDoc(m, p) {
  const pr = productOf(m);
  return [`# ${pr.title}`, '', `**نسخه:** ${pr.version}`, '', `## توضیح کوتاه`, pr.shortDescription, '', '## توضیح کامل', pr.longDescription, '', '## ویژگی‌ها', ...pr.features.map((x) => `- ${x}`), '', '## پیش‌نیازها', ...pr.requirements.map((x) => `- ${x}`), '', `## دسته‌بندی`, pr.category, '', `## تگ‌ها`, pr.tags.join('، ') || '—', ...(pr.demoUrl ? ['', '## دمو', pr.demoUrl] : []), ''].join('\n');
}

function changelog(m) {
  const root = path.join(config.workspaceDir, m.slug);
  for (const f of ['CHANGELOG.md', 'changelog.md']) {
    try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch {}
  }
  return `# تغییرات\n\n## ${m.product?.version || '1.0.0'}\n- نسخهٔ اولیه بسته‌بندی‌شده با Plugin Studio\n`;
}

function checklistMd(m) {
  const items = buildChecklist(m);
  const done = new Set((getActivity(m.slug) || []).filter((a) => a.kind === 'checklist' && a.checked).map((a) => a.id));
  let group = '';
  const out = [`# چک‌لیست عرضه · ${m.name || m.slug}`, ''];
  for (const it of items) {
    if (it.group !== group) { group = it.group; out.push(`## ${group}`, ''); }
    out.push(`- [${done.has(it.id) ? 'x' : ' '}] ${it.text}`);
  }
  return out.join('\n') + '\n';
}

function zipFlat(files, cwd, outAbs) {
  return new Promise((resolve) => {
    const child = spawn('zip', ['-q', '-X', outAbs, ...files], { cwd, shell: false });
    let err = '';
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => resolve({ ok: false, error: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0, code, error: err.trim() }));
  });
}

export async function buildReleasePack(slug) {
  const m = getManifest(slug);
  if (!m) throw new Error('پروژه یافت نشد');
  const version = String((await Promise.resolve(m.product?.version)) || '1.0.0').replace(/[^0-9A-Za-z.-]/g, '') || '1.0.0';
  const p = PLATFORM({ ...m, product: { ...m.product, version } });
  const id = Date.now().toString(36);
  const stage = path.join(config.tmpDir, `release-${slug}-${id}`);
  const outDir = path.join(config.tmpDir, `releasezip-${slug}-${id}`);
  fs.mkdirSync(stage, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });

  const install = await packProject({ slug, fileName: `${slug}-${version}.zip`, rootName: slug, exclude: ['manifests/', 'data/', '.runner/', 'dist/'] });
  fs.writeFileSync(path.join(stage, `${slug}-${version}.zip`), Buffer.from(install.base64, 'base64'));
  fs.writeFileSync(path.join(stage, 'راهنمای-نصب.md'), installGuide({ ...m, product: { ...m.product, version } }, p));
  fs.writeFileSync(path.join(stage, 'CHANGELOG.md'), changelog(m));
  fs.writeFileSync(path.join(stage, 'توضیح-محصول.md'), productDoc({ ...m, product: { ...m.product, version } }, p));
  fs.writeFileSync(path.join(stage, 'checklist-عرضه.md'), checklistMd({ ...m, product: { ...m.product, version } }));

  const names = fs.readdirSync(stage).sort();
  const sums = names.map((n) => `${sha256(fs.readFileSync(path.join(stage, n)))}  ${n}`).join('\n') + '\n';
  fs.writeFileSync(path.join(stage, 'SHA256SUMS.txt'), sums);
  const all = fs.readdirSync(stage).sort();
  const fileName = `${slug}-${version}-release.zip`;
  const outAbs = path.join(outDir, fileName);
  const z = await zipFlat(all, stage, outAbs);
  if (!z.ok) throw new Error(`zip بستهٔ عرضه ناموفق: ${z.error || z.code}`);
  const buf = fs.readFileSync(outAbs);
  const artifact = { fileName, zipPath: outAbs, base64: buf.toString('base64'), sha256: sha256(buf), bytes: buf.length, files: all };
  appendActivity(slug, { kind: 'delivery', message: `بستهٔ عرضه ساخته شد: ${fileName}`, status: 'PASS' });
  return { artifact, checklist: buildChecklist(m), product: productOf(m) };
}
