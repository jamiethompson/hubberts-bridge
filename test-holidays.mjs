import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bundledHolidays} from './game/holiday-snapshot.mjs';
import {holidayAt,holidayCoverage,holidayInfo,holidayRevision,holidaySource,loadHolidays,
  nextHoliday,parseHolidays,refreshHolidays} from './game/holidays.mjs';
import {calendarDay} from './game/dates.mjs';
import {boxDay,lastCollection} from './game/postbox.mjs';
import {makeRounds} from './game/rounds.mjs';
import {makeTraffic} from './game/traffic.mjs';
import {diaryItems,activity} from './game/diary.mjs';
import {caravanTime} from './game/holiday-traffic.mjs';
import {holidayLunch,pubStatus} from './game/pub.mjs';
import {binDay} from './game/parish.mjs';
import {celebrations} from './game/celebrations.mjs';

const oneOff={date:'2027-06-16',title:'Special bank holiday',notes:''};
const division='england-and-wales';
const feed=(events=bundledHolidays)=>({
  [division]:{division,events},
  scotland:{division:'scotland',events:[{date:'2027-08-02',title:'Summer bank holiday',notes:''}]}
});
function fixture(t){
  let content=feed([...bundledHolidays,oneOff]),saved=null;
  const storage={getItem:()=>saved,setItem:(key,value)=>{saved=value;}};
  const request=t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(!content)throw Error('Offline');
    return {ok:true,json:async()=>content};
  });
  t.mock.method(Date,'now',()=>Date.UTC(2026,11,25,12));
  t.after(()=>loadHolidays(null));
  loadHolidays(storage);
  return {storage,request,serve:newData=>{content=newData;}};
}

test('The offline snapshot covers English holidays and one-offs, without predicting extra years',()=>{
  assert.equal(holidayAt('2026-12-26'),null);
  assert.equal(holidayAt('2026-12-28').notes,'Substitute day');
  assert.equal(holidayAt('2027-12-27').title,'Christmas Day');
  assert.equal(holidayAt('2028-01-03').title,'New Year’s Day');
  assert.equal(holidayAt('2028-08-07'),null);
  assert.equal(holidayAt('2023-05-08').title.includes('coronation'),true);
  assert.equal(holidayAt('2022-09-19').title.includes('State Funeral'),true);
  assert.equal(nextHoliday('2026-12-26').date,'2026-12-28');
  assert.equal(holidayCoverage('2029-07-01'),true);
  assert.equal(holidayCoverage('2030-01-01'),false);
  assert.equal(nextHoliday('2030-01-01'),null);
  assert.match(holidayInfo('2030-01-01').label,/Outside/);
  assert.equal(lastCollection('2026-12-26'),null);
  assert.equal(lastCollection('2026-12-28'),null);
  assert.equal(lastCollection('2026-12-29'),975);
  assert.equal(celebrations('2028-01-03').shows.length,0);
  assert.ok(celebrations('2028-01-01').shows.length);
});

