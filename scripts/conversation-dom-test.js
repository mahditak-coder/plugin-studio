// بررسی DOM حالت سادم: سه مقصد، یک دکمهٔ اصلی، ۱۰ نوع کارت، بدون واژه فنی و خطای console.
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`[${c ? 'PASS' : 'FAIL'}] ${n}${d ? ' — ' + d : ''}`); };

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8').replace('__CSRF_TOKEN__', 'test');
const dom = new JSDOM(html, { url: 'http://127.0.0.1:3000/', pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document; global.Node = dom.window.Node;
global.CustomEvent = dom.window.CustomEvent; global.Event = dom.window.Event; global.location = dom.window.location;
global.EventSource = class { constructor() { this.onmessage = null; } close() {} };
dom.window.scrollTo = () => {};
const errors = [];
const orig = console.error; console.error = (...a) => { errors.push(a.join(' ')); orig(...a); };

const types = ['text', 'answer', 'questions', 'suggestions', 'plan', 'progress', 'summary', 'error', 'preview', 'final', 'delivery'];
const messages = types.map((type) => ({ role: 'studio', type, text: `پیام نمونه ${type}`, questions: [{ id: 'q1', text: 'کدام پیامرسان؟', options: ['تلگرام', 'بله'], allowFreeText: true }], suggestions: [{ id: 's1', text: 'پیشنهاد نمونه', reason: 'دلیل' }], card: { what: 'ساخت محصول', capabilities: ['شورتکد'], neededFromUser: ['هیچ'], notDone: [], assumptions: [] }, steps: [{ name: 'scaffold', status: 'PASS', detail: 'ساخته شد' }], version: '1.0.0' }));
const conv = { slug: 'demo', step: 'preview', realTest: false, messages, buildSteps: [{ name: 'test', status: 'PASS' }] };
global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify(conv) });

const core = await import('../public/js/core.js');
const convMod = await import('../public/js/conversation.js');
core.renderNav();
convMod.initConversation();
await convMod.newConversation('ایده نمونه');

const doc = dom.window.document;
// رنگآمیزی صفحههای خانه و تحویل (اینجا boot اجرا نمیشود؛ مستقیم فراخوانی میکنیم).
const hm = await import('../public/js/home.js');
hm.renderHome();
hm.renderDelivery();
ok('ناوبری سادم پنج مقصد دارد', doc.querySelectorAll('#simple-nav button').length === 5);
ok('ناوبری پیشرفته پنهان است', doc.querySelector('.bottom-nav').classList.contains('hidden'));
ok('صفحهٔ خانه فعال است', !doc.getElementById('page-home').classList.contains('hidden'));
ok('صفحهٔ تحویل وجود دارد', !!doc.getElementById('page-delivery'));
ok('تنها یک CTA اصلی در خانه', doc.querySelectorAll('#page-home .btn-primary').length === 1);
ok('همهٔ کارتها رندر شدند', doc.getElementById('conv-messages').children.length >= 10);
ok('یک دکمهٔ اصلی در صفحه است', doc.querySelectorAll('#page-conversation .btn-primary').length <= 1);
const text = doc.getElementById('conv-messages').textContent;
const forbidden = ['Adapter', 'subtype', 'capability', 'registry', 'manifest', 'provider', 'scaffold', 'node_modules', 'Job'];
const found = forbidden.filter((w) => text.includes(w));
ok('واژههای فنی در متن سادم نیستند', found.length === 0, found.join(','));
ok('خطای console وجود ندارد', errors.length === 0, errors.slice(0, 2).join(' | '));
console.log(`\nنتیجه: ${pass} Pass / ${fail} Fail`);
if (fail) process.exitCode = 1;
