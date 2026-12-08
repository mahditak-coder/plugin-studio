// Runner محلی و کنترل‌شده: فقط فرمان‌های ثابت metadata، محیط از صفر، timeout و kill درخت پروسه.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config } from '../../../config.js';
import { getManifest } from '../../../core/project-manager.js';
import { start as startJob } from '../../../core/job-manager.js';
import { registerCancel } from '../../../core/job-manager.js';
import { getSubtype } from '../subtypes.js';

const OUTPUT_CAP = 200_000;

export function getCommands(slug) {
  const m = getManifest(slug);
  const st = getSubtype(m?.subtype);
  return (st?.commands || []).map((c) => ({
    id: c.id, label: c.label, argv: c.argv, requires: c.requires || null,
    timeoutMs: c.timeoutMs || 60000, actions: !!c.actions, envKeys: Object.keys(c.env || {}),
  }));
}

function baseEnv(root) {
  const home = path.join(root, '.home');
  const tmp = path.join(root, '.tmp');
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(tmp, { recursive: true });
  return { PATH: process.env.PATH || '/usr/bin:/bin', HOME: home, TMPDIR: tmp, LANG: 'C.UTF-8', NO_COLOR: '1' };
}

function prepareActions(root, cmd) {
  const base = path.join(root, '.runner', Date.now().toString(36));
  const workspace = path.join(base, 'workspace');
  fs.mkdirSync(workspace, { recursive: true });
  fs.writeFileSync(path.join(workspace, 'changes.diff'), [
    '--- a/app.js', '+++ b/app.js', '@@ -1,3 +1,9 @@',
    '+const a = 1;', '+const b = 2;', '+const c = 3;', '+const d = 4;',
    '+const e = 5;', '+const f = 6;', '+const g = 7;', '+const h = 8;',
    '-const old = 0;', '+const i = 9;', '+const j = 10;', '+const k = 11;',
  ].join('\n'));
  const out = path.join(base, 'github_output');
  const envFile = path.join(base, 'github_env');
  const summary = path.join(base, 'step_summary');
  for (const f of [out, envFile, summary]) fs.writeFileSync(f, '');
  const env = {
    ...baseEnv(root), GITHUB_WORKSPACE: workspace, GITHUB_OUTPUT: out, GITHUB_ENV: envFile,
    GITHUB_STEP_SUMMARY: summary, GITHUB_ACTIONS: 'true', CI: 'true',
    ...Object.fromEntries(Object.entries(cmd.env || {}).map(([k, v]) => [k, String(v)])),
  };
  return { env, out, envFile, summary };
}

function readArtifacts(paths) {
  const art = [];
  if (!paths) return art;
  for (const [name, file] of [['outputs', paths.out], ['env', paths.envFile], ['summary', paths.summary]]) {
    if (file && fs.existsSync(file)) art.push({ name, value: fs.readFileSync(file, 'utf8').slice(0, 4000) });
  }
  return art;
}

export async function run({ slug, commandId, onEvent = () => {} } = {}) {
  const m = getManifest(slug);
  const st = getSubtype(m?.subtype);
  const cmd = (st?.commands || []).find((c) => c.id === commandId);
  if (!cmd) return { ok: false, status: 'FAIL', message: 'فرمان ناشناخته است', details: [], artifacts: [], errors: ['commandId'] };
  const root = path.join(config.workspaceDir, slug);
  if (cmd.requires && !fs.existsSync(path.join(root, 'node_modules', cmd.requires))) {
    return { ok: false, status: 'BLOCKED', message: `${cmd.requires} در پروژه نصب نیست؛ npm install لازم است`, details: [], artifacts: [], errors: [cmd.requires] };
  }
  if (cmd.actions) {
    const entry = cmd.argv[1];
    if (entry && !fs.existsSync(path.join(root, entry))) {
      return { ok: false, status: 'BLOCKED', message: `فایل اجرایی ${entry} ساخته نشده است`, details: [], artifacts: [], errors: ['build لازم است'] };
    }
  }
  const actionPaths = cmd.actions ? prepareActions(root, cmd) : null;
  const env = actionPaths ? actionPaths.env : baseEnv(root);

  return startJob(slug, `run:${commandId}`, async ({ onEvent: ev, isCancelled }) => {
    return new Promise((resolve) => {
      ev({ kind: 'run-start', command: cmd.argv.join(' '), cwd: root, envKeys: Object.keys(cmd.env || {}) });
      let child;
      try {
        child = spawn(cmd.argv[0], cmd.argv.slice(1), { cwd: root, env, shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
      } catch (e) {
        resolve({ ok: false, status: 'FAIL', message: e.message, details: [], artifacts: [], errors: [e.message] });
        return;
      }
      let bytes = 0, timedOut = false;
      const push = (stream, text) => {
        if (bytes >= OUTPUT_CAP) return;
        bytes += text.length;
        ev({ kind: 'run-output', stream, text: text.slice(0, OUTPUT_CAP) });
      };
      child.stdout.on('data', (d) => push('stdout', d.toString()));
      child.stderr.on('data', (d) => push('stderr', d.toString()));
      registerCancel(slug, () => {
        try { process.kill(-child.pid, 'SIGTERM'); } catch {}
        setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} }, 1500).unref?.();
      });
      const timer = setTimeout(() => {
        timedOut = true;
        push('stderr', '\n[timeout] پروسه متوقف شد\n');
        try { process.kill(-child.pid, 'SIGTERM'); } catch {}
        setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} }, 1500).unref?.();
      }, cmd.timeoutMs || 60000);
      child.on('error', (e) => {
        clearTimeout(timer);
        resolve({ ok: false, status: 'FAIL', message: e.message, details: [], artifacts: [], errors: [e.message] });
      });
      child.on('close', (code, signal) => {
        clearTimeout(timer);
        const details = readArtifacts(actionPaths);
        const ok = code === 0 && !timedOut && !isCancelled();
        resolve({
          ok, status: ok ? 'PASS' : (timedOut ? 'FAIL' : isCancelled() ? 'CANCELLED' : 'FAIL'),
          message: `exit=${code} signal=${signal || '-'}${timedOut ? ' (timeout)' : ''}`,
          details,
          artifacts: details.map((d) => `${d.name}:\n${d.value}`),
          errors: ok ? [] : [`exit ${code}`],
        });
      });
    });
  }, { onEvent });
}

export function stop(slug) {
  // توقف از طریق job-manager و cancelFn ثبت‌شده انجام می‌شود.
  return import('../../../core/job-manager.js').then((j) => j.cancel(slug));
}
