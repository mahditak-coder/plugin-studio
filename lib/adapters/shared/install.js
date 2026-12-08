// نصب وابستگی پروژه به‌صورت عمومی، با spawn آرایه‌ای و timeout.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function installProjectDependencies({ root, timeoutMs = 240000 } = {}) {
  if (fs.existsSync(path.join(root, 'node_modules'))) {
    return { ok: true, status: 'PASS', skipped: true, detail: 'node_modules از قبل موجود است' };
  }
  if (process.env.PS_SKIP_PROJECT_INSTALL === '1') {
    return { ok: false, status: 'BLOCKED', skipped: true, detail: 'نصب وابستگی پروژه با PS_SKIP_PROJECT_INSTALL غیرفعال شده است' };
  }
  const r = spawnSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: root, shell: false, encoding: 'utf8', timeout: timeoutMs, env: process.env });
  const detail = `${r.stdout || ''}${r.stderr || ''}`.slice(-1800);
  if (r.error) return { ok: false, status: 'BLOCKED', detail: `خطای npm: ${r.error.message}` };
  return { ok: r.status === 0, status: r.status === 0 ? 'PASS' : 'BLOCKED', detail: detail || `exit ${r.status}` };
}
