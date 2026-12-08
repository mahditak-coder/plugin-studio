// برند قابلتنظیم بدون تغییر کد: فقط از config/brand.json خوانده میشود.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { readJson } from './util.js';

const file = () => path.join(config.ROOT, 'config', 'brand.json');

export function getBrand() {
  const data = readJson(file(), null);
  if (!data?.name) throw new Error('config/brand.json نامعتبر است');
  return {
    name: String(data.name).slice(0, 80),
    tagline: String(data.tagline || '').slice(0, 160),
    shortName: String(data.shortName || data.name).slice(0, 40),
    monogram: String(data.monogram || 'P').slice(0, 2),
    description: String(data.description || '').slice(0, 240),
    colors: {
      brand: /^#[0-9a-f]{6}$/i.test(data.colors?.brand || '') ? data.colors.brand : '#7C5CFC',
      brandHover: /^#[0-9a-f]{6}$/i.test(data.colors?.brandHover || '') ? data.colors.brandHover : '#9278FF',
      accent: /^#[0-9a-f]{6}$/i.test(data.colors?.accent || '') ? data.colors.accent : '#22D3EE',
    },
    version: String(data.version || '1.0.0').slice(0, 20),
  };
}

export function brandFileExists() {
  return fs.existsSync(file());
}
