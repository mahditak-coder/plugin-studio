// پلاگین ESLint با preset flat config.
const rule = require('./rules/no-console-log');
const plugin = { meta: { name: 'eslint-plugin-{{SLUG}}', version: '1.0.0' }, rules: { 'no-console-log': rule }, configs: {} };
plugin.configs.recommended = [{ plugins: { 'plugin-studio': plugin }, rules: { 'plugin-studio/no-console-log': 'error' } }];
module.exports = plugin;
