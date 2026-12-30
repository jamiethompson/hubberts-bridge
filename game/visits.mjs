// A division adds a visit on the current village clock. It never seeks the
// railway or changes a score. Keep the dates so a diary trip can be undone.
import {validDate,calendarDay} from './dates.mjs';
import {campDay,campDuration} from './camp.mjs';
import {celebrations} from './celebrations.mjs';

const key='hubberts-bridge:visits:1';
const day=1440;
const validId=id=>Number.isSafeInteger(id)&&id>0;
const visitSeed=id=>Math.imul(id,0x9e3779b1)>>>0;
export function villageVisits(village,storage){
  const records=[];
  const camps=new Map(),flights=new Map();
  function remember({house,id,iso,minute}){
    if(!['Commons','Lords'].includes(house)||!validId(id)||!validDate(iso)||
      !Number.isInteger(minute)||minute<0||minute>=day)return;
    const entry={house,id,iso,minute};
    records.push(entry);
    if(house==='Lords'){
      const direction=id%2?'from Coningsby':'to Coningsby';
      for(let d=0;d<=1;d++){
        const centre=minute+6-d*day;
        if(centre< -10)continue;
        const date=calendarDay(iso,d);
        if(!flights.has(date))flights.set(date,[]);
        flights.get(date).push({minute:centre,direction});
      }
    }else{
      const seed=visitSeed(id),days=campDuration(seed);
      for(let age=0;age<=days+3;age++){
        camps.set(calendarDay(iso,age),{age,seed,minute});
      }
    }
  }
  try{
    const saved=JSON.parse(storage?.getItem(key));
    if(Array.isArray(saved))for(const item of saved.slice(-24))if(item)remember(item);
  }catch{}
  function trigger(house,id){
    const {iso,minute}=village;
    if(!validId(id)||!validDate(iso)||!Number.isFinite(minute)||minute<0||minute>=day||
      !['Commons','Lords'].includes(house)||records.some(r=>r.house===house&&r.id>=id))return false;
    if(house==='Commons'){
      // A second result must not reset a stay, cover an existing visit
      // or put caravans on the eastern bonfire plot.
      const days=campDuration(visitSeed(id));
      for(let i=0;i<=days+3;i++){
        const d=calendarDay(iso,i);
        if(camps.has(d)||campDay(d)||celebrations(d).fires.some(f=>f.u===178))return false;
      }
    }
    const entry={house,id,iso,minute:Math.floor(minute)};
    if(records.length>=24){
      const recent=records.splice(0).slice(1);
      camps.clear();flights.clear();
      recent.forEach(remember);
    }
    remember(entry);
    try{storage?.setItem(key,JSON.stringify(records));}catch{}
    return true;
  }
  return {trigger,camp:iso=>camps.get(iso),
    flight:(iso,m)=>flights.get(iso)?.findLast(p=>m>=p.minute-6&&m<=p.minute+10),
    latest:house=>records.findLast(r=>r.house===house)};
}
