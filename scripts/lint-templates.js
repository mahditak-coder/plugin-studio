// رندر کردن همهٔ قالبها با توکن‌های نمونه و اجرای php -l روی خروجی واقعی.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const root = path.resolve('lib/adapters/wordpress/templates');
const out = path.join('workspace', 'tmp', `lint-${crypto.randomBytes(4).toString('hex')}`);
const tokens = { '{{SLUG}}': 'demo-plugin', '{{NAME}}': 'Demo Plugin', '{{PREFIX}}': 'demo_plugin_', '{{CLASS}}': 'DemoPlugin' };
let failures = 0, checked = 0;

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.isFile()) {
      const rel = path.relative(root, full);
      let text = fs.readFileSync(full, 'utf8');
      for (const [k, v] of Object.entries(tokens)) text = text.split(k).join(v);
      const dest = path.join(out, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, text);
    }
  }
}
walk(root);

const phpProbe = spawnSync('php', ['--version'], { shell: false });
if (phpProbe.error || phpProbe.status !== 0) {
  console.log('[BLOCKED] PHP نصب نیست؛ lint قالب‌ها اجرا نشد.');
  process.exit(0);
}
function lint(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) lint(full);
    else if (e.name.endsWith('.php')) {
      checked++;
      const r = spawnSync('php', ['-l', full], { shell: false, encoding: 'utf8' });
      if (r.status !== 0) { failures++; console.log(`[FAIL] ${path.relative(out, full)}\n${(r.stdout + r.stderr).trim()}`); }
    }
  }
}
lint(out);
fs.rmSync(out, { recursive: true, force: true });
console.log(failures ? `\n${failures} خطا از ${checked} فایل` : `\n[PASS] ${checked} فایل PHP قالب بدون خطا`);
process.exitCode = failures ? 1 : 0;
