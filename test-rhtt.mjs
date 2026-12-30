import test from 'node:test';
import assert from 'node:assert/strict';
import {railForDate} from './game/rail-week.mjs';
import {drawProfile, drawTrain} from './game/trains.mjs';

test('3J42 has one conditional outward and return working with distinct score keys', () => {
  for (const [iso, uid, outward, back] of [
    ['2026-12-25', 'H19279', 702, 866],
    ['2026-12-26', 'H19752', 822, 848],
  ]) {
    const paths = railForDate(iso);
    assert.deepEqual(paths.map(t => [t.id, t.uid, t.at, t.platform]), [
      ['3J42-E', uid, outward, 2],
      ['3J42-W', uid, back, 1],
    ]);
    for (const train of paths.flatMap(t => [t, ...t.alternatives])) {
      assert.equal(train.optional, true);
      assert.equal(train.kind, 'rhtt');
      assert.equal(train.stops, false);
    }
  }
});

// The two Class 69s change ends without turning the consist on the triangle.
// Capture the submitted pixels directly so the test can run without a browser.
function surface(width, height) {
  const pixels = new Map();
  let left = 0, top = 0;
  return {
    pixels, save() {}, restore() {},
    translate(x,y) { left=x; top=y; },
    fillRect(x,y,w,h) {
      assert.ok(left+x >= 0 && top+y >= 0 && left+x+w <= width && top+y+h <= height);
      for (let i=0; i<w; i++) for (let j=0; j<h; j++) {
        pixels.set(left+x+i+(top+y+j)*width, this.fillStyle);
      }
    },
  };
}

test('The rail treatment train fits the scene and card, and its lamps reverse', () => {
  const thumbnail = surface(48,16);
  drawProfile(thumbnail, 'rhtt');
  function frame(direction) {
    const paint = surface(224,128);
    const canvas = { ownerDocument: { createElement: () => ({ getContext: () => paint }) } };
    drawTrain({canvas, drawImage() {}}, {x:112, y:70, kind:'rhtt', direction});
    return paint.pixels;
  }
  const west = frame(-1), east = frame(1);
  for (const colour of ['#193563', '#777d85', '#216db4']) {
    const cells = pixels => [...pixels].filter(([,paint]) => paint === colour).map(([cell]) => cell);
    assert.ok(cells(thumbnail.pixels).length && cells(west).length);
    assert.deepEqual(cells(west), cells(east));
  }
  assert.ok([...west].some(([cell, paint]) => paint === '#fffed8' && east.get(cell) === '#ff584c'));
});


test('1Q49 measurement train fits the card and scene with reversible lighting',()=>{
  const card=surface(48,16);
  drawProfile(card,'nmt');
  function frame(direction) {
    const paint=surface(448,240);
    const canvas={ownerDocument:{createElement:()=>({getContext:()=>paint})}};
    drawTrain({canvas,drawImage(){}},{x:224,y:128,kind:'nmt',direction});
    return paint.pixels;
  }
  const west=frame(-1),east=frame(1);
  assert.ok([...card.pixels.values()].includes('#ffca38'));
  assert.ok([...west.values()].filter(v=>v==='#f4b628').length>500);
  assert.ok([...west].some(([cell,paint])=>paint==='#fffed8'&&east.get(cell)==='#ff584c'));
});
