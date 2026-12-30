import {ordinal} from './parish.mjs';
// ORR table 1410, April 2025 to March 2026. This is an annual total,
// not a passenger manifest. Model return journeys on days with calls.
export const entriesAndExits=924;
const cache=new WeakMap();
export function journeys(iso,services){
  const cached=cache.get(services);
  if(cached?.iso===iso)return cached.trips;
  const day=ordinal(iso);
  const trains=services.filter(t=>t.stops&&!t.optional);
  const trips=[];
  const index=(n,m)=>((day*n+438*day*day+103)%m+m)%m;
  // 313 non-Sundays per year, fewer the two Christmas closures.
  // Balance the mean with a third occasional traveller.
  const p=entriesAndExits/(311*2*3);
  let passengers=0;
  for(let i=0;i<3;i++){
    const r=Math.sin(day*217.19+i*3743.583)*34938.54;
    if(r-Math.floor(r)<p)passengers++;
  }
  const out=trains.filter(t=>t.at<720&&trains.some(b=>b.at>=t.at+90&&b.platform!==t.platform));
  for(let i=0;i<passengers&&out.length;i++){
    const there=out[(index(17,out.length)+i)%out.length];
    const returns=trains.filter(t=>t.at>=there.at+90&&t.platform!==there.platform);
    const back=returns[(index(43,returns.length)+i)%returns.length];
    trips.push({id:28+((i+index(31,3))%3),there,back});
  }
  cache.set(services,{iso,trips});
  return trips;
}
// Follow the signal box, including waiting for manual clearance. Previously
// skipped services use their booked times, as the buses do after a time jump.
export function arrival(rail,service,minute){
  const bus=rail.replacement?.(service);
  if(bus)return bus.arrived??Infinity;
  const info=rail.info();
  if(info.group?.trains.includes(service)){
    return info.delay==null?Infinity:service.at+info.delay;
  }
  // Another train still waiting for permission can hold an entire block
  // behind it. Never let a later passenger arrive on an invisible train.
  if(info.group&&service.at>info.group.end)return Infinity;
  const actual=rail.result(service.id);
  if(actual!=null&&minute>=service.at)return actual-service.depart+service.at;
  return service.at;
}
