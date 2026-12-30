import {windLabel,windAt,shotWind} from './game/wind.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {gameClock,sceneLight,villageSun,makeWeather,conditionsFor,londonInstant} from './game/weather.mjs';

const winter='2026-12-25',summer='2027-06-21';
test('Lighting follows a seek both ways on an ordinary day and between seasons',()=>{
  const v={iso:winter,minute:720};
  assert.equal(sceneLight(v),1);
  v.minute=1050;
  assert.equal(sceneLight(v),0);
  v.iso=summer;
  assert.equal(sceneLight(v),1);
  v.minute=45;
  assert.equal(sceneLight(v),0);
  v.minute=720;
  assert.equal(sceneLight(v),1);
  assert.equal(sceneLight(v,'night'),0);
  assert.equal(sceneLight({...v,minute:0},'day'),1);
});
test('Both UK clock changes move the dawn and dusk ramps without a midnight flash',()=>{
  for(const [a,b,sign] of [['2027-03-27','2027-03-28',1],['2027-10-30','2027-10-31',-1]]){
    const before=villageSun(a),after=villageSun(b);
    for(const key of ['rise','set'])assert(Math.abs(after[key]-before[key]-sign*60)<5);
    const at=minute=>sceneLight({iso:b,minute});
    assert.equal(at(0),0);assert.equal(at(1439.9),0);
    assert.equal(at(after.rise-40),0);assert.equal(at(after.set+40),0);
    assert(at(after.rise-1)<at(after.rise));assert(at(after.set)>at(after.set+1));
    assert.equal(at(after.rise+30),1);assert.equal(at(after.set-30),1);
  }
});
test('Short shifts use their own date and clock, including a move and undo at midnight',()=>{
  const v={iso:summer,minute:720};
  const shift={iso:'2026-12-31',start:'23:59',minute:2};
  assert.equal(gameClock(v),v);
  assert.deepEqual(gameClock(v,shift),{iso:'2027-01-01',minute:1});
  assert.equal(sceneLight(gameClock(v,shift)),0);
  shift.minute=0;
  assert.deepEqual(gameClock(v,shift),{iso:'2026-12-31',minute:1439});
  assert.equal(sceneLight(gameClock(v)),1);
});

