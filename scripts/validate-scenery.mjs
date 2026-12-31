// Run after draw-scenery.mjs with the same @napi-rs/canvas installation.
// Check the actual shipped images, including whatever the near platform hides.
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {west,width,height,position} from '../game/geometry.mjs';
import {lamps} from '../game/lamps.mjs';
import {bays,drawParking} from '../game/parked.mjs';
import {fiesta,stationBay} from '../game/night-shift.mjs';
import {drawHomeward} from '../game/keeper-art.mjs';
import {canopyBounds} from '../game/golf-canopy.mjs';

const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
async function pixels(...layers){
  const ctx=createCanvas(width+west,height).getContext('2d');
  for(const layer of layers){
    const image=await loadImage(fileURLToPath(new URL('../game/'+layer+'.png',import.meta.url)));
    ctx.drawImage(image,layer==='front'?west:0,0);
  }
  return ctx.getImageData(0,0,width+west,height).data;
}

const day=await pixels('ground','front'),night=await pixels('lights');
const rgb=(d,i)=>(d[i]<<16)|(d[i+1]<<8)|d[i+2];
const village=[0x648792,0x527385,0x516e77];
const glass=new Map([
  [0xffae50,village],[0xffb55b,village],[0xffcc67,village],
  [0xffc574,[0x43596b]],[0xffd279,[0x557181]], // hotel
  [0xffc476,[0x7294a0,0x4a6774]], // clubhouse
  [0xffd88a,[0x688492,0x899b9f,0x86a1a3]], // lodges
  // Signal box, including the small reflections on the day panes.
  [0xf5bd74,[0x718d98,0xa8bdbe]],[0xfcd58b,[0x8ba2aa,0xb7c9c8]],
  [0xeda868,[0x577886,0x9ab1b4]],[0xffdb9a,[0xadc1bb,0xcadad1]],
  [0xffb651,[0x829795,0xb2c2bc]],[0xf5b65c,[0x577168]],
  [0xfff8cc,[0xfeebaf]] // lamp heads
]);
const seen=new Set();
let count=0;
for(let i=0;i<night.length;i+=4){
  if(!night[i+3])continue;
  const lit=rgb(night,i),expected=glass.get(lit);
  if(!expected)continue;
  const x=(i/4)%(width+west)-west,y=Math.floor(i/4/(width+west));
  assert.ok(expected.includes(rgb(day,i)),`Light outside its surface at ${x},${y}`);
  seen.add(lit);
  count++;
}
assert.deepEqual(seen,new Set(glass.keys()),'A whole category of lights disappeared');
for(const [x,y] of [[1177,836],[1162,875],[1164,808]]){
  assert.equal(night[4*(y*(width+west)+west+x)+3],0,'Light on cottage roof at '+[x,y]);
}
const halo=(x,y)=>lamps.some(({at})=>at[0]===x&&at[1]===y);
assert.ok(!halo(1168,809)&&!halo(1171,828),'Hidden lamp still projects a glow');
assert.ok(halo(1069,674),'Missing near platform halo');
assert.equal(rgb(night,4*(673*(width+west)+west+1065)),0xfff8cc,'Missing near platform lamp');
console.log('Checked '+count+' lit pixels against the visible glass and lamp heads');

// Verify the new approaches on the composed daytime map, including the
// native pixels underneath the parked Fiesta and the gap in the field hedge.
const sample=(x,y)=>rgb(day,4*(y*(width+west)+west+x));
// Both roofs sit in front of the Wheatsheaf's cream side extension.
for(const [x,y,tiles] of [[926,899,[0x515b61,0x737f83]],[942,923,[0xa3472e,0xcf7245]]]){
  for(let i=x-4;i<=x+4;i++){
    assert.ok(tiles.includes(sample(i,y)),'Pub wall over roof at '+[i,y]);
    assert.equal(night[4*(y*(width+west)+west+i)+3],0,'Pub light over roof at '+[i,y]);
  }
}
function amount(x,y,w,h,colours){
  let n=0;
  for(let a=x;a<x+w;a++)for(let b=y;b<y+h;b++)if(colours.includes(sample(a,b)))n++;
  return n;
}
assert.ok(amount(625,660,102,65,[0x402b22])>130,'Missing lettering on the curved wall');
assert.ok(amount(915,475,104,88,[0x69818b])>30,'Missing inset rooflights');
assert.ok(amount(435,1160,184,103,[0x40716a,0x477970])>1500,'Missing fishing water');
assert.ok(amount(704,764,12,9,[0xb7a888,0xa5967f,0xcdbf9e,0x94846c,0xbcac90])>85,'Pull-in obstructed');

