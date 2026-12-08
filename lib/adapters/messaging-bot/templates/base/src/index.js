// نقطهٔ ورود: dry-run، polling یا webhook (هرگز هم‌زمان).
const http = require('node:http');
const { config } = require('./config');
const { createBot } = require('./bot');
const { getProvider } = require('./providers');

async function main() {
  const args = process.argv.slice(2);
  const cfg = config();
  if (args.includes('--dry-run')) {
    console.log(JSON.stringify({ provider: cfg.provider, mode: cfg.mode, token: cfg.token ? '[SET]' : '[MISSING]', adminIds: cfg.adminIds.length, ai: !!cfg.aiKey, webhookUrl: cfg.webhookUrl ? '[SET]' : '' }, null, 2));
    return;
  }
  if (!cfg.token) throw new Error('token در env تنظیم نشده است');
  const provider = getProvider(cfg);
  const bot = createBot({ provider });
  if (cfg.mode === 'webhook') {
    if (!cfg.webhookUrl) throw new Error('WEBHOOK_URL لازم است. اگر ngrok/cloudflared نصب نیست، ابتدا آن را نصب یا از polling استفاده کنید.');
    await provider.setWebhook(cfg.webhookUrl);
    const server = http.createServer(async (req, res) => {
      if (req.method !== 'POST' || req.url !== '/webhook') { res.writeHead(404); res.end(); return; }
      if (cfg.webhookSecret && req.headers['x-webhook-secret'] !== cfg.webhookSecret) { res.writeHead(403); res.end(); return; }
      let body = '';
      for await (const chunk of req) { body += chunk; if (body.length > 1e6) { res.writeHead(413); res.end(); return; } }
      try { await bot.handle(JSON.parse(body)); res.writeHead(200); res.end('ok'); }
      catch (e) { console.error('[webhook]', e.message); res.writeHead(400); res.end('bad'); }
    });
    server.listen(cfg.port, '127.0.0.1', () => console.log(`webhook روی 127.0.0.1:${cfg.port}/webhook`));
    return;
  }
  let offset = 0;
  console.log(`polling با ${cfg.provider} شروع شد (Ctrl+C برای توقف)`);
  for (;;) {
    const updates = await provider.getUpdates(offset);
    for (const u of updates) {
      offset = Math.max(offset, Number(u.update_id || 0) + 1);
      const out = await bot.handle(u);
      if (out.replies.length) console.log(`[reply] ${out.replies.map((r) => r.text.slice(0, 60)).join(' | ')}`);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}
main().catch((e) => { console.error('خطا:', e.message); process.exit(1); });
