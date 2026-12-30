import test from 'node:test';
import assert from 'node:assert/strict';
import {holes,wet,distance,par,yards} from './game/golf-layout.mjs';
import {golfDay,conditions,flightAt} from './game/golf-round.mjs';
import {groupFrame} from './game/golf-frame.mjs';
import {makeClub} from './game/golf-club.mjs';

const iso='2027-01-23',fine={kind:'clear',wind:3,intensity:0};
const wetWeather={kind:'rain',wind:21,intensity:1};
const days=[iso,'2027-01-06','2027-06-15','2026-12-25'].map(d=>golfDay(d,conditions(d)));
const sum=(a,b)=>a+b;
test('White tees, daylight, wet weather, and only one group playing each hole',()=>{
  assert.equal(par.reduce(sum),36);
  assert.equal(yards.reduce(sum),3174);
  const sizes=new Set();
  let waits=0;
  for(const day of days){
    const ids=new Set();
    let previous;
    for(const g of day.groups){
      sizes.add(g.members.length);
      if(g.buggy)assert.ok(g.members.length<=2);
      for(const p of g.members){
        assert.ok(!ids.has(p.id));
        ids.add(p.id);
      }
      assert.ok(g.starts[0]>=480-1e-7&&g.finish<=day.weather.dusk);
      assert.equal(g.ends.length,9);
      if(previous)assert.ok(g.starts.every((m,i)=>m>previous.ends[i]));
      previous=g;
      waits+=g.steps.filter(s=>s.kind==='wait').length;
    }
    const rain=golfDay(day.iso,conditions(day.iso,wetWeather));
    assert.ok(rain.groups.length<day.groups.length);
    assert.ok(!rain.groups.some(g=>g.buggy));
  }
  assert.ok(waits>0);
  assert.deepEqual([...sizes].sort(),[1,2,4]);
});

test('Every lie, flight, search, penalty, reload and holed putt contributes to the right card',()=>{
  const seen=new Set();
  for(const {groups} of days)for(const g of groups){
    const strokes=g.members.map(()=>holes.map(()=>0));
    const last=g.members.map(()=>[]);
    for(const s of g.steps){
      if(s.kind!=='shot')continue;
      const {shot,at,contact}=s;
      const {from,to,putt,lost,i}=shot;
      assert.ok(contact+shot.flight<=s.end);
      assert.equal(from.surface,last[i][at]?.surface??'tee');
      assert.ok(distance(from.p,last[i][at]?.p??holes[at].tee)<1e-7);
      assert.ok(!wet(from.p)&&!wet(to.p));
      assert.ok(distance(flightAt(shot,0).pose,from.p)<1e-7);
      assert.ok(distance(flightAt(shot,1).pose,to.p)<1e-7);
      assert.equal(flightAt(shot,1).z,0);
      assert.equal(flightAt(shot,.4).z===0,putt);
      if(to.surface==='carPark')assert.ok(lost&&shot.next.surface==='reload');
      if(to.surface==='hedge')assert.ok(shot.search>0&&shot.next.surface==='rough');
      strokes[i][at]+=lost?2:1;
      last[i][at]=shot.next;
      seen.add(to.surface);
    }
    assert.deepEqual(g.cards,strokes);
    for(const round of last)assert.ok(holes.every(h=>round[h.n]?.surface==='cup'));
  }
  for(const area of ['sand','hedge','carPark','green','rough','cup'])assert.ok(seen.has(area));
});

test('During a round each player is on foot or in the buggy, kit stays on land and seeking is repeatable',()=>{
  let rides=0;
  for(const g of days[0].groups){
    const ids=g.members.map(p=>p.id).sort();
    assert.equal(groupFrame(g,g.finish),undefined);
    assert.equal(groupFrame(g,g.start-.001),undefined);
    for(const s of g.steps){
      for(const m of [s.start,(s.start+s.end)/2]){
        const {actors}=groupFrame(g,m);
        const present=[];
        for(const a of actors){
          assert.ok(a.pose.every(Number.isFinite));
          if(a.kind!=='ball')assert.ok(!wet(a.pose));
          if(a.kind==='golfer')present.push(a.player.id);
          if(a.kind==='buggy'&&a.passengers.length){
            present.push(...a.passengers.map(p=>p.id)); rides++;
          }
        }
        assert.deepEqual(present.sort(),ids);
      }
    }
    const t=g.steps.find(s=>s.kind==='shot').contact;
    const replay=groupFrame(g,t);
    groupFrame(g,g.finish-1);
    assert.deepEqual(groupFrame(g,t).actors,replay.actors);
  }
  assert.ok(rides>0);
});

test('Changing weather leaves rounds in progress alone. Cards survive reloads and rewinds privately',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const club=makeClub(storage,()=>{});
  const at=minute=>({iso,minute,revision:1});
  const before=club.update(at(500),{...fine,status:'loading'});
  const first=before.groups[0],frame=groupFrame(first,521);
  const after=club.update(at(521),wetWeather);
  assert.deepEqual(groupFrame(after.groups[0],521).actors,frame.actors);
  assert.ok(after.groups.length<before.groups.length);
  club.update(at(1340),wetWeather);
  const key='hubberts-bridge:golf:1',saved=storage.getItem(key);
  const record=JSON.parse(saved)[0];
  assert.equal(Object.keys(record.cards).length,after.groups.length);
  assert.deepEqual(record.cards[first.slot][0].strokes,first.cards[0]);
  const replay=makeClub(storage,()=>{});
  const day=replay.update(at(521),wetWeather);
  assert.deepEqual(groupFrame(day.groups[0],521).actors,frame.actors);
  replay.update(at(1340),wetWeather);
  assert.equal(saved,storage.getItem(key));
  for(let i=1;i<17;i++)replay.update({...at(1300),iso:'2027-06-'+String(i).padStart(2,'0')},fine);
  assert.equal(JSON.parse(storage.getItem(key)).length,14);
});

test('Both diary views resolve to a real booking or swing even after closing time',()=>{
  const club=makeClub(null,()=>{}),v={iso,minute:1300,revision:1};
  const moments=club.moments(v,fine);
  assert.equal(moments.length,2);
  const [round,practice]=moments;
  const g=club.day.groups.find(g=>g.slot===round.slot);
  assert.ok(groupFrame(g,round.minute));
  assert.ok(club.frame(practice.preview).some(a=>a.range&&a.action==='swing'));
});

test('Direction and gust changes affect later bookings and preserve the first tee shot',()=>{
  const club=makeClub(null,()=>{});
  const weather={...fine,wind:12,direction:90,gust:20};
  const first=club.update({iso,minute:490},weather).groups[0];
  club.update({iso,minute:491},{...weather,direction:270});
  const after=club.update({iso,minute:492},{...weather,direction:270,gust:29});
  assert.deepEqual(after.changes.map(c=>[c.weather.direction,c.weather.gust]),[[90,20],[270,20],[270,29]]);
  const shots=group=>group.steps.filter(step=>step.kind==='shot').map(step=>step.shot);
  assert.ok(shots(first).length);
  assert.deepEqual(shots(after.groups[0]),shots(first));
  assert.ok(after.groups.some(g=>g.weather.direction===270&&g.weather.gust===29));
});
