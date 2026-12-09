// پاکسازی فضای کاری با نسخهٔ پشتیبان قابل بازیابی.
// فقط workspace/projects، workspace/conversations و workspace/tmp را لمس میکند؛
// تنظیمات، اعتبارنامهها (.env، ai-preview.json) و سورس استودیو دستنخورده میمانند.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../lib/config.js';
import * as projects from '../lib/store.js';
import * as convStore from '../lib/conversation/store.js';

const ws = path.join(config.ROOT, 'workspace');
const projectsDir = path.join(ws, 'projects');
const convDir = path.join(ws, 'conversations');
const tmpDir = path.join(ws, 'tmp');
const backups = path.join(ws, 'backups');

function count(dir) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir, { withFileTypes: true }).length;
}

function empty(dir) {
  if (!fs.existsSync(dir)) { fs.mkdirSync(dir, { recursive: true }); return; }
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    fs.rmSync(path.join(dir, e.name), { recursive: true, force: true });
  }
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.join(backups, stamp);
fs.mkdirSync(backupDir, { recursive: true });
const before = { projects: count(projectsDir), conversations: count(convDir), tmp: count(tmpDir) };

for (const [src, name] of [[projectsDir, 'projects'], [convDir, 'conversations'], [tmpDir, 'tmp']]) {
  if (fs.existsSync(src)) fs.cpSync(src, path.join(backupDir, name), { recursive: true, force: true });
}
fs.writeFileSync(path.join(backupDir, 'backup.json'), JSON.stringify({
  createdAt: new Date().toISOString(),
  reason: 'فضای کاری تمیز برای تجربهٔ گفتوگومحور',
  counts: before,
  restoredBy: 'cp -a workspace/backups/<stamp>/projects/. workspace/projects/ سپس conversations/.',
}, null, 2));

empty(projectsDir);
empty(convDir);
empty(tmpDir);

const after = {
  projects: projects.listProjects().length,
  conversations: convStore.list().length,
  activeProjectDirs: count(projectsDir),
  conversationFiles: count(convDir),
};
const keep = {
  env: fs.existsSync(path.join(config.ROOT, '.env')),
  previewKey: fs.existsSync(path.join(ws, 'ai-preview.json')),
  sourceIndex: fs.existsSync(path.join(config.ROOT, 'public', 'index.html')),
};
console.log(JSON.stringify({ backupDir, before, after, keep }, null, 2));
if (after.projects !== 0 || after.conversations !== 0 || after.activeProjectDirs !== 0 || after.conversationFiles !== 0) {
  console.error('پاکسازی ناقص است');
  process.exitCode = 1;
}
