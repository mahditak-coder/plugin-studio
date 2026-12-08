// ذخیرهٔ پایدار گفتوگوها در پوشهٔ داخلی هر پروژه.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { writeJsonAtomic, readJson, isSafeSlug } from '../util.js';

const file = (slug) => path.join(config.workspaceDir, slug, 'conversation.json');

export function load(slug) {
  if (!isSafeSlug(slug)) return null;
  return readJson(file(slug), null);
}

export function save(slug, data) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  writeJsonAtomic(file(slug), data);
  return data;
}

export function create(slug, initial = {}) {
  const now = new Date().toISOString();
  return save(slug, {
    schemaVersion: 1, slug, step: 'intake', status: 'active', createdAt: now, updatedAt: now,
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
  return save(slug, c);
}

export function exists(slug) { return !!load(slug); }
