const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname, '../src/lib/update-utils.ts'), 'utf8');
const transformed = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
const appCatalog = {
  REPOSITORY: 'mahmoudkhaliljobdiva-debug/Mobile-Applications'
};
const moduleStub = { exports: {} };
const fakeRequire = name => {
  if (name === './app-catalog') return appCatalog;
  throw Error('Unexpected test import: ' + name);
};
new Function('module','exports','require',transformed.outputText)(
  moduleStub,moduleStub.exports,fakeRequire
);
const { safeUpdateUrl, safeVersionCode, isNewerVersion } = moduleStub.exports;
const root = 'https://github.com/mahmoudkhaliljobdiva-debug/Mobile-Applications/releases/download/mobile-apps-testing-v1/';
test('accepts only trusted fixed APK asset URLs', () => {
  assert.equal(safeUpdateUrl('app-00',root+'app-00-hub.apk'),true);
  assert.equal(safeUpdateUrl('app-01',root+'app-01-photo-resizer.apk'),true);
  assert.equal(safeUpdateUrl('app-02',root+'app-02-pdf-studio.apk'),true);
  assert.equal(safeUpdateUrl('app-01',root+'app-00-hub.apk'),false);
  assert.equal(safeUpdateUrl('app-02','https://example.org/fake.apk'),false);
  assert.equal(safeUpdateUrl('app-01',root+'app-01-photo-resizer.apk?tracking=1'),false);
});
test('compares strictly valid positive version codes', () => {
  assert.equal(safeVersionCode('3'),3);
  assert.equal(safeVersionCode('1.2'),null);
  assert.equal(safeVersionCode(0),null);
  assert.equal(isNewerVersion('2',3),true);
  assert.equal(isNewerVersion('3',3),false);
  assert.equal(isNewerVersion('4',3),false);
  assert.equal(isNewerVersion(null,3),false);
});
