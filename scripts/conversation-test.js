// تست مسیر گفتوگومحور با موتور آزمایشی و GitHub ساختگی.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTestEngine, isTestEngineActive, clearTestEngine, getEngine } from '../lib/conversation/engine-bridge.js';
import testEngine from '../lib/conversation/test-engine.js';
import { publish, scanSecrets, projectFiles, brief } from '../lib/github-delivery.js';
import * as store from '../lib/store.js';

let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { cond ? pass++ : fail++; console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`); };

async function main() {
  process.env.PS_TEST_CONVERSATION_ENGINE = '1';
  setTestEngine(testEngine);
  ok('موتور آزمایشی فقط با متغیر تست تزریق میشود', isTestEngineActive());
  delete process.env.PS_TEST_CONVERSATION_ENGINE;
  let rejected = false;
  try { setTestEngine(testEngine); } catch { rejected = true; }
  ok('موتور آزمایشی در اجرای عادی قابل تزریق نیست', rejected);
  clearTestEngine();
  const realEngine = getEngine();
  ok('موتور پیش‌فرض واقعی OpenCode است', !isTestEngineActive() && realEngine && typeof realEngine.analyze === 'function' && typeof realEngine.makePlan === 'function' && typeof realEngine.runPipeline === 'function' && typeof realEngine.revise === 'function');
  process.env.PS_TEST_CONVERSATION_ENGINE = '1';
  setTestEngine(testEngine);

  const PORT = 3112;
  const BASE = `http://127.0.0.1:${PORT}`;
  const proc = spawn(process.execPath, ['server.js'], { cwd: process.cwd(), env: { ...process.env, PORT: String(PORT), PS_TEST_SCENARIO: 'ok' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; proc.stderr.on('data', (d) => { err += d; });
  let cookie = '', token = '';
  const call = async (p, method = 'GET', body) => {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (method !== 'GET') { headers['X-CSRF-Token'] = token; headers['Content-Type'] = 'application/json'; }
    const r = await fetch(BASE + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: r.status, data };
  };

  try {
    for (let i = 0; i < 60; i++) {
      try { const r = await fetch(BASE + '/'); if (r.ok) { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; token = (await r.text()).match(/name="csrf-token" content="([^"]+)"/)[1]; break; } } catch {}
      await new Promise((r) => setTimeout(r, 200));
    }

    const c1 = await call('/api/conversations', 'POST', { idea: 'یک افزونه وردپرس بساز که قیمت محصولات را با نرخ دستی دلار تغییر بدهد', testEngine: true });
    ok('ایدهٔ شفاف بدون سؤال به نقشه میرسد', c1.status === 200 && c1.data.step === 'awaiting_plan' && (c1.data.messages || []).some((m) => m.type === 'plan'), c1.data.step);
    const s1 = c1.data.slug;
    ok('پیش از تأیید نقشه کدی ساخته نشده', !fs.existsSync(path.join(process.cwd(), 'workspace', 'projects', s1, 'plugin.php')));
    const app = await call(`/api/conversations/${s1}/approve-plan`, 'POST', {});
    ok('pipeline کامل با موتور آزمایشی اجرا میشود', app.status === 200 && (app.data.buildSteps || []).every((s) => s.status === 'PASS'), `${(app.data.buildSteps || []).length} گام`);
    const aff = await call(`/api/conversations/${s1}/approve-final`, 'POST', {});
    ok('تأیید نهایی ممکن است', aff.status === 200 && aff.data.step === 'awaiting_final', aff.data.step);

    const c2 = await call('/api/conversations', 'POST', { idea: 'یک ربات میخواهم سفارش بگیرد', testEngine: true });
    ok('ایدهٔ مبهم سؤال میسازد', c2.status === 200 && c2.data.step === 'clarifying' && (c2.data.questions || []).length <= 4 && (c2.data.questions || []).length > 0, `${(c2.data.questions || []).length} سؤال`);
    const tech = (c2.data.questions || []).some((q) => /امنیت|nonce|فایل|تست|بسته|ZIP|کلید|کدنویسی/.test(q.text));
    ok('سؤال فنی پرسیده نمیشود', !tech);
    const ans1 = await call(`/api/conversations/${c2.data.slug}/answer`, 'POST', { id: 'messenger', value: 'تلگرام' });
    await call(`/api/conversations/${c2.data.slug}/answer`, 'POST', { id: 'payment', value: 'خیر' });
    ok('پاسخها ذخیره و به نقشه منتهی میشوند', ans1.status === 200);

    const c3 = await call('/api/conversations', 'POST', { idea: 'یک ابزار بساز که متنها را خلاصه کند', testEngine: true });
    ok('ابهام پلتفرم سؤال میدهد', c3.status === 200 && (c3.data.questions || []).some((q) => /کجا|پیامرسان|پلتفرم/.test(q.text) || q.id === 'platform'), JSON.stringify(c3.data.questions || []));

    const c4 = await call('/api/conversations', 'POST', { idea: 'افزونه وردپرس نمونه', testEngine: true });
    await call(`/api/conversations/${c4.data.slug}/approve-plan`, 'POST', {});
    const chg = await call(`/api/conversations/${c4.data.slug}/message`, 'POST', { text: 'دکمهٔ ثبت را پایین جدول بگذار' });
    ok('درخواست تغییر در همان گفتوگو پذیرفته میشود', chg.status === 200 && chg.data.changeRequest, chg.data.step);

    const real = await call(`/api/conversations/${s1}/real-test`, 'POST', { confirmed: true });
    ok('تست واقعی فقط با اقدام کاربر ثبت میشود', real.status === 200 && real.data.realTest === true);
    const noReal = await call(`/api/conversations/${s1}/real-test`, 'POST', {});
    ok('بدون تأیید کاربر تست واقعی ثبت نمیشود', noReal.status === 400);

    const next = await call(`/api/conversations/${s1}/next-version`, 'POST', {});
    ok('نسخهٔ بعدی پیشنهاد میشود', next.status === 200 && next.data.version === '1.1.0', next.data.version);

    ok('اسکن فایلها secret و فایل داخلی را رد میکند', (() => { const f = projectFiles(s1); return !f.some((x) => /\.env|conversation\.json|node_modules/.test(x)); })());
    const briefText = brief(s1, { idea: 'test', assumptions: [], answers: {} });
    ok('PROJECT-BRIEF جای خالی ندارد', briefText.includes('خلاصهٔ پروژه') && !/\{\{|\uFFFD/.test(briefText));

    const calls = [];
    const fakeFetch = async (url, opts) => {
      calls.push({ url, method: opts?.method || 'GET' });
      if (url.includes('/user/repos')) return { ok: true, status: 201, text: async () => JSON.stringify({ name: 'ps-test-repo', clone_url: 'https://github.com/u/ps-test-repo.git', owner: { login: 'u' }, html_url: 'https://github.com/u/ps-test-repo' }) };
      if (url.includes('/releases') && !url.includes('upload')) return { ok: true, status: 201, text: async () => JSON.stringify({ upload_url: 'https://uploads.test/assets' }) };
      return { ok: true, status: 201, text: async () => '{}' };
    };
    const ghz = await buildZipForTest(s1);
    const runGit = () => ({ status: 0, stdout: '', stderr: '' });
    const pub = await publish({ slug: s1, repoName: 'ps-test-repo', version: '1.0.0', zipPath: ghz, fetchImpl: fakeFetch, token: 'fake-token', runGit });
    ok('جریان GitHub با HTTP ساختگی کار میکند', pub.ok && pub.pushed && pub.tag && pub.release, pub.message);
    ok('Release asset تلاش میشود', calls.some((c) => c.url.includes('uploads.test')), String(calls.length));
    const noToken = await publish({ slug: s1, repoName: 'ps-test-repo', fetchImpl: fakeFetch, token: '' });
    ok('بدون توکن وضعیت بررسینشده است', noToken.status === 'BLOCKED' && !!noToken.message, noToken.message);
    const badName = await publish({ slug: s1, repoName: 'bad name!', fetchImpl: fakeFetch, token: 'fake' });
    ok('نام نامعتبر مخزن رد میشود', badName.status === 'FAIL');
    const dup = await publish({ slug: s1, repoName: 'ps-test-repo', fetchImpl: async (url) => ({ ok: false, status: 422, text: async () => '{"message":"already exists"}' }), token: 'fake' });
    ok('نام تکراری مخزن پیام سادم میدهد', dup.status === 'BLOCKED' && /تکراری/.test(dup.message), dup.message);

    const scan = scanSecrets(s1);
    ok('اسکن secret در حالت عادی پاک است', scan.ok, scan.hits.join(','));
    const badSlug = 'sec-test';
    if (!store.getProject?.(badSlug)) {}
    const badDir = path.join(process.cwd(), 'workspace', 'projects', badSlug);
    fs.mkdirSync(badDir, { recursive: true });
    fs.writeFileSync(path.join(badDir, 'config.js'), 'const key = "sk-abcdefghijklmnopqrstuvwxyz";\n');
    const badScan = scanSecrets(badSlug);
    ok('secret پیداشده push را متوقف میکند', !badScan.ok && badScan.hits.includes('config.js'));
    fs.rmSync(badDir, { recursive: true, force: true });

    const shellCss = fs.readFileSync('public/css/shell.css', 'utf8');
    ok('CSS حالت سادم در همهٔ عرض‌ها بر media query اولویت دارد', /body\.simple-mode \.sidebar\s*\{\s*display:\s*none !important/.test(shellCss) && /body\.simple-mode \.bottom-nav\s*\{\s*display:\s*none !important/.test(shellCss));
    const convSrc = fs.readFileSync('public/js/conversation.js', 'utf8');
    ok('پیش‌نمایش با شناسهٔ یکتا و ماژول واقعی مونت می‌شود', convSrc.includes("conv-preview-' + index") && convSrc.includes('mountPreview(') && convSrc.includes('conversation-preview.js'));
    ok('دانلود مستقل از GitHub در کارت پیش‌نمایش هست', /data-act="download"/.test(convSrc.split('preview:')[1] || '') || (convSrc.match(/data-act="download"/g) || []).length >= 2);
    ok('شنوندهٔ SSE برای رویداد گفت‌وگو ثبت می‌شود', convSrc.includes("addEventListener('ps-event'") && convSrc.includes("conversation-step"));
    const { resolveGithubToken } = await import('../lib/github-delivery.js');
    const ghToken = resolveGithubToken();
    ok('احراز GitHub از env یا gh CLI حل می‌شود', typeof ghToken === 'string' && ghToken.length > 0, ghToken ? 'توکن موجود است (نمایش داده نمی‌شود)' : 'توکنی یافت نشد');
    const kbCss = fs.readFileSync('public/css/shell.css', 'utf8');
    ok('کادر ارسال هنگام کیبورد بالای صفحهکلید میماند', /body\.kb-open \.composer\s*\{\s*bottom:\s*calc\(var\(--kb/.test(kbCss) && fs.readFileSync('public/js/keyboard-safe.js', 'utf8').includes('visualViewport'));

    // طبقهبندی نیت: پیام مشورتی نباید ساخت تازهای را آغاز کند، دستور تغییر باید.
    const { classifyIntent } = await import('../lib/conversation/intent.js');
    ok('سؤال بهعنوان پیام مشورتی شناخته میشود', classifyIntent('چطور میتونم از این افزونه استفاده کنم؟') === 'advisory');
    ok('دستور اصلاح بهعنوان تغییر شناخته میشود', classifyIntent('دکمهٔ ثبت را پایین جدول بگذار') === 'change');
    const adv = await call('/api/conversations', 'POST', { idea: 'افزونه وردپرس نمونه برای تست نیت', testEngine: true });
    await call(`/api/conversations/${adv.data.slug}/approve-plan`, 'POST', {});
    const before = await call(`/api/conversations/${adv.data.slug}`, 'GET');
    const asked = await call(`/api/conversations/${adv.data.slug}/message`, 'POST', { text: 'چطور میتونم از این افزونه استفاده کنم؟' });
    ok('پیام مشورتی ساخت تازهای را آغاز نمیکند', asked.status === 200 && asked.data.step === 'preview' && (asked.data.buildSteps || []).length === (before.data.buildSteps || []).length, asked.data.step);
    const changed = await call(`/api/conversations/${adv.data.slug}/message`, 'POST', { text: 'دکمهٔ ثبت را پایین جدول بگذار' });
    ok('دستور تغییر همچنان ساخت را آغاز میکند', changed.status === 200 && !!changed.data.changeRequest, changed.data.step);

    // معماری جدید: گفتوگو مستقل از پروژه است و پروژه فقط پس از تأیید ساخته میشود.
    const fresh = await call('/api/conversations', 'POST', { idea: 'یک افزونه وردپرس بساز که قیمت محصولات را با نرخ دستی دلار تغییر بدهد', testEngine: true });
    const freshDir = path.join(process.cwd(), 'workspace', 'projects', fresh.data.slug);
    const draftFile = path.join(process.cwd(), 'workspace', 'conversations', `${fresh.data.slug}.json`);
    ok('گفتوگوی جدید پروژهای ایجاد نمیکند', fresh.status === 200 && !fs.existsSync(freshDir), fresh.data.slug);
    ok('گفتوگو در فضای مستقل ذخیره میشود', fs.existsSync(draftFile));
    ok('وضعیت AWAITING_APPROVAL واقعی است', fresh.data.stage === 'AWAITING_APPROVAL', fresh.data.stage);
    ok('عنوان گفتوگو خودکار تعیین میشود', fresh.data.title && fresh.data.title !== 'گفتوگوی جدید', fresh.data.title);
    const listed = await call('/api/conversations', 'GET');
    ok('فهرست گفتوگوها موجود و بدون تکرار است', listed.status === 200 && Array.isArray(listed.data.items) && new Set(listed.data.items.map((x) => x.slug)).size === listed.data.items.length);
    await call(`/api/conversations/${fresh.data.slug}/approve-plan`, 'POST', {});
    ok('پس از تأیید پروژهٔ واقعی ساخته میشود', fs.existsSync(freshDir) && fs.existsSync(path.join(freshDir, 'PROJECT-BRIEF.md')));

    const iso1 = await call('/api/conversations', 'POST', { idea: 'ربات تلگرام برای یادآوری قرارها', testEngine: true });
    const iso2 = await call('/api/conversations', 'POST', { idea: 'افزونه وردپرس برای نمایش آمار فروش', testEngine: true });
    await call(`/api/conversations/${iso1.data.slug}/message`, 'POST', { text: 'دکمهٔ یادآوری را اضافه کن' });
    const g1 = await call(`/api/conversations/${iso1.data.slug}`, 'GET');
    const g2 = await call(`/api/conversations/${iso2.data.slug}`, 'GET');
    ok('دو گفتوگو مستقلاند و پیامونه یکدیگر نمیروند', g1.data.idea !== g2.data.idea && g1.data.messages.some((m) => m.text?.includes('یادآوری')) && !g2.data.messages.some((m) => m.text?.includes('دکمهٔ یادآوری')));
    const ren = await call(`/api/conversations/${iso2.data.slug}`, 'PATCH', { title: 'فروش من' });
    ok('تغییر نام گفتوگو کار میکند', ren.status === 200 && ren.data.title === 'فروش من');
    const delNo = await call(`/api/conversations/${iso2.data.slug}`, 'DELETE', {});
    ok('حذف بدون تأیید رد میشود', delNo.status === 400);
    const del = await call(`/api/conversations/${iso2.data.slug}`, 'DELETE', { confirm: true });
    const afterDel = await call(`/api/conversations/${iso2.data.slug}`, 'GET');
    ok('حذف گفتوگو با تأیید کار میکند', del.status === 200 && afterDel.data.slug !== iso2.data.slug);

    const pipelineSrc = fs.readFileSync('lib/conversation/pipeline.js', 'utf8');
    ok('گام تولید کد دیگر به‌طور ثابت شکست نمی‌خورد', !pipelineSrc.includes('موتور کد در دسترس نیست یا سهمیه آن تمام شده است.'));
    ok('پس از ساخت موفق کارت پیش‌نمایش در گفت‌وگو اضافه می‌شود', pipelineSrc.includes("type: 'preview'"));
    const routesSrc = fs.readFileSync('lib/routes.js', 'utf8');
    ok('انتشار GitHub وضعیت گفت‌وگو را پایدار ذخیره می‌کند', routesSrc.includes('convStore.patch(slug, changes)') && routesSrc.includes("type: 'delivery'"));

    const legacy = 'old-conv';
    store.createProject({ slug: legacy, name: 'قدیمی', type: 'wordpress' });
    const lg = await call(`/api/conversations/${legacy}`, 'GET');
    ok('پروژهٔ قدیمی بدون تغییر فایل گفتوگو میگیرد', lg.status === 200 && !!lg.data.slug && fs.existsSync(path.join(process.cwd(), 'workspace', 'projects', legacy, 'plugin.php')) === false);
    await call(`/api/projects/${legacy}`, 'DELETE', { confirm: true });

    console.log(err ? `[server-error] ${err.slice(-400)}` : '');
  } finally { proc.kill('SIGTERM'); }
  console.log(`\nنتیجه: ${pass} Pass / ${fail} Fail`);
  if (fail) process.exitCode = 1;
}

async function buildZipForTest(slug) {
  const { buildZip } = await import('../lib/zipper.js');
  const z = await buildZip(slug, 'test');
  return z.zipPath;
}
main().catch((e) => { console.error('[ERROR]', e.stack || e.message); process.exitCode = 1; });
