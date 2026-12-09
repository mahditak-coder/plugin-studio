// هماهنگکنندهٔ گفتوگو: مراحل، تصمیم گام بعد و ذخیرهٔ وضعیت.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { brief } from '../github-delivery.js';
import { isSafeSlug } from '../util.js';
import * as store from './store.js';
import * as projects from '../store.js';
import * as pm from '../core/project-manager.js';
import * as orchestrator from '../core/orchestrator.js';
import { analyze } from './intake.js';
import { buildQuestions, buildSuggestions, assumptionsFor, shouldAsk, MAX_QUESTIONS_PER_ROUND } from './clarifier.js';
import { summarizePlan } from './plan-summary.js';
import * as pipeline from './pipeline.js';
import { getEngine } from './engine-bridge.js';
import { classifyIntent } from './intent.js';
import { friendlyError } from './real-engine.js';
import { emit } from '../events.js';
import { STEP_FA, resultMessage } from './messages.js';

function slugFromIdea(idea) {
  const ascii = String(idea || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20);
  return `${ascii || 'project'}-${crypto.randomBytes(3).toString('hex')}`;
}

function push(slug, msg) { return store.append(slug, { role: 'studio', ...msg }); }
function stepText(step) { return STEP_FA[step] || step; }

export async function start({ idea } = {}) {
  const text = String(idea || '').trim();
  if (!text) throw new Error('ایده لازم است');
  const slug = slugFromIdea(text);
  // گفتوگوی جدید هیچ پروژهای ایجاد نمیکند؛ پروژه فقط پس از تأیید صریح نقشه ساخته میشود.
  const conv = store.create(slug, { idea: text });
  emit(slug, { kind: 'conversation-step', step: 'message', status: 'PASS', detail: 'پیام دریافت شد' });
  emit(slug, { kind: 'conversation-step', step: 'analysis', status: 'RUNNING', detail: 'در حال تحلیل ایده با هوش مصنوعی' });
  let a;
  try {
    a = await analyze(text, { engine: getEngine() });
  } catch (e) {
    const reason = friendlyError(e);
    store.patch(slug, { step: 'blocked', status: 'blocked', blocked: true, error: reason });
    push(slug, { type: 'error', text: `استودیو نتوانست ایدهٔ تو را با مدل تحلیل کند. ${reason} هیچ طرح یا پروژهای ساخته نشد.` });
    return store.load(slug);
  }
  const questions = buildQuestions({ analysis: a.analysis, detected: a.detected, idea: text });
  const suggestions = buildSuggestions({ analysis: a.analysis, detected: a.detected });
  const assumptions = assumptionsFor({ analysis: a.analysis, detected: a.detected });
  const title = String(a.detected?.subtypeName || a.detected?.productName || text).slice(0, 60);
  store.patch(slug, { title, detected: a.detected, recipes: a.recipes, analysis: a.analysis, questions, suggestions, assumptions, rounds: 1, smartUsed: a.smartUsed, status: 'active' });
  push(slug, { type: 'text', text: a.analysis.summary });
  if (!a.smartUsed) push(slug, { type: 'text', text: 'تحلیل هوشمند در دسترس نبود؛ سؤالها از روی گزینههای موجود ساخته شدند.' });
  if (shouldAsk({ questions, round: 1, analysis: a.analysis })) {
    emit(slug, { kind: 'conversation-step', step: 'ambiguity', status: 'RUNNING', detail: 'در حال بررسی ابهامها' });
    store.patch(slug, { step: 'clarifying' });
    push(slug, { type: 'questions', questions: questions.slice(0, MAX_QUESTIONS_PER_ROUND) });
  } else if (suggestions.length) {
    store.patch(slug, { step: 'needs_decision' });
    push(slug, { type: 'suggestions', suggestions });
  } else {
    await makePlan(slug);
  }
  return store.load(slug);
}

