// پردازش فایل: بررسی نوع/حجم و ذخیرهٔ امن.
const fs = require('node:fs');
const path = require('node:path');
const { safeJoin } = require('../utils/path-safe');
const ALLOWED = ['application/pdf', 'text/plain', 'text/csv', 'application/json'];
async function handle(ctx) {
  const doc = ctx.event.document;
  if (!doc) return ctx.reply('یک فایل (PDF/CSV/TXT/JSON) بفرستید.');
  if (!ALLOWED.includes(doc.mime)) return ctx.reply('نوع فایل مجاز نیست: ' + doc.mime.slice(0, 60));
  if (doc.size > 5 * 1024 * 1024) return ctx.reply('حجم فایل بیش از ۵ مگابایت است.');
  const name = doc.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'file';
  const dir = path.join(process.cwd(), 'data', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  const dest = safeJoin(dir, name);
  fs.writeFileSync(dest, `file-id:${doc.fileId}\nname:${name}\n`);
  return ctx.reply(`فایل «${name}» (${doc.size} بایت) امن ذخیره شد.`);
}
module.exports = { handle };
