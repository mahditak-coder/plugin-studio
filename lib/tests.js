// اجرای تستها با وضعیت صریح: PASS / FAIL / BLOCKED / NOT_RUN.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from './config.js';
import { listProjectFiles, readProjectFile } from './scaffold.js';
import { buildZip } from './zipper.js';

const STATUS = { PASS: 'PASS', FAIL: 'FAIL', BLOCKED: 'BLOCKED', NOT_RUN: 'NOT_RUN' };
const make = (id, title, status, detail = '', file = '', line = null) =>
  ({ id, title, status, detail: String(detail).slice(0, 6000), file, line });

function headerCheck(slug) {
  const files = listProjectFiles(slug).filter((f) => f.endsWith('.php') && !f.includes('/'));
  if (!files.length) return make('header', 'وجود و اعتبار Plugin Header', STATUS.FAIL, 'هیچ فایل PHP در ریشهٔ پروژه یافت نشد');
  const rel = files.find((f) => /(^|\/)plugin\.php$/.test(f)) || files[0];
  const src = readProjectFile(slug, rel);
  const lines = src.split(/\r?\n/);
  const pluginLine = lines.findIndex((l) => /Plugin Name\s*:/i.test(l));
  const versionLine = lines.findIndex((l) => /Version\s*:/i.test(l));
  if (pluginLine < 0 || versionLine < 0) {
    return make('header', 'وجود و اعتبار Plugin Header', STATUS.FAIL, 'Plugin Name یا Version یافت نشد', rel, pluginLine >= 0 ? pluginLine + 1 : versionLine + 1 || null);
  }
  if (/^\s*<\?php/.test(src) === false) return make('header', 'وجود و اعتبار Plugin Header', STATUS.FAIL, 'تگ آغازین PHP یافت نشد', rel, 1);
  return make('header', 'وجود و اعتبار Plugin Header', STATUS.PASS, `Plugin Name:${lines[pluginLine].split(':').slice(1).join(':').trim()} / Version:${lines[versionLine].split(':').slice(1).join(':').trim()}`, rel, pluginLine + 1);
}

function structureCheck(slug) {
  const files = listProjectFiles(slug);
  const need = ['plugin.php', 'uninstall.php', 'readme.txt'];
  const missing = need.filter((n) => !files.includes(n));
  const hasIncludes = files.some((f) => f.startsWith('includes/') && f.endsWith('.php'));
  const hasBlock = files.includes('block.json');
  if (missing.length || (!hasIncludes && !hasBlock)) {
    return make('structure', 'ساختار پایهٔ افزونه', STATUS.FAIL, `کمبود: ${[...missing, ...(hasIncludes || hasBlock ? [] : ['includes/*.php یا block.json'])].join(', ')}`);
  }
  return make('structure', 'ساختار پایهٔ افزونه', STATUS.PASS, `${files.length} فایل، شامل ${hasBlock ? 'block.json' : 'includes'} و uninstall.php`);
}

function phpLint(slug) {
  const files = listProjectFiles(slug).filter((f) => f.endsWith('.php'));
  const probe = spawnSync('php', ['--version'], { shell: false, encoding: 'utf8', timeout: 10000 });
  if (probe.error || probe.status !== 0) {
    return make('php', 'php -l روی همهٔ فایلها', STATUS.BLOCKED, 'PHP نصب نیست. در Termux: pkg update && pkg install php سپس دوباره تست بزنید. وضعیت PASS ثبت نشد.');
  }
  const failures = [];
  for (const rel of files) {
    const full = path.join(config.workspaceDir, slug, rel);
    const r = spawnSync('php', ['-l', full], { shell: false, encoding: 'utf8', timeout: 20000 });
    const text = `${r.stdout || ''}${r.stderr || ''}`.trim();
    if (r.status !== 0) {
      const lm = text.match(/on line (\d+)/i);
      failures.push(`${rel}:${lm ? lm[1] : '?'} — ${text.split('\n')[0]}`);
    }
  }
  if (failures.length) return make('php', 'php -l روی همهٔ فایلها', STATUS.FAIL, failures.join('\n'));
  return make('php', 'php -l روی همهٔ فایلها', STATUS.PASS, `${files.length} فایل PHP بدون خطای سینتکس`);
}

async function zipCheck(slug, name) {
  try {
    const z = await buildZip(slug, name);
    const expectRoot = z.files.every((f) => typeof f === 'string');
    const leaked = z.files.some((f) => /(^|\/)(node_modules|\.env)(\/|$)/.test(f) || /(^|\/)(chat|tests|project)\.json$/.test(f));
    if (!expectRoot || leaked) return make('zip', 'ساخت ZIP و بررسی محتویات', STATUS.FAIL, 'فایلهای نباید شامل node_modules، .env یا لاگ داخلی باشند');
    return make('zip', 'ساخت ZIP و بررسی محتویات', STATUS.PASS, `${z.fileName} — ${z.bytes} بایت، ${z.files.length} فایل، پوشهٔ ریشه: ${slug}/`);
  } catch (e) {
    return make('zip', 'ساخت ZIP و بررسی محتویات', STATUS.FAIL, e.message);
  }
}

function playgroundCheck(info) {
  if (!info || !info.activated) return make('playground', 'نصب و فعالسازی در Playground', STATUS.NOT_RUN, 'پیشنمایش اجرا نشده است. دکمهٔ «بهروزرسانی پیشنمایش» را بزنید.');
  if (info.error) return make('playground', 'نصب و فعالسازی در Playground', STATUS.FAIL, info.error);
  return make('playground', 'نصب و فعالسازی در Playground', STATUS.PASS, `فعال شد: ${info.plugin || ''} / شورتکد: ${info.shortcode || ''}`);
}

export async function runTests(slug, { name, playground, extraChecks = [] } = {}) {
  const timed = (fn) => {
    const t = performance.now();
    const value = fn();
    if (value && typeof value.then === 'function') {
      return value.then((c) => ({ ...c, ms: Math.round(performance.now() - t) }));
    }
    return { ...value, ms: Math.round(performance.now() - t) };
  };
  const checks = [
    timed(() => headerCheck(slug)),
    timed(() => structureCheck(slug)),
    timed(() => phpLint(slug)),
    ...extraChecks.map((c) => ({ ...c, status: c.status in STATUS ? c.status : STATUS.NOT_RUN })),
    await timed(() => zipCheck(slug, name)),
    timed(() => playgroundCheck(playground)),
  ];
  const summary = { PASS: 0, FAIL: 0, BLOCKED: 0, NOT_RUN: 0 };
  for (const c of checks) summary[c.status] = (summary[c.status] || 0) + 1;
  return { slug, at: new Date().toISOString(), checks, summary };
}
