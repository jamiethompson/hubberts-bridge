import {holidayAt,holidayRevision,outingDay} from './holidays.mjs';
import {seedFor} from './postbox.mjs';

// Fictional change in demand, applied after the weekday survey. Fade in and
// out over half an hour. Buses, deliveries and emergency vehicles keep their
// own times, as do the vehicles already on the road.
export function commuterDemand(iso,minute){
  if(!holidayAt(iso))return 1;
  const peak=(from,to)=>Math.max(0,Math.min(1,(minute-from)/30,(to-minute)/30));
  return 1-.46*peak(390,570)-.32*peak(930,1110);
}

// Nominal arrival of the first tow car at the A1121 crossroads. Its actual
// arrival depends on the queues, like any other westbound vehicle.
export function caravanTime(iso){
  return outingDay(iso)?624+seedFor(iso,594)%76:null;
}

export function holidayVehicles(iso){
  if(!outingDay(iso))return [];
  const seed=seedFor(iso,595);
  const kinds=seed&1?['caravan','camper','caravan']:['caravan','caravan'];
  return kinds.map((kind,i)=>({kind,colour:(seed+i*2)%5}));
}

const entry=-1100,cruise=51,interval=1.9;
export function holidayTraffic(village,west,sizes){
  let date,revision,calendar,arrival=null,group=[],next=0;
  function place(s){
    const {kind,colour}=group[next];
    const length=sizes[kind];
    if(west.filter(c=>c.s<0).length>=7)return false;
    // When loading a day in progress, queue behind any occupied space.
    // During ordinary play all new arrivals enter from beyond the map.
    for(const c of west){
      const space=(length+c.length)/2+11;
      if(Math.abs(c.s-s)<space)s=c.s-space;
    }
    if(s<entry)return false;
    west.push({s,kind,colour,length,cruise,speed:cruise,touring:true});
    west.sort((a,b)=>b.s-a.s);
    next++;
    return true;
  }
  return function update(){
    if(!village)return false;
    const {iso,minute}=village;
    const jump=date!==iso||revision!==village.revision;
    if(jump||calendar!==holidayRevision){
      calendar=holidayRevision;
      const time=caravanTime(iso);
      if(jump||time!==arrival){
        if(jump)for(let i=west.length-1;i>=0;i--)if(west[i].touring)west.splice(i,1);
        date=iso;
        revision=village.revision;
        arrival=time;
        group=[];
        next=0;
        if(time!=null&&minute<time+7&&(jump||minute<time+entry/cruise)){
          group=holidayVehicles(iso);
          // A Diary visit may start after they set off. Keep the group
          // upstream of the junction's police cordon and its stop line.
          const lead=Math.min(-126,(minute-time)*cruise);
          while(next<group.length&&place(lead-next*interval*cruise)){}
        }
      }
    }
    if(next===group.length)return false;
    const until=arrival+next*interval+entry/cruise-minute;
    if(until<=0)place(entry);
    // Reserve only the next few gaps instead of adding to an existing queue.
    return until<2;
  };
}
