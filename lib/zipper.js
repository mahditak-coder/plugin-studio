// ساخت ZIP با فرمان واقعی zip (بدون رشتهٔ شل و بدون فرمان دلخواه کاربر).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { config } from './config.js';
import { isSafeSlug, safeJoin } from './util.js';
import { listProjectFiles, INTERNAL_FILES } from './scaffold.js';

const EXCLUDED = /(^|\/)(node_modules|\.git|\.env)(\/|$)/i;

function allowed(rel) {
  if (EXCLUDED.test(rel)) return false;
  if (INTERNAL_FILES.includes(rel)) return false;
  if (/\.log$/i.test(rel)) return false;
  return true;
}

function runZip(cwd, outAbs, folder) {
  return new Promise((resolve) => {
    // آرگومانها ثابتاند؛ فقط نام پوشهٔ ایمن از slug میآید.
    const child = spawn('zip', ['-r', '-q', '-X', outAbs, folder], { cwd, shell: false, env: process.env });
    let err = '';
    child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', (e) => resolve({ ok: false, error: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0 && fs.existsSync(outAbs), code, error: err.trim() }));
  });
}

// زمان فایل‌ها ثابت می‌شود تا ZIP و SHA-256 در هر build یکسان باشد.
export function normalizeMtimes(root, date = new Date('2020-01-01T00:00:00Z')) {
  const walk = (p) => {
    const st = fs.lstatSync(p);
    if (st.isDirectory()) for (const name of fs.readdirSync(p)) walk(path.join(p, name));
    fs.utimesSync(p, date, date);
  };
  if (fs.existsSync(root)) walk(root);
}

// بسته‌بندی عمومی یک پوشهٔ آماده (برای Adapterهای دیگر). آرگومان‌ها ثابت‌اند.
export function zipDirectory(parentDir, folderName, outAbs) {
  normalizeMtimes(parentDir);
  return new Promise((resolve) => {
    const child = spawn('zip', ['-r', '-q', '-X', outAbs, folderName], { cwd: parentDir, shell: false, env: process.env });
    let err = '';
    child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', (e) => resolve({ ok: false, error: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0 && fs.existsSync(outAbs), code, error: err.trim() }));
  });
}

export async function buildZip(slug, name) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  const root = path.join(config.workspaceDir, slug);
  const id = crypto.randomBytes(5).toString('hex');
  const stage = path.join(config.tmpDir, `stage-${slug}-${id}`);
  const stagePlugin = path.join(stage, slug);
  const outDir = path.join(config.tmpDir, `zip-${slug}-${id}`);
  const outAbs = path.join(outDir, `${slug}.zip`);
  fs.mkdirSync(stagePlugin, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });

  const all = listProjectFiles(slug).filter(allowed);
  if (all.length === 0) throw new Error('هیچ فایل قابل بستهبندی یافت نشد');
  for (const rel of all) {
    const src = safeJoin(root, rel);
    const dst = safeJoin(stagePlugin, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }

  normalizeMtimes(stage);
  const r = await runZip(stage, outAbs, slug);
  if (!r.ok) throw new Error(`ساخت ZIP ناموفق بود: ${r.error || `کد ${r.code}`}`);
  const buf = fs.readFileSync(outAbs);
  return {
    zipPath: outAbs,
    fileName: `${slug}.zip`,
    bytes: buf.length,
    base64: buf.toString('base64'),
    files: all,
  };
}

// بررسی محتویات ZIP با فرمان واقعی unzip -l (اگر موجود باشد)
export function inspectZip(zipPath) {
  try {
    return execFileSync('unzip', ['-l', zipPath], { encoding: 'utf8', maxBuffer: 2_000_000 });
  } catch {
    // fallback: فهرست فایلهای مرحلهٔ/staging همان محتویات است
    return null;
  }
}
