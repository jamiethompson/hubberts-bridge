import test from 'node:test';
import assert from 'node:assert/strict';
import {nextBinCheck,binDay,weekday} from './game/parish.mjs';
import {binAt,wheelie} from './game/street-art.mjs';
import {street} from './game/street.mjs';
import {nextClean,nextChat,drawNeighbours} from './game/neighbours.mjs';
import {dailyRounds} from './game/rounds.mjs';
import {calendarDay} from './game/dates.mjs';

test('Domestic and hall calendars follow Boston’s postcode results over Christmas',()=>{
  for(const [iso,bin] of [['2026-12-23','green'],['2026-12-30','purple'],['2027-01-06','green'],['2027-01-13','blue']]){
    const north=binDay(iso).collection,south=binDay(calendarDay(iso,1)).collection;
    for(const visit of [north,south]){
      assert.equal(visit.bin,bin);assert.equal(visit.food,true);
    }
    assert.equal(north.round.stops.length,bin==='green'?2:1);
    assert.equal(south.round.stops.length,4);
  }
  for(const iso of ['2026-12-25','2026-12-28','2027-01-01'])assert.equal(binDay(iso).collection,null);
  const yesterday=binDay('2026-12-25').homes[1];
  const leftover=binAt(yesterday,2,719);
  assert.equal(leftover.bin,'green');assert.equal(leftover.food,false);
  for(const i of [0,1,3])assert.equal(binAt(yesterday,i,719),null);
  assert.equal(binAt(binDay('2026-12-28').homes[1],2,719),null);
});
test('A neighbour notices a different lid and wheels out the right bin in time',()=>{
  const visit=nextBinCheck('2026-12-25');
  assert.equal(visit.iso,'2026-12-30');
  const home=binDay(visit.iso).homes[1];
  const at=(m,i=2)=>binAt(home,i,visit.minute+1+m);
  assert.equal(at(5).bin,'blue');
  assert.equal(at(15).person.look,6);
  assert.equal(at(15,1).bin,'purple');
  assert.equal(at(23).person.coming,true);
  assert.equal(at(31),null);
  assert.equal(at(39).bin,'purple');
  assert.equal(at(51).food,true);
  assert.equal(at(51).person,null);
  const nearby=dailyRounds(visit.iso).filter(j=>j.house===2&&!j.pub&&!j.box);
  for(const j of nearby)assert.ok(j.start+36<=visit.minute+1||j.start>=visit.minute+51);

});
test('A delayed refuse lorry collects all bins; jumping into the round selects the matching stop',()=>{
  const iso='2026-12-31',village={iso,minute:binDay(iso).collection.start,revision:0};
  const lanes={N:[],S:[{s:271,length:20}]};
  const model=street(village,lanes);
  model.update(0);assert.equal(model.truck,undefined);
  village.minute+=21;lanes.S.length=0;
  model.update(.04);assert.equal(model.truck.index,0);
  village.revision++;model.update(0);assert.equal(model.truck.index,2);
});
const canvas=()=>({
  canvas:{width:2048,height:1344},getTransform:()=>({e:0,f:0}),
  ink:[],top:Infinity,fillRect(...r){assert.ok(r.every(Number.isFinite));this.ink.push(this.fillStyle);this.top=Math.min(this.top,r[1]);}
});
test('Food and paper lids have their own colours. Caddy is visibly shorter',()=>{
  const c=canvas();wheelie(c,0,0,1,'food');
  const h=canvas();wheelie(h,0,0,1,'purple');
  assert.ok(c.ink.includes('rgb(255,135,28)'));assert.ok(h.ink.includes('rgb(187,41,138)'));
  assert.equal(c.top-h.top,5);
});
test('Fence chat and window cleaning replay through the correct doors and avoid booked deliveries',()=>{
  for(const next of [nextClean,nextChat]){
    for(let i=0;i<400;i+=31){
      const iso=calendarDay('2026-12-25',i),event=next(iso);
      assert.ok(event);assert.deepEqual(event,next(iso));
      assert.notEqual(weekday(event.iso),4);
      if(next===nextChat)assert.ok(event.span>=66&&event.span<=78);
      else assert.equal(weekday(event.iso),2);
      const jobs=dailyRounds(event.iso).filter(j=>!j.bubble&&!j.pub&&!j.box&&j.house>=2);
      for(const job of jobs)assert.ok(event.minute>=job.start+job.duration+28||event.minute+event.span<=job.start-10);
      const frame=m=>{
        const ctx=canvas();drawNeighbours(ctx,{...event,minute:event.minute+m},1,m,false);
        return ctx.ink.length;
      };
      const quiet=frame(-1);
      assert.ok(frame(17)>quiet);
      assert.equal(frame(event.span+1),quiet);
    }
  }
});
