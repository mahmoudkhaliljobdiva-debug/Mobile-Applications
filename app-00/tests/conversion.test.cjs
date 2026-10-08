const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const {runInThisContext}=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../src/utils/conversion.ts'),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}});
const result={};runInThisContext(`(function(exports){${compiled.outputText}\n})`)(result);
const {categories,convert,formatValue}=result;
function value(category, input, from, to) { return convert(input,categories.find(c=>c.id===category),from,to).value; }
function near(actual, expected) {assert.ok(Math.abs(actual-expected)<1e-8*Math.max(1,Math.abs(expected)));}
test('known conversion anchors in every category',()=>{
 near(value('length','1','mi','m'),1609.344);
 near(value('mass','1','lb','kg'),0.45359237);
 near(value('area','1','acre','m2'),4046.8564224);
 near(value('volume','1','galUS','L'),3.785411784);
 near(value('speed','36','km/h','m/s'),10);
 near(value('time','1','d','h'),24);
 near(value('data','1','B','bit'),8);
});
test('temperature offsets, negatives and absolute zero',()=>{
 near(value('temperature','0','C','F'),32);
 near(value('temperature','-40','C','F'),-40);
 near(value('temperature','32','F','K'),273.15);
 near(value('temperature','0','K','C'),-273.15);
 assert.ok(convert('-274',categories[2],'C','K').error);
 assert.ok(convert('-0.00000000001',categories[2],'K','C').error);
 near(value('temperature','-459.67','F','K'),0);
 assert.ok(convert('-459.6701',categories[2],'F','K').error);
});
test('decimal and binary data are different',()=>{
 assert.equal(value('data','1','kB','B'),1000);
 assert.equal(value('data','1','KiB','B'),1024);
 assert.equal(value('data','1','GiB','MiB'),1024);
});
test('all unit pairs round trip',()=>{
 for(const category of categories)for(const a of category.units)for(const b of category.units){
  const converted=convert('123.5',category,a.id,b.id);
  assert.equal(converted.error,undefined);
  near(convert(String(converted.value),category,b.id,a.id).value,123.5);
 }
});
test('empty, invalid, negative and decimal input',()=>{
 assert.deepEqual(convert('',categories[0],'m','km'),{});
 assert.ok(convert('oops',categories[0],'m','km').error);
 assert.ok(convert('-1',categories[0],'m','km').error);
 assert.ok(convert('1e999',categories[0],'m','km').error);
 assert.ok(convert('1',categories[0],'oops','km').error);
 assert.equal(value('length','1,5','m','cm'),150);
 assert.equal(value('length','.5','m','cm'),50);
 assert.equal(formatValue(0.30000000000000004),'0.3');
});
