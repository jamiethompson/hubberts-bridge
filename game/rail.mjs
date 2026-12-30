import {replacementPlan} from './replacements.mjs';
import { railForDate } from './rail-week.mjs';
import { calendarDay,legacyDate } from './dates.mjs';
export const railTime = minute => {
  const halves = Math.floor((minute + 1e-7) * 2);
  return String(Math.floor(halves/120)%24).padStart(2,'0') + ':' +
    String(Math.floor(halves/2)%60).padStart(2,'0') + (halves%2 ? '½' : '');
};

// Two closely booked opposing trains can share one road closure.
export function closures(services) {
  const groups=[];
  for(const train of services) {
    const last=groups.at(-1);
    if(last && train.at-last.end<6 && last.trains.every(t=>train.platform!==t.platform)){
      last.trains.push(train);
      last.end=Math.max(last.end,train.depart);
    } else groups.push({start:train.at,end:train.depart,trains:[train]});
  }
  return groups;
}
export const services=railForDate(legacyDate);
export const groups=closures(services);
export const warning=10;
const reserve=8, runIn=1.95;
const storageKey='hubberts-bridge:rail:calendar:2';
export const compactDestination=train=>train.headcode==='3J42'?
  (train.platform===2?'Via Boston':'From Boston'):train.destination==='Boston Sleaford Sidings'?'Boston Sidings':train.destination;

// Offset along the running line in map units. Through trains keep speed at
// the platform. Only a booked stop has a braking curve and stationary minute.
export function trainOffset(train,minute) {
  const t=minute<train.at ? minute-train.at : Math.max(0,minute-train.depart);
  const x=Math.abs(t);
  let distance=train.stops ? x*x*202 : x*(train.optional?235:295);
  // The entire sprite must clear the eastern map edge or the
  // southern edge of the west approach before the animation is culled.
  const westwardSide=(t>0)===(train.platform===1);
  distance+=Math.max(0,x-1)**3*(westwardSide?1600:1150);
  return Math.round(distance*Math.sign(t)*(train.platform===1?-1:1));
}

