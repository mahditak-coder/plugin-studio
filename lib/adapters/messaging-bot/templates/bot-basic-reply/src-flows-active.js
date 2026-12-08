// flow پایه: start/help/callback و پاسخ پیش‌فرض.
async function handle(ctx) {
  const cmd = ctx.command?.command;
  if (cmd === 'start') {
    return ctx.reply('سلام! به {{NAME}} خوش آمدید.\nبرای راهنما /help را بزنید.', { keyboard: [[{ text: 'راهنما', callback_data: 'help' }]] });
  }
  if (cmd === 'help') return ctx.reply('دستورها:\n/start شروع\n/help راهنما');
  if (ctx.event.type === 'callback' && ctx.event.data === 'help') return ctx.reply('راهنما: /start را بزنید یا سؤال خود را بنویسید.');
  return ctx.reply('پیام شما دریافت شد. برای راهنما /help');
}
module.exports = { handle };
