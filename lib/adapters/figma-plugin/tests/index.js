// تست Figma: اعتبارسنجی + node --check + build در صورت وجود esbuild.
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { config } from '../../../config.js';
import { validateFigma } from '../validators/index.js';

export async function runFigmaTests({ slug, subtype }) {
  const root = path.join(config.workspaceDir, slug);
  const code = path.join(root, 'code.js');
  const esb = spawnSync('esbuild', ['--version'], { shell: false, encoding: 'utf8' });
  const esbOk = !esb.error && esb.status === 0;
  let buildDetail = esbOk ? 'esbuild موجود است.' : 'esbuild نصب نیست. اجرا: npm install سپس npm run build.';
  let buildStatus = esbOk ? 'NOT_RUN' : 'BLOCKED';
  if (esbOk && subtype === 'figma-widget-basic' && !fs.existsSync(code)) {
    const r = spawnSync('node', ['build.mjs'], { cwd: root, shell: false, encoding: 'utf8', timeout: 120000 });
    buildStatus = r.status === 0 ? 'PASS' : 'FAIL';
    buildDetail = (r.stdout || r.stderr || '').slice(-1200) || 'build اجرا شد';
  }
  const checks = validateFigma(slug, subtype);
  if (!fs.existsSync(code)) {
    checks.push({ id: 'js-syntax', title: 'node --check روی code.js', status: 'BLOCKED', detail: 'code.js ساخته نشده است (Widget نیازمند build).', file: 'code.js', line: null });
  } else {
    const chk = spawnSync('node', ['--check', code], { shell: false, encoding: 'utf8' });
    checks.push({ id: 'js-syntax', title: 'node --check روی code.js', status: chk.status === 0 ? 'PASS' : 'FAIL', detail: (chk.stderr || '').slice(0, 1500) || 'بدون خطا', file: 'code.js', line: null });
  }
  checks.push({ id: 'build', title: 'build با esbuild', status: buildStatus, detail: buildDetail, file: '', line: null });
  return { checks };
}
