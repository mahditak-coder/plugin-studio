const test = require('node:test');
const assert = require('node:assert');
const { parseArgs } = require('../lib/args');

test('help', () => assert.equal(parseArgs(['--help']).help, true));
test('version', () => assert.equal(parseArgs(['--version']).version, true));
test('dry-run و پوشه', () => { const o = parseArgs(['--dry-run', './x']); assert.equal(o.dryRun, true); assert.equal(o.dir, './x'); });
test('گزینهٔ ناشناخته', () => assert.match(parseArgs(['--bad']).error, /ناشناخته/));
