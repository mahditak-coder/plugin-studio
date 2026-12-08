// GitHub اختیاری: بررسی احراز هویت، نمایش فهرست فایلها، سپس ارسال فقط پس از تأیید.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config } from './config.js';
import { listProjectFiles } from './scaffold.js';

function run(args, cwd, timeoutMs = 120000) {
  return new Promise((resolve) => {
    const child = spawn(args[0], args.slice(1), { cwd, shell: false, env: process.env });
    let out = '', err = '';
    const t = setTimeout(() => child.kill('SIGTERM'), timeoutMs);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(t); resolve({ ok: false, error: e.message }); });
    child.on('close', (code) => {
      clearTimeout(t);
      resolve({ ok: code === 0, code, out: out.trim(), err: err.trim(), error: code === 0 ? null : (err.trim() || out.trim() || `کد ${code}`) });
    });
  });
}

export async function authStatus() {
  const r = await run(['gh', 'auth', 'status'], config.ROOT, 20000);
  const text = (r.out + '\n' + r.err).trim();
  const m = text.match(/as\s+([^\s(]+)/i);
  return { ok: r.ok, account: m ? m[1] : null, detail: text.slice(0, 4000) };
}

export async function prepare(slug, name) {
  const auth = await authStatus();
  const files = listProjectFiles(slug).filter((f) => !['project.json', 'chat.json', 'tests.json'].includes(f));
  const projectDir = path.join(config.workspaceDir, slug);
  const cmd = ['gh', 'repo', 'create', slug, '--private', '--source=.', '--push'];
  return {
    auth,
    slug,
    name,
    visibility: 'private',
    files,
    command: cmd.join(' '),
    cwd: projectDir,
    blockedReason: auth.ok ? null : 'gh احراز هویت نشده است. ابتدا `gh auth login` اجرا کنید.',
  };
}

export async function push(slug, name) {
  const pre = await prepare(slug, name);
  if (!pre.auth.ok) return { ok: false, error: pre.blockedReason, ...pre };
  const dir = pre.cwd;
  // فهرست سیاه داخل پوشهٔ پروژه تا chat/test/.env هرگز ارسال نشود
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n.env\nchat.json\ntests.json\nproject.json\n*.log\n', { mode: 0o644 });

  const isRepo = await run(['git', 'rev-parse', '--is-inside-work-tree'], dir, 10000);
  if (!isRepo.ok) {
    const init = await run(['git', 'init', '-b', 'main'], dir, 20000);
    if (!init.ok) return { ok: false, error: `git init ناموفق: ${init.error}` };
  }
  const add = await run(['git', 'add', '-A'], dir, 30000);
  if (!add.ok) return { ok: false, error: `git add ناموفق: ${add.error}` };
  const hasCommit = await run(['git', 'rev-parse', '--verify', 'HEAD'], dir, 10000);
  if (!hasCommit.ok) {
    const commit = await run(['git', '-c', 'user.name=Plugin Studio', '-c', 'user.email=studio@local', 'commit', '-m', 'Initial plugin by Plugin Studio'], dir, 60000);
    if (!commit.ok) return { ok: false, error: `commit ناموفق: ${commit.error}` };
  }
  // فرمان دقیق درخواستی کاربر، بدون force push
  const r = await run(['gh', 'repo', 'create', slug, '--private', '--source=.', '--push'], dir, 180000);
  return {
    ok: r.ok,
    error: r.ok ? null : r.error,
    output: (r.out + '\n' + r.err).trim().slice(0, 6000),
    command: pre.command,
  };
}
