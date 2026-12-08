// کپی قالب وردپرس به پروژه و جایگزینی ایمن توکنها.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { assertNoSymlink, isSafeSlug, safeJoin, walkFiles } from './util.js';

function prefixFromSlug(slug) {
  return slug.replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') + '_';
}

function classFromSlug(slug) {
  return slug.split('-').filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join('') + 'Plugin';
}

export function renderTokens(slug, name) {
  return {
    '{{SLUG}}': slug,
    '{{NAME}}': String(name || slug).replace(/[^\p{L}\p{N} \-_.]/gu, '').slice(0, 120),
    '{{PREFIX}}': prefixFromSlug(slug),
    '{{CLASS}}': classFromSlug(slug),
  };
}

function applyTokens(text, tokens) {
  let out = text;
  for (const [k, v] of Object.entries(tokens)) out = out.split(k).join(v);
  return out;
}

// قالب فقط داخل پوشهٔ پروژه کپی میشود؛ symlink و مسیر مطلق مسدود است.
export function scaffoldWordPress(slug, name, templateRoot = config.templateDir) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  const destRoot = path.join(config.workspaceDir, slug);
  const files = walkFiles(templateRoot);
  if (files.length === 0) throw new Error('قالب وردپرس یافت نشد');
  const tokens = renderTokens(slug, name);
  const written = [];
  for (const rel of files) {
    const source = safeJoin(templateRoot, rel);
    const dest = safeJoin(destRoot, rel);
    assertNoSymlink(templateRoot, source);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const text = fs.readFileSync(source, 'utf8');
    fs.writeFileSync(dest, applyTokens(text, tokens), { mode: 0o644 });
    written.push(rel);
  }
  return written;
}

// خواندن ایمن یک فایل داخل پروژه
export function readProjectFile(slug, relative, maxBytes = 400000) {
  const root = path.join(config.workspaceDir, slug);
  const full = safeJoin(root, relative);
  assertNoSymlink(root, full);
  const st = fs.statSync(full);
  if (!st.isFile()) throw new Error('مسیر یک فایل نیست');
  if (st.size > maxBytes) throw new Error('فایل بیش از حد بزرگ است');
  return fs.readFileSync(full, 'utf8');
}

// فایل‌های داخلی استودیو هرگز جزو سورس افزونه نیستند.
export const INTERNAL_FILES = ['project.json', 'chat.json', 'tests.json', 'studio.project.json', 'build-plan.json', 'jobs.json', 'activity.json'];

export function listProjectFiles(slug) {
  const root = path.join(config.workspaceDir, slug);
  return walkFiles(root).filter((f) => !INTERNAL_FILES.includes(f));
}

// یافتن اولین شورتکد ثبتشده در سورس فعلی (برای نوشتهٔ آزمایشی Playground)
export function findShortcode(slug) {
  const fallback = 'plugin_studio_hello';
  try {
    const files = listProjectFiles(slug).filter((f) => f.endsWith('.php'));
    for (const rel of files) {
      const src = readProjectFile(slug, rel);
      const m = src.match(/add_shortcode\s*\(\s*['"]([a-z][a-z0-9_-]*)['"]/i);
      if (m) return m[1];
    }
  } catch {}
  return fallback;
}
