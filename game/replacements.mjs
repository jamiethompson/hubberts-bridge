import {journeys} from './footfall.mjs';
import {stops} from './village.mjs';
import {railInfoForDate} from './rail-week.mjs';

// A verified closure, NOT a published coach diagram. The notice explicitly
// excludes calls at Hubberts Bridge and Swineshead. The road times, route
// along Boardsides and the choice of local contractor are modelled.
export const worksDate='2027-02-07';
export const worksSource='https://www.nationalrail.co.uk/engineering-works/boston-and-sleaford-20270207/';
export const stopSource='https://www.eastmidlandsrailway.co.uk/trains-stations/at-the-station/station-facilities/hbb';
// Fictional failures affect one calling train each. Never extrapolate these
// to a repeated weekday, a different calling pattern or a missing service.
const incidents={
  '2027-01-16':'2S05','2027-02-20':'2O26','2027-03-13':'2S05',
  '2027-04-10':'2O26','2027-05-08':'2S05'
};
export function replacementPlan(iso,booked,info=railInfoForDate(iso)){
  const works=iso===worksDate, incident=incidents[iso];
  const runs=[],cancelled=new Set();
  if(info.covered && (works||incident)){
    for(const train of booked){
      if(train.optional||train.kind!=='emr'||cancelled.has(train.id))continue;
      if(!works&&(!train.stops||train.headcode!==incident||runs.length||train.at<35||train.at>=1410))continue;
      if(!works&&(incident==='2S05'?train.platform!==2||train.at>=720:train.platform!==1||train.at<720))continue;
      const dir=train.platform===2?'E':'W';
      const at=Math.floor(train.at)+(works?9:dir==='E'?25:15);
      runs.push({iso,train,dir,at,stop:!works,destination:dir==='E'?'Boston':'Sleaford'});
      cancelled.add(train.id);
    }
  }
  if(!works&&runs.length){
    const trips=journeys(iso,booked);
    for(const r of runs){
      r.riders=trips.filter(t=>(r.dir==='E'?t.there:t.back)===r.train).map(t=>t.id);
    }
  }
  const services=works?[]:runs.length?booked.filter(t=>!cancelled.has(t.id)):booked;
  return {iso,works,booked:works?services:booked,services,runs};
}
export function replacementMoment(run){
  const {dir,iso,at,stop,destination}=run;
  return {title:stop?'Rail replacement':'Engineering work',iso,kind:'coach',run,
    detail:stop?'Simulated · To '+destination:'A1121 · No station call',
    rider:run.riders?.[0],minute:at-(stop?dir==='E'?31:13:6),at:[stop?stops[dir].at[0]:-126,-94,7,2]};
}
export function nextCoaches(iso,minute,schedules){
  const upcoming=[];
  for(const day of [...Object.keys(incidents),worksDate]){
    const plan=replacementPlan(day,schedules.trains(day),schedules.info?.(day));
    const run=plan.runs.find(r=>day!==iso||replacementMoment(r).minute>=minute)??plan.runs[0];
    if(run)upcoming.push(replacementMoment(run));
  }
  return ['E','W','works'].map(key=>{
    const choices=upcoming.filter(x=>(x.run.stop?x.run.dir:'works')===key);
    const next=choices.find(x=>x.iso>iso||x.iso===iso&&x.minute>=minute);
    if(next)return next;
    const last=choices.at(-1);
    if(last)return {...last,detail:last.detail+' · Replay'};
  }).filter(Boolean);
}

// Rail passengers use the two opposite A1121 verges, not the stop up
// Langrick Road. Stop positions are estimates within the station frontage.
export const boardDelay=id=>.45+(id-28)*.65;
export const eastKerb=[...stops.E.at],westKerb=[...stops.W.at];
export const eastDoor=[eastKerb[0],-110],westDoor=[westKerb[0],-78];
export const westWalk=[[-110,57],[-104,35],[-109,-37],[-109,-67],[-154,-71],westKerb];
export function coach(run){
  return {kind:'replacement',lane:run.dir,length:48,speed:49,cruise:49,
    destination:run.destination,passengers:8,doors:false,haltAt:run.stop?stops[run.dir].s:Infinity};
}

// Keep road state out of the immutable passenger timetable. The bus and
// train feeds can refresh independently without turning these into route 36.
export function makeReplacements(village,lanes){
  let plan,revision,records=[],running=[];
  const record=train=>records.find(r=>r.run.train.id===train.id);
  function update(preparing){
    if(!village)return;
    const current=village.rail?.active?village.rail.plan:null;
    const m=village.minute,base=village.date*1440,now=base+m;
    if(revision!==village.revision||current!==plan){
      const rollover=revision===village.revision&&plan&&current&&plan.iso!==current.iso;
      if(!rollover){
        for(const list of [lanes.E,lanes.W]){
          for(let i=list.length-1;i>=0;i--)if(list[i].kind==='replacement')list.splice(i,1);
        }
        running=[];
      }
      revision=village.revision;plan=current;
      records=(plan?.runs??[]).map(run=>{
        const r={run,base,arrived:null,left:null};
        if(m>=run.at+(run.stop?6:1)){
          r.arrived=run.at-6;r.left=run.at;
        }else running.push(r);
        return r;
      });
    }
    for(const r of running){
      const {run,base:origin}=r;
      const age=now-origin-run.at;
      if(age<(run.stop?-31:-22.45))continue;
      if(!r.car){
        if(preparing||plan?.iso!==village.iso)continue;
        const list=lanes[run.dir];
        const car=r.car=coach(run);
        // Join behind traffic on the approach, even during a Diary replay.
        const target=run.stop?car.haltAt:0;
        car.s=Math.min(-115,Math.max(-1100,target+(age+(run.stop?7:0))*car.cruise));
        for(const other of list){
          const gap=(other.length+car.length)/2+12;
          if(Math.abs(other.s-car.s)<gap)car.s=other.s-gap;
        }
        list.push(car);list.sort((a,b)=>b.s-a.s);
      }
      const c=r.car;
      if(!run.stop){
        if(c.s>=0)r.left=now-origin;
      }else if(c.s>=c.haltAt-.001){
        if(r.arrived==null){
          r.arrived=now-origin;c.doors=true;
          if(run.dir==='W')c.passengers-=run.riders.length;
        }
        if(run.dir==='E'){
          c.passengers=8+run.riders.filter(id=>now-origin>=r.arrived+boardDelay(id)+.65).length;
        }
        if(age>=0&&now-origin>=r.arrived+6){
          r.left=now-origin;c.doors=false;c.haltAt=Infinity;
        }
      }
    }
    if(running.some(r=>r.left!=null))running=running.filter(r=>r.left==null);
  }
  function ride(id,pose){
    const r=records.find(r=>r.run.riders?.includes(id));
    if(!r?.car)return null;
    const {car,run,arrived}=r;
    if(run.dir==='W'?(arrived!=null||car.s<stops.W.s-48):(arrived==null||car.s>280))return null;
    return pose(run.dir,car);
  }
  const api={update,record,ride,get approaching(){return running.some(r=>r.car?.s<60);}};
  if(village)village.replacements=api;
  return api;
}
