// بررسی ساختاری workflow (YAML کامل در این پروژه بدون وابستگی پارس نمی‌شود).
import fs from 'node:fs';
const file = '.github/workflows/ci.yml';
const text = fs.readFileSync(file, 'utf8');
const need = ['name:', 'on:', 'permissions:', 'jobs:', 'runs-on:', 'matrix:', 'node-version:', 'actions/checkout@', 'actions/setup-node@'];
const missing = need.filter((k) => !text.includes(k));
if (missing.length) { console.error('کمبود:', missing.join(', ')); process.exit(1); }
if (!/matrix:\s*\n\s*node:\s*\[[^\]]+\]/.test(text)) { console.error('matrix node یافت نشد'); process.exit(1); }
console.log('workflow ساختار لازم را دارد (matrix + permissions).');