const time=Date.parse('2026-12-25T12:18Z');
const slot=(iso,minute=720)=>({iso,minute});
const row=(time,weather_code=0,temperature_2m=9)=>({
  time:time/1000,temperature_2m,weather_code,wind_speed_10m:11,cloud_cover:30,precipitation:weather_code===61?.6:0
});
function series(...rows){
  return Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.map(r=>r[k])]));
}
const response=data=>({ok:true,json:async()=>data});
const recent={
  current:row(Date.parse('2026-12-25T12:15Z'),3,4),
  hourly:series(row(Date.parse('2026-12-24T12:00Z'),45,2),
    row(Date.parse('2026-12-25T12:00Z'),0,5),
    row(Date.parse('2026-12-25T13:00Z'),61,6),
    row(Date.parse('2026-12-25T22:00Z'),71,-1),
    row(Date.parse('2027-01-09T23:00Z'),3,10))
};
test('The current temperature never leaks into another hour or day. Missing fields never turn into zeros',()=>{
  const read=(iso,m)=>conditionsFor(slot(iso,m),'live',recent,time);
  const live=read(winter,738);
  assert.equal(live.status,'live');
  assert.equal(live.temperature,4);
  assert.equal(live.rainAt,780);
  assert.equal(read(winter,781).kind,'rain');
  assert.equal(read(winter,781).status,'forecast');
  assert.equal(read(winter,1320).kind,'snow');
  assert.equal(read(winter,1320).daylight,0);
  const last=read('2026-12-24',720);
  assert.equal(last.status,'past');assert.equal(last.kind,'fog');assert(!last.rainAt);
  const missing=conditionsFor(slot(winter,781),'live',{hourly:series({...row(Date.parse(winter+'T13:00Z')),temperature_2m:null})},time);
  assert.equal(missing.status,'simulated');
});
test('UK time lookup correctly handles midnight, spring gap and first autumn occurrence',()=>{
  for(const [day,m,utc] of [
    ['2027-06-21',30,'2027-06-20T23:30Z'],['2026-12-25',30,'2026-12-25T00:30Z'],
    ['2027-03-28',90,'2027-03-28T01:30Z'],['2027-03-28',150,'2027-03-28T01:30Z'],
    ['2027-10-31',90,'2027-10-31T00:30Z'],['2027-10-31',150,'2027-10-31T02:30Z']]){
    assert.equal(londonInstant(slot(day,m)),Date.parse(utc));
  }
});
const storage=()=>{
  const values=new Map();
  return {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('One station request covers up to today + 15. Cached data reloads and far dates need no requests',async()=>{
  let changes=0;
  const calls=[],store=storage();
  const config={storage:store,now:()=>time,request:async url=>{calls.push(url);return response(recent);}};
  const w=makeWeather(()=>changes++,config);
  const distant=slot('2027-01-10',0);
  assert.equal(w.at(distant).status,'simulated');
  assert.equal(calls.length,0);
  assert.equal(w.at(slot(winter)).status,'loading');
  await tick();
  assert.equal(changes,1);
  assert.equal(w.at(slot(winter,738)).status,'live');
  assert.equal(w.at(slot('2027-01-09',1439)).status,'forecast');
  const earlier=w.at(distant);
  assert.equal(earlier.status,'simulated');
  assert.equal(w.at(slot(winter,1320)).kind,'snow');
  assert.deepEqual(w.at(distant),earlier);
  assert.equal(calls.length,1);
  const query=new URL(calls[0]).searchParams;
  for(const type of ['hourly','current']){
    assert.ok(query.get(type).split(',').includes('wind_gusts_10m'));
    assert.ok(query.get(type).split(',').includes('wind_direction_10m'));
  }
  assert.equal(query.get('wind_speed_unit'),'mph');
  assert.equal(query.get('latitude'),'52.9754');
  assert.equal(query.get('timezone'),'Europe/London');
  assert.equal(query.get('forecast_days'),'16');
  assert.equal(query.get('past_days'),'7');
  const reload=makeWeather(()=>{},config);
  assert(reload.at(slot(winter,1320)).cached);
  assert.equal(calls.length,1);
  w.stop();reload.stop();
});
test('Archive dates use the right hour. A superseded lookup cannot repaint a newer visit',async()=>{
  const pending=[],store=storage();
  const config={now:()=>time,storage:store,debounce:0,request:(url,options)=>new Promise(resolve=>pending.push({url,resolve,...options}))};
  let updates=0;
  const w=makeWeather(()=>updates++,config);
  const a=slot('2024-07-04'),b=slot('2025-08-01');
  const letStart=()=>new Promise(resolve=>setTimeout(resolve,3));
  assert.equal(w.at(a).status,'loading');
  await letStart();
  w.at(b);
  await letStart();
  assert.equal(pending.length,2);
  assert(pending[0].signal.aborted);
  const archiveFields=new URL(pending[1].url).searchParams.get('hourly').split(',');
  assert.ok(archiveFields.includes('wind_direction_10m')&&archiveFields.includes('wind_gusts_10m'));
  assert.match(pending[1].url,/start_date=2025-08-01&end_date=2025-08-01/);
  const archive=(day,t)=>response({hourly:series(row(londonInstant(day),0,t),row(londonInstant(day)+3600000,61,t+1))});
  pending[1].resolve(archive(b,21));await tick();
  const found=w.at(b);
  assert.equal(found.status,'archive');assert.equal(found.temperature,21);
  assert.equal(found.zone,'BST');assert.equal(found.sampleTime,'12:00');
  assert.equal(w.at(slot(b.iso,781)).temperature,22);
  pending[0].resolve(archive(a,29));await tick();
  assert.deepEqual(w.at(b),found);
  assert.equal(updates,1);
  const reload=makeWeather(()=>{},config);
  assert.equal(reload.at(b).status,'archive');assert(reload.at(b).cached);
  reload.stop();w.stop();
});
test('Blocked storage or network keeps the clock and repeatable seasonal fallback working',async()=>{
  let calls=0;
  const denied=()=>{throw Error('blocked');};
  const w=makeWeather(()=>{},{storage:{getItem:denied,setItem:denied},now:()=>time,request:async()=>{calls++;denied();}});
  const noon=slot(winter);
  w.at(noon);
  await tick();
  const first=w.at(noon);
  assert.equal(first.status,'simulated');assert.equal(first.daylight,1);
  assert.equal(w.at(slot(winter,1398)).daylight,0);
  assert.deepEqual(first,w.at(noon));assert.equal(calls,1);
  assert.equal(w.at(noon,'night').daylight,0);
  w.stop();
});

test('Compass and gust data follow the selected hour, with graceful handling of old caches',()=>{
  const read=data=>conditionsFor(slot(winter,738),'live',data,time);
  const current={...recent.current,wind_direction_10m:360,wind_gusts_10m:18.6};
  const hourly=series({...row(Date.parse(winter+'T12:00Z')),wind_direction_10m:225,wind_gusts_10m:30});
  const live=read({current,hourly});
  assert.equal(windLabel(live),'N · 11 mph');
  assert.equal(live.gust,19);
  const archive=read({hourly,archive:true});
  assert.equal(windLabel(archive),'SW · 11 mph');
  assert.equal(archive.gust,30);
  for(const data of [recent,{current:{...current,wind_direction_10m:-1,wind_gusts_10m:Infinity}}]){
    const old=read(data);
    assert.equal(old.status,'live');
    assert.equal(windLabel(old),'11 mph');
    assert.equal(old.gust,null);
    assert.equal(old.direction,null);
  }
  const offline=read({});
  assert.ok(offline.direction>=0&&offline.direction<360&&offline.gust>=offline.wind);
  assert.deepEqual(read({}),offline);
});
test('A westerly blows east and gusts are bounded, repeatable peaks',()=>{
  const w={wind:10,direction:270};
  const east=windAt(w);
  assert.ok(east.u>9.99&&Math.abs(east.v)<1e-8&&east.x>0&&east.y<0);
  assert.equal(shotWind(w,5,0).tail,10);
  assert.equal(shotWind(w,-1,0).tail,-10);
  assert.equal(shotWind(w,0,-1).cross,10);
  assert.equal(shotWind({wind:21},5,0).tail,0);
  assert.equal(windAt({wind:14,direction:0}).v,14);
  const speeds=()=>Array.from({length:240},(_,i)=>windAt({...w,gust:28},i/10).speed);
  const values=speeds();
  assert.ok(values.every(v=>v>=10&&v<=28));
  assert.ok(Math.max(...values)-Math.min(...values)>12);
  assert.deepEqual(speeds(),values);
});
