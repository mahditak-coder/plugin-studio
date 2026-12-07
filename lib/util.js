// ابزارهای امن مسیر و نوشتن اتمیک فایل.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const SLUG_RE = /^[a-z][a-z0-9-]{1,48}[a-z0-9]$/;

export function isSafeSlug(slug) {
  return typeof slug === 'string' && SLUG_RE.test(slug) && !slug.includes('..');
}

// مسیرهای نسبی داخل پروژه: مطلق، خروج از ریشه و symlink ممنوع.
export function safeJoin(root, relative) {
  if (typeof relative !== 'string' || relative.length === 0 || relative.length > 512) {
    throw new Error('مسیر نامعتبر است');
  }
  if (path.isAbsolute(relative) || /^[A-Za-z]:/.test(relative) || relative.includes('\0')) {
    throw new Error('مسیر مطلق مجاز نیست');
  }
  const parts = relative.split(/[\\/]+/);
  if (parts.some((p) => p === '..' || p === '.' || p === '')) {
    throw new Error('مسیر خارج از پوشهٔ پروژه مجاز نیست');
  }
  const full = path.resolve(root, ...parts);
  const base = path.resolve(root) + path.sep;
  if (full !== path.resolve(root) && !full.startsWith(base)) {
    throw new Error('مسیر خارج از پوشهٔ پروژه مجاز نیست');
  }
  return full;
}

// بررسی میکند خود مسیر یا(nullptr) هیچکدام از والدهایش symlink نباشد.
export function assertNoSymlink(root, full) {
  const rel = path.relative(path.resolve(root), path.resolve(full));
  let cur = path.resolve(root);
  for (const part of rel.split(path.sep).filter(Boolean)) {
    cur = path.join(cur, part);
    try {
      const st = fs.lstatSync(cur);
      if (st.isSymbolicLink()) throw new Error('symlink مجاز نیست');
    } catch (e) {
      if (e.code === 'ENOENT') return;
      throw e;
    }
  }
}

export function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
}

export function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

export function newSessionId() {
  return `ses_ps${crypto.randomBytes(8).toString('hex')}`;
}

export function newCsrfToken() {
  return crypto.randomBytes(24).toString('hex');
}

export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function safeText(value, max = 20000) {
  // حذف نول و کارکنترل به جز newline/tab، برای رندر امن در UI
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .slice(0, max);
}

export function walkFiles(root, dir = root, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isSymbolicLink()) continue;
    if (ent.isDirectory()) walkFiles(root, full, out);
    else if (ent.isFile()) out.push(path.relative(root, full).split(path.sep).join('/'));
  }
  return out.sort();
}
