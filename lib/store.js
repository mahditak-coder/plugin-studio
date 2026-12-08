// ذخیرهسازی فایلمحور: تمام متادیتا در فایلهای JSON داخل workspace/projects/<slug>/.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { isSafeSlug, readJson, writeJsonAtomic } from './util.js';
import { ensureManifest } from './core/project-manager.js';

const projectDir = (slug) => path.join(config.workspaceDir, slug);
const metaFile = (slug) => path.join(projectDir(slug), 'project.json');
const chatFile = (slug) => path.join(projectDir(slug), 'chat.json');
const reportFile = (slug) => path.join(projectDir(slug), 'tests.json');

export function projectPath(slug) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  return projectDir(slug);
}

export function listProjects() {
  fs.mkdirSync(config.workspaceDir, { recursive: true });
  return fs.readdirSync(config.workspaceDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && isSafeSlug(e.name) && fs.existsSync(metaFile(e.name)))
    .map((e) => {
      ensureManifest(e.name);
      const meta = readJson(metaFile(e.name), {});
      return { slug: e.name, name: meta.name || e.name, createdAt: meta.createdAt, updatedAt: meta.updatedAt };
    })
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export function getProject(slug) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  const meta = readJson(metaFile(slug));
  if (!meta) return null;
  ensureManifest(slug);
  return { ...meta, slug, dir: projectDir(slug) };
}

export function createProject({ slug, name, type = 'wordpress' }) {
  if (!isSafeSlug(slug)) throw new Error('slug باید انگلیسی، کوچک و با خط تیره باشد');
  if (type !== 'wordpress') throw new Error('نسخهٔ حاضر فقط از افزونهٔ وردپرس پشتیبانی میکند');
  if (fs.existsSync(projectDir(slug))) throw new Error('پروژهای با این slug وجود دارد');
  const meta = {
    slug,
    name: String(name || slug).slice(0, 120),
    type,
    sessionId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    fixAttempts: 0,
  };
  fs.mkdirSync(projectDir(slug), { recursive: true });
  writeJsonAtomic(metaFile(slug), meta);
  writeJsonAtomic(chatFile(slug), []);
  writeJsonAtomic(reportFile(slug), null);
  ensureManifest(slug); // فایل معرفی پروژهٔ جدید از همان ابتدا معتبر است
  return getProject(slug);
}

export function touch(slug) {
  const meta = readJson(metaFile(slug));
  if (!meta) return;
  meta.updatedAt = new Date().toISOString();
  writeJsonAtomic(metaFile(slug), meta);
}

export function getChat(slug) {
  return readJson(chatFile(slug), []) || [];
}

export function appendChat(slug, entry) {
  const items = getChat(slug);
  items.push({ at: new Date().toISOString(), ...entry });
  // محدود به ۵۰۰ پیام آخر برای جلوگیری از رشد بیحد فایل
  writeJsonAtomic(chatFile(slug), items.slice(-500));
  touch(slug);
  return items;
}

export function getReport(slug) {
  return readJson(reportFile(slug), null);
}

export function saveReport(slug, report) {
  writeJsonAtomic(reportFile(slug), report);
  touch(slug);
  return report;
}

export function setSession(slug, sessionId) {
  const meta = readJson(metaFile(slug));
  if (!meta) return;
  meta.sessionId = sessionId;
  writeJsonAtomic(metaFile(slug), meta);
}

export function renameProject(slug, name) {
  const meta = readJson(metaFile(slug));
  if (!meta) throw new Error('پروژه یافت نشد');
  meta.name = String(name || '').slice(0, 120);
  if (!meta.name.trim()) throw new Error('نام نمیتواند خالی باشد');
  meta.updatedAt = new Date().toISOString();
  writeJsonAtomic(metaFile(slug), meta);
  return getProject(slug);
}

export function removeProject(slug) {
  if (!isSafeSlug(slug)) throw new Error('slug نامعتبر است');
  const dir = projectDir(slug);
  if (!readJson(metaFile(slug))) throw new Error('پروژه یافت نشد');
  fs.rmSync(dir, { recursive: true, force: false });
  return true;
}

export function bumpFix(slug) {
  const meta = readJson(metaFile(slug));
  if (!meta) return 0;
  meta.fixAttempts = (meta.fixAttempts || 0) + 1;
  writeJsonAtomic(metaFile(slug), meta);
  return meta.fixAttempts;
}
