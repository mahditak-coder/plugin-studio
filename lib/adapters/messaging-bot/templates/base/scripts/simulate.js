// شبیه‌سازی یک event روی flow واقعی بدون شبکه.
const fs = require('node:fs');
const { safeJoin } = require('../src/utils/path-safe');

(async () => {
  const rel = process.argv[2] || '';
  let file;
  try { file = safeJoin(process.cwd(), rel); } catch (e) { console.log(JSON.stringify({ ok: false, status: 'FAIL', error: e.message })); process.exit(2); }
  const event = JSON.parse(fs.readFileSync(file, 'utf8'));
  const type = event.callback_query ? 'callback_query' : event.document ? 'file' : (event.type || 'message');
  const allowed = ['message', 'command', 'callback_query', 'file', 'admin_reply', 'channel_post'];
  if (!allowed.includes(type)) { console.log(JSON.stringify({ ok: false, status: 'FAIL', error: 'event type مجاز نیست: ' + type })); process.exit(2); }
  try {
    const { createBot } = require('../src/bot');
    const bot = createBot({ dryRun: true, overrides: { adminIds: ['1'] } });
    const out = await bot.handle(event);
    console.log(JSON.stringify({ ok: true, type, replies: out.replies, sessionKeys: Object.keys(out.session || {}) }, null, 2));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, status: 'BLOCKED', error: String(e.message).slice(0, 300) }));
    process.exit(1);
  }
})();
