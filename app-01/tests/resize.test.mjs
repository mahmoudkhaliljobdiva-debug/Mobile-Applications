import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../src/utils/resize.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
const exports = {};
runInThisContext(`(function(exports) { ${compiled.outputText}\n })`)(exports);
const { targetSize } = exports;

test('preserves landscape and portrait proportions', () => {
  assert.deepEqual(targetSize('1080', 4000, 3000), { width: 1080, height: 810 });
  assert.deepEqual(targetSize('640', 3000, 4000), { width: 640, height: 853 });
});
test('rejects invalid input and unsafe allocation', () => {
  for (const value of ['', '0', '-1', '1.5', 'NaN', '4097', '1e3', ' 640']) assert.equal(targetSize(value, 4000, 3000), null);
  assert.equal(targetSize('4096', 1, 10000), null);
  assert.equal(targetSize('640', 0, 100), null);
  assert.equal(targetSize('640', Infinity, 100), null);
});
test('keeps a minimum one-pixel height', () => {
  assert.deepEqual(targetSize('1', 4000, 1), { width: 1, height: 1 });
});
