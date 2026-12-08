// اجرای نمونه؛ بدون prettier نصب‌شده BLOCKED است.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let prettier;
try { prettier = require('prettier'); } catch (e) { console.error('BLOCKED: prettier نصب نیست. اجرا: npm install'); process.exit(0); }
const plugin = require('../lib/index.js');
const out = await prettier.format('hello   world', { parser: 'pslang', plugins: [plugin] });
console.log('formatted:', out);
