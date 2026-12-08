// رجیستری انواع خروجی: تنها منبع حقیقی انواع، فقط از config خوانده میشود.
import path from 'node:path';
import { config } from '../config.js';
import { readJson } from '../util.js';

const file = () => path.join(config.ROOT, 'config', 'project-types.json');

export function listTypes({ includeDisabled = false } = {}) {
  const data = readJson(file(), { types: [] });
  return (data.types || []).filter((t) => includeDisabled || t.enabled !== false).map((t) => ({ ...t }));
}

export function getType(id) {
  return listTypes({ includeDisabled: true }).find((t) => t.id === id) || null;
}

export function getEnabledType(id) {
  const t = getType(id);
  return t && t.enabled !== false ? t : null;
}

export function getAdapterType(adapterId) {
  return listTypes().find((t) => t.adapter === adapterId) || null;
}

// پیشنهاد بر اساس متن کاربر: امتیازدهی ساده از keywords موجود در رجیستری.
export function suggestType(idea) {
  const text = String(idea || '').toLowerCase();
  let best = null, bestScore = 0;
  for (const t of listTypes()) {
    let score = 0;
    for (const k of t.keywords || []) if (text.includes(String(k).toLowerCase())) score += 1;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best ? { type: best, score: bestScore, confidence: bestScore > 0 ? Math.min(1, bestScore / 3) : 0 } : null;
}
