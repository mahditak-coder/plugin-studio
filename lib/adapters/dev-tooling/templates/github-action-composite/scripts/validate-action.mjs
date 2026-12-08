// بررسی ساختاری action.yml بدون وابستگی خارجی.
import fs from 'node:fs';
const text = fs.readFileSync('action.yml', 'utf8');
const need = ['name:', 'description:', 'inputs:', 'outputs:', 'runs:', "using: 'composite'", 'shell:'];
const missing = need.filter((k) => !text.includes(k));
if (missing.length) { console.error('کمبود:', missing.join(', ')); process.exit(1); }
console.log('action.yml ساختار composite معتبر دارد.');
