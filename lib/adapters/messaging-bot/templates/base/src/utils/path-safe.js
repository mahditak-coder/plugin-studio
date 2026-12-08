// مسیر فقط داخل پوشهٔ مجاز؛ مسیر مطلق، .. و symlink رد می‌شوند.
const path = require('node:path');
const fs = require('node:fs');
function safeJoin(base, name) {
  if (typeof name !== 'string' || !name || name.length > 200 || path.isAbsolute(name) || name.includes('\0')) throw new Error('نام مسیر نامعتبر است');
  const full = path.resolve(base, name);
  const root = path.resolve(base) + path.sep;
  if (!full.startsWith(root)) throw new Error('مسیر خارج از پوشهٔ مجاز است');
  let cur = path.resolve(base);
  for (const part of path.relative(base, full).split(path.sep).filter(Boolean)) {
    cur = path.join(cur, part);
    try { if (fs.lstatSync(cur).isSymbolicLink()) throw new Error('symlink مجاز نیست'); } catch (e) { if (e.code === 'ENOENT') break; throw e; }
  }
  return full;
}
module.exports = { safeJoin };
