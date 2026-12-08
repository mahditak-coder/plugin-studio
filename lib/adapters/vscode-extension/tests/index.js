// تست‌های VS Code: ساختاری/امنیتی + node --check + tsc/vsce در صورت وجود.
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { config } from '../../../config.js';
import { listProjectFiles } from '../../../scaffold.js';
import { validatePackage } from '../validators/index.js';
import { installProjectDependencies } from '../../shared/install.js';

export async function runVscodeTests({ slug, subtype }) {
  const root = path.join(config.workspaceDir, slug);
  const checks = validatePackage(slug, subtype);

  const jsFiles = listProjectFiles(slug).filter((f) => f.endsWith('.js'));
  const bad = jsFiles.filter((rel) => spawnSync('node', ['--check', path.join(root, rel)], { shell: false, encoding: 'utf8' }).status !== 0);
  checks.push({ id: 'js-syntax', title: 'node --check روی JavaScriptها', status: bad.length ? 'FAIL' : 'PASS', detail: bad.join('\n') || `${jsFiles.length} فایل بدون خطا`, file: '', line: null });

  const tsc = spawnSync('tsc', ['--version'], { shell: false, encoding: 'utf8' });
  if (tsc.error || tsc.status !== 0) {
    checks.push({ id: 'tsc', title: 'بررسی TypeScript با tsc --noEmit', status: 'BLOCKED', detail: 'tsc نصب نیست. اجرا: npm install -D typescript سپس `npx tsc --noEmit -p .`.', file: '', line: null });
  } else {
    const dep = installProjectDependencies({ root });
    checks.push({ id: 'project-deps', title: 'وابستگی‌های پروژه', status: dep.status, detail: dep.detail.slice(0, 1500), file: '', line: null });
    if (!dep.ok) {
      checks.push({ id: 'tsc', title: 'بررسی TypeScript با tsc --noEmit', status: 'BLOCKED', detail: 'tsc موجود است اما وابستگی‌ها نصب نشدند: ' + dep.detail.slice(0, 600), file: '', line: null });
    } else {
    const r = spawnSync('tsc', ['--noEmit', '-p', '.'], { cwd: root, shell: false, encoding: 'utf8', timeout: 120000 });
    checks.push({ id: 'tsc', title: 'بررسی TypeScript با tsc --noEmit', status: r.status === 0 ? 'PASS' : 'FAIL', detail: (r.stdout || r.stderr || '').slice(0, 2000) || 'بدون خطا', file: '', line: null });
    }
  }

  const vsce = spawnSync('vsce', ['--version'], { shell: false, encoding: 'utf8' });
  checks.push({
    id: 'vsce', title: 'ساخت رسمی VSIX با vsce',
    status: vsce.error || vsce.status !== 0 ? 'BLOCKED' : 'NOT_RUN',
    detail: vsce.error || vsce.status !== 0 ? 'vsce نصب نیست. اجرا: npm install -g @vscode/vsce. بستهٔ ZIP داخلی هم‌اکنون ساخته می‌شود.' : 'vsce موجود است؛ در مرحلهٔ package بررسی می‌شود.',
    file: '', line: null,
  });
  return { checks };
}
