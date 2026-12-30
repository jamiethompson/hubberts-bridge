import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {weekday} from './game/parish.mjs';
import {venueDay} from './game/venues.mjs';
import {nextChips,chipFrame,drawChips} from './game/chips.mjs';

const slot=nextChips('2026-12-25',0);
test('Private suppers are occasional, replayable and avoid other hall bookings',()=>{
  const liveries=new Set();
  let n=0;
  for(let d=0;d<365;d++){
    const iso=calendarDay('2027-01-01',d);
    const state=chipFrame({iso,minute:slot.minute});
    if(!state)continue;
    assert.equal(weekday(iso),5);
    assert.equal(venueDay(iso).hall,null);
    assert.equal(nextChips(iso,0).iso,iso);
    assert.notEqual(nextChips(iso,slot.minute+1).iso,iso);
    assert.deepEqual(chipFrame({iso,minute:slot.minute}),state);
    liveries.add(state.blue);
    n++;
  }
  assert.ok(n>=6&&n<=18);
  assert.equal(liveries.size,2);
  assert.equal(chipFrame({...slot,iso:'2026-12-25'}),null);
  assert.equal(nextChips('2099-12-31',1440),null);
});

test('The Transit stays on the apron, the queue moves, and everyone takes supper back through the door',()=>{
  const sizes=new Set(),served=new Set(),last=new Map(),moves=new Set();
  let changing=false;
  for(let minute=1040;minute<1190;minute+=.125){
    const state=chipFrame({iso:slot.iso,minute});
    if(!state)continue;
    const {u,v,hatch,people}=state;
    assert.ok(u-15>=-106&&u+15<=-55&&v-5> -346&&v+5< -319);
    if(hatch>0)assert.equal(u,-90);
    if(hatch>0&&hatch<1)changing=true;
    moves.add(u);
    sizes.add(people.length);
    for(const [i,{pose,who,chips}] of people.entries()){
      const [x,y]=pose;
      assert.ok(x>=-106&&x< -55&&y<=-319);
      assert.ok(Math.abs(x-u)>=19||Math.abs(y-v)>=9);
      if(x> -67&&y< -346)assert.equal(y,-376);
      const prev=last.get(who);
      if(prev)assert.ok(Math.hypot(x-prev[0],y-prev[1])<1.5);
      else assert.deepEqual(pose.slice(0,2),[-62,-376]);
      if(chips&&!served.has(who)){
        assert.equal(hatch,1);
        assert.deepEqual([x,y],[-84,-329]);
        served.add(who);
      }
      last.set(who,pose);
      for(const {pose:[a,b]} of people.slice(i+1))assert.ok(Math.hypot(x-a,y-b)>=5.9);
    }
  }
  assert.ok(changing&&moves.size>10&&sizes.has(0)&&sizes.has(4));
  assert.equal(served.size,7);
  assert.equal(last.size,7);
  for(const [u,v] of last.values())assert.ok(v===-376&&u> -64);
  for(const minute of [1040,1190])assert.equal(chipFrame({iso:slot.iso,minute}),null);
});

test('Day, dusk and reduced-motion previews draw cleanly and do not depend on playback history',()=>{
  function paint(t,light,reduced){
    const ops=[];
    const ctx={canvas:{width:2048,height:1344},getTransform:()=>({e:0,f:0}),
      fillRect(...rect){
        assert.ok(rect.every(Number.isInteger));
        assert.ok(!this.fillStyle.includes('NaN'));
        ops.push([this.fillStyle,...rect]);
      }};
    drawChips(ctx,slot,light,t,reduced);
    return ops;
  }
  const day=paint(0,1,true);
  assert.ok(day.length>500);
  assert.notDeepEqual(day,paint(0,0,true));
  assert.notDeepEqual(day,paint(1,1,false));
  assert.deepEqual(day,paint(250,1,true));
});
