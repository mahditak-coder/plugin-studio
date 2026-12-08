// تست یکپارچه واقعی: سرور را اجرا میکند، APIها را میزند و سپس آن را متوقف میکند.
import { spawn } from 'node:child_process';

const PORT = 3107;
const BASE = `http://127.0.0.1:${PORT}`;
const slug = `test-${Date.now().toString(36).slice(-6)}`;
let cookie = '', token = '';
let pass = 0, fail = 0;

function ok(name, cond, detail = '') {
  if (cond) { pass++; console.log(`[PASS] ${name}${detail ? ' — ' + detail : ''}`); }
  else { fail++; console.log(`[FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

async function call(path, method = 'GET', body) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET') { headers['X-CSRF-Token'] = token; headers['Content-Type'] = 'application/json'; }
  const r = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data, headers: r.headers };
}

async function waitReady(proc) {
  for (let i = 0; i < 60; i++) {
    if (proc.exitCode !== null) throw new Error(`سرور زود خارج شد: ${proc.exitCode}`);
    try { const r = await fetch(BASE + '/'); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('سرور در ۱۲ ثانیه آماده نشد');
}

async function main() {
  const proc = spawn(process.execPath, ['server.js'], { cwd: process.cwd(), env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; proc.stderr.on('data', (d) => { err += d; });
  try {
    await waitReady(proc);
    const page = await fetch(BASE + '/');
    cookie = (page.headers.get('set-cookie') || '').split(';')[0];
    const html = await page.text();
    token = html.match(/name="csrf-token" content="([^"]+)"/)?.[1] || '';
    ok('صفحه و CSRF', !!token && !!cookie);

    const brand = await call('/api/brand');
    ok('/api/brand', brand.status === 200 && brand.data.name === 'Plugin Studio', brand.data.name);
    const health = await call('/api/health');
    ok('/api/health', health.status === 200 && !!health.data.state && health.data.engine, `state=${health.data.state}`);

    const created = await call('/api/projects/create', 'POST', { slug, name: 'آزمون رابط', type: 'wordpress' });
    ok('ساخت پروژه', created.status === 200 && created.data.files.length === 5, `${created.data.files?.length} فایل`);
    const file = await call(`/api/projects/${slug}/file?path=${encodeURIComponent('plugin.php')}`);
    ok('خواندن فایل', file.status === 200 && file.data.content.includes('Plugin Name:'));
    const report = await call('/api/tests/run', 'POST', { slug });
    ok('تستها', report.status === 200 && report.data.checks.length === 5, JSON.stringify(report.data.summary));
    const zipBuild = await call('/api/preview/prepare', 'POST', { slug });
    ok('ساخت ZIP + SHA256', zipBuild.status === 200 && /^[a-f0-9]{64}$/.test(zipBuild.data.sha256 || ''), `${zipBuild.data.bytes} بایت`);
    const zipRes = await fetch(`${BASE}/api/zip/${slug}`, { headers: { Cookie: cookie } });
    const buf = Buffer.from(await zipRes.arrayBuffer());
    ok('دانلود ZIP', zipRes.ok && buf.length > 100 && buf.subarray(0, 2).toString() === 'PK', `${buf.length} بایت`);
    const gh = await call(`/api/github/prepare/${slug}`);
    ok('آمادگی GitHub', gh.status === 200 && Array.isArray(gh.data.files), `auth=${gh.data.auth?.ok}`);
    const renamed = await call(`/api/projects/${slug}`, 'PATCH', { name: 'تغییر نام شده' });
    ok('تغییر نام', renamed.status === 200 && renamed.data.project.name === 'تغییر نام شده');
    const del = await call(`/api/projects/${slug}`, 'DELETE', { confirm: true });
    ok('حذف پروژه', del.status === 200 && del.data.ok);
    const after = await call('/api/bootstrap');
    ok('حذف واقعی از فهرست', !after.data.projects.some((p) => p.slug === slug));
    ok('خطاهای سرور', !err.includes('TypeError'), err.slice(0, 200));
  } finally { proc.kill('SIGTERM'); }
  console.log(`\nنتیجه: ${pass} Pass / ${fail} Fail`);
  if (fail) process.exitCode = 1;
}

main().catch((e) => { console.error('[ERROR]', e.message); process.exitCode = 1; });
