// پل وردپرس/ووکامرس از طریق REST API رسمی.
async function handle(ctx) {
  const cmd = ctx.command?.command;
  const c = ctx.cfg;
  if (cmd === 'order' || cmd === 'status') {
    if (!c.wpUrl || !c.wpUser || !c.wpPassword) return ctx.reply('اتصال وردپرس تنظیم نشده است (WP_URL/WP_USER/WP_APP_PASSWORD).');
    const id = Number(ctx.command.args[0] || 0);
    if (!Number.isInteger(id) || id <= 0) return ctx.reply('شمارهٔ سفارش نامعتبر است.');
    if (!/^https:\/\//.test(c.wpUrl)) return ctx.reply('WP_URL باید https باشد.');
    const auth = Buffer.from(`${c.wpUser}:${c.wpPassword}`).toString('base64');
    const res = await fetch(`${c.wpUrl.replace(/\/$/, '')}/wp-json/wc/v3/orders/${id}`, { headers: { Authorization: 'Basic ' + auth }, signal: AbortSignal.timeout(10000) });
    if (res.status === 401 || res.status === 403) return ctx.reply('دسترسی وردپرس نامعتبر است.');
    if (res.status === 429) return ctx.reply('محدودیت درخواست وردپرس (429).');
    if (!res.ok) return ctx.reply('خطای وردپرس: HTTP ' + res.status);
    const o = await res.json();
    return ctx.reply(`سفارش #${id}\nوضعیت: ${String(o.status || '').slice(0, 40)}\nمبلغ: ${String(o.total || '')} ${String(o.currency || '')}`);
  }
  if (cmd === 'notify') { if (!ctx.isAdmin) return ctx.reply('فقط ادمین.'); return ctx.reply('اعلان سفارش جدید ثبت شد (dry-run).'); }
  return ctx.reply('پل وردپرس: /order <id> · /status <id> · ادمین: /notify');
}
module.exports = { handle };
