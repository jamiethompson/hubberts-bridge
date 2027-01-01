import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTraffic,vehiclePose} from './game/traffic.mjs';
import {makeRailDay,trainOffset} from './game/rail.mjs';
import {railForDate} from './game/rail-week.mjs';
import {makeVillage} from './game/village.mjs';
import {makeRoad} from './game/road-sim.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {patterns} from './game/bus-snapshot.mjs';
import {spriteBounds} from './game/trains.mjs';
import {width,height,position,west} from './game/geometry.mjs';
import {diaryItems} from './game/diary.mjs';
import {validDate} from './game/dates.mjs';
import {groundPoint} from './game/postbox.mjs';
import {shiftStorage} from './game/shift-storage.mjs';
import {drawGolf} from './game/golf-render.mjs';

test('Skipping hours of village time does not bring a collision forward',()=>{
  const t=makeTraffic(()=>{},()=>0);
  t.jump('2027-01-05',420);
  let seconds=0;
  function run(n){
    for(let i=0;i<n;i++)t.update(1000*seconds++,false,false,false);
  }
  run(100);
  t.jump('2027-01-05',1200);
  run(80);
  assert.equal(t.status().report,null);
  // The original countdown still runs through a same-day jump.
  for(let i=0;i<70&&!t.status().report;i++)run(1);
  assert.equal(t.status().report?.kind,'shunt');
  t.jump('2027-01-06',420);
  run(180);
  assert.equal(t.status().report,null);
});

test('A deliberate date change clears the incident and binds the signals to the new crew',()=>{
  // A low draw gives a reproducible short wait after the initial grace period.
  const t=makeTraffic(()=>{},()=>.04);
  t.useRail(true);
  t.jump('2026-12-25',604);
  let i=0;
  for(;i<7500&&!t.status().report;i++)t.update(40*i,false,false,false);
  assert.ok(t.status().report);
  const old=t.crew;
  t.jump('2026-12-25',670);
  assert.equal(t.crew,old);
  assert.ok(t.status().report);
  t.jump('2027-01-06',604);
  assert.notEqual(t.crew,old);
  assert.equal(t.status().report,null);
  t.watchTrain(t.rail.services[0].id);
  for(let j=0;j<1100&&!t.rail.info().count;j++)t.update(40*(i+j),false,false,false);
  assert.equal(t.rail.info().count,1);
});

test('Special vehicles follow the same map projection as the rest of their lane',()=>{
  for(const [dir,s,special] of [
    ['S',-800,{school:true}],['N',800,{school:true}],['S',-800,{lift:true}],
    ['N',800,{delivery:true,job:{stop:200}}],['W',800,{staffLift:true,edge:0,turnOut:0}]
  ])assert.deepEqual(vehiclePose(dir,{s,...special}),vehiclePose(dir,{s}));
});

