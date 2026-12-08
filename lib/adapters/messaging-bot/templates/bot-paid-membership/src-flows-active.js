// عضویت ویژه با اعتبار و تمدید.
async function handle(ctx) {
  const s = ctx.session;
  const now = Date.now();
  const active = Number(s.expiresAt || 0) > now;
  const cmd = ctx.command?.command;
  if (cmd === 'join' || cmd === 'status') {
    const days = active ? Math.ceil((s.expiresAt - now) / 86400000) : 0;
    return ctx.reply(active ? `عضویت ویژه فعال است؛ ${days} روز باقی مانده. /renew` : 'عضویت ویژه فعال نیست. /renew', { keyboard: active ? [] : [[{ text: '۳۰ روزه', callback_data: 'plan:30' }]] });
  }
  if (cmd === 'renew') return ctx.reply('یک پلن انتخاب کنید:', { keyboard: [[{ text: '۳۰ روزه', callback_data: 'plan:30' }], [{ text: '۹۰ روزه', callback_data: 'plan:90' }]] });
  if (ctx.event.type === 'callback' && ctx.event.data.startsWith('plan:')) {
    const days = Math.min(365, Math.max(1, Number(ctx.event.data.split(':')[1]) || 30));
    s.expiresAt = Math.max(Number(s.expiresAt || 0), now) + days * 86400000;
    ctx.saveSession(s);
    return ctx.reply(`عضویت ${days} روزه فعال شد. پایان: ${new Date(s.expiresAt).toLocaleDateString('fa-IR')}`);
  }
  if (cmd === 'grant') {
    if (!ctx.isAdmin) return ctx.reply('فقط ادمین.');
    return ctx.reply('اعطای عضویت در این نسخه فقط برای کاربر جاری: /grant <days>');
  }
  if (s.expiresAt && s.expiresAt - now < 3 * 86400000 && !s.reminded) { s.reminded = true; ctx.saveSession(s); return ctx.reply('اشتراک شما نزدیک به پایان است. /renew'); }
  return ctx.reply('عضویت: /join · /status · /renew');
}
module.exports = { handle };
