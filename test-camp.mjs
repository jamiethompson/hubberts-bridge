import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {campDay,bonfire} from './game/camp.mjs';

test('Camp grows over multiple dates with gaps between visits',()=>{
  const arrivals=[];
  let last=0;
  for(let n=0;n<365*5;n++) {
    const d=calendarDay('2027-01-01',n),camp=campDay(d);
    if(camp?.phase!=='arrival')continue;
    assert.ok(n-last>35);
    last=n;
    arrivals.push(camp);
    const next=k=>campDay(calendarDay(d,k));
    assert.equal(next(1).visit,true);
    assert.equal(next(2).objections,true);
    assert.equal(next(camp.days).phase,'departure');
    assert.equal(next(camp.days+1).phase,camp.litter?'cleanup':'regrowth');
    assert.equal(next(camp.days+4),null);
    assert.deepEqual(campDay(d),camp);
  }
  assert.ok(arrivals.length>=8&&arrivals.length<=17);
  assert.ok(arrivals.some(c=>c.litter)&&arrivals.some(c=>!c.litter));
  assert.ok(arrivals.some(c=>c.days>=5)&&arrivals.some(c=>c.days<5));
});

test('A bonfire requires both an occupied evening and a dark scene',()=>{
  const iso='2028-01-16',start=campDay(iso).fire;
  assert.ok(start>=1200);
  assert.equal(bonfire({iso,minute:600},0),false);
  assert.equal(bonfire({iso,minute:start},0),true);
  assert.equal(bonfire({iso,minute:start},1),false);
  assert.equal(bonfire({iso,minute:start+83},0),false);
  assert.equal(bonfire({iso:'2028-01-15',minute:start},0),false);
  assert.equal(bonfire({iso:'2028-01-20',minute:start},0),false);
  assert.ok(campDay('2028-01-17').ash);
  assert.equal(campDay('2027-05-13').ash,false);
  assert.ok(campDay('2027-05-14').ash);
});
