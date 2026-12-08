// میز پشتیبانی: ثبت تیکت، وضعیت، پاسخ ادمین و بستن.
async function handle(ctx) {
  const s = ctx.session;
  s.tickets = Array.isArray(s.tickets) ? s.tickets : [];
  const cmd = ctx.command?.command;
  if (cmd === 'ticket') {
    const text = ctx.command.args.join(' ').trim();
    if (text.length < 3) return ctx.reply('متن تیکت را بنویسید: /ticket مشکل من …');
    const id = s.tickets.length + 1;
    s.tickets.push({ id, text: text.slice(0, 500), status: 'open', at: Date.now() });
    ctx.saveSession(s);
    return ctx.reply(`تیکت #${id} ثبت شد. وضعیت: open`);
  }
  if (cmd === 'status') {
    if (!s.tickets.length) return ctx.reply('تیکتی ثبت نشده است.');
    return ctx.reply(s.tickets.map((t) => `#${t.id} · ${t.status} · ${t.text.slice(0, 40)}`).join('\n'));
  }
  if (cmd === 'close') {
    const id = Number(ctx.command.args[0]);
    const t = s.tickets.find((x) => x.id === id);
    if (!t) return ctx.reply('تیکت یافت نشد.');
    t.status = 'closed'; ctx.saveSession(s);
    return ctx.reply(`تیکت #${id} بسته شد.`);
  }
  if (cmd === 'reply') {
    if (!ctx.isAdmin) return ctx.reply('فقط ادمین می‌تواند پاسخ دهد.');
    const id = Number(ctx.command.args[0]);
    const text = ctx.command.args.slice(1).join(' ');
    const t = s.tickets.find((x) => x.id === id);
    if (!t || !text) return ctx.reply('استفاده: /reply <id> <متن>');
    t.adminReply = text.slice(0, 500); ctx.saveSession(s);
    return ctx.reply(`پاسخ ادمین برای #${id} ثبت شد.`);
  }
  if (ctx.event.type === 'callback' && ctx.event.data.startsWith('ticket:')) {
    const id = Number(ctx.event.data.split(':')[1]);
    const t = s.tickets.find((x) => x.id === id);
    return ctx.reply(t ? `تیکت #${t.id} · ${t.status}` : 'تیکت یافت نشد.');
  }
  return ctx.reply('پشتیبانی: /ticket <متن> · /status · /close <id> · ادمین: /reply <id> <متن>');
}
module.exports = { handle };
