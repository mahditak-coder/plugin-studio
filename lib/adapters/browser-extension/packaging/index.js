// بسته‌بندی چندمرورگری: برای هر مرورگر یک ZIP جدا و برای userscript یک فایل .user.js.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../../../config.js';
import { listProjectFiles, readProjectFile } from '../../../scaffold.js';
import { zipDirectory } from '../../../zipper.js';

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const VERSION = '1.0.0';

function copyProject(slug, destRoot, { skipManifests }) {
  for (const rel of listProjectFiles(slug)) {
    if (skipManifests && rel.startsWith('manifests/')) continue;
    if (rel.startsWith('dist/')) continue;
    const src = path.join(config.workspaceDir, slug, rel);
    const dst = path.join(destRoot, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

export async function packageBrowser({ slug, browsers = ['chrome'], subtype }) {
  if (subtype === 'userscript-basic') {
    const rel = listProjectFiles(slug).find((f) => f.endsWith('.user.js'));
    if (!rel) throw new Error('فایل .user.js یافت نشد');
    const content = readProjectFile(slug, rel);
    return [{
      browser: 'userscript', fileName: `${slug}.user.js`, contentType: 'text/javascript; charset=utf-8',
      content, sha256: sha256(content), bytes: Buffer.byteLength(content),
    }];
  }
  const artifacts = [];
  for (const browser of browsers) {
    const id = crypto.randomBytes(4).toString('hex');
    const stageParent = path.join(config.tmpDir, `stage-${slug}-${browser}-${id}`);
    const pluginDir = path.join(stageParent, slug);
    const outDir = path.join(config.tmpDir, `zip-${slug}-${browser}-${id}`);
    fs.mkdirSync(pluginDir, { recursive: true });
    fs.mkdirSync(outDir, { recursive: true });
    copyProject(slug, pluginDir, { skipManifests: true });
    const variant = path.join(config.workspaceDir, slug, 'manifests', `manifest.${browser}.json`);
    if (!fs.existsSync(variant)) throw new Error(`manifest مخصوص ${browser} یافت نشد`);
    fs.copyFileSync(variant, path.join(pluginDir, 'manifest.json'));
    const fileName = `${slug}-${browser}-${VERSION}.zip`;
    const outAbs = path.join(outDir, fileName);
    const r = await zipDirectory(stageParent, slug, outAbs);
    if (!r.ok) throw new Error(`zip ناموفق (${browser}): ${r.error || r.code}`);
    const buf = fs.readFileSync(outAbs);
    artifacts.push({
      browser, fileName, contentType: 'application/zip', zipPath: outAbs,
      base64: buf.toString('base64'), sha256: sha256(buf), bytes: buf.length,
    });
  }
  return artifacts;
}
