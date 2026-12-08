const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('پیمایش پوشه و فیلتر پسوند', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-auto-'));
  fs.writeFileSync(path.join(dir, 'a.md'), '#');
  fs.writeFileSync(path.join(dir, 'b.txt'), 'x');
  const files = fs.readdirSync(dir).filter((f) => /\.md$/.test(f));
  assert.deepEqual(files, ['a.md']);
  fs.rmSync(dir, { recursive: true, force: true });
});
