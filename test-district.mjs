import test from 'node:test';
import assert from 'node:assert/strict';
import {fixtures,nextFixture,matchTraffic,turnout,beetCampaign,readFloods,affected,floodText} from './game/district.mjs';
import {rainSoon} from './game/weather.mjs';
import {yardFence,buildPhase,vergeState} from './game/verges.mjs';
import {washDay,nextWash} from './game/errands.mjs';
import {calendarDay} from './game/dates.mjs';
import {binPads,weekday} from './game/parish.mjs';
import {bays} from './game/parked.mjs';
import {position} from './game/geometry.mjs';
import {makeVillage} from './game/village.mjs';
import {makeRoad} from './game/road-sim.mjs';

test('Home crowds travel in opposite directions before and after kick-off',()=>{
  const d='2026-12-28';
  assert.equal(fixtures.size,23);
  assert.equal(nextFixture('2026-12-25',500).against,'Harrogate Town');
  assert.equal(nextFixture(d,833).iso,'2027-01-02');
  assert.equal(nextFixture('2027-06-03',0).archive,true);
  for(const dir of ['E','W','S','N']){
    assert.equal(matchTraffic(d,835,dir),dir==='E');
    assert.equal(matchTraffic(d,1030,dir),dir==='W');
    assert.equal(turnout(d,940,dir),1);
    assert.equal(turnout('2027-12-28',835,dir),1);
  }
});
test('Polling traffic uses the southern road. Beet traffic is seasonal',()=>{
  assert.ok(turnout('2024-07-04',440,'S')>1);
  assert.equal(turnout('2024-07-04',440,'N'),1);
  assert.equal(turnout('2025-05-01',1060,'E'),1);
  assert.equal(beetCampaign('2026-10-05',500),false);
  assert.equal(beetCampaign('2026-10-06',500),true);
  assert.equal(beetCampaign('2026-10-06',1080),false);
  assert.equal(beetCampaign('2027-01-01',500),false);
});
test('Floods deduplicate areas and expire. No sandbags in the archive or on bad data',()=>{
  const now=Date.parse('2026-06-18T23:11:00Z');
  const items=[[3,'A'],[2,'A'],[4,'B'],[3,'C']].map(([severityLevel,floodAreaID])=>({severityLevel,floodAreaID}));
  const alerts=readFloods({items},now);
  assert.deepEqual(alerts,{iso:'2026-06-19',count:2,level:2,checked:now});
  const v={alerts,iso:alerts.iso};
  assert.ok(affected(v,now));
  assert.equal(affected({...v,iso:'2026-06-18'},now),false);
  assert.equal(affected(v,now+1200001),false);
  assert.equal(affected({alerts:readFloods({items:[]},now),iso:v.iso},now),false);
  assert.match(floodText(v,now+1200001),/unavailable/);
  assert.throws(()=>readFloods({items:[{severityLevel:2}]}));
  assert.throws(()=>readFloods({}));
});
test('Only forecast rain in the next three hours triggers an extra wash, in UK time',()=>{
  const at=Date.parse('2026-06-18T23:11:00Z')/1000;
  assert.deepEqual(rainSoon({time:[at,at+2940,at+6540],precipitation:[1,0,.4]},at),{rainAt:120,rainDate:'2026-06-19'});
  assert.deepEqual(rainSoon({time:[at+10801],precipitation:[1]},at),{});
  assert.deepEqual(rainSoon(null,at),{});
  const {iso}=nextWash('2026-12-25');
  assert.equal(weekday(iso),0);
  assert.equal(washDay(iso),'paving');
  assert.equal(washDay(calendarDay(iso,35)),'paving');
});
test('Fence repairs survive reload. Time travel preserves earlier scenes and repeated frames do not reset repairs',()=>{
  let stored='invalid',writes=0;
  const storage={getItem:()=>stored,setItem:(k,x)=>{writes++;stored=x;}};
  const v={iso:'2026-12-25',minute:560},f=yardFence(storage);
  f.observe(v,{age:1,kind:'patrol'});
  const crash={age:0,kind:'rescue'};
  f.observe(v,crash);f.observe(v,crash);
  assert.equal(writes,1);
  const {condition}=yardFence(storage);
  assert.equal(condition(v.iso,559),'old');
  assert.equal(condition(v.iso,562),'broken');
  assert.equal(condition(v.iso,850),'barrier');
  assert.equal(condition('2027-01-10',0),'new');
  assert.equal(condition('2027-02-04',0),'old');
});
test('Building work is date-ordered. A long verge stays long until the mower arrives',()=>{
  assert.deepEqual([ -1,0,22,38,58,73 ].map(i=>buildPhase(calendarDay('2025-07-24',i))),
    ['before','notice','footings','brick','roof','complete']);
  const day=Array.from({length:34},(_,i)=>calendarDay('2026-06-01',i)).find(d=>vergeState(d,570).mowing);
  assert.equal(vergeState(day,559).high,5);
  assert.equal(vergeState(day,587).high,0);
  assert.equal(vergeState(day,587).mowing,false);
});
test('Stationary car footprints are distinct and clear of household bin pads',()=>{
  const pads=Object.values(binPads).flat().flatMap(p=>[p.bin,p.food]);
  const rectangles=bays.map(([u,v,du,dv])=>[u,v,du?11.5:5.5,dv?11.5:5.5]);
  for(const [i,[u,v,a,b]] of rectangles.entries()){
    for(const [x,y,c,d] of rectangles.slice(i+1))assert.ok(Math.abs(x-u)>=a+c||Math.abs(y-v)>=b+d);
    const [x,y]=position(u,v);
    for(const [i,j] of pads)assert.ok(Math.abs(i-x)>22||Math.abs(j-y)>20);
  }
  const farm=rectangles.filter(([u])=>u>400);
  assert.equal(farm.length,1);
  const [[u,v,a,b]]=farm;
  // The open yard lies between the solar shed, the small shed and the
  // hedge. Further south the Granary hides the surface of the drive.
  assert.ok(u-a>394 && u+a<444 && v-b> -352 && v+b< -302);
  const [pu,pv,across,along]=rectangles.find(([u,v])=>u< -200&&v>=-76&&v<=-48);
  assert.ok(pu-across> -291&&pu+across< -210&&pv-along>=-76&&pv+along< -49);
});
test('The first frame after a Diary jump already has the correct staff',()=>{
  const v=makeVillage(null,'2026-12-25'),road=makeRoad(()=>.33,v);
  for(const [minute,alone] of [[669,false],[1400,true],[702,false],[311,true]]){
    v.seek(minute);
    road.update(0);
    assert.equal(road.crew.solo,alone);
  }
});
