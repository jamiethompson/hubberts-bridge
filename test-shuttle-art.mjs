import test from 'node:test';
import assert from 'node:assert/strict';
import {drawLocalVehicle} from './game/local-vehicles.mjs';

// The vehicle rasteriser writes raw RGBA even on Node. Keep lamps separate
// so a cached parked body cannot carry a lit brake or reversing lamp.
class Surface {
  width=2048;
  height=1344;
  getContext(){
    return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:frame=>this.pixels=frame.data
    };
  }
}
const drive=[.91,.415];
function draw(car={},direction=drive,light=1){
  const lamps=[];
  let pixels;
  const ctx={
    canvas:new Surface(),getTransform:()=>({e:0,f:0}),
    createRadialGradient:()=>({addColorStop(){}}),
    drawImage:sprite=>pixels=sprite.pixels,
    fillRect(...rect){lamps.push([this.fillStyle,...rect]);}
  };
  drawLocalVehicle(ctx,[0,0,...direction],light,0,{kind:'shuttle',length:26,speed:0,...car});
  return {pixels,lamps};
}
function changed(a,b){
  let count=0;
  for(let i=0;i<a.length;i+=4){
    if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])count++;
  }
  return count;
}

test('Twin T6 sliders, cab door and occupied seats can be seen on the drive',()=>{
  const parked=draw().pixels;
  const half=draw({rightDoor:.5}).pixels,open=draw({rightDoor:1}).pixels;
  assert.ok(changed(parked,half)>10&&changed(half,open)>10);
  assert.ok(changed(parked,draw({driverDoor:1}).pixels)>10);
  const left=[-.91,-.415];
  assert.ok(changed(draw({},left).pixels,draw({door:1},left).pixels)>20);
  const one=draw({passengers:1}).pixels,two=draw({passengers:2}).pixels;
  assert.ok(changed(parked,one)>1&&changed(one,two)>1);
  assert.ok(changed(two,draw({passengers:2,driver:true}).pixels)>1);
  assert.ok(changed(draw({passengers:2,wave:1}).pixels,draw({passengers:2,wave:2}).pixels)>0);
  assert.deepEqual(draw({colour:3}).pixels,parked);
});

test('The empty Shuttle stays dark. A single white reversing light appears below the rear lamps',()=>{
  assert.deepEqual(draw({driver:false},drive,.2).lamps,[]);
  const reverse=draw({driver:true,reversing:true,speed:3},drive,.2);
  const forwards=draw({driver:true,reversing:false,speed:3},drive,.2);
  assert.deepEqual(forwards.pixels,reverse.pixels);
  const white=lamps=>lamps.filter(([colour])=>colour==='#f5fbff');
  assert.equal(white(reverse.lamps).length,1);
  assert.equal(white(forwards.lamps).length,0);
  assert.equal(white(draw({driver:true,reversing:true},[-.91,-.415],.2).lamps).length,0);
});

test('All 64 Shuttle headings fit the cached sprite without clipping',()=>{
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32;
    const {pixels}=draw({driverDoor:1,rightDoor:1,door:1},[Math.cos(a),Math.sin(a)]);
    let solid=0;
    for(let j=0;j<pixels.length/4;j++)if(pixels[j*4+3]){
      const x=j%80,y=Math.floor(j/80);
      assert.ok(x>0&&x<79&&y>0&&y<79);
      if(pixels[j*4+3]===255)solid++;
    }
    assert.ok(solid>300);
  }
});
