// تست واقعی فاز ۱ و ۲: تمام endpointها، معماری Adapter، مهاجرت و پایداری بعد ازrestart.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 3107;
const BASE = `http://127.0.0.1:${PORT}`;
const slug = `test-${Date.now().toString(36).slice(-6)}`;
const legacySlug = `legacy-${Date.now().toString(36).slice(-6)}`;
let cookie = '', token = '', pass = 0, fail = 0;

function ok(name, cond, detail = '') {
  if (cond) { pass++; console.log(`[PASS] ${name}${detail ? ' — ' + detail : ''}`); }
  else { fail++; console.log(`[FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}
async function call(p, method = 'GET', body) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET') { headers['X-CSRF-Token'] = token; headers['Content-Type'] = 'application/json'; }
  const r = await fetch(BASE + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data, headers: r.headers };
}
async function startServer() {
  const proc = spawn(process.execPath, ['server.js'], { cwd: process.cwd(), env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; proc.stderr.on('data', (d) => { err += d; });
  for (let i = 0; i < 60; i++) {
    if (proc.exitCode !== null) throw new Error(`سرور زود خارج شد: ${err.slice(0, 300)}`);
    try { const r = await fetch(BASE + '/'); if (r.ok) { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; token = (await r.text()).match(/name="csrf-token" content="([^"]+)"/)?.[1] || ''; return { proc, err: () => err }; } } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('سرور در ۱۲ ثانیه آماده نشد');
}

async function main() {
  const sm = await import('../lib/core/state-machine.js');
  const jobm = await import('../lib/core/job-manager.js');
  const echo = await import('../lib/adapters/echo/adapter.js');
  const contract = await import('../lib/adapters/base-adapter.js');
  const testsLib = await import('../lib/tests.js');
  const WPAdapter = (await import('../lib/adapters/wordpress/adapter.js')).default;
  const wpAdapter = new WPAdapter();
  ok('ماشین وضعیت انتقال نامعتبر را رد میکند', sm.canTransition('DRAFT', 'PUBLISHED') === false && sm.assertTransition && true);
  ok('نمونه Adapter قرارداد را کامل پیاده میکند', contract.checkContract(new echo.EchoAdapter()).ok);
  ok('Adapter آزمایشی در رجیستری فعال نیست', !(await import('../lib/core/type-registry.js')).listTypes().some((t) => t.adapter === 'echo'));

  let { proc, err: errOf } = await startServer();
  try {
    const brand = await call('/api/brand');
    ok('/api/brand', brand.status === 200 && brand.data.name === 'Plugin Studio');
    const health = await call('/api/health');
    ok('/api/health', health.status === 200 && !!health.data.state, `state=${health.data.state}`);

    const created = await call('/api/projects/create', 'POST', { slug, name: 'آزمون معماری', type: 'wordpress' });
    ok('ساخت پروژهٔ وردپرس (Endpoint قدیمی)', created.status === 200 && created.data.files.length === 5);
    const file = await call(`/api/projects/${slug}/file?path=${encodeURIComponent('plugin.php')}`);
    ok('خواندن فایل', file.status === 200 && file.data.content.includes('Plugin Name:'));
    const report = await call('/api/tests/run', 'POST', { slug });
    ok('تستهای قدیمی', report.status === 200 && report.data.checks.length === 5, JSON.stringify(report.data.summary));
    const zipBuild = await call('/api/preview/prepare', 'POST', { slug });
    ok('ZIP + SHA256 قدیمی', zipBuild.status === 200 && /^[a-f0-9]{64}$/.test(zipBuild.data.sha256 || ''));
    const zipRes = await fetch(`${BASE}/api/zip/${slug}`, { headers: { Cookie: cookie } });
    const buf = Buffer.from(await zipRes.arrayBuffer());
    ok('دانلود ZIP', zipRes.ok && buf.subarray(0, 2).toString() === 'PK', `${buf.length} بایت`);
    const gh = await call(`/api/github/prepare/${slug}`);
    ok('GitHub قدیمی', gh.status === 200 && Array.isArray(gh.data.files));

    // ── فاز ۲ ──
    const types = await call('/api/project-types');
    ok('رجیستری انواع بارگذاری میشود', types.status === 200 && types.data.types.some((t) => t.id === 'wordpress-basic' && t.enabled));
    ok('نوع‌های بدون Adapter فعال نیستند', types.data.types.filter((t) => t.enabled).every((t) => !!t.adapter) && types.data.types.filter((t) => !t.enabled).every((t) => !t.subtypes?.some((s) => s.enabled)));
    const one = await call('/api/project-types/wordpress-basic');
    ok('جزئیات نوع', one.status === 200 && one.data.adapter === 'wordpress');
    const sugg = await call('/api/project-types/suggest?idea=' + encodeURIComponent('یک شورتکد وردپرس بساز'));
    ok('پیشنهاد خودکار نوع', sugg.status === 200 && sugg.data.typeId === 'wordpress-basic');
    const caps = await call('/api/capabilities?type=wordpress-basic');
    ok('رجیستری قابلیتها', caps.status === 200 && caps.data.capabilities.length > 0);
    const ads = await call('/api/adapters');
    ok('Adapter وردپرس پیدا شد', ads.status === 200 && ads.data.adapters.some((a) => a.id === 'wordpress'));

    const man = await call(`/api/projects/${slug}/manifest`);
    ok('manifest معتبر', man.status === 200 && man.data.schemaVersion === 1 && ['wordpress', 'wordpress-basic'].includes(man.data.target));
    const plan = await call(`/api/projects/${slug}/plan`, 'POST', { idea: 'شورتکد سلام', typeId: 'wordpress-basic', subtype: 'wordpress-basic', capabilities: ['shortcode', 'settings-api'], language: 'fa' });
    ok('Build Plan ساخته و ذخیره شد', plan.status === 200 && plan.data.ok && plan.data.artifacts?.[0]?.target === 'wordpress-basic');
    const withPlan = await call(`/api/projects/${slug}`);
    ok('Build Plan در پروژه باقی ماند', withPlan.data.plan?.id === plan.data.artifacts[0].id);

    const patch = await call(`/api/projects/${slug}/manifest`, 'PATCH', { capabilities: ['shortcode', 'invalid-cap'] });
    ok('قابلیت نامجاز رد میشود', patch.status === 400);
    const traversal = await call(`/api/projects/${slug}/file?path=${encodeURIComponent('../etc/passwd')}`);
    ok('path traversal رد میشود', traversal.status >= 400);

    // همزمانی: Job دوم روی همان پروژه رد میشود
    let release;
    const hold = new Promise((r) => { release = r; });
    const first = jobm.start(slug, 'test-concurrency', async () => { await hold; return contract.result({ ok: true, status: 'PASS' }); });
    await new Promise((r) => setTimeout(r, 50));
    const second = await jobm.start(slug, 'test-concurrency', async () => contract.result({ ok: true, status: 'PASS' }));
    ok('عملیات همزمان روی یک پروژه رد میشود', second.ok === false && second.status === 'BLOCKED');
    release(); await first;

    // مهاجرت پروژهٔ قدیمی بدون حذف اطلاعات
    const legacyDir = path.join(process.cwd(), 'workspace', 'projects', legacySlug);
    fs.mkdirSync(legacyDir, { recursive: true });
    fs.writeFileSync(path.join(legacyDir, 'project.json'), JSON.stringify({ name: 'قدیمی', type: 'wordpress', sessionId: 'ses_old_123', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }));
    await call('/api/bootstrap');
    const legacyMan = await call(`/api/projects/${legacySlug}/manifest`);
    ok('پروژهٔ قدیمی مهاجرت شد', legacyMan.status === 200 && legacyMan.data.migratedFrom === 'project.json' && legacyMan.data.generation.sessionId === 'ses_old_123');
    ok('فایل قدیمی حذف نشد', fs.existsSync(path.join(legacyDir, 'project.json')));

    for (const op of ['validate', 'test', 'preview', 'package']) {
      const r = await call(`/api/projects/${slug}/${op}`, 'POST', {});
      ok(`Core endpoint ${op}`, r.status === 200 && ['PASS', 'FAIL', 'BLOCKED', 'NOT_RUN'].includes(r.data?.status), `status=${r.data?.status}`);
    }
    const cancel = await call(`/api/projects/${slug}/cancel`, 'POST', {});
    ok('Core cancel endpoint', cancel.status === 200 && typeof cancel.data.ok === 'boolean');

    // ── فاز ۳: خانوادهٔ WordPress و WooCommerce ──
    const family = await call('/api/project-types');
    const wpType = family.data.types.find((t) => t.id === 'wordpress-basic');
    const wooType = family.data.types.find((t) => t.id === 'woocommerce-extension');
    ok('خانوادهٔ WordPress شش subtype دارد', wpType?.subtypes?.length === 6 && wpType.subtypes.every((s) => s.enabled));
    ok('WooCommerce فعال و به Adapter وردپرس وصل است', wooType?.enabled === true && wooType.adapter === 'wordpress' && wooType.subtypes.length === 6);
    ok('تمام subtypeها نام و توضیح دارند', [...wpType.subtypes, ...wooType.subtypes].every((s) => s.name && s.description));

    const cases = [
      ['یک افزونه بساز که با شورتکد [hello_store] متن سلام فروشگاه را نشان بدهد.', 'wordpress-basic'],
      ['یک افزونه ووکامرس بساز که برای سفارش‌های بالای ۵ میلیون تومان تخفیف خودکار بدهد.', 'woocommerce-discount'],
      ['یک افزونه بساز که در صفحه تنظیمات وردپرس کلید API هوش مصنوعی بگیرد و برای نوشته‌ها خلاصه تولید کند.', 'wordpress-ai-plugin'],
      ['یک ابزار مدیریت سفارش بساز که سفارش‌های امروز ووکامرس را در پیشخوان نشان بدهد.', 'woocommerce-order-tool'],
      ['یک بلاک گوتنبرگ ساده بساز که یک کارت معرفی محصول نمایش بدهد.', 'gutenberg-block-basic'],
    ];
    for (const [idea, expected] of cases) {
      const s = await call('/api/project-types/suggest?idea=' + encodeURIComponent(idea));
      ok(`پیشنهاد subtype برای «${idea.slice(0, 24)}…»`, s.data.subtypeId === expected, `${s.data.subtypeId} (انتظار: ${expected})`);
    }

    const families = [['wordpress-basic', wpType], ['woocommerce-extension', wooType]];
    for (const [typeId, type] of families) {
      for (const st of type.subtypes) {
        const sslug = `fam-${st.id}`.slice(0, 50).replace(/-$/, 'x');
        const c = await call('/api/projects/create', 'POST', { slug: sslug, name: `آزمون ${st.name}`, target: typeId, subtype: st.id });
        const files = c.data.files || [];
        const hasCore = files.includes('plugin.php') && files.includes('uninstall.php') && files.includes('readme.txt') && files.some((f) => f.startsWith('includes/') || f === 'block.json');
        ok(`scaffold ${st.id}`, c.status === 200 && hasCore, `${files.length} فایل`);
        const checks = wpAdapter.extraChecks(sslug, st.id);
        const rep = await testsLib.runTests(sslug, { name: `آزمون ${st.name}`, extraChecks: checks });
        ok(`php -l و تست‌های ${st.id}`, rep.summary.FAIL === 0 && rep.summary.PASS > 0, JSON.stringify(rep.summary));
        if (st.id === 'wordpress-ai-plugin') {
          const dir = path.join(process.cwd(), 'workspace', 'projects', sslug, 'includes');
          const src = ['ai-client.php', 'settings.php', 'ajax.php'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
          ok('AI: بدون کلید hardcode و با wp_remote_post', !/sk-[A-Za-z0-9]{16,}/.test(src) && src.includes('wp_remote_post') && src.includes('get_option') && src.includes('check_ajax_referer'));
        }
        if (st.id === 'gutenberg-block-basic') {
          const block = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'workspace', 'projects', sslug, 'block.json'), 'utf8'));
          ok('Gutenberg: block.json معتبر', block.name.startsWith(`${sslug}/`) && block.apiVersion === 3);
        }
        if (st.id.startsWith('woocommerce')) {
          const main = fs.readFileSync(path.join(process.cwd(), 'workspace', 'projects', sslug, 'plugin.php'), 'utf8');
          ok(`WooCommerce guard در ${st.id}`, /class_exists\s*\(\s*'WooCommerce'\s*\)/.test(main));
        }
        await call(`/api/projects/${sslug}`, 'DELETE', { confirm: true });
      }
    }
    // ZIP و SHA برای یک subtype ووکامرس
    await call('/api/projects/create', 'POST', { slug: 'fam-zip-check', name: 'آزمون ZIP', target: 'woocommerce-extension', subtype: 'woocommerce-discount' });
    const wooZip = await call('/api/preview/prepare', 'POST', { slug: 'fam-zip-check' });
    ok('ZIP + SHA256 برای ووکامرس', wooZip.status === 200 && /^[a-f0-9]{64}$/.test(wooZip.data.sha256 || ''));
    await call('/api/projects/fam-zip-check', 'DELETE', { confirm: true });

    const gen = await call(`/api/projects/${slug}/generate`, 'POST', { approve: true });
    ok('Generate via Core + Job', gen.data && gen.data.jobId && ['PASS', 'FAIL', 'BLOCKED'].includes(gen.data.status), `status=${gen.data?.status}`);
    const jobList = await call(`/api/projects/${slug}/jobs`);
    ok('Jobها ذخیره شدند', jobList.status === 200 && jobList.data.jobs.length >= 1, `${jobList.data.jobs.length} job`);

    // پایداری بعد ازrestart
    const before = await call(`/api/projects/${slug}/manifest`);
    proc.kill('SIGTERM'); await new Promise((r) => setTimeout(r, 700));
    ({ proc, err: errOf } = await startServer());
    const after = await call(`/api/projects/${slug}/manifest`);
    const jobsAfter = await call(`/api/projects/${slug}/jobs`);
    ok('وضعیت بعد ازrefresh باقی ماند', after.data.status === before.data.status, after.data.status);
    ok('Job بعد ازrefresh باقی ماند', jobsAfter.data.jobs.length >= 1);

    const renamed = await call(`/api/projects/${slug}`, 'PATCH', { name: 'تغییر نام شده' });
    ok('تغییر نام قدیمی', renamed.status === 200);
    const del = await call(`/api/projects/${slug}`, 'DELETE', { confirm: true });
    ok('حذف پروژه', del.status === 200 && del.data.ok);
    fs.rmSync(legacyDir, { recursive: true, force: true });
    const afterDel = await call('/api/bootstrap');
    ok('حذف واقعی از فهرست', !afterDel.data.projects.some((p) => p.slug === slug));
    ok('خطای سرور وجود ندارد', !errOf().includes('TypeError'), errOf().slice(0, 200));
  } finally { proc.kill('SIGTERM'); }
  console.log(`\nنتیجه: ${pass} Pass / ${fail} Fail`);
  if (fail) process.exitCode = 1;
}
main().catch((e) => { console.error('[ERROR]', e.stack || e.message); process.exitCode = 1; });
