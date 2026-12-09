// تنظیمات مرکزی: فقط از process.env خوانده میشود، هیچ کلیدی در کد سختکده نشده است.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// بارگذاری سادهٔ .env (بدون وابستگی اضافی)
export function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
loadEnv();

const num = (name, fallback, min) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v >= min ? v : fallback;
};
const list = (name, fallback) =>
  (process.env[name] || fallback).split(',').map((s) => s.trim()).filter(Boolean);

const port = num('PORT', 3000, 1);
// همیشه فقط لوپبک. مقدار 0.0.0.0 حتی از env هم پذیرفته نمیشود.
const hostname = '127.0.0.1';

export const config = {
  ROOT,
  port,
  hostname,
  url: `http://${hostname}:${port}`,
  publicDir: path.join(ROOT, 'public'),
  // قالب پیش‌فرض سازگاری؛ Adapter هر subtype مسیر قالب خودش را می‌دهد.
  templateDir: path.join(ROOT, 'lib', 'adapters', 'wordpress', 'templates', 'basic'),
  workspaceDir: path.join(ROOT, 'workspace', 'projects'),
  tmpDir: path.join(ROOT, 'workspace', 'tmp'),
  // خالی یعنی از مدل پیشفرض خود OpenCode استفاده شود؛ فقط با OPENCODE_MODEL اجباری میشود.
  model: process.env.OPENCODE_MODEL || '',
  timeoutMs: num('OPENCODE_TIMEOUT_MS', 600000, 1000),
  allowedHosts: list('ALLOWED_HOSTS', `127.0.0.1,localhost,127.0.0.1:${port},localhost:${port}`),
  allowedOrigins: list('ALLOWED_ORIGINS', `http://127.0.0.1:${port},http://localhost:${port}`),
  maxFixAttempts: 3,
  // منبع رسمی کلاینت Playground (مستندات JavaScript API)
  playgroundRemote: 'https://playground.wordpress.net/',
};
