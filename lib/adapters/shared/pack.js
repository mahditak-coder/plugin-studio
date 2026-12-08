// ابزارهای عمومی بسته‌بندی برای Adapterهای پلتفرم‌های developer (بدون منطق اختصاصی).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../../config.js';
import { listProjectFiles } from '../../scaffold.js';
import { zipDirectory } from '../../zipper.js';

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// یک ZIP استاندارد با پوشهٔ ریشه می‌سازد و فایل‌های داخلی استودیو را حذف می‌کند.
export async function packProject({ slug, fileName, rootName = slug, exclude = [], include = null }) {
  const id = crypto.randomBytes(4).toString('hex');
  const stageParent = path.join(config.tmpDir, `stage-${slug}-${id}`);
  const rootDir = path.join(stageParent, rootName);
  const outDir = path.join(config.tmpDir, `zip-${slug}-${id}`);
  fs.mkdirSync(rootDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  const copied = [];
  for (const rel of listProjectFiles(slug)) {
    if (rel.startsWith('dist/') || exclude.some((p) => rel.startsWith(p))) continue;
    if (include && !include.some((p) => rel === p || rel.startsWith(p))) continue;
    const src = path.join(config.workspaceDir, slug, rel);
    const dst = path.join(rootDir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    copied.push(rel);
  }
  const outAbs = path.join(outDir, fileName);
  const r = await zipDirectory(stageParent, rootName, outAbs);
  if (!r.ok) throw new Error(`zip ناموفق: ${r.error || r.code}`);
  const buf = fs.readFileSync(outAbs);
  return {
    fileName, zipPath: outAbs, base64: buf.toString('base64'),
    sha256: sha256(buf), bytes: buf.length, files: copied,
  };
}

export function textSources(slug, files) {
  const root = path.join(config.workspaceDir, slug);
  return files.filter((f) => /\.(js|cjs|mjs|ts|json|html|css|md|txt|jsonc)$/i.test(f)).map((rel) => {
    try { return { rel, src: fs.readFileSync(path.join(root, rel), 'utf8') }; } catch { return null; }
  }).filter(Boolean);
}

export function existsInProject(slug, rel) {
  return fs.existsSync(path.join(config.workspaceDir, slug, rel));
}
