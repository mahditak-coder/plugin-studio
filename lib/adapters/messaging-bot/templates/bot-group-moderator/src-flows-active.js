// مدیریت گروه: قوانین، ضداسپم ساده، اخطار و mute.
const BAD = ['کلام ممنوع', 'spam-link.example'];
async function handle(ctx) {
  const s = ctx.session; s.warns = Number(s.warns || 0);
  const cmd = ctx.command?.command;
  if (cmd === 'rules') return ctx.reply('قوانین: احترام متقابل، بدون تبلیغ، بدون اسپم.');
  if (cmd === 'start' || cmd === 'help') return ctx.reply('مدیریت گروه: /rules · /warn · /mute');
  if (cmd === 'warn') { if (!ctx.isAdmin) return ctx.reply('فقط ادمین.'); s.warns++; ctx.saveSession(s); return ctx.reply(`اخطار ${s.warns} ثبت شد.`); }
  if (cmd === 'mute') { if (!ctx.isAdmin) return ctx.reply('فقط ادمین.'); return ctx.reply('درخواست mute ثبت شد (در صورت پشتیبانی provider اعمال می‌شود).'); }
  const text = String(ctx.event.text || '');
  if (BAD.some((b) => text.includes(b))) {
    s.warns++; ctx.saveSession(s);
    return ctx.reply(`پیام نامناسب حذف شود. اخطار: ${s.warns}${s.warns >= 3 ? ' · mute پیشنهادی' : ''}`);
  }
  return null;
}
module.exports = { handle };
