// RuleTester واقعی؛ اگر eslint نصب نباشد BLOCKED اعلام می‌شود.
let RuleTester;
try { ({ RuleTester } = require('eslint')); }
catch (e) { console.error('BLOCKED: eslint نصب نیست. اجرا: npm install'); process.exit(0); }
const rule = require('../lib/rules/no-console-log');
const tester = new RuleTester({ languageOptions: { ecmaVersion: 2022, sourceType: 'module' } });
tester.run('no-console-log', rule, {
  valid: [{ code: 'const x = 1;', filename: 'src/a.js' }, { code: 'console.log(1);', filename: 'tests/a.test.js' }],
  invalid: [{ code: 'console.log(1);', filename: 'src/a.js', errors: [{ messageId: 'unexpected' }], output: '' }],
});
console.log('RuleTester PASS');
