// نسخهٔ Node افزونهٔ gh (اختیاری). اجرا: node src/index.js --help
const { execFileSync } = require('node:child_process');
const args = process.argv.slice(2);
const cmd = args[0] || 'help';
if (cmd === '--help' || cmd === 'help') { console.log('استفاده: node src/index.js [--version|prs]'); process.exit(0); }
if (cmd === '--version') { console.log('gh-{{SLUG}} (node) 1.0.0'); process.exit(0); }
if (cmd === 'prs') {
  try { console.log(execFileSync('gh', ['pr', 'list', '--author', '@me'], { encoding: 'utf8' })); process.exit(0); }
  catch (e) { console.error('gh در دسترس نیست:', e.message); process.exit(1); }
}
console.error('دستور ناشناخته'); process.exit(2);
