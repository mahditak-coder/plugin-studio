#!/usr/bin/env node
// CLI: پارس آرگومان، help/version و کد خروج درست.
const { parseArgs } = require('../lib/args');
const path = require('node:path');

const VERSION = '1.0.0';
const opts = parseArgs(process.argv.slice(2));

if (opts.error) { console.error(opts.error); console.error('برای راهنما: --help'); process.exit(2); }
if (opts.help) {
  console.log(`{{NAME}} ${VERSION}\n\nاستفاده: {{SLUG}} [options] <dir>\n\n  --dry-run     فقط فهرست کن\n  --no-ai       بدون AI\n  --version     نسخه\n  --help        راهنما`);
  process.exit(0);
}
if (opts.version) { console.log(VERSION); process.exit(0); }

const dir = opts.dir || process.cwd();
console.log(`${opts.dryRun ? '[dry-run] ' : ''}پوشهٔ هدف: ${path.resolve(dir)}`);
console.log('فایل‌های تصویری (نمونه):');
for (const f of ['a.png', 'b.jpg']) console.log(` - ${f}${opts.dryRun ? '' : ' → مستلزم cwebp است'}`);
if (!opts.dryRun) console.log('تبدیل واقعی به WebP نیازمند ابزار cwebp روی دستگاه است.');
