// فرم چندمرحله‌ای و خروجی CSV.
const QUESTIONS = ['نام و نام خانوادگی؟', 'شمارهٔ تماس؟', 'سطح تجربه (مبتدی/متوسط/پیشرفته)؟'];
async function handle(ctx) {
  const s = ctx.session;
  const cmd = ctx.command?.command;
  if (cmd === 'form') { s.form = { step: 0, answers: [] }; ctx.saveSession(s); return ctx.reply(`فرم ثبت‌نام (${QUESTIONS.length} سؤال)\n1) ${QUESTIONS[0]}`); }
  if (s.form && Number.isInteger(s.form.step) && s.form.step < QUESTIONS.length) {
    const answer = String(ctx.event.text || '').trim().slice(0, 200);
    if (!answer) return ctx.reply('پاسخ خالی است.');
    s.form.answers.push(answer); s.form.step++;
    ctx.saveSession(s);
    return s.form.step < QUESTIONS.length ? ctx.reply(`${s.form.step + 1}) ${QUESTIONS[s.form.step]}`) : ctx.reply(`ثبت شد:\n${QUESTIONS.map((q, i) => `${q} ${s.form.answers[i]}`).join('\n')}\n/export برای CSV (ادمین)`);
  }
  if (cmd === 'export') {
    if (!ctx.isAdmin) return ctx.reply('فقط ادمین.');
    return ctx.reply('CSV:\nname,phone,level\n' + (s.form?.answers?.map((a) => `"${a.replace(/"/g, '""')}"`).join(',') || ''));
  }
  return ctx.reply('فرم: /form');
}
module.exports = { handle };
