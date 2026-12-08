// تست Figma: اعتبارسنجی + node --check + build در صورت وجود esbuild.
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { config } from '../../../config.js';
import { validateFigma } from '../validators/index.js';

export async function runFigmaTests({ slug, subtype }) {
  const checks = validateFigma(slug, subtype);
  const code = path.join(config.workspaceDir, slug, 'code.js');
  if (!fs.existsSync(code)) {
    checks.push({ id: 'js-syntax', title: 'node --check روی code.js', status: 'BLOCKED', detail: 'code.js ساخته نشده است (Widget نیازمند build).', file: 'code.js', line: null });
  } else {
    const chk = spawnSync('node', ['--check', code], { shell: false, encoding: 'utf8' });
    checks.push({ id: 'js-syntax', title: 'node --check روی code.js', status: chk.status === 0 ? 'PASS' : 'FAIL', detail: (chk.stderr || '').slice(0, 1500) || 'بدون خطا', file: 'code.js', line: null });
  }
  const esb = spawnSync('esbuild', ['--version'], { shell: false, encoding: 'utf8' });
  checks.push({ id: 'build', title: 'build با esbuild', status: esb.error || esb.status !== 0 ? 'BLOCKED' : 'NOT_RUN', detail: esb.error || esb.status !== 0 ? 'esbuild نصب نیست. اجرا: npm install سپس npm run build.' : 'esbuild موجود است.', file: '', line: null });
  return { checks };
}
