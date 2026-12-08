import test from 'node:test';
import assert from 'node:assert';
import { toSlug } from '../src/index.js';

test('slug انگلیسی', () => assert.equal(toSlug('Hello World!'), 'hello-world'));
test('فارسی حفظ می‌شود', () => assert.equal(toSlug('سلام دنیا'), 'سلام-دنیا'));
test('خالی', () => assert.equal(toSlug(''), ''));
