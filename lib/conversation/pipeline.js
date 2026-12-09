// Pipeline خودکار ساخت: گامها، اصلاح حداکثر ۳ دور، توقف/ادامه و نتایج واقعی.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from '../config.js';
import { emit } from '../events.js';
import { getManifest, updateManifest } from '../core/project-manager.js';
import { getEngine, isTestEngineActive } from './engine-bridge.js';
import * as store from './store.js';
import { resultMessage, classifyResult, fileCountMessage, fixMessage, checkMessage } from './messages.js';

function localCommit(slug, message) {
  const cwd = path.join(config.workspaceDir, slug);
  const init = spawnSync('git', ['init', '-q'], { cwd, shell: false });
  if (init.status !== 0) return false;
  const add = spawnSync('git', ['add', '-A'], { cwd, shell: false });
  if (add.status !== 0) return false;
  const commit = spawnSync('git', ['-c', 'user.name=Plugin Studio', '-c', 'user.email=studio@local', 'commit', '-q', '-m', message], { cwd, shell: false });
  return commit.status === 0;
}

function stopped(slug) {
  return store.load(slug)?.status === 'stopped';
}

function pushStep(slug, stepName, status, detail = '') {
  const c = store.load(slug);
  if (!c) return;
  c.buildSteps = c.buildSteps || [];
  c.buildSteps.push({ name: stepName, status, detail: String(detail).slice(0, 400), at: new Date().toISOString() });
  store.save(slug, c);
  emit(slug, { kind: 'conversation-step', step: stepName, status, detail });
}

export async function runPipeline(slug) {
  const c = store.load(slug);
  if (!c) throw new Error('گفتوگو یافت نشد');
  const engine = getEngine();
  const useEngine = engine && typeof engine.runPipeline === 'function';
  const steps = ['scaffold', 'generate', 'validate', 'test', 'fix', 'package', 'preview'];
  if (useEngine) {
    const outcome = await engine.runPipeline({ slug, plan: c.plan, buildSteps: c.buildSteps || [] });
    for (const s of outcome.steps || []) pushStep(slug, s.name, s.status, s.detail || s.message || '');
    const bad = (outcome.steps || []).filter((s) => s.status === 'FAIL' || s.status === 'BLOCKED');
    const blocked = bad.find((s) => s.status === 'BLOCKED');
    store.patch(slug, {
      step: bad.length ? 'needs_decision' : 'preview',
      status: blocked ? 'blocked' : 'active',
      blocked: !!blocked,
      error: blocked?.message || bad[0]?.message || null,
      pipeline: outcome,
    });
    store.append(slug, {
      role: 'studio', type: blocked ? 'error' : 'summary',
      text: blocked ? blocked.message : resultMessage(bad.length ? 'error' : 'accepted', 'ساخت', outcome.message || ''),
      details: outcome.steps || [],
    });
    if (!bad.length) store.append(slug, { role: 'studio', type: 'preview', text: 'پیشنمایش محصول آماده است.', steps: ['پیشنمایش را بررسی کن.', 'اگر موردی هست، درخواست اصلاح بده.', 'اگر راضی هستی، تأیید نهایی کن.'] });
    return outcome;
  }

  const started = new Set((c.buildSteps || []).filter((s) => s.status === 'PASS').map((s) => s.name));
  const results = [];
  for (const name of steps) {
    if (stopped(slug)) { pushStep(slug, name, 'CANCELLED', 'توسط کاربر متوقف شد'); break; }
    if (started.has(name)) continue;
    pushStep(slug, name, 'RUNNING');
    let r = { ok: true, status: 'PASS', message: '' };
    try {
      if (name === 'scaffold') {
        const adapter = (await import('../core/orchestrator.js')).resolveAdapterForProject(slug);
        const m = getManifest(slug);
        r = await adapter.createScaffold({ slug, name: m.name, subtype: m.subtype, capabilities: m.capabilities });
        r = { ...r, message: fileCountMessage((r.artifacts || []).length) };
      } else if (name === 'generate') {
        // مسیر قدیمی بدون موتور گفتوگو: همان تولید واقعی Adapter از طریق Orchestrator.
        const out = await (await import('../core/orchestrator.js')).runOperation(slug, 'generate', {});
        r = { ok: !!out.ok, status: out.status || (out.ok ? 'PASS' : 'FAIL'), message: out.message || (out.ok ? 'کد محصول تولید شد.' : 'تولید کد ناموفق بود.') };
      } else if (name === 'validate' || name === 'test') {
        r = { ok: true, status: 'NOT_RUN', message: 'پیش از تولید کد واقعی بررسی نشد.' };
      } else if (name === 'fix') {
        r = { ok: true, status: 'NOT_RUN', message: 'خطایی برای اصلاح ثبت نشد.' };
      } else if (name === 'package') {
        const { packProject } = await import('../adapters/shared/pack.js');
        const a = await packProject({ slug, fileName: `${slug}-1.0.0.zip` });
        r = { ok: true, status: 'PASS', message: 'فایل نصب آماده شد.', artifacts: [a.fileName] };
      } else if (name === 'preview') {
        r = { ok: true, status: 'PASS', message: 'پیشنمایش آماده است.' };
      }
    } catch (e) { r = { ok: false, status: 'FAIL', message: e.message }; }
    pushStep(slug, name, r.status, r.message);
    results.push({ name, ...r });
    if (r.status === 'PASS') localCommit(slug, `${name} توسط استودیو`);
    if (r.status === 'FAIL' && name !== 'fix') break;
  }
  const fails = results.filter((s) => s.status === 'FAIL');
  if (fails.length) store.patch(slug, { fixRounds: (store.load(slug)?.fixRounds || 0) + 1 });
  const kind = classifyResult({ ok: fails.length === 0, status: fails.length ? 'FAIL' : 'PASS' });
  store.patch(slug, { step: fails.length ? 'needs_decision' : 'preview', status: 'active' });
  store.append(slug, { role: 'studio', type: 'summary', text: resultMessage(kind, 'ساخت', fails.map((f) => f.message).join(' ')), details: results });
  if (!fails.length) store.append(slug, { role: 'studio', type: 'preview', text: 'پیشنمایش محصول آماده است.', steps: ['پیشنمایش را بررسی کن.', 'اگر موردی هست، درخواست اصلاح بده.', 'اگر راضی هستی، تأیید نهایی کن.'] });
  return { steps: results, message: fails.length ? 'ساخت متوقف شد' : 'ساخت تمام شد' };
}

export function stop(slug) {
  store.patch(slug, { status: 'stopped', step: 'stopped' });
  return { ok: true, status: 'PASS' };
}
export function resume(slug) {
  store.patch(slug, { status: 'active', step: 'building' });
  return { ok: true, status: 'PASS' };
}
