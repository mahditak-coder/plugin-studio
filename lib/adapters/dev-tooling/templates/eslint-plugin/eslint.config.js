// فقط flat config (eslint.config.js).
const plugin = require('./lib');
module.exports = [
  { files: ['**/*.js'], plugins: { 'plugin-studio': plugin }, rules: { 'plugin-studio/no-console-log': 'error' } },
];