export async function answer({ slug, id, value }) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  const answers = { ...(c.answers || {}), [String(id).slice(0, 40)]: String(value || '').slice(0, 300) };
  store.patch(slug, { answers, rounds: (c.rounds || 0) + 1 });
  push(slug, { role: 'user', type: 'answer', text: String(value || '') });
  const remaining = (c.questions || []).filter((q) => q.id !== String(id));
  store.patch(slug, { questions: remaining });
  if (remaining.length && (c.rounds || 0) < 3) {
    push(slug, { type: 'questions', questions: remaining.slice(0, MAX_QUESTIONS_PER_ROUND) });
  } else if (c.suggestions?.length) {
    store.patch(slug, { step: 'needs_decision' });
    push(slug, { type: 'suggestions', suggestions: c.suggestions });
  } else {
    await makePlan(slug);
  }
  return store.load(slug);
}

export async function suggestion({ slug, action, id }) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  if (action === 'accept') {
    const s = (c.suggestions || []).find((x) => x.id === id);
    store.patch(slug, { acceptedSuggestions: [...(c.acceptedSuggestions || []), s || { id }] });
    push(slug, { role: 'user', type: 'text', text: `پذیرفتم: ${s?.text || ''}` });
  } else {
    push(slug, { role: 'user', type: 'text', text: 'با درخواست خودم ادامه میدهم.' });
  }
  await makePlan(slug);
  return store.load(slug);
}

export async function makePlan(slug, overrides = {}) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  const detected = c.detected || {};
  const typeId = overrides.typeId || detected.typeId || 'wordpress-basic';
  const subtype = overrides.subtype || detected.subtypeId || 'wordpress-basic';
  const caps = [...new Set([...(c.recipes || []).map((r) => r.id || r), ...(c.answers ? Object.keys(c.answers) : [])])].filter((x) => typeof x === 'string').slice(0, 12);
  emit(slug, { kind: 'conversation-step', step: 'planning', status: 'RUNNING', detail: 'در حال آمادهسازی طرح پیشنهادی' });
  let plan;
  const engine = getEngine();
  if (engine && typeof engine.makePlan === 'function') {
    try {
      const modelPlan = await engine.makePlan({ slug, idea: c.idea, detected, answers: c.answers || {}, capabilities: caps, subtype });
      plan = { id: 'plan-' + Date.now().toString(36), subtype, capabilities: caps, idea: c.idea, files: [], ...modelPlan };
    } catch (e) {
      const reason = friendlyError(e);
      store.patch(slug, { step: 'blocked', status: 'blocked', blocked: true, error: reason });
      push(slug, { type: 'error', text: `نتوانستم طرح را با مدل آماده کنم. ${reason}` });
      return store.load(slug);
    }
  } else {
    try {
      const out = await orchestrator.createPlan(slug, { idea: c.idea, typeId, subtype, capabilities: caps, language: 'fa' });
      plan = out.ok ? out.artifacts?.[0] : null;
    } catch { plan = null; }
    plan = plan || { id: 'plan-' + Date.now().toString(36), subtype, capabilities: caps, idea: c.idea, files: [] };
  }
  // قبل از تأیید کاربر هیچ پوشهٔ پروژهای ساخته نمیشود؛ نوشتن plan در پروژه اختیاری است.
  try {
    const m = pm.getManifest(slug) || {};
    pm.updateManifest(slug, { target: typeId, subtype, product: { ...(m.product || {}), title: c.idea?.slice(0, 100) || c.slug } });
    pm.savePlan(slug, plan);
  } catch {}
  const assumptions = [...(c.assumptions || []), ...assumptionsFor({ answers: c.answers })];
  const card = summarizePlan(plan, { assumptions, providerId: c.providerId, subtypeName: detected.subtypeName });
  push(slug, { type: 'text', text: 'برداشت من از خواستهات روشن شد. قبل از شروع ساخت، امکانات و نحوهٔ عملکرد محصول را با هم نهایی میکنیم.' });
  store.patch(slug, { step: 'awaiting_plan', stage: 'AWAITING_APPROVAL', plan, card, assumptions: [...new Set(assumptions)] });
  emit(slug, { kind: 'conversation-step', step: 'awaiting_plan', status: 'PASS', detail: 'منتظر تأیید تو' });
  push(slug, { type: 'plan', card, technical: plan });
  return store.load(slug);
}

