import {binDay, workDay, workPhase} from './parish.mjs';
import {farmDay} from './fields.mjs';
// The B1192 reaches the crossing and two separate waste rounds. Collection
// vehicles join the usual lane and drivers queue behind them at each lift.
export function street(village,lanes) {
  let iso,revision,day,site,job,phase='off',pending=false,visits,round,truck,firstStop;
  const s=lanes.S;
  function reset(){
    if(truck&&s.includes(truck))s.splice(s.indexOf(truck),1);
    truck=undefined;
    iso=village.iso;revision=village.revision;
    day=binDay(iso);
    site=workDay(iso);
    job=farmDay(iso);
    // A paid garden visit has its own single-compartment vehicle and
    // skips non-subscribers. Never interrupt the ordinary round for it.
    visits=[day.collection,day.collection?.garden].filter(run=>
      run&&village.minute<run.start+(run.bin==='brown'?36:56));
    round=visits.shift();
    // Only time travel may skip earlier stops. Delays while waiting for a
    // safe gap must not make uncollected bins count as emptied.
    if(round)firstStop=Math.min(round.round.stops.length-1,Math.max(0,Math.floor((village.minute-round.start)/10)));
  }
  function update(dt){
    if(!village)return;
    if(iso!==village.iso||revision!==village.revision)reset();
    const now=village.minute;
    const desired=workPhase(site,now);
    // Hold both approaches while a new restriction is being installed.
    // Cars caught within the proposed taper stay in their original lanes.
    pending=phase==='off'&&desired!=='off'&&['S','N'].some(d=>lanes[d].some(c=>{
      const a=c.s*(d==='S'?-1:1);
      return a>374-Math.max(0,(c.length-20)/2)&&a<556+Math.max(0,(c.length-20)/2);
    }));
    phase=pending?'off':desired;
    if(!round||now<round.start)return;
    const {food}=round;
    const stops=round.round.stops;
    if(!truck){
      const length=39;
      const index=firstStop;
      const pos=stops[index]-(index?23:34);
      if(s.some(c=>Math.abs(c.s-pos)<(length+c.length)/2+13))return;
      // Reuse the Boston Borough Council vehicle from local-vehicles.mjs.
      // A single-compartment lorry for garden waste is a simulation.
      // No specific garden fleet number or campaign panel is assumed.
      truck={kind:food?'splitRefuse':'refuse',colour:0,length,s:pos,speed:10,
        bin:round.bin,food,index,stage:0,haltAt:stops[index],stops,collect:true};
      s.push(truck);s.sort((a,b)=>b.s-a.s);return;
    }
    if(truck.s>=truck.haltAt-.01) {
      truck.stage+=dt;
      if(truck.stage>=7.8){
        truck.index++;
        truck.haltAt=stops[truck.index]??Infinity;
        truck.stage=0;
      }
    }
    if(truck.index===stops.length && truck.s>stops.at(-1)+50){
      if(s.includes(truck))s.splice(s.indexOf(truck),1);
      round=visits.shift();firstStop=0;truck=null;
    }
  }
  // The work gang occupies the southbound side. Alternate directions
  // with a clearance period and a check for stragglers in the taper.
  function blocked(dir) {
    if(pending)return true;
    if(phase==='off')return false;
    if(phase!==dir)return true;
    const other=dir==='N'?'S':'N';
    return lanes[other].some(c=>{
      const a=c.s*(other==='S'?-1:1);
      const extra=Math.max(0,(c.length-20)/2);
      return a>(other==='N'?374-extra:374)&&a<(other==='S'?556+extra:556);
    });
  }
  function cropLoad() {
    if(!job?.working||village.minute<job.time-40||village.minute>job.time+380)return '';
    return job.kind==='combine'?'grain':job.kind==='lifter'?'beet':'';
  }
  if(village)reset();
  return {update,blocked,cropLoad,refreshWorks(){site=workDay(iso);},
    get signal(){return phase;},get site(){return site;},get bins(){return day;},
    get field(){return job;}, get truck(){return truck?.bin==='brown'?null:truck;},
    get gardenTruck(){return truck?.bin==='brown'?truck:null;}};
}
export const taper=s=>Math.max(0,Math.min(1,(s+556)/54,(-374-s)/54));
