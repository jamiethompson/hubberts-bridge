import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarDay, dateName, londonDate, londonTimestamp, validDate } from './game/dates.mjs';
import { ordinal, weekday } from './game/parish.mjs';
import { makeSchedules } from './game/schedules.mjs';
import { railRows, firstDate, lastDate } from './game/rail-week.mjs';
import { patterns } from './game/bus-snapshot.mjs';
import { makeVillage } from './game/village.mjs';
import { makeRoad } from './game/road-sim.mjs';
import { makeRailDay } from './game/rail.mjs';
import { residents, life } from './game/residents.mjs';
import { extractFeed } from './game/feed-extract.mjs';

function memory(){
  const m=new Map();
  return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
}
function setup(date,storage=memory()){
  let seed=8347;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const s=makeSchedules(storage),v=makeVillage(storage,date,s.buses),road=makeRoad(random,v),r=makeRailDay(v,storage,s.trains);
  r.enable(true,road);
  const step=()=>{road.update(.04,r.locked);r.tick(road);};
  return {s,v,r,road,step};
}
test('Service dates use London civil time across daylight saving changes',()=>{
  assert.equal(londonDate(new Date('2027-05-01T23:30:00Z')),'2027-05-02');
  assert.equal(londonDate(new Date('2026-12-31T23:30:00Z')),'2026-12-31');
  assert.equal(londonTimestamp(Date.parse('2027-05-01T23:30:00Z')),'2 May, 00:30');
  assert.equal(londonTimestamp(Date.parse('2026-12-31T23:30:00Z')),'31 Dec, 23:30');
  assert.equal(validDate('2027-02-29'),false);
  assert.equal(calendarDay('2027-03-28',1),'2027-03-29');
});
test('Diary dates keep their UTC labels, weekday and validation after repeated calendar jumps',()=>{
  for(let i=0;i<2;i++){
    assert.equal(calendarDay('2024-03-01',-1),'2024-02-29');
    assert.equal(dateName('2024-02-29','short'),'Thu 29 Feb');
    assert.equal(dateName('2024-02-29','day'),'Thursday');
    assert.equal(dateName('2024-02-29'),'Thursday, 29 February 2024');
    assert.equal(validDate(calendarDay('2099-12-31',1)),false);
    assert.equal(validDate(calendarDay('2000-01-01',-1)),false);
    assert.equal(validDate('2027-02-29'),false);
    for(let offset=0;offset<370;offset++){
      const date=calendarDay('2027-01-01',offset);
      assert.equal(ordinal(date),Date.parse(date)/86400000);
      assert.equal(weekday(date),new Date(date).getUTCDay());
      assert.equal(calendarDay(date,-offset),'2027-01-01');
    }
  }
});
test('Each date in the working timetable has an ordered, unique movement list',()=>{
  const s=makeSchedules();
  let count=0;
  for(let iso=firstDate;iso<=lastDate;iso=calendarDay(iso,1)){
    count++;
    assert.ok(s.info(iso).covered,iso);
    const trains=s.trains(iso),buses=s.buses(iso);
    assert.ok(trains.length>0);
    assert.equal(new Set(trains.map(t=>t.id)).size,trains.length,iso);
    assert.equal(new Set(buses.map(row=>row[6])).size,buses.length,iso);
    assert.ok(trains.every((t,i)=>t.at<=t.depart&&(!i||t.at>=trains[i-1].at)));
    assert.ok(buses.every((b,i)=>!i||b[0]>=buses[i-1][0]));
  }
  assert.equal(count,154);
  assert.equal(s.info(calendarDay(lastDate,1)).covered,false);
});
test('A normal week distinguishes passes, stops, test trains, and the Wednesday bus',()=>{
  const s=makeSchedules();
  const week=Array.from({length:7},(_,i)=>calendarDay('2027-01-11',i));
  assert.deepEqual(week.map(d=>s.buses(d).length),[5,6,8,6,6,3,2]);
  assert.deepEqual(week.map(d=>s.trains(d).filter(t=>!t.optional).length),[32,32,32,32,32,32,22]);
  assert.deepEqual(week.map(d=>s.trains(d).filter(t=>t.stops).length),[5,5,5,5,5,5,0]);
  assert.deepEqual(week.filter(d=>s.buses(d).some(b=>b[1]==='36')),['2027-01-13']);
  assert.deepEqual(s.trains(week[3]).filter(t=>t.headcode==='1Q49').map(t=>t.id).sort(),['1Q49-E','1Q49-W']);
});
test('Festive passenger exceptions and revised buses survive midnight and reload',()=>{
  const store=memory();
  const {s,v,road,r,step}=setup('2026-12-25',store);
  assert.equal(v.next(),undefined);
  assert.equal(life(residents[0],v).pose,null);
  assert.equal(r.services.filter(t=>!t.optional).length,0);
  v.seek(1439.98);step();
  assert.equal(v.iso,'2026-12-26');
  assert.deepEqual(v.calls.map(b=>b.time),['09:05','18:38']);
  assert.equal(v.call(8).time,'09:05');
  assert.deepEqual(r.services,s.trains(v.iso));
  r.chooseDate('2026-12-28',road);
  assert.equal(v.call(0).time,'02:40');
  v.save();r.save();
  const restored=setup('2026-12-25',store);
  assert.equal(restored.v.iso,'2026-12-28');
  assert.deepEqual(restored.r.services,r.services);
  assert.deepEqual(restored.v.calls,v.calls);
});
test('Switching dates preserves the percentage and defers feed changes under closed gates',()=>{
  const store=memory();
  const {v,road,r,step}=setup('2027-01-17',store);
  const first=r.services[0];
  r.watch(first.id,road);
  for(let i=0;i<1000&&!r.info().count;i++)step();
  assert.equal(r.info().count,1);
  assert.ok(r.locked);
  assert.equal(r.updateFeed(road),false);
  const percent=r.info().percent;
  r.chooseDate('2027-01-16',road);
  assert.equal(r.info().count,0);
  assert.ok(!r.locked);
  assert.ok(r.updateFeed(road));
  v.save();r.save();
  const again=setup('2027-01-16',store);
  again.r.chooseDate('2027-01-17',again.road);
  assert.equal(again.r.info().count,1);
  assert.equal(again.r.info().percent,percent);
  again.r.clearResults();
  assert.equal(again.r.info().count,0);
  assert.equal(again.r.info().percent,null);
});
test('Repeated diary dates share train and coverage data until a rail feed replaces them',()=>{
  const s=makeSchedules(),day='2027-01-13',time=Date.now();
  const old=s.trains(day),info=s.info(day),first=old.find(t=>!t.optional);
  assert.equal(s.trains(day),old);
  assert.equal(s.info(day),info);
  const rows=railRows.map(row=>row.uid===first.uid?{...row,destination:'BOSTON'}:row);
  assert.ok(s.accept('rail',{time,rows}));
  assert.notEqual(s.trains(day),old);
  assert.notEqual(s.info(day),info);
  assert.equal(s.trains(day).find(t=>t.uid===first.uid).destination,'Boston');
  assert.notEqual(first.destination,'Boston');
});
test('Each feed is cached independently. Failed refreshes preserve a previous retiming',()=>{
  const store=memory(),s=makeSchedules(store),time=Date.now();
  const rows=patterns.filter(p=>p.route==='36').map(p=>p.id===3?{...p,time:'10:32'}:p);
  const day='2027-01-13';
  assert.ok(s.accept('36',{time,rows}));
  assert.ok(s.accept('rail',{time,rows:railRows}));
  assert.ok(!s.accept('36',{time:time-1,rows}));
  assert.ok(!s.accept('36',{time,rows:[{...rows[0],time:'42:59'}]}));
  assert.ok(!s.accept('rail',{time,rows:[]}));
  assert.equal(s.buses(day).find(b=>b[6]===3)[0],'10:32');
  const saved=makeSchedules(store);
  saved.refresh(true,()=>{}); // No browser Worker available here
  assert.match(saved.summary('36',day),/Unavailable.*Updated/);
  assert.match(saved.summary('B5X',day),/Unavailable.*Bundled/);
  assert.deepEqual(saved.buses(day),s.buses(day));
  assert.deepEqual(saved.trains(day),s.trains(day));
  assert.equal(saved.running,false);
});
test('Only known feeds are fetched and malformed responses are rejected',async()=>{
  let count=0;
  const bad=async()=>{count++;return new Response('Unavailable');};
  await assert.rejects(extractFeed('other',bad),/Unknown timetable/);
  assert.equal(count,0);
  await assert.rejects(extractFeed('36',bad),/XML/);
  await assert.rejects(extractFeed('rail',bad),/HTTP 200/);
});