export async function approvePlan(slug) {
  const c = store.load(slug);
  if (!c || c.step !== 'awaiting_plan') throw new Error('نقشهای برای تأیید وجود ندارد');
  // ایجاد پروژهٔ واقعی تنها پس از تأیید صریح کاربر.
  if (!projects.getProject(slug)) {
    projects.createProject({ slug, name: String(c.idea || slug).slice(0, 100), type: 'wordpress' });
    try {
      const m = pm.getManifest(slug) || {};
      pm.updateManifest(slug, { target: c.detected?.typeId || 'wordpress-basic', subtype: c.detected?.subtypeId || 'wordpress-basic', product: { ...(m.product || {}), title: String(c.idea || slug).slice(0, 100) } });
      if (c.plan) pm.savePlan(slug, c.plan);
      // سند خلاصهٔ محصول، یک فایل واقعی و قابل بستهبندی است (نه conversation.json).
      fs.writeFileSync(path.join(config.workspaceDir, slug, 'PROJECT-BRIEF.md'), brief(slug, { idea: c.idea, assumptions: c.assumptions || [], answers: c.answers || {} }));
    } catch {}
  }
  emit(slug, { kind: 'conversation-step', step: 'approval', status: 'PASS', detail: 'تأیید شد، آغاز ساخت' });
  // طرح ذخیره‌شده رسماً تأیید می‌شود تا مسیر تولید Adapter مجاز باشد.
  try { if (c.plan) pm.savePlan(slug, { ...c.plan, approvedAt: new Date().toISOString() }); } catch {}
  store.patch(slug, { step: 'building', stage: 'BUILDING', projectSlug: slug, approvedAt: new Date().toISOString() });
  push(slug, { role: 'user', type: 'text', text: 'نقشه را تأیید میکنم.' });
  let out = await pipeline.runPipeline(slug);
  let guard = 0;
  while (guard++ < 3) {
    const cur = store.load(slug);
    if (cur.step !== 'needs_decision' || (cur.fixRounds || 0) >= 3 || !(cur.buildSteps || []).some((x) => x.status === 'FAIL')) break;
    out = await pipeline.runPipeline(slug);
  }
  return store.load(slug);
}

