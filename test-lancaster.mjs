import test from 'node:test';
import assert from 'node:assert/strict';
import {drawLancaster,drawLancasterShadow,nextFlypast} from './game/lancaster.mjs';
import {position} from './game/geometry.mjs';

test('PA474 stays at Duxford during the major, with rare seeded summer transits after it',()=>{
  assert.equal(nextFlypast('bad date'),null);
  const first=nextFlypast('2025-10-01');
  assert.ok(first.iso>='2027-05-01');
  assert.deepEqual(nextFlypast('2026-05-16'),first);
  const directions=new Set();
  let count=0,weekends=0;
  for(let pass=first;pass.iso<'2032';pass=nextFlypast(pass.iso,pass.minute+1)){
    assert.deepEqual(nextFlypast(pass.iso),pass);
    assert.ok(pass.minute>=600&&pass.minute<1050);
    assert.match(pass.iso,/^20\d\d-0[5-9]-/);
    if([0,6].includes(new Date(pass.iso).getUTCDay()))weekends++;
    directions.add(pass.direction);
    count++;
    assert.ok(count<100);
  }
  assert.equal(directions.size,2);
  assert.ok(count>12&&weekends>count/2);
});

class Canvas {
  constructor(width,height){this.width=width;this.height=height;}
  getContext(){return {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:({data})=>{this.pixels=data;}
  };}
}
function frame(village,t=0,reduced=false){
  const sprites=[],props=[];
  const ctx={canvas:new Canvas(2048,1344),save(){},restore(){},
    drawImage:(c,x,y)=>sprites.push({centre:[x+c.width/2,y+c.height/2],pixels:c.pixels}),
    fillRect:(x,y)=>props.push([x,y])};
  drawLancasterShadow(ctx,village,1,{cloud:.2});
  drawLancaster(ctx,village,1,t,reduced);
  return {sprites,props};
}

test('Both directions cross the gate line, shadow below, propellers animated unless reduced',()=>{
  assert.deepEqual(frame({iso:'2026-07-14',minute:720}).sprites,[]);
  let pass=nextFlypast('2027-05-01');
  const seen=new Set();
  while(seen.size<2){
    const {sprites,props}=frame(pass);
    assert.deepEqual(sprites.map(s=>s.centre),[position(-126,0),position(-126,0,122)]);
    assert.ok(sprites.every(s=>s.pixels.filter((v,i)=>i%4===3&&v).length>1800));
    const before=frame({...pass,minute:pass.minute-1}).sprites;
    const inbound=pass.direction==='to Coningsby';
    for(let i=0;i<2;i++)assert.equal(before[i].centre[0]>sprites[i].centre[0],inbound);
    assert.ok(props.length>25);
    assert.notDeepEqual(props,frame(pass,.1).props);
    assert.deepEqual(frame(pass,.1,true).props,frame(pass,15,true).props);
    assert.deepEqual(frame({...pass,minute:pass.minute+11}).sprites,[]);
    seen.add(pass.direction);
    pass=nextFlypast(pass.iso,pass.minute+1);
  }
});
