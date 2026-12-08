// مدیریت کارها: یک عملیات تغییردهنده در هر لحظه برای هر پروژه؛ وضعیتها روی دیسک میمانند.
import crypto from 'node:crypto';
import path from 'node:path';
import { config } from '../config.js';
import { emit } from '../events.js';
import { isSafeSlug, readJson, writeJsonAtomic } from '../util.js';
import { appendActivity } from './project-manager.js';

const active = new Map();
const file = (slug) => path.join(config.workspaceDir, slug, 'jobs.json');

export function listJobs(slug) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  return readJson(file(slug), []) || [];
}
export function getJob(slug, id) {
  return listJobs(slug).find((j) => j.id === id) || null;
}
export function isActive(slug) { return active.has(slug); }

function save(slug, jobs) { writeJsonAtomic(file(slug), jobs.slice(-200)); }

export async function start(slug, kind, task, { onEvent = () => {} } = {}) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  if (active.has(slug)) {
    const err = new Error(`عملیات دیگری روی پروژهٔ ${slug} در حال اجرا است`);
    err.status = 'BLOCKED';
    return { ok: false, status: 'BLOCKED', message: err.message, details: [], artifacts: [], errors: [err.message] };
  }
  const id = `job_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const job = { id, slug, kind, status: 'RUNNING', startedAt: new Date().toISOString(), finishedAt: null, events: [], result: null };
  const jobs = listJobs(slug); jobs.push(job); save(slug, jobs);
  const control = { cancelled: false, cancel() { this.cancelled = true; } };
  active.set(slug, control);
  emit(slug, { kind: 'job', status: 'RUNNING', jobId: id, operation: kind });
  appendActivity(slug, { kind: 'job', message: `شروع ${kind}`, status: 'RUNNING', jobId: id });

  const wrapped = (ev) => {
    job.events.push({ at: new Date().toISOString(), ...ev });
    if (job.events.length > 120) job.events.shift();
    emit(slug, { ...ev, jobId: id });
    onEvent(ev);
  };

  let result;
  try {
    result = await task({ jobId: id, onEvent: wrapped, isCancelled: () => control.cancelled, cancel: () => control.cancel() });
    const status = control.cancelled ? 'CANCELLED' : (result?.status || (result?.ok === false ? 'FAIL' : 'PASS'));
    job.status = status; job.result = result || null;
  } catch (e) {
    result = { ok: false, status: 'FAIL', message: e.message, details: [], artifacts: [], errors: [e.message] };
    job.status = 'FAIL'; job.result = result;
    wrapped({ kind: 'error', text: e.message });
  } finally {
    job.finishedAt = new Date().toISOString();
    const all = listJobs(slug).map((j) => (j.id === id ? job : j));
    save(slug, all);
    active.delete(slug);
    emit(slug, { kind: 'job', status: job.status, jobId: id, operation: kind });
    appendActivity(slug, { kind: 'job', message: `پایان ${kind}: ${job.status}`, status: job.status, jobId: id });
  }
  return { ...result, jobId: id, status: job.status };
}

export function cancel(slug, jobId = null) {
  const control = active.get(slug);
  if (!control) return { ok: false, status: 'NOT_RUN', message: 'هیچ عملیاتی در حال اجرا نیست' };
  control.cancel();
  if (control.cancelFn) control.cancelFn();
  appendActivity(slug, { kind: 'cancel', message: 'درخواست توقف ارسال شد', status: 'CANCELLED', jobId });
  return { ok: true, status: 'CANCELLED', message: 'درخواست توقف ارسال شد' };
}

export function registerCancel(slug, fn) {
  const control = active.get(slug);
  if (control) control.cancelFn = fn;
}