export async function message({ slug, text }) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  const t = String(text || '').trim();
  push(slug, { role: 'user', type: 'text', text: t });
  if (c.step === 'awaiting_plan' || c.step === 'clarifying' || c.step === 'needs_decision') {
    await makePlan(slug, { idea: t });
    return store.load(slug);
  }
  if (c.step === 'preview' || c.step === 'delivered' || c.step === 'needs_decision') {
    const intent = classifyIntent(t);
    // پیام مشورتی/سؤال/درخواست توضیح نباید ساخت یا تست تازهای را آغاز کند.
    if (intent === 'stop') { pipeline.stop(slug); push(slug, { type: 'text', text: 'ساخت متوقف شد. کار انجامشده باقی ماند.' }); return store.load(slug); }
    if (intent !== 'change') {
      const hint = intent === 'github'
        ? 'برای ذخیرهٔ سورس، ابتدا پیشنمایش را تأیید کن تا گزینهٔ GitHub فعال شود.'
        : intent === 'output'
          ? 'فایل محصول از دکمهٔ «دریافت فایل» در صفحهٔ تحویل قابل دانلود است.'
          : 'پیشنمایش آماده است. اگر تغییری میخواهی، آن را بهصورت دستور بگو (مثلاً «دکمهٔ ثبت را پایین جدول بگذار»).';
      push(slug, { type: 'text', text: hint });
      return store.load(slug);
    }
    store.patch(slug, { step: 'change', changeRequest: t, version: bumpVersion(c.version || '1.0.0', 'patch') });
    const engine = getEngine();
    if (engine && typeof engine.revise === 'function') {
      try {
        const r = await engine.revise({ slug, request: t });
        if (!r.ok) {
          store.patch(slug, { step: 'needs_decision', status: r.status === 'BLOCKED' ? 'blocked' : 'active', blocked: r.status === 'BLOCKED', error: r.message });
          push(slug, { type: 'error', text: r.message });
          return store.load(slug);
        }
        push(slug, { type: 'text', text: `${r.message} ${r.tests?.failed ? `${r.tests.failed} تست ناموفق باقی ماند.` : 'تستها دوباره اجرا شدند.'}` });
        store.patch(slug, { step: 'preview', status: 'active' });
        return store.load(slug);
      } catch (e) {
        const reason = friendlyError(e);
        store.patch(slug, { step: 'needs_decision', status: 'blocked', blocked: true, error: reason });
        push(slug, { type: 'error', text: reason });
        return store.load(slug);
      }
    }
    push(slug, { type: 'text', text: `تغییر موردنظر ثبت شد: ${t.slice(0, 160)}. دوباره ساخته و تست میکنم.` });
    await pipeline.runPipeline(slug);
    return store.load(slug);
  }
  if (c.step === 'stopped') { await pipeline.resume(slug); return store.load(slug); }
  return store.load(slug);
}

function bumpVersion(v, kind) {
  const [a, b, c] = String(v || '1.0.0').split('.').map((x) => Number(x) || 0);
  return kind === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
}

export async function approveFinal(slug) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  if ((c.buildSteps || []).some((s) => s.status === 'FAIL')) throw new Error('تا رفع خطا نمیتوانم تحویل دهم');
  store.patch(slug, { step: 'awaiting_final', finalApprovedAt: new Date().toISOString() });
  push(slug, { type: 'final', version: c.version || '1.0.0', text: 'پیشنمایش را تأیید کردی. نام مخزن و نسخه را مشخص کن.' });
  return store.load(slug);
}

export async function stop(slug) { pipeline.stop(slug); push(slug, { type: 'text', text: 'ساخت متوقف شد. کار انجامشده باقی ماند.' }); return store.load(slug); }
export async function resume(slug) { pipeline.resume(slug); await pipeline.runPipeline(slug); return store.load(slug); }

export async function markRealTest(slug, done) {
  const c = store.load(slug);
  if (!c || done !== true) throw new Error('فقط کاربر میتواند این گزینه را بزند');
  store.patch(slug, { realTest: true, realTestAt: new Date().toISOString() });
  pm.updateManifest(slug, { realTest: true, realTestAt: new Date().toISOString() });
  push(slug, { type: 'text', text: 'تست واقعی توسط شما ثبت شد.' });
  return store.load(slug);
}

export async function nextVersion(slug) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  const version = bumpVersion(c.version || '1.0.0', 'minor');
  store.patch(slug, { version, step: 'change' });
  push(slug, { type: 'text', text: `نسخهٔ بعدی پیشنهادی: ${version}. همان مخزن استفاده میشود.` });
  return store.load(slug);
}

export function get(slug) { return store.load(slug); }
export async function createForLegacy(slug) {
  if (!projects.getProject(slug)) throw new Error('پروژه یافت نشد');
  if (store.exists(slug)) return store.load(slug);
  const m = pm.getManifest(slug) || {};
  const c = store.create(slug, { idea: m.name || slug, step: m.status === 'READY' ? 'preview' : 'intake', detected: { typeId: m.target, subtypeId: m.subtype } });
  push(slug, { type: 'text', text: 'گفتوگوی جدیدی به این پروژه متصل شد؛ فایلها تغییری نکردند.' });
  return c;
}
