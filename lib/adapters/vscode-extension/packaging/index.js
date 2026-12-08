// بسته‌بندی VS Code: ZIP داخلی همیشه؛ VSIX رسمی فقط اگر vsce موجود باشد.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from '../../../config.js';
import { packProject, sha256 } from '../../shared/pack.js';
import fs from 'node:fs';

export async function packageVscode({ slug, subtype }) {
  const zipArtifact = await packProject({ slug, fileName: `${slug}-vscode-1.0.0.zip`, rootName: slug, exclude: ['out/'] });
  const artifacts = [zipArtifact];

  const vsce = spawnSync('vsce', ['--version'], { shell: false, encoding: 'utf8' });
  if (!vsce.error && vsce.status === 0) {
    const outDir = path.join(config.tmpDir, `vsix-${slug}-${Date.now().toString(36)}`);
    fs.mkdirSync(outDir, { recursive: true });
    const outAbs = path.join(outDir, `${slug}-1.0.0.vsix`);
    const r = spawnSync('vsce', ['package', '--no-dependencies', '-o', outAbs], {
      cwd: path.join(config.workspaceDir, slug), shell: false, encoding: 'utf8', timeout: 180000,
    });
    if (r.status === 0 && fs.existsSync(outAbs)) {
      const buf = fs.readFileSync(outAbs);
      artifacts.push({ fileName: path.basename(outAbs), contentType: 'application/octet-stream', zipPath: outAbs, base64: buf.toString('base64'), sha256: sha256(buf), bytes: buf.length, official: true });
    } else {
      zipArtifact.vsceError = (r.stdout || r.stderr || '').slice(-1500);
    }
  }
  return { artifacts, vsceAvailable: !vsce.error && vsce.status === 0 };
}
