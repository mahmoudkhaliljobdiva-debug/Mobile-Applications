import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustedBounds, INITIAL_BOUNDS, selectionBounds, shapePath, outputDimensions,
  formatBytes, pathClosed, normalizedInput, resizeSelection, safeFullWidth } from '../src/utils/crop.ts';

test('adjusted selection remains in normalized image bounds', () => {
  const b = adjustedBounds(INITIAL_BOUNDS, 9, -9, 0.5);
  assert.equal(b.x + b.width <= 1, true);
  assert.equal(b.y >= 0, true);
});
test('circle and square outputs are physical squares on non-square originals', () => {
  const b = selectionBounds('circle', INITIAL_BOUNDS, 4000, 2000, []);
  assert.ok(Math.abs(b.width * 4000 - b.height * 2000) < 1e-6);
});
test('custom path can be closed and exported as bounded shape', () => {
  const points = [{x:0.2,y:0.2},{x:0.7,y:0.2},{x:0.7,y:0.7},{x:0.2,y:0.7},
    {x:0.3,y:0.5},{x:0.4,y:0.4},{x:0.3,y:0.3},{x:0.2,y:0.2}];
  assert.equal(pathClosed(points), true);
  const b = selectionBounds('custom', INITIAL_BOUNDS, 500, 500, points);
  assert.ok(b.width > 0.4 && b.height > 0.4);
  assert.ok(shapePath('custom', b, points).endsWith(' Z'));
});
test('shapes render finite SVG paths', () => {
  for (const s of ['circle','oval','rounded','triangle','diamond','star','hexagon','heart','square','rectangle']) {
    const p = shapePath(s, INITIAL_BOUNDS);
    assert.ok(p.startsWith('M ') && p.endsWith(' Z'), s);
    assert.equal(p.includes('NaN'), false);
  }
});
test('output maintains aspect and pixel limit', () => {
  assert.deepEqual(outputDimensions(INITIAL_BOUNDS, 4000, 2000, 1080), {width:1080,height:540});
  assert.equal(outputDimensions(INITIAL_BOUNDS, 1000, 10000, 4096), null);
  assert.equal(outputDimensions(INITIAL_BOUNDS, 4000, 2000, 0), null);
  assert.equal(normalizedInput('4097'), null);
});
test('size display and width validation', () => {
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(normalizedInput('1080'), 1080);
  assert.equal(normalizedInput('-5'), null);
});

test('free crop dimensions can be adjusted independently', () => {
  const changed = resizeSelection(INITIAL_BOUNDS, 'width', -0.2);
  assert.equal(changed.width < INITIAL_BOUNDS.width, true);
  assert.equal(changed.height, INITIAL_BOUNDS.height);
  const taller = resizeSelection(changed, 'height', 0.15);
  assert.equal(taller.width, changed.width);
  assert.ok(taller.y >= 0 && taller.y + taller.height <= 1);
});

test('safe full width bounds large landscape and portrait batches',()=>{
  for(const [w,h] of [[6000,4000],[4000,6000],[200,10000],[96,96]]){
    const width=safeFullWidth(w,h,4096);
    assert.ok(width!==null);
    const result=outputDimensions({x:0,y:0,width:1,height:1},w,h,width);
    assert.ok(result);
    assert.ok(result.width<=w && result.height<=4096 && result.width*result.height<=12_000_000);
  }
  assert.equal(safeFullWidth(600,400,1080),600);
  assert.equal(safeFullWidth(0,1000,1080),null);
  assert.equal(safeFullWidth(1,100000,1),null);
});
