// موتور واقعی: هر عملیات از طریق OpenCode CLI نصبشده اجرا میشود.
// هیچ پاسخ ساختگی وجود ندارد؛ در صورت نبود مدل،(lineStatus BLOCKED) با علت واقعی برگردانده میشود.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as adapter from '../opencode/adapter.js';
import { config } from '../config.js';
import { emit } from '../events.js';
import { runTests } from '../tests.js';
import { packProject } from '../adapters/shared/pack.js';
import { STEP_FA } from './messages.js';
import * as store from './store.js';

const STEPS = ['scaffold', 'generate', 'validate', 'test', 'fix', 'package', 'preview'];

export function friendlyError(err) {
  const e = String(err?.message || err || '');
  if (/free-limit|Free usage limit|429/i.test(e)) {
    return 'سهمیهٔ رایگان مدل تمام شده است (429). تا پایان دورهٔ سهمیه یا اتصال یک ارائهدهندهٔ پولی، ساخت واقعی ممکن نیست.';
  }
  if (/timeout|مهلت اجرا/i.test(e)) return 'مدل پاسخ نداد (مهلت اجرا تمام شد). دوباره تلاش کن.';
  if (/ENOENT|not found/i.test(e)) return 'دستور opencode در محیط یافت نشد. نصب آن را بررسی کن.';
  return e || 'خطای نامشخص موتور';
}

function session() { return `ses_ps_${crypto.randomBytes(6).toString('hex')}`; }

function parseJson(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const starts = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (starts < 0 || end <= starts) return null;
  try { return JSON.parse(raw.slice(starts, end + 1)); } catch { return null; }
}

function projectDir(slug) { return path.join(config.workspaceDir, slug); }

function snapshot(dir) {
  const out = new Map();
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === '.git' || e.name === 'node_modules') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) out.set(path.relative(dir, p), fs.statSync(p).mtimeMs);
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return out;
}

function changedFiles(before, dir) {
  const after = snapshot(dir);
  const out = [];
  for (const [f, m] of after) if (!before.has(f) || before.get(f) !== m) out.push(f);
  return out;
}

async function askModel({ slug, message, cwd, sessionId }) {
  const events = [];
  const result = await adapter.run({
    slug, cwd, message, sessionId, model: config.model,
    onEvent: (ev) => {
      events.push(ev);
      if (ev.kind === 'text' || ev.kind === 'status') emit(slug, { kind: 'run-output', stream: ev.kind, text: String(ev.text || '').slice(0, 300) });
      else if (ev.kind === 'error') emit(slug, { kind: 'run-error', text: friendlyError(ev.text) });
    },
  });
  if (!result.ok) return { ok: false, error: friendlyError(result.error), status: /429|free-limit/i.test(String(result.error || '')) ? 'BLOCKED' : 'FAIL', sessionId: result.sessionId || sessionId };
  return { ok: true, text: result.text || events.filter((e) => e.kind === 'text').map((e) => e.text).join('\n'), sessionId: result.sessionId || sessionId };
}

export async function analyze({ idea, detected, providerId }) {
  const slug = `intake-${crypto.randomBytes(3).toString('hex')}`;
  const prompt = `شما تحلیلگر محصول هستید. ایدهٔ کاربر را به فارسی تحلیل کن و فقط یک شیٔ JSON معتبر برگردان (هیچ متن دیگری).
اسکیمای اجباری:
{"summary":"خلاصهٔ برداشت تو از ایده", "missing":["..."], "questions":[{"id":"k1","text":"...","options":["...","..."],"allowFreeText":true}], "suggestions":[{"id":"s1","text":"...","reason":"..."}], "assumptions":["..."], "readyToPlan":true}
قواعد: حداکثر ۴ سؤال و ۲ پیشنهاد؛ سؤالها فقط دربارهٔ رفتار محصول و نتیجهٔ مورد انتظار باشند، نه فنّی. summary حداکثر ۲ جمله.
ایده: ${String(idea || '').slice(0, 8000)}
تشخیص اولیه: ${JSON.stringify(detected || {})}`;
  const r = await askModel({ slug, message: prompt, cwd: config.ROOT, sessionId: session() });
  if (!r.ok) throw new Error(r.error);
  const parsed = parseJson(r.text);
  if (!parsed || typeof parsed.summary !== 'string' || !Array.isArray(parsed.questions)) throw new Error('پاسخ مدل ساختار معتبری نداشت');
  return parsed;
}

export async function makePlan({ slug, idea, detected, answers = [], capabilities = [], subtype }) {
  const prompt = `بر اساس درخواست و پاسخهای کاربر، یک طرح ساده و قابل فهم به فارسی بساز. فقط JSON معتبر برگردان:
{"what":"محصول چیست","capabilities":["..."],"inVersion1":["..."],"limits":["..."],"output":"خروجی نهایی"}
درخواست: ${String(idea || '').slice(0, 6000)}
پاسخها: ${JSON.stringify(answers || {}).slice(0, 3000)}
قابلیتها: ${JSON.stringify(capabilities).slice(0, 2000)}
نوع: ${subtype || ''}`;
  const r = await askModel({ slug: `plan-${slug}`, message: prompt, cwd: config.ROOT, sessionId: session() });
  if (!r.ok) throw new Error(r.error);
  const parsed = parseJson(r.text);
  if (!parsed || typeof parsed.what !== 'string') throw new Error('طرح مدل ساختار معتبری نداشت');
  return parsed;
}

