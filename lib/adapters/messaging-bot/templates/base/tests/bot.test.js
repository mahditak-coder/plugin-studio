const test = require('node:test');
const assert = require('node:assert');
const { createBot } = require('../src/bot');
const { safeJoin } = require('../src/utils/path-safe');

test('dry-run پاسخ فارسی می‌دهد', async () => {
  const bot = createBot({ dryRun: true, overrides: { adminIds: ['1'] } });
  const out = await bot.handle({ message: { from: { id: 1 }, chat: { id: 1 }, text: '/start' } });
  assert.ok(out.replies.length > 0);
  assert.match(out.replies[0].text, /[\u0600-\u06FF]/);
});
test('مسیر ناامن رد می‌شود', () => {
  assert.throws(() => safeJoin(process.cwd(), '../outside'));
  assert.throws(() => safeJoin(process.cwd(), '/etc/passwd'));
});
test('rate limit پس از ۲۰ پیام', async () => {
  const bot = createBot({ dryRun: true });
  let last;
  for (let i = 0; i < 25; i++) last = await bot.handle({ message: { from: { id: 99 }, chat: { id: 99 }, text: 'x' } });
  assert.match(last.replies[0].text, /زیاد/);
});
