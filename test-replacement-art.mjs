import test from 'node:test';
import assert from 'node:assert/strict';
import { drawReplacement } from './game/replacement-art.mjs';
import { position } from './game/geometry.mjs';

class Surface {
  getContext() {
    return {
      createImageData: (w,h) => ({ data: new Uint8ClampedArray(w*h*4) }),
      putImageData: frame => this.pixels = frame.data,
    };
  }
}
function draw(car = {}, direction = [-1,0], light = 1, time = 0, reduced = false) {
  const lamps = [];
  let pixels;
  const ctx = {
    canvas: new Surface(),
    createRadialGradient: () => ({addColorStop(){}}),
    drawImage(sprite, x, y) {
      assert.deepEqual([x+40, y+40], position(100,-103));
      pixels = sprite.pixels;
    },
    fillRect(...rect) { lamps.push([typeof this.fillStyle === 'string' ? this.fillStyle : 'halo', ...rect]); },
  };
  drawReplacement(ctx, [100,-103,...direction], light, time,
    {kind:'replacement', destination:'Sleaford', speed:0, ...car}, reduced);
  return {pixels, lamps};
}
test('Boarding lights the left entrance only, and seated passengers remain visible in both directions', () => {
  const closed = draw().pixels, east = [1,0];
  const open = draw({doors:true}).pixels;
  let changes = 0;
  for (let i = 0; i < open.length; i += 4) if (closed[i] !== open[i]) {
    // Westbound door at a=20, b=+5.5 projects near x=-14.5.
    assert.ok(i/4%80 >= 22 && i/4%80 <= 28);
    changes++;
  }
  assert.ok(changes > 20);
  assert.deepEqual(draw({doors:true}, east).pixels, draw({}, east).pixels);
  for (const heading of [[-1,0], east]) {
    assert.notDeepEqual(draw({}, heading).pixels, draw({passengers:3}, heading).pixels);
  }
  assert.notDeepEqual(draw({passengers:8}).pixels, draw({passengers:7}).pixels);
  assert.notDeepEqual(draw({passengers:8}, east).pixels, draw({passengers:9}, east).pixels);
  assert.notDeepEqual(draw({destination:'Boston'}).pixels, closed);
});
test('Lamps reflect braking and reduced motion independently of cached coach art', () => {
  const stopped = draw({}, [1,0]), moving = draw({speed:12}, [1,0]);
  assert.deepEqual(stopped.pixels, moving.pixels);
  assert.notDeepEqual(stopped.lamps, moving.lamps);
  const board = (time, reduced) => draw({doors:true}, [-1,0], .2, time, reduced);
  assert.notDeepEqual(board(.2).lamps, board(.7).lamps);
  assert.deepEqual(board(.2,true).lamps, board(.7,true).lamps);
  assert.notDeepEqual(board(.2).pixels, draw({doors:true}).pixels);
});
test('The mirrors and wheels fit the 80 pixel vehicle canvas at every heading', () => {
  for (let i = 0; i < 64; i++) {
    const angle = Math.PI * i / 32;
    const {pixels} = draw({}, [Math.cos(angle), Math.sin(angle)]);
    let solid = 0;
    for (let p = 0; p < 80*80; p++) if (pixels[4*p+3]) {
      assert.ok(p%80 > 0 && p%80 < 79 && p >= 80 && p < 80*79);
      if (pixels[4*p+3] === 255) solid++;
    }
    assert.ok(solid > 300);
  }
});