// Each overlap sits on the roof of the nearer unit. In the wrong painter's
// order these seven pixels all belong to the wall of the unit behind it.
for(const [x,y] of [[279,559],[305,546],[331,533],[255,792],[277,777],[299,762],[321,747]]){
  assert.equal(sample(x,y),0x535460,'Display roof interrupted at '+[x,y]);
}
assert.equal(sample(233,749),0x858481,'Gravel pitch across the clubhouse drive');
assert.equal(sample(223,749),0x858481,'Planting in the clubhouse drive');
assert.ok(halo(364,575)&&!halo(344,572),'Car park light detached from its post');

// Verify both the visible canopy and the matching depth used for golfers.
const mask=await loadImage(fileURLToPath(new URL('../game/golf-canopy.png',import.meta.url)));
const depth=createCanvas(mask.width,mask.height).getContext('2d');
depth.drawImage(mask,0,0);
for(const [x,y] of [[-102,411],[-95,423],[78,126],[69,128]]){
  assert.ok([0x2d5940,0x35592d,0x2a5232].includes(sample(x,y)),'Road through crown at '+[x,y]);
  const [hi,lo,,alpha]=depth.getImageData(x-canopyBounds.left,y-canopyBounds.top,1,1).data;
  assert.ok(alpha && (hi*256+lo)>y,'Missing tree depth at '+[x,y]);
}
assert.ok(amount(1395,739,22,10,[0x2a5232,0x243c2d,0x3b7135,0x5d9242])>120,
  'Farm track painted over the pond trees');
console.log('Checked both display rows, the clubhouse drive and the three roadside tree groups');

// Test the projected silhouettes, not just the bay centres. A vehicle on
// a drive behind a tall building can still paint over the visible roof.
const gravel=new Set([0xbaa984,0xc3b799,0xac9a7d,0xcfc1a6]);
const tiles=new Set([0xe17f4d,0xf0a26c,0xbd5735,0xe28a4e,0x9e4930,0xc4623b,0xae5036,0x465063]);
const farm=bays.find(([u])=>u>400);
const farmCentre=position(farm[0],farm[1]);
const centres=bays.filter(bay=>bay!==stationBay).map(([u,v])=>position(u,v)).sort((a,b)=>a[1]-b[1]);
for(const light of [1,0]){
  const drawn=[];
  const parking={
    canvas:createCanvas(width+west,height),
    getTransform:()=>({e:west,f:0}),
    drawImage(sprite,left,top){
      const {width:w,height:h}=sprite;
      const x=left+w/2,y=top+h/2;
      drawn.push([x,y]);
      const elms=x===farmCentre[0]&&y===farmCentre[1];
      const car=sprite.getContext('2d').getImageData(0,0,w,h).data;
      let visible=0;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        if(!car[4*(j*w+i)+3])continue;
        visible++;
        const surface=sample(left+i,top+j);
        assert.notEqual(surface,0x434849,'Parked vehicle overlaps a lamp base at '+[left+i,top+j]);
        assert.ok(!tiles.has(surface),'Parked car over roof tiles at '+[left+i,top+j]);
        if(elms)assert.ok(gravel.has(surface),'Elms Farm car off the gravel at '+[left+i,top+j]);
      }
      assert.ok(visible>250,'Missing parked car at '+[x,y]);
    }
  };
  drawParking(parking,light);
  assert.deepEqual(drawn,centres,'Draw every parked car from back to front');
  drawHomeward(parking,{car:fiesta(),arriving:-1,leaving:-1},light,true);
  assert.deepEqual(drawn.slice(centres.length),[position(stationBay[0],stationBay[1])]);
}
console.log('Checked '+bays.length+' parked cars against the scenery by day and night');

// Replay activity on the far side of the terrace. Neither tyres nor the
// fire's light can be painted over the roof, even during a time jump.
const {drawCamp,campDay}=await import('../game/camp.mjs');
const {roof}=await import('../game/field-mask.mjs');
assert.ok(roof.length>40);
for(const [iso,minute,light] of [
  ['2026-06-09',949,1],
  ['2026-03-29',949,1],
  ['2028-01-16',campDay('2028-01-16').fire+34,0]
]){
  const ctx=createCanvas(500,310).getContext('2d');
  ctx.translate(-740,-300);
  drawCamp(ctx,{iso,minute},light,3,false);
  const pixels=ctx.getImageData(0,0,500,310).data;
  assert.ok(pixels.some((value,i)=>i%4===3&&value),'Scene was empty on '+iso);
  for(const [x,y,w] of roof)
    for(let i=x;i<x+w;i++)for(let j=y;j<604;j++)
      assert.equal(pixels[4*((j-300)*500+i-740)+3],0,'Field activity over the terrace at '+[i,j]);
  ctx.fillRect(960,520,1,1);
  assert.ok(ctx.getImageData(220,220,1,1).data[3],'Field clip leaked to the next draw');
}
console.log('Checked the new landmarks, pull-in and field occlusion in daylight and after dark');
