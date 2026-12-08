// مدیریت کانال: پیش‌نمایش، زمان‌بندی و صف انتشار.
async function handle(ctx) {
  if (!ctx.isAdmin) return ctx.reply('این بخش فقط برای ادمین است.');
  const s = ctx.session; s.queue = Array.isArray(s.queue) ? s.queue : [];
  const cmd = ctx.command?.command;
  if (cmd === 'post') { const text = ctx.command.args.join(' ').slice(0, 1000); if (!text) return ctx.reply('استفاده: /post <متن>'); s.draft = text; ctx.saveSession(s); return ctx.reply(`پیش‌نمایش:\n---\n${text}\n---\nتأیید: /publish`); }
  if (cmd === 'publish') { if (!s.draft) return ctx.reply('پیش‌نویس ندارید.'); s.queue.push({ text: s.draft, at: Date.now() }); s.draft = null; ctx.saveSession(s); return ctx.reply(`در صف انتشار قرار گرفت (${s.queue.length}).`); }
  if (cmd === 'schedule') { const time = ctx.command.args[0] || ''; const text = ctx.command.args.slice(1).join(' '); if (!/^\d{1,2}:\d{2}$/.test(time) || !text) return ctx.reply('استفاده: /schedule HH:MM <متن>'); s.queue.push({ text: text.slice(0, 1000), at: time }); ctx.saveSession(s); return ctx.reply(`زمان‌بندی شد برای ${time}.`); }
  if (cmd === 'queue') return ctx.reply(s.queue.length ? s.queue.map((x, i) => `${i + 1}. ${typeof x.at === 'number' ? new Date(x.at).toLocaleString('fa-IR') : x.at} · ${x.text.slice(0, 40)}`).join('\n') : 'صف خالی است.');
  return ctx.reply('کانال: /post · /publish · /schedule HH:MM · /queue');
}
module.exports = { handle };