test('Reject partial years, duplicate dates, bad dates, corrupt labels and other divisions',()=>{
  assert.equal(parseHolidays(feed()).length,bundledHolidays.length);
  const truncated=bundledHolidays.slice(0,-1);
  for(const data of [null,{},feed([]),feed(truncated),feed([...bundledHolidays,bundledHolidays[0]]),
    feed([...bundledHolidays,{...oneOff,date:'2027-02-30'}]),
    feed([...bundledHolidays,{...oneOff,title:'<button>'}]),
    {[division]:{division:'scotland',events:bundledHolidays}}])
    assert.equal(parseHolidays(data),null);
});
test('One direct daily update, cached offline, survives bad data and accepts a corrected calendar',async t=>{
  const {request,storage,serve}=fixture(t);
  assert.deepEqual(await Promise.all([refreshHolidays(),refreshHolidays()]),[true,false]);
  const {arguments:[url,options]}=request.mock.calls[0];
  assert.equal(url,holidaySource);
  assert.equal(options.credentials,'omit');
  assert.equal(holidayAt(oneOff.date).title,oneOff.title);
  assert.equal(holidayAt('2027-08-02'),null);
  const revision=holidayRevision;
  assert.equal(await refreshHolidays(),false);
  assert.equal(request.mock.calls.length,1);
  loadHolidays(null);
  assert.equal(holidayAt(oneOff.date),null);
  loadHolidays(storage);
  assert.equal(holidayAt(oneOff.date).title,oneOff.title);
  assert.ok(holidayRevision>revision);
  const good=storage.getItem();
  for(const data of [feed(bundledHolidays.slice(0,-1)),null]){
    serve(data);
    assert.equal(await refreshHolidays(true),false);
    assert.equal(holidayAt(oneOff.date).title,oneOff.title);
    assert.equal(storage.getItem(),good);
  }
  assert.match(holidayInfo(oneOff.date).status,/unavailable/);
  serve(feed());
  assert.equal(await refreshHolidays(true),true);
  assert.equal(holidayAt(oneOff.date),null);
  assert.equal(await refreshHolidays(true),false);
  loadHolidays({getItem:()=>'{broken'});
  assert.equal(holidayAt('2027-05-31').title,'Spring bank holiday');
  loadHolidays({getItem(){throw Error('Storage disabled');},setItem(){throw Error('Full');}});
  serve(feed([...bundledHolidays,oneOff]));
  assert.equal(await refreshHolidays(true),true);
  assert.equal(holidayAt(oneOff.date).title,oneOff.title);
});
test('A mid-day update affects upcoming calls without resetting the game or other deliveries',async t=>{
  fixture(t);
  const world=makeTraffic(()=>{}),iso=oneOff.date;
  world.useRail(true);
  world.jump(iso,480);
  const {village,rail}=world;
  const before={revision:village.revision,trains:rail.services,bins:binDay(iso),inn:pubStatus(iso,840)};
  assert.equal(boxDay(iso).due,975);
  const rounds=makeRounds(village,{N:[],S:[]});
  rounds.update(0);
  const other=rounds.pending.filter(j=>j.kind!=='royalMail');
  assert.equal(rounds.pending.length-other.length,2);
  assert.equal(await world.syncHolidays(true),true);
  rounds.refreshPost();
  assert.deepEqual(rounds.pending,other);
  assert.equal(boxDay(iso).due,null);
  assert.equal(village.revision,before.revision);
  assert.equal(village.minute,480);
  assert.equal(rail.services,before.trains);
  assert.deepEqual(binDay(iso),before.bins);
  assert.deepEqual(pubStatus(iso,840),before.inn);
  assert.deepEqual(village.calls.map(r=>r.id),world.schedules.buses(iso).map(r=>r[6]));
  assert.equal(activity(village)[0],oneOff.title);
  assert.equal(caravanTime(calendarDay(iso,1)),null);
  assert.equal(holidayLunch(calendarDay(iso,1)),null);
});
test('Both Diary replays use the same holiday, can be revisited and leave the next weekday untouched',()=>{
  const world=makeTraffic(()=>{});
  world.useRail(true);
  const {village,schedules}=world;
  world.jump('2026-12-25',711);
  const {iso,minute}=village;
  const choices=()=>diaryItems(village,schedules).filter(m=>['touring','lunch'].includes(m.kind));
  const entries=choices();
  assert.equal(entries.length,2);
  for(const entry of entries){
    world.jump(entry.iso,entry.minute);
    assert.equal(village.iso,'2027-03-26');
    assert.equal(village.minute,entry.kind==='touring'?caravanTime(entry.iso)-1:holidayLunch(entry.iso)-11);
    assert.equal(activity(village)[0],'Good Friday');
    assert.deepEqual(choices(),entries);
    world.jump(iso,minute);
    assert.deepEqual(choices(),entries);
  }
  world.jump('2027-03-30',540);
  assert.equal(lastCollection(village.iso),975);
  assert.equal(caravanTime(village.iso),null);
  assert.ok(activity(village)[0].includes('A1121'));
});
