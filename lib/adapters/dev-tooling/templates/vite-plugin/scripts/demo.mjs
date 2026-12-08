// build نمونه با Vite؛ بدون vite نصب‌شده BLOCKED است.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let vite;
try { vite = require('vite'); } catch (e) { console.error('BLOCKED: vite نصب نیست. اجرا: npm install'); process.exit(0); }
const plugin = require('../src/index.js');
const html = plugin().transform('# عنوان\nمتن', 'sample.md');
console.log('transform:', html.code);
