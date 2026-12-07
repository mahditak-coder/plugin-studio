// آزمون دود واقعی: پروژه بساز، فایل بخوان، تست بزن، ZIP بگیر.
const BASE = process.env.STUDIO_URL || 'http://127.0.0.1:3000';
const slug = `smoke-${Date.now().toString(36).slice(-6)}`;
let token = '';
let cookie = '';

async function call(path, method = 'GET', body) {
  const headers = {};
  if (cookie) headers['Cookie'] = cookie;
  if (method !== 'GET') { headers['X-CSRF-Token'] = token; headers['Content-Type'] = 'application/json'; }
  const r = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  if (!r.ok) throw new Error(`${path}: ${JSON.stringify(data).slice(0, 400)}`);
  return data;
}

const ok = (s, msg) => console.log(`[OK]   ${s} — ${msg}`);
const bad = (s, msg) => console.log(`[FAIL] ${s} — ${msg}`);

async function main() {
  const res = await fetch(BASE + '/');
  cookie = (res.headers.get('set-cookie') || '').split(';')[0] || '';
  const html = await res.text();
  token = html.match(/name="csrf-token" content="([^"]+)"/)?.[1] || '';
  if (!token) throw new Error('CSRF token یافت نشد');
  ok('GET /', 'صفحه و توکن CSRF');

  const boot = await call('/api/bootstrap');
  ok('GET /api/bootstrap', `متصل=${boot.engine?.ok} نسخه=${boot.engine?.version || boot.engine?.error} مدل=${boot.model}`);

  const created = await call('/api/projects/create', 'POST', { slug, name: 'آزمون دود', type: 'wordpress' });
  ok('POST /api/projects/create', `${slug}: ${created.files.length} فایل`);

  const p = await call(`/api/projects/${slug}`);
  const hasHeader = p.files.includes('plugin.php') && p.files.includes('uninstall.php') && p.files.includes('readme.txt');
  hasHeader ? ok('Project structure', p.files.join(', ')) : bad('Project structure', p.files.join(', '));

  const file = await call(`/api/projects/${slug}/file?path=${encodeURIComponent('plugin.php')}`);
  file.content.includes('Plugin Name:') ? ok('GET file', 'Plugin Header خوانده شد') : bad('GET file', 'Plugin Header یافت نشد');

  const report = await call('/api/tests/run', 'POST', { slug });
  ok('POST /api/tests/run', JSON.stringify(report.summary));
  for (const c of report.checks) console.log(`       ${c.status.padEnd(7)} ${c.title}${c.detail ? ' :: ' + c.detail.split('\n')[0].slice(0, 120) : ''}`);

  const zr = await fetch(`${BASE}/api/zip/${slug}`);
  const buf = Buffer.from(await zr.arrayBuffer());
  zr.ok && buf.length > 100 ? ok('GET /api/zip', `${buf.length} بایت`) : bad('GET /api/zip', `status=${zr.status}`);

  console.log(`پروژهٔ آزمایشی: ${slug}`);
}

main().catch((e) => { bad('SMOKE', e.message); process.exitCode = 1; });
