import test from 'node:test';
import assert from 'node:assert/strict';
import {boatDay,anglerSeat,drawNavigation} from './game/navigation.mjs';
import {calendarDay} from './game/dates.mjs';

test('Boat visits repeat after a reload and never exceed the 48-hour mooring limit',()=>{
  const start='2026-12-25';
  const first=boatDay(start,600);
  const target=boatDay(first.iso,first.minute);
  assert.equal(target.state,'Narrowboat arriving');
  assert.equal(boatDay(first.iso,first.minute+17).state,'Narrowboat moored');
  let stay=0,longest=0,visits=0,overnights=0;
  for(let n=0;n<=365;n++){
    const date=calendarDay(start,n);
    for(let m=0;m<1440;m+=10){
      const slot=boatDay(date,m);
      assert.ok(slot.iso>=date && slot.iso<=calendarDay(date,7));
      assert.ok(slot.minute>=0 && slot.minute<1440);
      if(slot.state==='Narrowboat moored'){
        if(!stay)visits++;
        if(m===0)overnights++;
        stay+=10;
        longest=Math.max(longest,stay);
      }else stay=0;
    }
  }
  assert.ok(longest<=2880 && overnights>0 && visits>overnights);
  assert.deepEqual(boatDay(start,600),first);
});

test('Water levels move both fishing stools away from or towards the bank',()=>{
  for(const start of [[3,68],[-61,68]]){
    assert.deepEqual(anglerSeat(start),start);
    assert.ok(anglerSeat(start,-1)[1]>start[1]);
    assert.ok(anglerSeat(start,1)[1]<start[1]);
    assert.deepEqual(anglerSeat(start,22),anglerSeat(start,1));
  }
});

test('Arrivals, mooring, pub visits and bridge passages leave the scene unclipped',()=>{
  let depth=0,clips=0,marks=0;
  const ctx={
    canvas:{width:2048,height:1344},getTransform:()=>({e:0,f:0}),
    save(){depth++;},restore(){depth--;},clip(){clips++;},
    beginPath(){},moveTo(){},lineTo(){},closePath(){},
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isInteger) && w>0 && h>0);
      marks++;
    }
  };
  const {iso,minute:start}=boatDay('2026-12-25',600);
  for(const level of [-1,0,1]){
    for(const minute of [start-2,start+3,start+17,start+24,start+46,start+111,998,1001,1003]){
      drawNavigation(ctx,{iso,minute},level>0?0:1,1,level===0,level);
      assert.equal(depth,0);
    }
  }
  assert.ok(marks>0 && clips>0);
});
