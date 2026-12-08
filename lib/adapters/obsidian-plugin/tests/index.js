// تست Obsidian: ساختاری/امنیتی + node --check + build در صورت وجود esbuild.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from '../../../config.js';
import { validateObsidian } from '../validators/index.js';

export async function runObsidianTests({ slug, subtype }) {
  const checks = validateObsidian(slug, subtype);
  const main = path.join(config.workspaceDir, slug, 'main.js');
  const chk = spawnSync('node', ['--check', main], { shell: false, encoding: 'utf8' });
  checks.push({ id: 'js-syntax', title: 'node --check روی main.js', status: chk.status === 0 ? 'PASS' : 'FAIL', detail: (chk.stderr || '').slice(0, 1500) || 'بدون خطا', file: 'main.js', line: null });
  const esb = spawnSync('esbuild', ['--version'], { shell: false, encoding: 'utf8' });
  checks.push({ id: 'build', title: 'build با esbuild', status: esb.error || esb.status !== 0 ? 'BLOCKED' : 'NOT_RUN', detail: esb.error || esb.status !== 0 ? 'esbuild نصب نیست. اجرا: npm install سپس npm run build.' : 'esbuild موجود است.', file: '', line: null });
  return { checks };
}
