import test from 'node:test';
import assert from 'node:assert/strict';
import {celebrations} from './game/celebrations.mjs';
import {campDay} from './game/camp.mjs';
import {drawFireworks} from './game/fireworks.mjs';
import {calendarDay} from './game/dates.mjs';
import {villageSun,sceneLight} from './game/weather.mjs';
import {pubStatus,lockInClose} from './game/pub.mjs';
import {dailyRounds} from './game/rounds.mjs';
import {makeVillage} from './game/village.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {makeRoad} from './game/road-sim.mjs';
import {makeRailDay} from './game/rail.mjs';
import {makeListener} from './game/under-breath.mjs';
import {diaryItems} from './game/diary.mjs';

test('The fifth has the big fire, with changing dates either side and two garden evenings',()=>{
  const patterns=new Set();
  for(let y=2025;y<=2055;y++){
    const fifth=y+'-11-05',fires=[],displays=[];
    for(let n=-5;n<=5;n++){
      const iso=calendarDay(fifth,n),day=celebrations(iso);
      if(day.shows.length)displays.push(n);
      for(const fire of day.fires){
        fires.push(n);
        assert.equal(fire.size,n===0?'large':'small');
        assert.equal(day.shows[0].at>fire.start+14,true);
        assert.ok(day.shows[0].end<fire.start+fire.duration);
        if(fire.u>0)assert.equal(campDay(iso),null);
      }
      for(const show of day.shows){
        assert.ok(show.start>17*60&&show.end<22*60);
        assert.ok(show.rockets.every(r=>r.burst-r.rise>=show.start&&r.burst+3.25<=show.end));
      }
    }
    assert.equal(displays.length,5);
    assert.ok(displays[0]>=-4&&displays.at(-1)<=4);
    assert.equal(fires.length,3);
    assert.ok(fires[0]<0&&fires[1]===0&&fires[2]>0);
    patterns.add(fires.join());
  }
  assert.ok(patterns.size>=6);
});

function fireworks(iso,minute,reduced=false,wind=12){
  const pixels=[];
  let depth=0;
  const ctx={save(){depth++;},restore(){depth--;},
    fillRect(...rect){
      assert.ok(rect.every(Number.isFinite));
      assert.ok(this.globalAlpha>=0&&this.globalAlpha<=1);
      pixels.push([...rect,this.globalAlpha,this.fillStyle.stops??this.fillStyle]);
    },
    createRadialGradient(){return {stops:[],addColorStop(...stop){this.stops.push(stop);}};}
  };
  drawFireworks(ctx,{iso,minute},0,{wind},reduced);
  assert.equal(depth,0);
  return pixels;
}
test('December launches the midnight display. The same sparks continue in January, even on reload',()=>{
  for(const year of [2026,2027,2028,2031]){
    const eve=year+'-12-31',jan=calendarDay(eve,1);
    assert.deepEqual(celebrations(eve).shows,celebrations(jan).shows);
    assert.equal(celebrations(eve).fires.length+celebrations(jan).fires.length,0);
    assert.ok(fireworks(eve,1435).length>0);
    assert.ok(fireworks(eve,1439.7).length>10);
    const sparks=fireworks(jan,.75);
    assert.ok(sparks.length>500);
    for(let i=1;i<=6;i++)celebrations(calendarDay(jan,i));
    assert.deepEqual(sparks,fireworks(eve,1440.75));
    assert.equal(fireworks(jan,60).length,0);
    assert.equal(fireworks(eve,600).length,0);
    assert.equal(fireworks(calendarDay(eve,-1),1439.7).length,0);
  }
});
test('Reduced motion holds the display still, independent of wind or elapsed time',()=>{
  const still=fireworks('2027-01-01',0,true);
  assert.ok(still.length>0);
  assert.deepEqual(still,fireworks('2027-01-01',19,true,30));
  assert.equal(fireworks('2026-12-31',1439.7,true).length,0);
  assert.equal(fireworks('2026-11-05',1300,true).length,0);
});
test('Village lighting follows the selected hour on both festival and ordinary dates',()=>{
  for(const iso of ['2026-10-31','2027-11-05','2028-12-31']){
    const {set}=villageSun(iso);
    const light=minute=>sceneLight({iso,minute});
    assert.equal(light(720),1);
    assert.ok(light(set)>.4&&light(set)<.7);
    assert.equal(light(set+45),0);
    assert.equal(light(1439.9),0);
    assert.equal(sceneLight({iso:calendarDay(iso,1),minute:0}),0);
  }
  assert.equal(sceneLight({iso:'2026-12-25',minute:1400}),0);
});
test('The midnight fare collects the same guest who arrived the previous year',()=>{
  for(let year=2025;year<=2055;year++){
    const eve=year+'-12-31',day=calendarDay(eve,1);
    const guests=iso=>dailyRounds(iso).filter(j=>j.pub);
    const arriving=guests(eve);
    assert.equal(arriving.length,1);
    assert.equal(arriving[0].outcome,'dropoff');
    const [pickup,...rest]=guests(day);
    assert.equal(pickup.outcome,'pickup');
    assert.equal(pickup.n,arriving[0].n);
    assert.notEqual(pickup.kind,arriving[0].kind);
    assert.equal(pickup.start,lockInClose-20);
    assert.equal(pubStatus(day,pickup.start+pickup.approach).open,true);
    assert.deepEqual(rest.map(j=>j.outcome),['dropoff','pickup']);
    assert.ok(rest.every(j=>j.start>=720&&j.start<1380));
  }
});
test('Diary visits roll forward and the working railway crosses New Year without losing the party',()=>{
  const schedule=makeSchedules(),v=makeVillage(null,'2026-12-25',schedule.buses);
  const entries=diaryItems(v,schedule);
  const [eve,oct,nov]=entries;
  assert.deepEqual([eve.iso,oct.iso,nov.iso],['2026-12-31','2027-10-31','2027-11-05']);
  assert.deepEqual([eve.kind,oct.kind,nov.kind],['midnight','halloween','bonfire']);
  assert.equal(celebrations(nov.iso).shows[0].at-nov.minute,2);
  const road=makeRoad(()=>.8,v),rail=makeRailDay(v,null,schedule.trains);
  rail.enable(true,road);
  rail.chooseDate(eve.iso,road);
  v.seek(eve.minute);
  const lines=[],listen=makeListener(v,line=>lines.push(line));
  for(let t=0;t<195;t++){
    road.update(.04,rail.locked);
    rail.tick(road);
    listen(road,rail,0);
  }
  assert.equal(v.iso,'2027-01-01');
  assert.ok(v.minute>.7&&v.minute<.9);
  assert.equal(pubStatus(v.iso,v.minute).open,true);
  assert.ok(fireworks(v.iso,v.minute).length>500);
  assert.equal(lines.filter(s=>s.includes('Happy New Year')).length,1);
  assert.equal(lines.filter(s=>s.includes('Door bolted')).length,0);
  assert.equal(rail.active,true);
});
