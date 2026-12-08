// رجیستری قابلیتها: Adapterها و UI فقط از اینجا میخوانند.
import path from 'node:path';
import { config } from '../config.js';
import { readJson } from '../util.js';

const file = () => path.join(config.ROOT, 'config', 'capabilities.json');

export function listCapabilities({ includeDisabled = false } = {}) {
  const data = readJson(file(), { capabilities: [] });
  return (data.capabilities || []).filter((c) => includeDisabled || c.enabled !== false).map((c) => ({ ...c }));
}

export function getCapability(id) {
  return listCapabilities({ includeDisabled: true }).find((c) => c.id === id) || null;
}

export function capabilitiesForType(type) {
  const allowed = new Set(type?.capabilities || []);
  return listCapabilities().filter((c) => allowed.has(c.id));
}

// فقط قابلیتهای مجاز و فعال پذیرفته میشوند.
export function validateCapabilities(type, ids) {
  const allowed = new Set(capabilitiesForType(type).map((c) => c.id));
  const incoming = Array.isArray(ids) ? [...new Set(ids.map(String))] : [];
  const rejected = incoming.filter((id) => !allowed.has(id));
  return { ok: rejected.length === 0, accepted: incoming.filter((id) => allowed.has(id)), rejected };
}
