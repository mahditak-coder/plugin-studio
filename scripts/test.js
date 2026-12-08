// تست واقعی فاز ۱ و ۲: تمام endpointها، معماری Adapter، مهاجرت و پایداری بعد ازrestart.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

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
  let r;
  try { r = await fetch(BASE + p, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) {
    if (e.cause?.code === 'UND_ERR_SOCKET') { await new Promise((r) => setTimeout(r, 120)); r = await fetch(BASE + p, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
    else throw new Error(`fetch failed ${p}: ${e.cause?.code || e.cause?.message || e.message} | server: ${(globalThis.__serverErr?.() || '').slice(-400)}`);
  }
  const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data, headers: r.headers };
}
async function startServer() {
  const proc = spawn(process.execPath, ['server.js'], { cwd: process.cwd(), env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; proc.stderr.on('data', (d) => { err += d; }); proc.on('exit', (c) => { err += `\n[server exited ${c}]`; }); globalThis.__serverErr = () => err;
  for (let i = 0; i < 60; i++) {
    if (proc.exitCode !== null) throw new Error(`سرور زود خارج شد: ${err.slice(0, 300)}`);
    try { const r = await fetch(BASE + '/'); if (r.ok) { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; token = (await r.text()).match(/name="csrf-token" content="([^"]+)"/)?.[1] || ''; return { proc, err: () => err }; } } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('سرور در ۱۲ ثانیه آماده نشد');
}

// تست دائمی: هیچ کاراکتر هانگول/چینی/ژاپنی/سیریلیک/ارمنی در فایل‌های پروژه نباشد.
function scanBadChars() {
  const bad = /[\u0400-\u04FF\u0530-\u058F\u1100-\u11FF\u3000-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uFFFD]/;
  const skip = new Set(['node_modules', '.git', 'workspace']);
  const hits = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(e.name)) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(js|json|md|html|css|php|txt)$/.test(e.name) && e.name !== 'package-lock.json') {
        fs.readFileSync(full, 'utf8').split('\n').forEach((line, i) => {
          if (bad.test(line)) hits.push(`${path.relative(process.cwd(), full)}:${i + 1}`);
        });
      }
    }
  };
  walk(process.cwd());
  return hits;
}

async function main() {
  process.env.PS_SKIP_PROJECT_INSTALL = '1'; // نصب وابستگی پروژه‌ها جداگانه و یک‌بار بررسی می‌شود
  const storeMod = await import('../lib/store.js');
  for (const p of storeMod.listProjects()) if (/^(brw-|dev-|ai-|fam-|legacy-|tool-|dt-|mb-|fin-)/.test(p.slug)) { try { storeMod.removeProject(p.slug); } catch {} }
  const badChars = scanBadChars();
  ok('بدون کاراکتر هانگول/چینی/ژاپنی/سیریلیک/ارمنی در فایل‌ها', badChars.length === 0, badChars.slice(0, 8).join(', '));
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
    // ── فاز ۴: خانوادهٔ افزونهٔ مرورگر ──
    const browserType = family.data.types.find((t) => t.id === 'browser-extension');
    ok('خانوادهٔ مرورگر فعال است', browserType?.enabled === true && browserType.adapter === 'browser-extension' && browserType.subtypes.length === 9);
    const browserCases = [
      ['افزونه‌ای برای مرورگر بساز که متن انتخاب‌شده را با هوش مصنوعی خلاصه کند.', 'browser-ai-assistant'],
      ['افزونه‌ای بساز که با راست‌کلیک، لینک صفحه را در یک فهرست ذخیره کند.', 'browser-context-menu'],
      ['افزونه‌ای بساز که در سایت مشخصی عناصر مزاحم را پنهان کند.', 'browser-content-script'],
      ['یک popup بساز که تعداد تب‌های باز را نشان بدهد و با یک کلیک تب‌های تکراری را ببندد.', 'browser-popup-basic'],
      ['یک یوزراسکریپت بساز که به هر بلاک کد دکمهٔ کپی اضافه کند.', 'userscript-basic'],
    ];
    for (const [idea, expected] of browserCases) {
      const s = await call('/api/project-types/suggest?idea=' + encodeURIComponent(idea));
      ok(`پیشنهاد مرورگر برای «${idea.slice(0, 24)}…»`, s.data.subtypeId === expected, `${s.data.subtypeId} (انتظار: ${expected})`);
    }

    const amb = await call('/api/project-types/suggest?idea=' + encodeURIComponent('افزونه بساز که با شورتکد و راست‌کلیک کار کند'));
    ok('ایدهٔ مبهم بین دو پلتفرم حدس زده نمی‌شود', amb.data?.ambiguous === true && amb.data.typeId === null, amb.data?.reason);

    const BrowserAdapter = (await import('../lib/adapters/browser-extension/adapter.js')).default;
    const brAdapter = new BrowserAdapter();
    for (const st of browserType.subtypes) {
      const bslug = `brw-${st.id}`.slice(0, 50);
      const browsers = st.id === 'browser-side-panel' ? ['chrome'] : ['chrome', 'firefox'];
      const c = await call('/api/projects/create', 'POST', { slug: bslug, name: `آزمون ${st.name}`, target: 'browser-extension', subtype: st.id, browsers });
      const files = c.data.files || [];
      const expectManifest = st.id !== 'userscript-basic';
      ok(`scaffold ${st.id}`, c.status === 200 && (!expectManifest || (files.includes('manifest.json') && files.includes('assets/icon-128.png') && browsers.every((b) => files.includes(`manifests/manifest.${b}.json`)))), `${files.length} فایل`);
      const t = await brAdapter.test({ slug: bslug, subtype: st.id, browsers });
      ok(`validator و تست ${st.id}`, t.ok === true, t.message);
      if (st.id === 'userscript-basic') {
        const meta = await call(`/api/zip/${bslug}?meta=1`);
        const art = meta.data.artifacts?.[0];
        const r = await fetch(`${BASE}/api/zip/${bslug}`, { headers: { Cookie: cookie } });
        const text = await r.text();
        ok('بسته‌بندی و دانلود .user.js', r.ok && art?.fileName.endsWith('.user.js') && text.startsWith('// ==UserScript==') && crypto.createHash('sha256').update(text).digest('hex') === art.sha256, art?.fileName);
      } else {
        const meta = await call(`/api/zip/${bslug}?meta=1`);
        const arts = meta.data.artifacts || [];
        ok(`بسته‌بندی جدا برای هر مرورگر ${st.id}`, arts.length === browsers.length && browsers.every((b) => arts.some((a) => a.browser === b && a.fileName.includes(b))), arts.map((a) => a.fileName).join(', '));
        for (const art of arts) {
          const r = await fetch(`${BASE}/api/zip/${bslug}?browser=${art.browser}`, { headers: { Cookie: cookie } });
          const buf = Buffer.from(await r.arrayBuffer());
          const hash = crypto.createHash('sha256').update(buf).digest('hex');
          const tmp = path.join(process.cwd(), 'workspace', 'tmp', `${bslug}-${art.browser}.zip`);
          fs.writeFileSync(tmp, buf);
          const listing = spawnSync('unzip', ['-l', tmp], { encoding: 'utf8' });
          fs.rmSync(tmp, { force: true });
          ok(`دانلود ${st.id} ${art.browser} + SHA`, r.ok && buf.subarray(0, 2).toString() === 'PK' && hash === art.sha256, `${buf.length} بایت`);
          ok(`ریشهٔ ZIP ${st.id} ${art.browser}`, listing.status === 0 && listing.stdout.includes(`${bslug}/manifest.json`), 'manifest در ریشه');
        }
      }
      const primary = path.join(process.cwd(), 'workspace', 'projects', bslug, 'manifest.json');
      if (st.id !== 'userscript-basic' && browsers.includes('firefox')) {
        const ff = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'workspace', 'projects', bslug, 'manifests', 'manifest.firefox.json'), 'utf8'));
        ok(`Firefox gecko.id برای ${st.id}`, !!ff.browser_specific_settings?.gecko?.id && !ff.background?.service_worker, ff.browser_specific_settings?.gecko?.id || 'ندارد');
      }
      await call(`/api/projects/${bslug}`, 'DELETE', { confirm: true });
    }

    const spSlug = 'brw-sidepanel-block';
    await call('/api/projects/create', 'POST', { slug: spSlug, name: 'پنل کناری', target: 'browser-extension', subtype: 'browser-side-panel', browsers: ['firefox'] });
    const spPlan = await call(`/api/projects/${spSlug}/plan`, 'POST', { idea: 'پنل کناری', typeId: 'browser-extension', subtype: 'browser-side-panel', capabilities: ['side-panel'], browsers: ['firefox'] });
    ok('پنل کناری فقط با Firefox مسدود می‌شود', spPlan.data?.status === 'BLOCKED', spPlan.data?.message);
    await call(`/api/projects/${spSlug}`, 'DELETE', { confirm: true });

    // ── فاز ۵: VS Code، Obsidian، Figma ──
    const devCases = [
      ['vscode-extension', [
        ['یک افزونه VS Code بساز که متن انتخاب‌شده را به یک فایل Markdown تبدیل کند.', 'vscode-command'],
        ['یک سایدبار VS Code بساز که فایل‌های TODO پروژه را فهرست کند.', 'vscode-sidebar'],
        ['یک دستیار هوش مصنوعی VS Code بساز که خطاهای فایل فعال را توضیح بدهد.', 'vscode-ai-assistant'],
      ]],
      ['obsidian-plugin', [
        ['یک افزونه Obsidian بساز که frontmatter یادداشت‌های انتخاب‌شده را مرتب کند.', 'obsidian-note-processor'],
        ['یک ابزار Obsidian بساز که یادداشت روزانه را از یک قالب ایجاد کند.', 'obsidian-daily-note-tool'],
        ['یک دستیار Obsidian بساز که یادداشت فعال را خلاصه کند.', 'obsidian-ai-assistant'],
      ]],
      ['figma-plugin', [
        ['یک افزونه Figma بساز که نام لایه‌های انتخاب‌شده را استاندارد کند.', 'figma-layer-manager'],
        ['یک ابزار Figma بساز که design tokenهای رنگ را استخراج کند.', 'figma-design-token-tool'],
        ['یک افزونه Figma بساز که برای کارت‌های انتخاب‌شده متن نمونه تولید کند.', 'figma-content-generator'],
      ]],
    ];
    for (const [typeId, cases] of devCases) {
      const type = family.data.types.find((t) => t.id === typeId);
      ok(`خانوادهٔ ${typeId} فعال است`, type?.enabled === true && type.adapter && type.subtypes.length > 0, `${type?.subtypes?.length} subtype`);
      for (const [idea, expected] of cases) {
        const s = await call('/api/project-types/suggest?idea=' + encodeURIComponent(idea));
        ok(`پیشنهاد ${typeId} برای «${idea.slice(0, 22)}…»`, [].concat(expected).includes(s.data.subtypeId), `${s.data.subtypeId} (انتظار: ${[].concat(expected).join(' یا ')})`);
      }
      const AdapterClass = (await import(typeId === 'vscode-extension' ? '../lib/adapters/vscode-extension/adapter.js' : typeId === 'obsidian-plugin' ? '../lib/adapters/obsidian-plugin/adapter.js' : '../lib/adapters/figma-plugin/adapter.js')).default;
      const devAdapter = new AdapterClass();
      for (const st of type.subtypes) {
        const dslug = `dev-${st.id}`.slice(0, 50);
        const c = await call('/api/projects/create', 'POST', { slug: dslug, name: `آزمون ${st.name}`, target: typeId, subtype: st.id });
        ok(`scaffold ${st.id}`, c.status === 200 && (c.data.files || []).length > 0, `${(c.data.files || []).length} فایل`);
        const t = await devAdapter.test({ slug: dslug, subtype: st.id });
        ok(`تست ${st.id}`, t.ok === true, t.message);
        const meta = await call(`/api/zip/${dslug}?meta=1`);
        const widgetBuilt = st.id === 'figma-widget-basic' && fs.existsSync(path.join(process.cwd(), 'workspace', 'projects', dslug, 'code.js'));
        const blockedWidget = st.id === 'figma-widget-basic' && !widgetBuilt;
        ok(`بسته‌بندی ${st.id}`, blockedWidget ? meta.status === 400 : (meta.status === 200 && (meta.data.artifacts || []).length > 0),
          blockedWidget ? 'BLOCKED مورد انتظار (Widget نیازمند build)' : (meta.data.artifacts || []).map((a) => a.fileName).join(', '));
        if (!blockedWidget && meta.status === 200) {
          for (const art of meta.data.artifacts) {
            const r = await fetch(`${BASE}/api/zip/${dslug}?artifact=${encodeURIComponent(art.fileName)}`, { headers: { Cookie: cookie } });
            const buf = Buffer.from(await r.arrayBuffer());
            const hash = crypto.createHash('sha256').update(buf).digest('hex');
            ok(`دانلود ${st.id} ${art.fileName}`, r.ok && buf.subarray(0, 2).toString() === 'PK' && hash === art.sha256, `${buf.length} بایت`);
          }
        }
        await call(`/api/projects/${dslug}`, 'DELETE', { confirm: true });
      }
    }

    // ── فاز ۶: لایهٔ AI مشترک ──
    const aiP = await call('/api/ai/providers');
    ok('providerهای AI', aiP.status === 200 && aiP.data.providers.length === 6, (aiP.data.providers || []).map((p) => p.id).join(', '));
    const aiR = await call('/api/ai/recipes');
    ok('recipeهای AI', aiR.status === 200 && aiR.data.recipes.length === 10, `${aiR.data.recipes?.length} recipe`);
    const aiCases = [
      ['یک ابزار مدیریت سفارش ووکامرس بساز که سفارش‌های مشکوک را با هوش مصنوعی علامت بزند.', 'woocommerce-order-tool', 'ai-classify'],
      ['افزونه‌ای برای وردپرس بساز که برای هر نوشته توضیح متا و عنوان سئو پیشنهاد بدهد.', ['wordpress-settings-plugin', 'wordpress-basic'], 'ai-generate'],
      ['افزونهٔ مرورگر بساز که صفحهٔ باز را به فارسی ترجمه و خلاصه کند.', 'browser-content-script', 'ai-translate'],
      ['یک سایدبار VS Code بساز که TODOهای پروژه را فهرست کند و برای هر کدام راه‌حل پیشنهاد بدهد.', 'vscode-sidebar', 'ai-generate'],
      ['یک افزونه Obsidian بساز که بتوانم از کل vault سؤال بپرسم.', 'obsidian-knowledge-tool', 'ai-knowledge-base'],
      ['یک افزونه Figma بساز که از اسکرین‌شات، لایه‌های متنی را استخراج و نام‌گذاری کند.', 'figma-layer-manager', 'ai-vision'],
      ['یک یوزراسکریپت بساز که روی هر فرم، متن انتخاب‌شده را بازنویسی کند.', 'userscript-basic', 'ai-rewrite'],
    ];
    for (const [idea, expectedSub, expectedRecipe] of aiCases) {
      const s = await call('/api/project-types/suggest?idea=' + encodeURIComponent(idea));
      const a = await call('/api/ai/suggest?idea=' + encodeURIComponent(idea));
      const gotRecipes = (a.data.recipes || []).map((r) => r.id);
      ok(`تشخیص AI «${idea.slice(0, 22)}…»`, [].concat(expectedSub).includes(s.data.subtypeId) && gotRecipes.includes(expectedRecipe), `${s.data.subtypeId} + ${gotRecipes.join(',')} (انتظار: ${[].concat(expectedSub).join(' یا ')} + ${expectedRecipe})`);
    }

    const aiPlatforms = [
      ['wordpress-basic', 'wordpress-basic', ['ai-summarize'], null],
      ['browser-extension', 'browser-content-script', ['ai-translate', 'ai-summarize'], ['chrome', 'firefox']],
      ['browser-extension', 'userscript-basic', ['ai-rewrite'], null],
      ['vscode-extension', 'vscode-command', ['ai-chat'], null],
      ['obsidian-plugin', 'obsidian-command', ['ai-summarize'], null],
      ['figma-plugin', 'figma-layer-manager', ['ai-actions'], null],
      ['dev-tooling', 'node-cli-tool', ['ai-generate'], null],
    ];
    const aiAdapters = {
      'wordpress-basic': wpAdapter,
      'browser-extension': brAdapter,
      'vscode-extension': new (await import('../lib/adapters/vscode-extension/adapter.js')).default(),
      'obsidian-plugin': new (await import('../lib/adapters/obsidian-plugin/adapter.js')).default(),
      'figma-plugin': new (await import('../lib/adapters/figma-plugin/adapter.js')).default(),
      'dev-tooling': new (await import('../lib/adapters/dev-tooling/adapter.js')).default(),
    };
    for (const [target, sub, recipes, browsers] of aiPlatforms) {
      const aslug = `ai-${sub}`.slice(0, 50);
      const c = await call('/api/projects/create', 'POST', { slug: aslug, name: `AI ${sub}`, target, subtype: sub, capabilities: recipes, aiProvider: 'openai-compatible', ...(browsers ? { browsers } : {}) });
      ok(`scaffold AI ${sub}`, c.status === 200, c.data.error || `${(c.data.files || []).length} فایل`);
      if (c.status !== 200) continue;
      const p = await call(`/api/projects/${aslug}/plan`, 'POST', { idea: 'آزمون لایهٔ AI', typeId: target, subtype: sub, capabilities: recipes, aiProvider: 'openai-compatible', ...(browsers ? { browsers } : {}) });
      ok(`Build Plan AI ${sub}`, p.status === 200 && p.data.artifacts?.[0]?.ai?.recipes?.length === recipes.length, p.data.artifacts?.[0]?.ai?.keyStorage || p.data.message);
      const t = await aiAdapters[target].test({ slug: aslug, subtype: sub, browsers });
      ok(`اعتبارسنجی AI ${sub}`, t.ok === true, t.message);
      const meta = await call(`/api/zip/${aslug}?meta=1`);
      ok(`بسته‌بندی AI ${sub}`, meta.status === 200 && (meta.data.artifacts || []).length > 0, (meta.data.artifacts || []).map((a) => a.fileName).join(', '));
      await call('/api/ai/preview-key', 'POST', { providerId: 'openai-compatible', key: 'sk-test-SECRET-1234567890' });
      const r = await fetch(`${BASE}/api/zip/${aslug}`, { headers: { Cookie: cookie } });
      const buf = Buffer.from(await r.arrayBuffer());
      ok(`کلید آزمایشی در خروجی ${sub} نیست`, r.ok && !buf.includes(Buffer.from('sk-test-SECRET')));
      await call('/api/ai/preview-key', 'DELETE');
      const blocked = await call('/api/ai/preview', 'POST', { prompt: 'test' });
      ok(`پیش‌نمایش AI بدون کلید BLOCKED ${sub}`, blocked.data.status === 'BLOCKED', blocked.data.message);
      await call(`/api/projects/${aslug}`, 'DELETE', { confirm: true });
    }

    // ── فاز ۷: خانوادهٔ ابزارهای توسعه ──
    const devToolingType = family.data.types.find((t) => t.id === 'dev-tooling');
    ok('خانوادهٔ ابزارهای توسعه فعال است', devToolingType?.enabled === true && devToolingType.subtypes.length === 10);
    const dtCases = [
      ['یک گیت‌هاب اکشن بساز که وقتی PR باز شد، اندازهٔ تغییرات را بشمارد و اگر بیش از ۵۰۰ خط بود برچسب large بزند.', 'github-action-js', null],
      ['یک workflow بساز که روی هر push تست‌های Node را روی سه نسخه اجرا کند.', 'github-workflow-template', null],
      ['یک افزونهٔ gh بساز که PRهای باز من را با وضعیت review فهرست کند.', 'gh-cli-extension', null],
      ['یک ابزار خط فرمان بساز که همهٔ فایل‌های تصویری یک پوشه را به WebP تبدیل کند.', 'node-cli-tool', null],
      ['یک قانون ESLint بساز که console.log را در فایل‌های غیر تست ممنوع کند و بتواند خودش حذفش کند.', 'eslint-plugin', null],
      ['یک پلاگین Vite بساز که در زمان build، فایل‌های Markdown را به HTML تبدیل کند.', 'vite-plugin', null],
      ['یک گیت‌هاب اکشن بساز که توضیح PR را با هوش مصنوعی خلاصه کند و به‌عنوان کامنت بگذارد.', 'github-action-js', 'ai-summarize'],
      ['یک CLI بساز که از روی git diff، پیام commit پیشنهاد بدهد.', 'node-cli-tool', 'ai-generate'],
    ];
    for (const [idea, expectedSub, expectedRecipe] of dtCases) {
      const s = await call('/api/project-types/suggest?idea=' + encodeURIComponent(idea));
      const a = await call('/api/ai/suggest?idea=' + encodeURIComponent(idea));
      const got = (a.data.recipes || []).map((r) => r.id);
      ok(`تشخیص ابزار توسعه «${idea.slice(0, 22)}…»`, s.data.subtypeId === expectedSub && (!expectedRecipe || got.includes(expectedRecipe)), `${s.data.subtypeId} + ${got.join(',')} (انتظار: ${expectedSub}${expectedRecipe ? ' + ' + expectedRecipe : ''})`);
    }

    const DevAdapter = (await import('../lib/adapters/dev-tooling/adapter.js')).default;
    const dtAdapter = new DevAdapter();
    for (const st of devToolingType.subtypes) {
      const dtslug = `dt-${st.id}`.slice(0, 50);
      const c = await call('/api/projects/create', 'POST', { slug: dtslug, name: `آزمون ${st.name}`, target: 'dev-tooling', subtype: st.id });
      ok(`scaffold ${st.id}`, c.status === 200 && (c.data.files || []).length > 0, c.data.error || `${(c.data.files || []).length} فایل`);
      if (c.status !== 200) continue;
      const t = await dtAdapter.test({ slug: dtslug, subtype: st.id });
      ok(`اعتبارسنجی ${st.id}`, t.ok === true, t.message);
      const meta = await call(`/api/zip/${dtslug}?meta=1`);
      ok(`بسته‌بندی ${st.id}`, meta.status === 200 && (meta.data.artifacts || []).length > 0, (meta.data.artifacts || []).map((a) => a.fileName).join(', '));
      for (const art of (meta.data.artifacts || []).slice(0, 2)) {
        const r = await fetch(`${BASE}/api/zip/${dtslug}?artifact=${encodeURIComponent(art.fileName)}`, { headers: { Cookie: cookie } });
        const buf = Buffer.from(await r.arrayBuffer());
        const hash = crypto.createHash('sha256').update(buf).digest('hex');
        ok(`دانلود ${st.id} ${art.fileName}`, r.ok && hash === art.sha256 && buf.length === art.bytes, `${buf.length} بایت`);
      }
      await call(`/api/projects/${dtslug}`, 'DELETE', { confirm: true });
    }

    // اجرای واقعی Runner روی سه subtype
    const runnable = [
      ['dt-run-cli', 'node-cli-tool', ['help', 'version', 'demo', 'tests']],
      ['dt-run-lib', 'npm-library', ['build', 'test', 'pack']],
      ['dt-run-action', 'github-action-js', ['simulate']],
    ];
    for (const [rslug, rsub, commandIds] of runnable) {
      await call('/api/projects/create', 'POST', { slug: rslug, name: `Runner ${rsub}`, target: 'dev-tooling', subtype: rsub });
      const cmds = await call(`/api/projects/${rslug}/run/commands`);
      ok(`Runner commands ${rsub}`, cmds.status === 200 && commandIds.every((id) => (cmds.data.commands || []).some((c) => c.id === id)), (cmds.data.commands || []).map((c) => c.id).join(','));
      for (const id of commandIds) {
        const r = await call(`/api/projects/${rslug}/run`, 'POST', { commandId: id, confirm: true });
        ok(`Runner ${rsub}:${id}`, r.status === 200 && r.data.status === 'PASS', `${r.data.status} ${r.data.message || ''}`.slice(0, 120));
        if (rsub === 'github-action-js' && id === 'simulate') {
          const outputs = (r.data.details || []).find((d) => d.name === 'outputs');
          ok('Runner خروجی اکشن را می‌خواند', !!outputs && /changed-lines=\d+/.test(outputs.value), (outputs?.value || '').slice(0, 120));
        }
      }
      const badCmd = await call(`/api/projects/${rslug}/run`, 'POST', { commandId: 'not-allowed', confirm: true });
      ok(`Runner فرمان ناشناخته را رد می‌کند ${rsub}`, badCmd.status === 200 && badCmd.data.status === 'FAIL', badCmd.data.message);
      await call(`/api/projects/${rslug}`, 'DELETE', { confirm: true });
    }

    // ── فاز ۸: خانوادهٔ ربات پیام‌رسان ──
    const msgType = family.data.types.find((t) => t.id === 'messaging-bot');
    ok('خانوادهٔ ربات پیام‌رسان فعال است', msgType?.enabled === true && msgType.subtypes.length === 10);
    const msgCases = [
      ['یک ربات تلگرام بساز که به /start جواب بدهد، منوی دکمه‌ای داشته باشد و پیام‌های کاربران را برای ادمین بفرستد.', 'bot-basic-reply'],
      ['یک ربات بله بساز که محصولات من را نشان بدهد، سفارش بگیرد و سفارش را برای ادمین ارسال کند.', 'bot-shop-order'],
      ['یک ربات تلگرام بساز که کاربران سوال بپرسند و با هوش مصنوعی جواب بگیرند.', 'bot-ai-assistant'],
      ['یک ربات بساز که فرم ثبت‌نام کلاس را بگیرد و خروجی CSV بدهد.', 'bot-form-quiz'],
      ['یک ربات مدیریت کانال بساز که پست‌ها را زمان‌بندی کند.', 'bot-channel-manager'],
      ['یک ربات بله برای عضویت ویژه بساز که تاریخ پایان اشتراک را نگه دارد و یادآوری بفرستد.', 'bot-paid-membership'],
      ['یک ربات وصل به ووکامرس بساز که وضعیت سفارش را با شماره موبایل اعلام کند.', 'bot-wordpress-bridge'],
      ['یک ربات ایتا بساز که پیام دریافت کند و جواب ثابت بدهد.', 'bot-basic-reply'],
    ];
    for (const [idea, expected] of msgCases) {
      const s = await call('/api/project-types/suggest?idea=' + encodeURIComponent(idea));
      ok(`تشخیص ربات «${idea.slice(0, 22)}…»`, s.data.subtypeId === expected, `${s.data.subtypeId} (انتظار: ${expected})`);
    }
    const MsgAdapter = (await import('../lib/adapters/messaging-bot/adapter.js')).default;
    const msgAdapter = new MsgAdapter();
    ok('providerهای ربات', msgAdapter.getProviders().length === 4 && msgAdapter.getProviders().some((p) => p.id === 'telegram' && p.status === 'SUPPORTED') && msgAdapter.getProviders().find((p) => p.id === 'eitaa').status === 'PARTIAL');
    for (const st of msgType.subtypes) {
      const mslug = `mb-${st.id}`.slice(0, 50);
      const c = await call('/api/projects/create', 'POST', { slug: mslug, name: `آزمون ${st.name}`, target: 'messaging-bot', subtype: st.id, botProvider: 'telegram', botMode: 'polling' });
      ok(`scaffold ${st.id}`, c.status === 200 && (c.data.files || []).includes('.env.example') && !(c.data.files || []).includes('.env'), c.data.error || `${(c.data.files || []).length} فایل`);
      if (c.status !== 200) continue;
      const t = await msgAdapter.test({ slug: mslug, subtype: st.id });
      ok(`اعتبارسنجی ${st.id}`, t.ok === true, t.message);
      const meta = await call(`/api/zip/${mslug}?meta=1`);
      ok(`بسته‌بندی ${st.id}`, meta.status === 200 && (meta.data.artifacts || []).length > 0, (meta.data.artifacts || []).map((a) => a.fileName).join(', '));
      const art = meta.data.artifacts?.[0];
      if (art) {
        const r = await fetch(`${BASE}/api/zip/${mslug}`, { headers: { Cookie: cookie } });
        const buf = Buffer.from(await r.arrayBuffer());
        const hash = crypto.createHash('sha256').update(buf).digest('hex');
        ok(`دانلود ${st.id}`, r.ok && hash === art.sha256 && !buf.includes(Buffer.from('TELEGRAM_BOT_TOKEN=')), `${buf.length} بایت`);
      }
      const fixtureRel = msgAdapter.getSubtype(st.id).fixture;
      const fixture = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'workspace', 'projects', mslug, fixtureRel), 'utf8'));
      const sim = await call(`/api/projects/${mslug}/simulate`, 'POST', { event: fixture });
      ok(`شبیه‌سازی ${st.id}`, sim.status === 200 && sim.data.ok === true && (sim.data.replies || []).length > 0, `${(sim.data.replies || []).map((x) => x.text).join(' | ').slice(0, 100)}`);
      await call(`/api/projects/${mslug}`, 'DELETE', { confirm: true });
    }
    await call('/api/projects/create', 'POST', { slug: 'mb-eitaa', name: 'Eitaa', target: 'messaging-bot', subtype: 'bot-basic-reply', botProvider: 'eitaa', botMode: 'polling' });
    const eitaaT = await msgAdapter.test({ slug: 'mb-eitaa', subtype: 'bot-basic-reply' });
    ok('Eitaa قابل تنظیم است و PARTIAL', eitaaT.ok === true, eitaaT.message);
    const eitaaSim = await call('/api/projects/mb-eitaa/simulate', 'POST', { event: { message: { from: { id: 1 }, chat: { id: 1 }, text: '/start' } } });
    ok('Eitaa بدون endpoint واقعی BLOCKED است', eitaaSim.data.ok === false && eitaaSim.data.status === 'BLOCKED', eitaaSim.data.message);
    await call('/api/projects/mb-eitaa', 'DELETE', { confirm: true });

    // ── فاز ۱۱: UX نهایی و بستهٔ عرضه ──
    const { buildReleasePack } = await import('../lib/delivery.js');
    const prodSlug = 'fin-wp';
    try { storeMod.removeProject(prodSlug); } catch {}
    await call('/api/projects/create', 'POST', { slug: prodSlug, name: 'افزونهٔ نمونهٔ فروش', target: 'wordpress-basic', subtype: 'wordpress-basic' });
    const prodPatch = await call(`/api/projects/${prodSlug}/manifest`, 'PATCH', { product: { title: 'افزونهٔ نمونه', shortDescription: 'یک افزونهٔ نمونه', longDescription: 'توضیح کامل محصول.', version: '1.2.0', features: ['ویژگی یک'], requirements: ['WordPress 6.0+'], tags: ['نمونه'], category: 'افزونه وردپرس' } });
    ok('پروفایل محصول ذخیره می‌شود', prodPatch.status === 200 && prodPatch.data.product.version === '1.2.0', prodPatch.data.product?.title);
    const rel = await call(`/api/projects/${prodSlug}/release`, 'POST', {});
    const needed = ['راهنمای-نصب.md', 'CHANGELOG.md', 'توضیح-محصول.md', 'checklist-عرضه.md', 'SHA256SUMS.txt'];
    ok('بستهٔ عرضه ساخته می‌شود', rel.status === 200 && needed.every((n) => (rel.data.files || []).includes(n)) && (rel.data.files || []).some((n) => n.endsWith('.zip')), `${rel.data.files?.length} فایل`);
    ok('چک‌لیست وردپرس مخصوص پلتفرم است', (rel.data.checklist || []).some((c) => c.text.includes('readme.txt')) && (rel.data.checklist || []).some((c) => c.group === 'فریلنسری'));
    const relDl = await fetch(`${BASE}/api/release/${prodSlug}`, { headers: { Cookie: cookie } });
    const relBuf = Buffer.from(await relDl.arrayBuffer());
    ok('SHA-256 بستهٔ عرضه مطابق است', relDl.ok && crypto.createHash('sha256').update(relBuf).digest('hex') === rel.data.sha256, `${relBuf.length} بایت`);
    const relFile = path.join(process.cwd(), 'workspace', 'tmp', 'release-check.zip');
    fs.writeFileSync(relFile, relBuf);
    const installName = (rel.data.files || []).find((n) => n.endsWith('.zip'));
    const installBuf = spawnSync('unzip', ['-p', relFile, installName], { encoding: 'buffer' }).stdout;
    const installFile = path.join(process.cwd(), 'workspace', 'tmp', 'install-check.zip');
    fs.writeFileSync(installFile, installBuf);
    const listing = spawnSync('unzip', ['-l', installFile], { encoding: 'utf8' }).stdout;
    ok('ZIP نصب فایل داخلی ندارد', listing.includes(`${prodSlug}/plugin.php`) && !/node_modules|\.env|chat\.json|tests\.json|studio\.project\.json/.test(listing));
    const wpReadme = spawnSync('unzip', ['-p', installFile, `${prodSlug}/readme.txt`], { encoding: 'utf8' }).stdout;
    ok('readme.txt فیلدهای وردپرس را دارد', ['Contributors', 'Tags', 'Requires at least', 'Tested up to', 'Stable tag', 'License'].every((k) => wpReadme.includes(k)));
    const sums = spawnSync('unzip', ['-p', relFile, 'SHA256SUMS.txt'], { encoding: 'utf8' }).stdout.trim().split('\n');
    const ex = path.join(process.cwd(), 'workspace', 'tmp', 'rel-extract');
    fs.rmSync(ex, { recursive: true, force: true }); fs.mkdirSync(ex, { recursive: true });
    spawnSync('unzip', ['-o', '-q', relFile, '-d', ex]);
    const extractedHashes = new Set();
    (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const full = path.join(d, e.name); if (e.isDirectory()) walk(full); else extractedHashes.add(crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex')); } })(ex);
    fs.rmSync(ex, { recursive: true, force: true });
    let sumsOk = sums.length >= 5;
    for (const row of sums) { const hash = row.split(/\s{2}/)[0]; if (!extractedHashes.has(hash)) sumsOk = false; }
    ok('SHA256SUMS با فایل‌ها می‌خواند', sumsOk, `${sums.length} ردیف`);
    let noPlaceholder = true;
    for (const name of ['راهنمای-نصب.md', 'توضیح-محصول.md', 'checklist-عرضه.md']) {
      const txt = spawnSync('unzip', ['-p', relFile, name], { encoding: 'utf8' }).stdout;
      if (/\{\{[^}]+\}\}/.test(txt) || !txt.trim()) noPlaceholder = false;
    }
    ok('هیچ placeholder پرنشده در بسته نیست', noPlaceholder);
    fs.rmSync(relFile, { force: true }); fs.rmSync(installFile, { force: true });

    const chk = await call(`/api/projects/${prodSlug}/checklist`, 'POST', { id: 'zip', checked: true });
    ok('تیک چک‌لیست در activity log ذخیره می‌شود', chk.status === 200 && chk.data.activity.some((a) => a.kind === 'checklist' && a.id === 'zip' && a.checked));
    const projAfter = await call(`/api/projects/${prodSlug}`);
    ok('activity log رویداد delivery را دارد', (projAfter.data.activity || []).some((a) => a.kind === 'delivery'), `${(projAfter.data.activity || []).length} رویداد`);

    const dupSlug = 'fin-copy-' + Date.now().toString(36).slice(-4);
    const dup = await call(`/api/projects/${prodSlug}/duplicate`, 'POST', { slug: dupSlug, name: 'کپی افزونه' });
    ok('کپی پروژه slug و پوشهٔ مستقل می‌سازد', dup.status === 200 && dup.data.project?.slug === dupSlug && fs.existsSync(path.join(process.cwd(), 'workspace', 'projects', dupSlug, 'plugin.php')), dup.data.error || dup.data.project?.slug);
    const original = await call(`/api/projects/${prodSlug}/manifest`);
    ok('پروژهٔ اصلی بعد از کپی دست‌نخورده است', original.data.slug === prodSlug && original.data.product.version === '1.2.0');
    await call(`/api/projects/${prodSlug}/manifest`, 'PATCH', { product: { version: '1.1.0' } });
    const copyMan = await call(`/api/projects/${dupSlug}/manifest`);
    ok('نسخهٔ کپی مستقل از اصلی است', copyMan.data.product.version === '1.2.0');

    await call('/api/projects/create', 'POST', { slug: 'fin-migrate', name: 'مهاجرت', target: 'wordpress-basic', subtype: 'wordpress-basic' });
    const mf = path.join(process.cwd(), 'workspace', 'projects', 'fin-migrate', 'studio.project.json');
    const j = JSON.parse(fs.readFileSync(mf, 'utf8')); delete j.product; fs.writeFileSync(mf, JSON.stringify(j, null, 2));
    const migrated = await call('/api/projects/fin-migrate/manifest');
    ok('مهاجرت product برای پروژهٔ بدون بخش product', !!migrated.data.product && typeof migrated.data.product.title === 'string');
    await call('/api/projects/fin-migrate', 'DELETE', { confirm: true });

    const quick = await call('/api/project-types/suggest?idea=' + encodeURIComponent('یک ابزار خط فرمان بساز که فایل‌ها را مرتب کند.'));
    ok('حالت سریع به پیشنهاد subtype می‌رسد', !!quick.data.subtypeId, quick.data.subtypeId);
    await call(`/api/projects/${prodSlug}`, 'DELETE', { confirm: true });
    await call(`/api/projects/${dupSlug}`, 'DELETE', { confirm: true });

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
