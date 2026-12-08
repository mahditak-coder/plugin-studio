// flow فعال؛ هر subtype این فایل را جایگزین می‌کند.
async function handle(ctx) {
  if (ctx.command?.command === 'start') return ctx.reply('سلام! ربات آماده است. /help');
  if (ctx.command?.command === 'help') return ctx.reply('دستورها: /start /help');
  return ctx.reply(`پیام دریافت شد: ${String(ctx.event.text || '').slice(0, 100)}`);
}
module.exports = { handle };