export function makeRailDay(village,storage,schedule=railForDate,infoForDate) {
  const read=date=>replacementPlan(date,schedule(date),infoForDate?.(date));
  let iso=village.iso,plan=read(iso),services=plan.services,groups=closures(services);
  const signature=(paths=services)=>paths.map(t=>t.id+'@'+t.at+'/'+t.depart).join(',');
  let stamp=signature();
  function compatibleResults(saved){
    if(!saved?.results||plan.works)return {};
    if(!saved.stamp||saved.stamp===stamp)return saved.results;
    // Before replacements, the saved signature included the cancelled call.
    // Preserve every unaffected result, but never reuse an obsolete group index.
    if(plan.runs.length&&saved.stamp===signature(plan.booked)){
      const retained={...saved.results};
      for(const run of plan.runs)delete retained[run.train.id];
      return retained;
    }
    return {};
  }
  let active=false, auto=true, permitted=false, locked=false, runAt=null;
  let position=0, day=village.date, revision=village.revision, results={}, score=null;
  // Browsing another date must not erase a day's on-time percentage.
  const history=new Map();
  let restored=null, partial=null, crew=null;
  try {
    restored=JSON.parse(storage?.getItem(storageKey) ?? storage?.getItem('hubberts-bridge:rail:calendar') ??
      storage?.getItem('hubberts-bridge:rail:'+legacyDate) ?? 'null');
    for(const [date,entry] of Object.entries(restored?.history??{}).slice(-30)) {
      if(entry?.stamp && entry.results)history.set(date,entry);
    }
    if(restored && (restored.iso??legacyDate)!==iso)restored={auto:restored.auto};
    auto=restored?.auto!==false;
    if(restored?.day===day)results=compatibleResults(restored);
  } catch {}
  const now=()=>village.minute;
  const current=()=>partial||groups[position];
  function selectPending(index,keep) {
    position=index;
    partial=null;
    const g=groups[index];
    if(!g)return;
    const trains=g.trains.filter(keep);
    if(!trains.length)position++;
    else if(trains.length<g.trains.length)partial={trains,start:trains[0].at,end:g.end};
  }
  function save() {
    try {
      const g=current();
      const pending=g?.trains.filter(t=>runAt==null || now()+1e-7<t.depart+runAt-g.start).map(t=>t.id);
      storage?.setItem(storageKey,JSON.stringify({auto, day, iso,stamp,results, time:now(), position,active,pending,
        history:Object.fromEntries(history)}));
    } catch {}
  }
  function release(road) {
    if (locked) road.release();
    locked=false;
    runAt=null;
    permitted=false;
  }
  function reset(road) {
    release(road);
    if(iso!==village.iso || day!==village.date) {
      if(Object.keys(results).length)history.set(iso,{stamp,results});
      iso=village.iso;
      plan=read(iso);
      services=plan.services;
      groups=closures(services);
      stamp=signature();
      const previous=history.get(iso);
      results=compatibleResults(previous);
      score=null;
      history.delete(iso);
      if(history.size>30)history.delete(history.keys().next().value);
    }
    day=village.date;
    revision=village.revision;
    const index=groups.findIndex(g=>g.end>=now());
    selectPending(index<0?groups.length:index,t=>t.depart>=now());
  }
  function enable(on,road) {
    if(on===active)return;
    active=on;
    reset(road);
    if(on && restored?.active && (!restored.stamp || restored.stamp===stamp) && day===restored.day && Math.abs(restored.time-now())<3 &&
       Number.isInteger(restored.position) && groups[restored.position]) {
      selectPending(restored.position,t=>Array.isArray(restored.pending)
        ? restored.pending.includes(t.id) : results[t.id]==null);
    }
    restored=null;
    save();
  }
  function record(g) {
    for(const train of g.trains) {
      const actual=train.depart+runAt-g.start;
      if(now()+1e-7>=actual && results[train.id]!==actual) {
        results[train.id]=actual;
        score=null;
        save();
      }
    }
  }
  function tick(road) {
    if(revision!==village.revision || village.date!==day || village.iso!==iso){reset(road);save();}
    if(!active)return;
    const g=current();
    if(!g)return;
    if(runAt!=null) {
      record(g);
      // Once the tail has cleared, give the crew time to turn the road
      // around before another train. Distant carriages can still be visible.
      const shortGap=groups[position+1]?.start-g.end<=10;
      if(now()>=runAt+(g.end-g.start)+(shortGap?1.45:runIn)) crew.open(shortGap);
      if(crew.clear) {
        release(road);
        position++;
        partial=null;
        save();
      }
      return;
    }
    if(!locked) {
      crew=road.crew;
      if(!permitted && (!auto || now()<g.start-reserve))return;
      if(road.status().blocked)return;
      locked=true;
      if(groups[position-1]?.end>=g.start-10 && now()>g.start-reserve)crew.hurry();
      // The road engine must actually protect the next update before we
      // accept its clearance. Never move a train onto an occupied crossing.
      return;
    }
    if(road.readyToClose() && road.status().closing && crew.closed) {
      const earliest=now()+runIn;
      const delay=Math.max(0,Math.ceil((earliest-g.start-0.03)*2)/2);
      runAt=g.start+delay;
    }
  }
  function clear() {
    if(!active||locked||!current()||current().start-now()>warning)return false;
    permitted=true;
    return true;
  }
  function watch(id,road) {
    const target=groups.find(g=>g.trains.some(t=>t.id===id));
    if(!target)return;
    release(road);
    village.seek(Math.max(0,target.start-warning));
    reset(road);
    selectPending(groups.indexOf(target),()=>true);
    save();
  }
  function chooseDate(date,road) {
    release(road);
    const first=read(date).services[0];
    village.choose(date,first?Math.max(0,first.at-warning):604);
    reset(road);
    save();
  }
  function updateFeed(road) {
    if(locked)return false;
    village.refreshBuses();
    const fresh=read(village.iso);
    if(iso!==village.iso || JSON.stringify(fresh)!==JSON.stringify(plan)) {
      const old=services;
      plan=fresh;
      services=fresh.services;
      score=null;
      groups=closures(services);
      stamp=signature();
      for (const t of old) if(!services.some(n=>n.id===t.id&&n.depart===t.depart))delete results[t.id];
      reset(road);
      save();
    }
    return true;
  }
  function skip(road) {
    if(locked || (current() && current().start-now()<=warning))return;
    if(current())return watch(current().trains[0].id,road);
    let d=1;
    while(d<14 && !read(calendarDay(iso,d)).services.length)d++;
    const first=read(calendarDay(iso,d)).services[0];
    village.seek(1440*d+Math.max(0,(first?.at??614)-warning));
    reset(road);
    save();
  }
  function elapsed() { return runAt==null?-Infinity:now()-runAt; }
  function gates() {
    return locked ? crew.gates : 0;
  }
  function animation(platform) {
    if(runAt==null)return null;
    const g=current();
    const train=g.trains.find(t=>t.platform===platform);
    const minute=elapsed()+g.start;
    if(!train || minute<train.at-runIn || minute>train.depart+runIn)return null;
    return {train,offset:trainOffset(train,minute),stopped:minute>=train.at && minute<train.depart};
  }
  function info() {
    const g=current();
    const next=g?.trains.find(t=>runAt==null || now()<=t.depart+runAt-g.start) || g?.trains.at(-1);
    // Both the UI and individual travellers query this every frame.
    if(!score){
      let count=0,onTime=0;
      for(const train of services){
        const actual=results[train.id];
        if(actual==null)continue;
        count++;
        if(actual<=train.depart+0.001)onTime++;
      }
      score={count,percent:count?Math.round(onTime*1000/count)/10:null};
    }
    return {next,position,group:g,auto,locked,permitted,close:!!g && g.start-now()<=warning,
      delay:runAt==null?null:runAt-g.start,count:score.count,percent:score.percent};
  }
  const api={enable,tick,clear,watch,skip,save,info,animation,gates,chooseDate,updateFeed,
    get plan(){return plan;},
    replacement(train){return village.replacements?.record(train);},
    get groups(){return groups;}, get services(){return services;},
    toggle(){auto=!auto;save();},
    clearResults(){results={};score=null;save();},
    result(id){return results[id];},
    get active(){return active;},get locked(){return locked;},get auto(){return auto;}
  };
  village.rail=api;
  return api;
}