function imported(time){
  const s=makeSchedules();
  const rows=patterns.filter(p=>p.route==='M3').map(p=>p.id===7?{...p,time}:p);
  assert.equal(s.accept('M3',{time:Date.now(),rows}),true);
  const v=makeVillage(null,'2027-01-11',s.buses);
  const road=makeRoad(()=>.85,v);
  v.watch(7);
  return {v,road};
}
test('A late imported bus can depart after midnight without spoiling tomorrow’s records',()=>{
  const {v,road}=imported('23:59');
  for(let i=0;i<1400;i++)road.update(.04);
  assert.equal(v.iso,'2027-01-12');
  assert.deepEqual(v.record(7),{});
});
test('Watch shortcuts keep early services on their own calendar day',()=>{
  const {v,road}=imported('00:04');
  assert.equal(v.minute,0);
  const rail=makeRailDay(v,null,()=>[{id:'early',at:4,depart:4,platform:1}]);
  rail.enable(true,road);
  rail.watch('early',road);
  assert.equal(v.minute,0);
  assert.equal(v.iso,'2027-01-11');
});
test('An overnight bus uses the feed valid on the day the journey began',()=>{
  const s=makeSchedules();
  const service={first:'2027-02-01',last:'2027-02-01',route:'M3',mask:127,add:[],remove:[],on:[],off:[]};
  const rows=[{...service,id:6,time:'17:08',shift:0},{...service,id:0,time:'02:57',shift:1}];
  assert.equal(s.accept('M3',{time:Date.now(),rows}),true);
  assert.equal(s.buses('2027-02-01').find(b=>b[6]===6)[0],'17:08');
  const runs=s.buses('2027-02-02');
  assert.equal(runs.find(b=>b[6]===0)[0],'02:57');
  assert.ok(runs.some(b=>b[6]===7));
});
test('Both ends of each consist are out of view at the animation boundary',()=>{
  const services=['2027-01-11','2027-01-14','2026-12-25'].flatMap(d=>railForDate(d));
  assert.ok(services.some(t=>t.kind==='nmt' && t.headcode==='1Q49'));
  for(const t of services){
    const {width:w,axis}=spriteBounds(t.kind);
    for(const m of [t.at-1.91,t.depart+1.91]){
      const [x,y]=position((t.platform===1?-6:22)+trainOffset(t,m),t.platform===1?15:-15);
      assert.ok(x-w/2>=width||y-axis>=height||x+w/2< -west,t.id+' at '+m);
    }
  }
});
test('Panning into the golf car park keeps its actors visible',()=>{
  let count=0;
  const ctx={getTransform:()=>({e:-343,f:-511}),canvas:{width:176,height:148},fillRect(){count++}};
  const club={frame:()=>[{kind:'ball',pose:groundPoint([396,596]),z:0}]};
  drawGolf(ctx,club,477,1,false);
  assert.ok(count>0);
});
test('The last selectable day never offers diary links beyond the calendar',()=>{
  const items=diaryItems({iso:'2099-12-31',minute:1200},makeSchedules());
  assert.ok(items.length);
  assert.ok(items.every(m=>validDate(m.iso)));
});

function memory(){
  const values=new Map();
  return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
}
test('An older tab ticking or closing cannot overwrite the active village and railway',()=>{
  const shared=memory();
  function open(date){
    const doc=new EventTarget();
    const save=()=>{v.save();r.save();};
    const store=shiftStorage(shared,save,doc);
    const v=makeVillage(store,date),road=makeRoad(()=>.6,v),r=makeRailDay(v,store);
    r.enable(true,road);
    r.chooseDate(date,road);
    return {save,doc,v,r,road};
  }
  const old=open('2026-12-25'),current=open('2027-01-14');
  old.v.tick(4);
  old.r.toggle();
  old.save();
  const restored=makeVillage(shared);
  assert.equal(restored.iso,'2027-01-14');
  assert.equal(makeRailDay(restored,shared).auto,true);
  old.doc.dispatchEvent(new Event('pointerdown'));
  current.save();
  const again=makeVillage(shared);
  assert.equal(again.iso,'2026-12-25');
  assert.equal(makeRailDay(again,shared).auto,false);
});
test('The first selectable date survives reload even after passing midnight',()=>{
  const storage=memory(),v=makeVillage(storage);
  makeRoad(()=>.7,v);
  v.seek(1530);
  v.choose('2000-01-01',650);
  const restored=makeVillage(storage);
  assert.equal(restored.iso,'2000-01-01');
  assert.equal(restored.minute,650);
});

test('An older build can supply a saved shift but cannot replace it after migration',()=>{
  const store=memory();
  const writeOld=(base,auto)=>{
    store.setItem('hubberts-bridge:village:1',JSON.stringify({base,now:1030,records:{},buses:[]}));
    store.setItem('hubberts-bridge:rail:calendar',JSON.stringify({iso:base,auto,day:0,results:{'3J42-E':702}}));
  };
  writeOld('2026-12-25',false);
  const village=makeVillage(store);
  const r=makeRailDay(village,store);
  assert.equal(village.iso,'2026-12-25');
  assert.equal(r.info().count,1);
  village.save();
  r.save();
  writeOld('2027-01-07',true);
  const restored=makeVillage(store),rail=makeRailDay(restored,store);
  assert.equal(restored.iso,'2026-12-25');
  assert.equal(rail.auto,false);
  assert.equal(rail.info().count,1);
});
