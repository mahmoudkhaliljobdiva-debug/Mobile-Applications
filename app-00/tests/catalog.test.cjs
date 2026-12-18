const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/lib/app-catalog.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
const result = { exports: {} };
vm.runInThisContext('(function(module, exports) {' + compiled.outputText + '\\n})')(result, result.exports);
const { validateManifest, APP_CATALOG } = result.exports;
test('catalog has unique app identifiers and download asset names', () => {
  assert.equal(new Set(APP_CATALOG.map(a => a.id)).size, APP_CATALOG.length);
  assert.equal(new Set(APP_CATALOG.map(a => a.apkAsset)).size, APP_CATALOG.length);
});
test('accepts versions only for expected independent APKs', () => {
  assert.deepEqual(validateManifest({ apps: [{ id: 'app-01', version: '1.2.3', versionCode: 5, apkAsset: 'app-01-photo-resizer.apk' }] }), [
    { id: 'app-01', version: '1.2.3', versionCode: 5, apkAsset: 'app-01-photo-resizer.apk' },
  ]);
  assert.deepEqual(validateManifest({ apps: [{ id: 'app-02', version: '../escape', versionCode: 2, apkAsset: 'hijack.apk' }] }), []);
});
test('rejects unrecognized catalog schema', () => assert.throws(() => validateManifest({})));
