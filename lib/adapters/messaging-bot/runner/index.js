// Runner ربات: فقط فرمان‌های ثابت metadata، محیط حداقلی، timeout و توقف درخت پروسه.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config } from '../../../config.js';
import { getManifest } from '../../../core/project-manager.js';
import { start as startJob, registerCancel, cancel } from '../../../core/job-manager.js';
import { getSubtype } from '../subtypes.js';

export function getCommands(slug) {
  const m = getManifest(slug);
  const st = getSubtype(m?.subtype);
  return (st?.commands || []).map((c) => ({ id: c.id, label: c.label, argv: c.argv, timeoutMs: c.timeoutMs || 60000, longRunning: !!c.longRunning }));
}

function envFor(root) {
  const home = path.join(root, '.home'), tmp = path.join(root, '.tmp');
  fs.mkdirSync(home, { recursive: true }); fs.mkdirSync(tmp, { recursive: true });
  return { PATH: process.env.PATH || '/usr/bin:/bin', HOME: home, TMPDIR: tmp, LANG: 'C.UTF-8', NO_COLOR: '1' };
}

export async function run({ slug, commandId, onEvent = () => {} } = {}) {
  const m = getManifest(slug);
  const st = getSubtype(m?.subtype);
  const cmd = (st?.commands || []).find((c) => c.id === commandId);
  if (!cmd) return { ok: false, status: 'FAIL', message: 'فرمان ناشناخته است', details: [], artifacts: [], errors: ['commandId'] };
  const root = path.join(config.workspaceDir, slug);
  return startJob(slug, `run:${commandId}`, async ({ onEvent: ev, isCancelled }) => {
    return new Promise((resolve) => {
      ev({ kind: 'run-start', command: cmd.argv.join(' '), cwd: root, envKeys: ['PATH', 'HOME', 'TMPDIR'] });
      const child = spawn(cmd.argv[0], cmd.argv.slice(1), { cwd: root, env: envFor(root), shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
      let bytes = 0, timedOut = false;
      const push = (stream, text) => { if (bytes >= 200000) return; bytes += text.length; ev({ kind: 'run-output', stream, text: text.slice(0, 200000) }); };
      child.stdout.on('data', (d) => push('stdout', d.toString()));
      child.stderr.on('data', (d) => push('stderr', d.toString()));
      registerCancel(slug, () => { try { process.kill(-child.pid, 'SIGTERM'); } catch {} setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} }, 1500).unref?.(); });
      const timer = setTimeout(() => { timedOut = true; push('stderr', '\n[timeout]\n'); try { process.kill(-child.pid, 'SIGTERM'); } catch {} }, cmd.timeoutMs || 60000);
      child.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, status: 'FAIL', message: e.message, details: [], artifacts: [], errors: [e.message] }); });
      child.on('close', (code, signal) => {
        clearTimeout(timer);
        const ok = code === 0 && !timedOut && !isCancelled();
        resolve({ ok, status: ok ? 'PASS' : isCancelled() ? 'CANCELLED' : 'FAIL', message: `exit=${code} signal=${signal || '-'}${timedOut ? ' (timeout)' : ''}`, details: [], artifacts: [], errors: ok ? [] : [`exit ${code}`] });
      });
    });
  }, { onEvent });
}

export function stop(slug) { return cancel(slug); }
