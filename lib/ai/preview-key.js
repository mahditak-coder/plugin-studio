// کلید آزمایشی پیش‌نمایش: فقط در فضای محلی استودیو، هرگز داخل پروژه/ZIP/git.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { getProvider, defaultProvider } from './registry.js';

const file = () => path.join(config.ROOT, 'workspace', 'ai-preview.json');

function read() {
  try { return JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return null; }
}
const mask = (k) => (k ? '•'.repeat(Math.max(0, String(k).length - 4)) + String(k).slice(-4) : '');

export function status() {
  const d = read();
  return { configured: !!d?.key, providerId: d?.providerId || null, masked: mask(d?.key || ''), storedAt: d?.storedAt || null, location: 'workspace/ai-preview.json (محلی، در gitignore)' };
}

export function set(providerId, key) {
  const provider = getProvider(providerId) || defaultProvider();
  if (typeof key !== 'string' || key.trim().length < 8) throw new Error('کلید آزمایشی نامعتبر است');
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify({ providerId: provider.id, key: key.trim(), storedAt: new Date().toISOString() }, null, 2), { mode: 0o600 });
  return status();
}

export function clear() {
  if (fs.existsSync(file())) fs.rmSync(file());
  return status();
}

// درخواست واقعی با کلید آزمایشی؛ بدون کلید پاسخ ساختگی نمی‌دهیم.
export async function request({ prompt, providerId } = {}) {
  const saved = read();
  if (!saved?.key) return { ok: false, status: 'BLOCKED', message: 'برای پیش‌نمایش واقعی، کلید آزمایشی را در تنظیمات وارد کنید', text: null };
  const provider = getProvider(providerId || saved.providerId) || defaultProvider();
  if (!provider.baseUrl) return { ok: false, status: 'FAIL', message: 'آدرس سرویس برای این provider تنظیم نشده است', text: null };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const headers = { 'Content-Type': 'application/json', ...(provider.extraHeaders || {}) };
    if (provider.auth?.header) headers[provider.auth.header] = `${provider.auth.scheme ? provider.auth.scheme + ' ' : ''}${saved.key}`;
    const res = await fetch(provider.baseUrl, {
      method: 'POST', signal: controller.signal, headers,
      body: JSON.stringify({ model: provider.defaultModels?.[0] || 'default', messages: [{ role: 'user', content: String(prompt || 'پاسخ بده: اتصال برقرار است').slice(0, 2000) }] }),
    });
    if (res.status === 401 || res.status === 403) return { ok: false, status: 'FAIL', message: 'کلید آزمایشی نامعتبر است', text: null };
    if (res.status === 429) return { ok: false, status: 'FAIL', message: 'محدودیت درخواست (429)', text: null };
    if (!res.ok) return { ok: false, status: 'FAIL', message: `HTTP ${res.status}`, text: null };
    const data = await res.json().catch(() => ({}));
    const text = data?.choices?.[0]?.message?.content || data?.content?.[0]?.text || '';
    return { ok: true, status: 'PASS', message: 'پاسخ واقعی provider دریافت شد', text: String(text).slice(0, 2000), provider: provider.id };
  } catch (e) {
    return { ok: false, status: 'FAIL', message: e.name === 'AbortError' ? 'timeout' : e.message, text: null };
  } finally { clearTimeout(timer); }
}
