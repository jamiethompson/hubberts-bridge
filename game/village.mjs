import {missesMarket} from './parish.mjs';
import { busForDate } from './bus-week.mjs';
import { calendarDay, validDate, legacyDate } from './dates.mjs';
export const operators = {
  '36': ['Sleafordian Coaches', 'https://www.sleafordian.co.uk/bus-routes/36/'],
  B5X: ['Brylaine Travel', 'https://bustimes.org/services/b5x-coningsby-lincoln-city-bus-station'],
  M3: ['Stagecoach East Midlands', 'https://bustimes.org/services/m3-boston-anwick'],
};
export const stops = {
  E: { name:'Station Road', road:'A1121 · eastbound', at:[15,-116], id:'2700LHBB5863', s:121 },
  W: { name:'Opp. Station Road', road:'A1121 · westbound', at:[-231,-72], id:'270000008777', s:85 },
  N: { name:'Opp. Community Centre', road:'Langrick Road · northbound', at:[-148,-236], id:'270000014456', s:122 },
};

function journeys(rows) {
  return rows.map(([time,route,to,dir,terminus,from,id])=>({
    time,route,to,dir,from,terminus,id,minutes:Number(time.slice(0,2))*60+Number(time.slice(3)),stop:stops[dir]
  }));
}
export const calls=journeys(busForDate(legacyDate));
const day = 1440;
const lead = 18;
export const clock = n => String(Math.floor(n % day / 60)).padStart(2,'0')+':'+String(Math.floor(n % 60)).padStart(2,'0');
const storageKey = 'hubberts-bridge:village:2';
const isBus = car => car.kind === 'bus';
export const staffDay=iso=>Math.floor((Date.parse(iso)-Date.parse(legacyDate))/86400000+420000);
export function makeVillage(storage,initialDate=legacyDate,schedule=busForDate) {
  let base=initialDate,iso=base,calls=journeys(schedule(iso));
  const call=id=>calls.find(r=>r.id===Number(id));
  function dateChanged() {
    iso=calendarDay(base,Math.floor(now/day));
    calls=journeys(schedule(iso));
    records={};
  }
  let now = 604, records = {}, road, saveAt = 0;
  function earlier(minute) {
    records={};
    for (const prior of calls) if (prior.minutes<minute)
      records[prior.id]={arrived:prior.minutes-6,left:prior.minutes};
  }
  earlier(now);
  let restored=[], revision=0;
  try {
    // Read earlier saves but keep a still-running older build from overwriting them.
    const data = JSON.parse(storage?.getItem(storageKey)??storage?.getItem('hubberts-bridge:village:1'));
    if (Number.isFinite(data?.now) && data.now >= 0 && data.records && Array.isArray(data.buses)) {
      now = data.now;
      base=validDate(data.base)?data.base:legacyDate;
      if(!data.base) base=calendarDay(legacyDate,-Math.floor(now/day));
      dateChanged();
      records = data.records;
      restored = data.buses;

    }
  } catch {}
  let laneNames=[];
  function buses() {
    const active=[];
    for(const name of laneNames)for(const car of road.lanes[name])if(isBus(car))active.push(car);
    return active;
  }
  function save() {
    saveAt = now + 2;
    try { storage?.setItem(storageKey, JSON.stringify({base,now, records, buses:buses()})); } catch {}
  }
  function insert(bus) {
    const lane = road.lanes[bus.lane];
    lane.push(bus);
    lane.sort((a,b)=>b.s-a.s || Number(isBus(b))-Number(isBus(a)));
    // On a fresh railway shift the timetable continues. Give a restored
    // vehicle its old space in the newly seeded road traffic.
    for (let i=lane.length-1; i>=0; i--) {
      if (!isBus(lane[i]) && Math.abs(lane[i].s - bus.s)<(lane[i].length+48)/2+8) lane.splice(i,1);
    }
  }
  function bind(next) {
    if (road) restored = buses();
    road = next;
    laneNames=Object.keys(road.lanes);
    for (const bus of restored) if (call(bus.id) && road.lanes[bus.lane]) insert(bus);
    restored=[];
  }
  function spawn(run,due) {
    const lane = road.lanes[run.from];
    // Join Langrick Road upstream of both temporary lights. Starting inside
    // the single lane would bypass a red phase while northbound cars cross.
    let s = run.from==='S'?-616:-495;
    for (const other of lane) if (Math.abs(other.s-s) < 58) s = other.s-58;
    insert({kind:'bus',id:run.id,route:run.route,due,lane:run.from,target:run.dir,s,
      speed:49,length:48,haltAt:run.stop.s,doors:false,passengers:run.route==='M3'?8:3});
  }
  function record(id) { return records[id] || {}; }
  function tick(dt) {
    const before = now;
    now += dt;
    if (Math.floor(before/day)!==Math.floor(now/day)) dateChanged();
    const mins = now%day;
    const active=buses();
    // A delayed late bus can still be on the road after the service date
    // changes. Finish its dwell without modifying today's departure board.
    const today=bus=>Math.floor(bus.due/day)===Math.floor(now/day);
    for (const run of calls) {
      if (mins >= run.minutes-lead && mins < run.minutes+120 && !records[run.id] &&
          !active.some(b=>b.id===run.id&&today(b)) && !road.preparing) {
        spawn(run,now-mins+run.minutes);
      }
    }
    for (const bus of active) {
      if (bus.left || bus.s < stops[bus.target].s - 0.001) continue;
      if (!bus.doors) {
        bus.doors=true;
        bus.arrived=now;
        if(today(bus))records[bus.id]={arrived:mins};
      }
      const dwell = now-bus.arrived;
      if (!bus.loaded && dwell >= 4.5) {
        bus.loaded = true;
        bus.passengers+=passengerChange(bus.id,iso);
      }
      if (dwell>=5.5 && now>=bus.due) {
        bus.left=now;
        bus.doors=false;
        if(today(bus))records[bus.id]={...records[bus.id],left:mins};
      }
    }
    if (now>=saveAt) save();
  }
  function watch(id) {
    const run=call(id);
    if (!run) return;
    if (buses().some(b=>b.id===id && !b.left)) return;
    seek(Math.max(0,run.minutes-lead));
  }
  function choose(date,t=now%day) {
    if(!validDate(date))return;
    // The simulation may already be several days beyond its initial date.
    // Rebase if choosing the earliest year would store an invalid origin.
    base=calendarDay(date,-Math.floor(now/day));
    if(!validDate(base)){base=date;now=0;}
    seek(t);
  }
  function refreshBuses(){
    const next=journeys(schedule(iso));
    if(JSON.stringify(next)===JSON.stringify(calls))return;
    calls=next;
    for(const run of next) if(run.minutes<now%day && !records[run.id] && !buses().some(b=>b.id===run.id))
      records[run.id]={arrived:run.minutes-6,left:run.minutes};
    save();
  }
  function seek(t) {
    revision++;
    for (const lane of Object.values(road.lanes)) {
      for (let j=lane.length-1;j>=0;j--) if (isBus(lane[j])) lane.splice(j,1);
    }
    now=Math.floor(now/day)*day+t;
    dateChanged();
    earlier(now%day);
    tick(0);
    save();
  }
  function next() {
    const t=now%day;
    return calls.find(r=>record(r.id).left==null && r.minutes+120>t);
  }
  function status(id) {
    const r=call(id), entry=record(id);
    if(!r)return '';
    if(entry.left!=null) return 'Left '+clock(entry.left);
    if(entry.arrived!=null) return 'Boarding';
    if(now%day >= r.minutes) return 'Delayed';
    if(now%day >= r.minutes-lead) return 'Approaching';
    return '';
  }
  return {bind,tick,save,watch,next,buses,record,status,seek,choose,refreshBuses,call,
    get calls(){return calls;},get iso(){return iso;},
    get staffDay(){return staffDay(iso);},
    get revision(){return revision;},
    get minute(){return now%day;},get date(){return Math.floor(now/day);}};
}

// Boarding lists are shared with the walking simulation. A return is an
// alighting at the opposite stop, not a second copy of the passenger.
export const trips = [[3,4],[3,4],[3,4],[2,5],[1,7],[6,0],[2,5],[1,7]];
const travels=(i,iso)=>i!==2||!iso||!missesMarket(iso);
export const boarding = (id,iso) => trips.reduce((list,[out],i)=>out===(id===8?1:id)&&travels(i,iso)?[...list,i]:list,[]);
export const alighting = (id,iso) => trips.reduce((list,[,back],i)=>back===id&&travels(i,iso)?[...list,i]:list,[]);
const passengerChange = (id,iso) => boarding(id,iso).length-alighting(id,iso).length;
