// ذخیره‌سازی فایل‌محور JSON با نوشتن اتمیک و مسیر امن.
const fs = require('node:fs');
const path = require('node:path');
const { safeJoin } = require('../utils/path-safe');
const dataDir = path.join(process.cwd(), 'data');
function keyFile(key) {
  const safe = String(key).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  fs.mkdirSync(dataDir, { recursive: true });
  return safeJoin(dataDir, safe + '.json');
}
function get(key) { try { return JSON.parse(fs.readFileSync(keyFile(key), 'utf8')); } catch { return null; } }
function set(key, value) {
  const file = keyFile(key);
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
}
module.exports = { get, set, dataDir };
