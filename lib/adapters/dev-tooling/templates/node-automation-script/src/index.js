// اسکریپت اتوماسیون: پیمایش پوشه، لاگ و dry-run.
const fs = require('node:fs');
const path = require('node:path');

function parseArgs(argv) {
  const out = { config: 'config.example.json', dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--config') out.config = argv[++i];
    else if (argv[i] === '--dry-run') out.dryRun = true;
  }
  return out;
}

function loadConfig(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (typeof data.target !== 'string' || !data.target) throw new Error('config.target لازم است');
  return { target: data.target, pattern: typeof data.pattern === 'string' ? data.pattern : '\\.md$', log: typeof data.log === 'string' ? data.log : 'automation.log' };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const cfg = loadConfig(args.config);
  const target = path.resolve(cfg.target);
  if (!target.startsWith(path.resolve('.'))) throw new Error('مسیر خارج از پوشهٔ پروژه مجاز نیست');
  const re = new RegExp(cfg.pattern);
  const files = fs.existsSync(target) ? fs.readdirSync(target).filter((f) => re.test(f)) : [];
  const lines = files.map((f) => `${args.dryRun ? '[dry] ' : ''}${f}`);
  fs.appendFileSync(cfg.log, `${new Date().toISOString()} ${args.dryRun ? 'dry-run' : 'run'} ${files.length} فایل\n`);
  console.log(`${files.length} فایل مطابق${args.dryRun ? ' (dry-run، هیچ تغییری نکرد)' : ''}`);
  for (const l of lines) console.log(' - ' + l);
}

try { main(); } catch (e) { console.error('خطا:', e.message); process.exit(1); }
