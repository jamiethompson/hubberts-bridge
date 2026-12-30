import test from 'node:test';
import assert from 'node:assert/strict';
import {drawHalloween,halloweenMinute,halloweenView} from './game/halloween.mjs';
import {cottages} from './game/doors.mjs';

function frame(iso,minute,seconds=0,reduced=true){
  const marks=[],open=new Set();
  let masks=0,depth=0;
  const ctx={
    canvas:{width:2048,height:1344},
    getTransform:()=>({e:0,f:0}),
    fillRect(x,y,w,h){
      marks.push([this.fillStyle,x,y,w,h]);
      if(this.fillStyle==='#735537')open.add(cottages.findIndex(([u,v])=>Math.abs(x-u)<4&&Math.abs(y+12-v)<3));
    },
    save(){depth++;},restore(){depth--;},beginPath(){},rect(){},clip(){masks++;}
  };
  drawHalloween(ctx,{iso,minute},1,seconds,reduced);
  assert.equal(depth,0);
  return {marks,open,masks};
}

test('Carving starts in late October. The candles burn down individually after dark',()=>{
  for(const date of ['2026-10-25','2026-11-01'])assert.deepEqual(frame(date,1080).marks,[]);
  const faces=(day,minute)=>frame('2026-10-'+day,minute).marks
    .filter(([colour,,,w,h])=>['#ffca36','#fff392'].includes(colour)&&w===4&&h===1).length;
  assert.equal(faces(26,1080),1);
  // British Summer Time still applies on this date in 2027.
  assert.equal(faces(26,1020),1);
  assert.ok(frame('2027-10-26',1020).marks.some(([colour])=>colour==='#462117'));
  assert.equal(faces(31,720),0);
  assert.equal(faces(31,1080),6);
  assert.equal(faces(31,1280),3);
  assert.equal(faces(31,1320),0);
});

test('The party leaves and returns through the second door and three neighbours answer',()=>{
  for(const year of [2026,2027,2028]){
    const iso=year+'-10-31',doors=[];
    let masked=0;
    for(let minute=1060;minute<=1240;minute+=.5){
      const {open,masks,marks}=frame(iso,minute);
      const feet=marks.filter(([colour])=>colour==='rgb(211,53,46)');
      if(minute>=1066&&minute<=1160)assert.equal(feet.length,2,iso+' at '+minute);
      for(const [,x,y] of feet){
        if(y>=878&&y<891)assert.ok(x+1<=1110,'Avoid the white car');
        if(y>=916&&y<933)assert.ok(x+1<=1117,'Avoid the blue car');
      }
      masked+=masks;
      for(const door of open)if(door!==doors.at(-1))doors.push(door);
    }
    assert.deepEqual(doors,[1,0,2,3,1]);
    assert.ok(masked>=12);
  }
});

test('The diary finds both children at the first step. Seeking and reduced motion are repeatable',()=>{
  assert.ok(halloweenView.every(Number.isFinite));
  const iso='2027-10-31',at=halloweenMinute;
  const {marks}=frame(iso,at);
  for(const hatOrSheet of ['rgb(114,65,141)','rgb(255,253,242)']){
    assert.ok(marks.some(([colour,x,y])=>colour===hatOrSheet&&x>1110&&x<1145&&y>810&&y<845));
  }
  const sweets=frame(iso,at+4);
  assert.deepEqual([...sweets.open],[0]);
  frame('2029-10-31',1135);
  assert.deepEqual(sweets,frame(iso,at+4,99));
  assert.notDeepEqual(sweets,frame(iso,at+4,99,false));
});
