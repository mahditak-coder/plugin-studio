// بررسی DOM تجربهٔ گفتوگومحور: صفحهٔ خالی، سه محور، Drawer، ده کارت و بدون واژه فنی.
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
dom.window.requestAnimationFrame = (fn) => fn();
const errors = [];
const orig = console.error; console.error = (...a) => { errors.push(a.join(' ')); orig(...a); };

const types = ['text', 'answer', 'questions', 'suggestions', 'plan', 'progress', 'summary', 'error', 'preview', 'final', 'delivery'];
const messages = types.map((type) => ({ role: 'studio', type, text: `پیام نمونه ${type}`, questions: [{ id: 'q1', text: 'کدام پیامرسان؟', options: ['تلگرام', 'بله'], allowFreeText: true }], suggestions: [{ id: 's1', text: 'پیشنهاد نمونه', reason: 'دلیل' }], card: { what: 'ساخت محصول', capabilities: ['شورتکد'], neededFromUser: ['هیچ'], notDone: [], assumptions: [] }, steps: [{ name: 'scaffold', status: 'PASS', detail: 'ساخته شد' }], version: '1.0.0' }));
const conv = { slug: 'demo', title: 'گفتوگوی نمونه', step: 'preview', stage: 'PREVIEW_READY', realTest: false, messages, buildSteps: [{ name: 'test', status: 'PASS' }] };
global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify(conv) });

const core = await import('../public/js/core.js');
const convMod = await import('../public/js/conversation.js');
core.renderNav();
convMod.initConversation();

const doc = dom.window.document;
ok('ناوبری روی سه محور است', doc.querySelectorAll('#simple-nav button').length === 3, [...doc.querySelectorAll('#simple-nav button')].map((b) => b.textContent.trim()).join('|'));
ok('ناوبری پیشرفته پنهان است', doc.querySelector('.bottom-nav').classList.contains('hidden'));
ok('متن شروع صفحهٔ خالی نمایش داده میشود', doc.getElementById('conv-empty')?.textContent.includes('امروز چی میسازیم؟'));
ok('توضیح صفحهٔ خالی وجود دارد', doc.getElementById('conv-empty')?.textContent.includes('با هم آن را به یک محصول واقعی تبدیل میکنیم'));
ok('هیچ پیام قدیمی در گفتوگوی جدید نیست', doc.getElementById('conv-messages').children.length === 0 && doc.getElementById('conv-messages').classList.contains('hidden'));
ok('چهار پیشنهاد شروع اختیاری وجود دارد', doc.querySelectorAll('#conv-starters [data-starter]').length === 4);
ok('Drawer تاریخچه در DOM موجود است', !!doc.getElementById('history-drawer') && !!doc.getElementById('history-overlay'));
ok('کادر ورودی متن راهنمای درست دارد', doc.getElementById('conv-input')?.placeholder === 'ایده یا محصولی که میخواهی بسازی را توضیح بده...');
ok('دکمهٔ ارسال واضح است', !!doc.getElementById('conv-send'));

await convMod.newConversation('ایده نمونه');
ok('پس از ارسال، پیامها رندر میشوند', doc.getElementById('conv-messages').children.length >= 10);
ok('صفحهٔ خالی پنهان میشود', doc.getElementById('conv-empty').classList.contains('hidden'));
ok('پیشنمایش با شناسهٔ یکتا در همان مکالمه است', !!doc.getElementById('conv-preview-8'));
ok('کارت طرح تنها یک دکمهٔ اصلی دارد', doc.querySelectorAll('#conv-messages .card [data-act="approve-plan"].btn-primary').length === 1);
const text = doc.getElementById('conv-messages').textContent;
const forbidden = ['Adapter', 'subtype', 'capability', 'registry', 'manifest', 'provider', 'node_modules', 'Stack Trace'];
const found = forbidden.filter((w) => text.includes(w));
ok('واژههای فنی در متن سادم نیستند', found.length === 0, found.join(','));
ok('خطای console وجود ندارد', errors.length === 0, errors.slice(0, 2).join(' | '));
console.log(`\nنتیجه: ${pass} Pass / ${fail} Fail`);
if (fail) process.exitCode = 1;
