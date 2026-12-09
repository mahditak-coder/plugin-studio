// ذخیرهٔ پایدار گفتوگوها. گفتوگوی بدون پروژه در workspace/conversations ذخیره میشود
// و پس از ایجاد پروژه همان فایل معتبر میماند؛ هیچ پروژهای قبل از تأیید ساخته نمیشود.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { writeJsonAtomic, readJson, isSafeSlug } from '../util.js';
import { stageFromStep, STAGES } from './stages.js';

const draftsDir = path.join(config.ROOT, 'workspace', 'conversations');

function draftFile(slug) { return path.join(draftsDir, `${slug}.json`); }
function projectFile(slug) { return path.join(config.workspaceDir, slug, 'conversation.json'); }

// فایلی که در حال حاضر معتبر است: گفتوگوهای قدیمی داخل پروژه و گفتوگوهای new در پوشهٔ جدا.
function activeFile(slug) {
  if (fs.existsSync(draftFile(slug))) return draftFile(slug);
  if (fs.existsSync(projectFile(slug))) return projectFile(slug);
  return draftFile(slug);
}

export function load(slug) {
  if (!isSafeSlug(slug)) return null;
  const c = readJson(activeFile(slug), null);
  if (!c) return null;
  c.stage = stageFromStep(c.step, c);
  c.projectSlug = c.projectSlug || null;
  c.title = c.title || 'گفتوگوی جدید';
  return c;
}

export function save(slug, data) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  const f = activeFile(slug);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  writeJsonAtomic(f, data);
  return data;
}

export function create(slug, initial = {}) {
  const now = new Date().toISOString();
  return save(slug, {
    schemaVersion: 1, slug, title: 'گفتوگوی جدید', step: 'intake', stage: STAGES.DISCOVERY,
    status: 'active', projectSlug: null, createdAt: now, updatedAt: now,
    messages: [], answers: {}, acceptedSuggestions: [], assumptions: [], questions: [],
    rounds: 0, fixRounds: 0, buildSteps: [], release: null, github: null, realTest: false,
    ...initial,
  });
}

export function append(slug, message) {
  const c = load(slug);
  if (!c) return null;
  c.messages.push({ at: new Date().toISOString(), ...message });
  c.updatedAt = new Date().toISOString();
  return save(slug, c);
}

export function patch(slug, changes) {
  const c = load(slug);
  if (!c) return null;
  Object.assign(c, changes, { updatedAt: new Date().toISOString() });
  c.stage = stageFromStep(c.step, c);
  return save(slug, c);
}

export function exists(slug) { return !!load(slug); }

export function rename(slug, title) {
  const t = String(title || '').trim().slice(0, 80);
  if (!t) throw new Error('عنوان لازم است');
  return patch(slug, { title: t });
}

export function remove(slug) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  const f = activeFile(slug);
  if (fs.existsSync(f)) fs.unlinkSync(f);
  return true;
}

// فهرست گفتوگوها؛ شامل گفتوگوهای بدون پروژه و گفتوگوهای متصل به پروژه، بدون تکرار.
export function list() {
  const seen = new Set();
  const out = [];
  const add = (f) => {
    const c = readJson(f, null);
    if (!c || !c.slug || seen.has(c.slug)) return;
    seen.add(c.slug);
    out.push({
      slug: c.slug,
      title: c.title || 'گفتوگوی جدید',
      stage: stageFromStep(c.step, c),
      step: c.step,
      status: c.status,
      projectSlug: c.projectSlug || null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      messageCount: (c.messages || []).length,
    });
  };
  if (fs.existsSync(draftsDir)) {
    for (const e of fs.readdirSync(draftsDir, { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith('.json')) add(path.join(draftsDir, e.name));
    }
  }
  if (fs.existsSync(config.workspaceDir)) {
    for (const e of fs.readdirSync(config.workspaceDir, { withFileTypes: true })) {
      if (e.isDirectory()) add(path.join(config.workspaceDir, e.name, 'conversation.json'));
    }
  }
  return out.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}
