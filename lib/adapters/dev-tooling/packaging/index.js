// بسته‌بندی: ZIP سورس همیشه؛ برای کتابخانهٔ npm خروجی واقعی .tgz با npm pack.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from '../../../config.js';
import { packProject, sha256 } from '../../shared/pack.js';

export async function packageDevTooling({ slug, subtype }) {
  const version = '1.0.0';
  const artifacts = [await packProject({ slug, fileName: `${slug}-dev-${version}.zip`, rootName: slug })];
  if (subtype === 'npm-library') {
    const outDir = path.join(config.tmpDir, `npm-${slug}-${Date.now().toString(36)}`);
    fs.mkdirSync(outDir, { recursive: true });
    const r = spawnSync('npm', ['pack', '--pack-destination', outDir], { cwd: path.join(config.workspaceDir, slug), shell: false, encoding: 'utf8', timeout: 120000 });
    if (r.status === 0) {
      const file = fs.readdirSync(outDir).find((f) => f.endsWith('.tgz'));
      if (file) {
        const buf = fs.readFileSync(path.join(outDir, file));
        artifacts.push({ fileName: file, contentType: 'application/gzip', base64: buf.toString('base64'), sha256: sha256(buf), bytes: buf.length });
      }
    } else {
      artifacts[0].npmPackError = (r.stderr || r.stdout || '').slice(-800);
    }
  }
  return artifacts;
}
