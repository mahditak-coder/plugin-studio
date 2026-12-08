// دستیار AI: بدون کلید BLOCKED، با کلید پاسخ واقعی از سرویس.
async function handle(ctx) {
  const cmd = ctx.command?.command;
  const text = cmd === 'ask' || cmd === 'translate' || cmd === 'summary' ? ctx.command.args.join(' ') : String(ctx.event.text || '');
  if (!cmd && !text.trim()) return ctx.reply('سؤال خود را بنویسید یا /ask <متن>');
  const prompt = cmd === 'translate' ? `ترجمه به فارسی: ${text}` : cmd === 'summary' ? `خلاصه کن: ${text}` : text;
  if (!prompt.trim()) return ctx.reply('متن خالی است.');
  const r = await ctx.ai({ text: prompt.slice(0, 4000) });
  return ctx.reply(r && r.ok ? String(r.text).slice(0, 3500) : 'هوش مصنوعی در دسترس نیست: ' + (r?.error || 'BLOCKED'));
}
module.exports = { handle };