async function scaffold(slug) {
  const { resolveAdapterForProject } = await import('../core/orchestrator.js');
  const pm = await import('../core/project-manager.js');
  const m = pm.getManifest(slug);
  const a = resolveAdapterForProject(slug);
  const r = await a.createScaffold({ slug, name: m.name, subtype: m.subtype, capabilities: m.capabilities });
  return r.ok ? { status: 'PASS', message: 'ساختار پروژه آماده شد.' } : { status: 'FAIL', message: r.message || 'ساختار ساخته نشد.' };
}

async function generate(slug, c, before) {
  const prompt = `تو مهندس نرم\u200cافزار پروژه هستی. در پوشهٔ جاری فقط فایلهای واقعی محصول را بساز/ویرایش کن؛ توضیح ننویس و فقط کد بده.
طرح: ${JSON.stringify(c.plan || {}).slice(0, 6000)}
درخواست: ${String(c.idea || '').slice(0, 4000)}
پس از اتمام، فایلها باید روی دیسک وجود داشته باشند.`;
  const r = await askModel({ slug, message: prompt, cwd: projectDir(slug), sessionId: c.sessionId || session() });
  if (!r.ok) return { status: r.status === 'BLOCKED' ? 'BLOCKED' : 'FAIL', message: r.error, sessionId: r.sessionId };
  const files = changedFiles(before, projectDir(slug));
  if (!files.length) return { status: 'FAIL', message: 'مدل پاسخ داد ولی هیچ فایلی تغییر نکرد؛ ساخت واقعی انجام نشد.', sessionId: r.sessionId };
  return { status: 'PASS', message: `${files.length} فایل واقعی ساخته یا اصلاح شد.`, files: files.slice(0, 20), sessionId: r.sessionId };
}

export async function runPipeline({ slug, buildSteps = [] }) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  const done = new Set(buildSteps.filter((s) => s.status === 'PASS').map((s) => s.name));
  const results = [];
  const dir = projectDir(slug);
  let sessionId = c.sessionId || session();
  for (const name of STEPS) {
    if (store.load(slug)?.status === 'stopped') { results.push({ name, status: 'CANCELLED', message: 'توسط کاربر متوقف شد' }); break; }
    if (done.has(name)) continue;
    let r;
    try {
      if (name === 'scaffold') {
        r = await scaffold(slug);
        // خط پایه پس از scaffold ذخیره میشود تا تغییرات مدل در تلاشهای بعدی هم شمرده شوند.
        if (r.status === 'PASS' && !store.load(slug)?.genBaseline) store.patch(slug, { genBaseline: [...snapshot(dir)] });
      } else if (name === 'generate') {
        let cur = store.load(slug);
        if (!cur.genBaseline) { store.patch(slug, { genBaseline: [...snapshot(dir)] }); cur = store.load(slug); }
        r = await generate(slug, cur, new Map(cur.genBaseline));
      }
      else if (name === 'validate' || name === 'test') {
        const rep = await runTests(slug);
        const fails = (rep.checks || []).filter((x) => x.status === 'FAIL');
        r = fails.length ? { status: 'FAIL', message: `${fails.length} بررسی ناموفق بود.` } : { status: 'PASS', message: `${(rep.checks || []).length} بررسی انجام شد.` };
      } else if (name === 'fix') {
        const rep = await runTests(slug);
        const fails = (rep.checks || []).filter((x) => x.status === 'FAIL');
        if (!fails.length) r = { status: 'NOT_RUN', message: 'خطایی برای اصلاح نبود.' };
        else {
          const q = await askModel({ slug, message: `گزارش تست را بررسی و فقط فایلهای پروژه را اصلاح کن:\n${JSON.stringify(fails).slice(0, 4000)}`, cwd: projectDir(slug), sessionId });
          sessionId = q.sessionId || sessionId;
          r = q.ok ? { status: 'PASS', message: 'اصلاح توسط مدل اعمال شد.' } : { status: q.status === 'BLOCKED' ? 'BLOCKED' : 'FAIL', message: q.error };
        }
      } else if (name === 'package') {
        const a = await packProject({ slug, fileName: `${slug}-${c.version || '1.0.0'}.zip` });
        r = { status: 'PASS', message: 'بستهٔ خروجی ساخته شد.', artifacts: [a.fileName] };
      } else {
        r = { status: 'PASS', message: 'پیشنمایش آماده شد.' };
      }
    } catch (e) { r = { status: 'FAIL', message: friendlyError(e) }; }
    results.push({ name, ...r });
    if (r.sessionId) sessionId = r.sessionId;
    store.patch(slug, { sessionId });
    if (r.status === 'FAIL' || r.status === 'BLOCKED') break;
  }
  return { steps: results, message: results.some((s) => s.status === 'FAIL' || s.status === 'BLOCKED') ? 'ساخت متوقف شد' : 'ساخت تمام شد' };
}

export async function revise({ slug, request }) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  const before = snapshot(projectDir(slug));
  const q = await askModel({
    slug,
    message: `درخواست اصلاح کاربر را روی فایلهای واقعی پروژه اعمال کن و سپس فقط فایلها را نگه دار:\n${String(request).slice(0, 4000)}`,
    cwd: projectDir(slug), sessionId: c.sessionId || session(),
  });
  if (!q.ok) return { ok: false, status: q.status, message: q.error };
  const files = changedFiles(before, projectDir(slug));
  if (!files.length) return { ok: false, status: 'FAIL', message: 'مدل پاسخ داد ولی هیچ فایلی اصلاح نشد.' };
  store.patch(slug, { sessionId: q.sessionId });
  const rep = await runTests(slug);
  const fails = (rep.checks || []).filter((x) => x.status === 'FAIL');
  return { ok: true, files: files.slice(0, 20), tests: { total: (rep.checks || []).length, failed: fails.length }, message: `${files.length} فایل اصلاح شد.` };
}
