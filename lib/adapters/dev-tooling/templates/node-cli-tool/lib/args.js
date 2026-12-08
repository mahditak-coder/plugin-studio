// پارسر سادهٔ آرگومان‌ها؛ بدون وابستگی.
function parseArgs(argv) {
  const out = { dryRun: false, noAi: false, help: false, version: false, dir: null, error: null };
  for (const raw of argv) {
    if (typeof raw !== 'string') { out.error = 'آرگومان نامعتبر'; continue; }
    if (raw === '--') break;
    if (raw === '--dry-run') out.dryRun = true;
    else if (raw === '--no-ai') out.noAi = true;
    else if (raw === '--help' || raw === '-h') out.help = true;
    else if (raw === '--version' || raw === '-v') out.version = true;
    else if (raw.startsWith('-')) out.error = `گزینهٔ ناشناخته: ${raw}`;
    else if (!out.dir) out.dir = raw;
    else out.error = 'فقط یک پوشه مجاز است';
  }
  return out;
}
module.exports = { parseArgs };
