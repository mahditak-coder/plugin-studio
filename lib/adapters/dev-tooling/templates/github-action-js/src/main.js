// اکشن: شمارش خطوط diff و تعیین برچسب.
const fs = require('node:fs');
const path = require('node:path');
const core = require('./actions');

async function main() {
  const max = Math.max(0, Number(core.getInput('max-lines')) || 500);
  const token = core.getInput('github-token');
  if (token) core.setSecret(token);
  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  let diff = '';
  try { diff = fs.readFileSync(path.join(workspace, 'changes.diff'), 'utf8'); } catch (e) { core.info('فایل changes.diff یافت نشد؛ صفر در نظر گرفته شد.'); }
  const lines = diff.split(/\r?\n/).filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l)).length;
  const label = lines > max ? 'large' : '';
  core.setOutput('changed-lines', String(lines));
  core.setOutput('label', label);
  if (label && !token) core.info('برچسب large پیشنهاد شد، اما github-token داده نشده؛ برچسب زده نشد.');
  await core.summary(`## اندازهٔ PR\n- خطوط تغییرکرده: ${lines}\n- آستانه: ${max}\n- برچسب: ${label || 'بدون برچسب'}`);
  core.info(`changed-lines=${lines} label=${label || '-'}`);
}
main().catch((e) => core.setFailed(e.message));
