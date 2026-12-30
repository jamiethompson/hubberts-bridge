import {schoolDay} from './school-terms.mjs';
import {holidayRevision} from './holidays.mjs';
import {seedFor} from './postbox.mjs';

// An invented household and journey. Only the county term and bank holiday
// dates are sourced. One vehicle does both round trips, with the same people.
export const driveway=[-460,428,.91,.415];
export const schoolView=[-462,424,5,2];
const north=-658,south=742,entry=-1100;
const pullOut=3.6,reverseIn=5.4,cruise=51;
const clamp=x=>Math.min(1,Math.max(0,x));
export function schoolRun(iso){
  if(!schoolDay(iso))return null;
  const seed=seedFor(iso,620);
  const forgot=seedFor(iso,604)%5===0;
  const kit=forgot||[2,4].includes(new Date(iso).getUTCDay());
  const start=445+seed%8;
  const depart=start+19+(forgot?10:0);
  const collect=876+(seed>>>15)%10;
  return {iso,forgot,kit,legs:[
    {start,depart,back:512+(seed>>>8)%8,drop:true},
    {start:collect,depart:collect+10,back:914+(seed>>>22)%10,drop:false}
  ]};
}
export function shuttle(passengers=0,driver=false){
  return {kind:'shuttle',school:true,length:26,colour:0,passengers,driver,speed:0,cruise};
}

// Just a hand in the rear window. Wait for a train to appear, even when
// a keeper has shut the gates well in advance of it reaching the village.
export function seesTrain(car,rail){
  if(!car?.passengers||car.speed>=2||!rail?.active)return false;
  const nearby=car.lane==='N'?car.s>=-255&&car.s<=-135:car.s>=-45&&car.s<=53;
  return nearby&&!!(rail.animation(1)||rail.animation(2));
}

// Cubic turning arc in road coordinates. Reverse into the drive tail first
// and leave facing forwards next time. Heading follows the tangent throughout.
export function schoolPose(pose,car){
  if(car.manoeuvre==null)return pose;
  const t=car.manoeuvre,a=1-t;
  const out=car.lane==='N';
  const from=out?driveway:pose,to=out?pose:driveway;
  const k=out?1:-1;
  const axis=i=>{
    const p=from[i],q=p+k*from[i+2]*(out?17:35);
    const r=to[i]-k*to[i+2]*(out?16:25),s=to[i];
    return [a*a*a*p+3*a*a*t*q+3*a*t*t*r+t*t*t*s,k*(a*a*(q-p)+2*a*t*(r-q)+t*t*(s-r))];
  };
  const [x,u]=axis(0),[y,v]=axis(1),length=Math.hypot(u,v)||1;
  return [x,y,u/length,v/length];
}

export function makeSchoolRun(village,lanes){
  let iso,revision,calendar,plan,index,phase,vehicle,turnStart,parkedAt,returnAt;
  function remove(){
    if(vehicle){
      const lane=lanes[vehicle.lane],at=lane.indexOf(vehicle);
      if(at>=0)lane.splice(at,1);
      vehicle=null;
    }
  }
  function join(lane,s,speed=0){
    const leg=plan.legs[index];
    const kids=(lane==='N')===leg.drop;
    vehicle=Object.assign(shuttle(kids?2:0,true),{s,lane,speed});
    lanes[lane].push(vehicle);
    lanes[lane].sort((a,b)=>b.s-a.s);
  }
  // A time jump can land mid-journey. Rejoin behind any existing traffic,
  // upstream of the crossing if we would materialise between the gates.
  function resume(lane,s){
    if(lane==='N'&&s> -146&&s<45)s=-146;
    if(lane==='S'&&s> -40&&s<148)s=-40;
    for(const c of lanes[lane]){
      const gap=24+c.length/2;
      if(Math.abs(s-c.s)<gap)s=c.s-gap;
      if(lane==='N'&&s> -146&&s<45)s=-146;
      if(lane==='S'&&s> -40&&s<148)s=-40;
    }
    join(lane,s,cruise);
  }
  function reset(){
    remove();
    iso=village.iso;revision=village.revision;calendar=holidayRevision;
    plan=schoolRun(iso);
    const m=village.minute;
    index=plan&&m>=plan.legs[1].start?1:0;
    parkedAt=null;
    phase='home';
    if(!plan)return;
    const leg=plan.legs[index];
    returnAt=leg.back;
    if(m<leg.depart)return;
    const end=returnAt+(south-entry)/cruise+reverseIn;
    if(m>=end){
      parkedAt=end;
      phase='parked';
    }else if(m>=returnAt){
      phase='inbound';
      resume('S',Math.min(south,(m-returnAt)*cruise+entry));
    }else if(m<leg.depart+pullOut+19){
      const travel=m-leg.depart-pullOut;
      if(travel<0)return;
      phase='outbound';
      resume('N',north+cruise*travel);
    }else phase='away';
  }
  const clear=(from,to)=>!lanes.N.some(c=>c.s+c.length/2>from&&c.s-c.length/2<to);
  function update(){
    if(!village)return;
    if(iso!==village.iso||revision!==village.revision)reset();
    if(calendar!==holidayRevision&&phase==='home'){
      calendar=holidayRevision;
      // An updated feed can change today. Let any car on the road finish.
      if(!!plan!==schoolDay(iso))reset();
    }
    if(!plan)return;
    const m=village.minute;
    if(phase==='parked'&&!index&&m>=plan.legs[1].start){
      index=1;phase='home';parkedAt=null;
    }
    const leg=plan.legs[index];
    if(phase==='home'&&m>=leg.depart){
      if(!clear(-747,-636))return;
      join('N',north);
      turnStart=m;
      phase='pullingOut';
    }
    if(phase==='pullingOut'){
      const t=clamp((m-turnStart)/pullOut);
      vehicle.manoeuvre=t*t*(3-2*t);
      if(t>=1){
        delete vehicle.manoeuvre;
        phase='outbound';
      }
    }
    if(phase==='outbound'&&!lanes.N.includes(vehicle)){
      vehicle=null;
      // A very long hold cannot put a second copy of the car on the road.
      returnAt=Math.max(leg.back,m+2);
      phase='away';
    }
    if(phase==='away'&&m>=returnAt){
      if(lanes.S.some(c=>c.s-c.length/2<entry+25))return;
      join('S',entry,cruise);
      phase='inbound';
    }
    if(phase==='inbound'&&vehicle.s>=south-.01&&clear(-769,-622)){
      phase='reversing';
      turnStart=m;
    }
    if(phase==='reversing'){
      const t=clamp((m-turnStart)/reverseIn);
      vehicle.manoeuvre=t*t*(3-2*t);
      vehicle.reversing=true;
      if(t>=1){
        remove();
        parkedAt=m;phase='parked';
      }
    }
  }
  return {
    update,
    get car(){return vehicle;},
    get phase(){return phase;},
    get plan(){return plan;},
    get leg(){return plan?.legs[index];},
    get parkedAt(){return parkedAt;},
    // Reserve just the driveway during a slow turn. Give cars that are
    // already alongside room to clear. All railway interlocks still apply.
    get holdNorth(){
      if(phase==='pullingOut'||phase==='reversing'||
         (phase==='home'&&plan&&village.minute>=plan.legs[index].depart+2)||
         (phase==='inbound'&&vehicle.s>=south-.01))return -812;
      return null;
    },
    limit(car,dir){
      if(car!==vehicle){
        if(dir==='S'&&vehicle?.lane==='S'&&vehicle.s>600&&car.s<vehicle.s)return 674-Math.max(0,(car.length-20)/2);
        return Infinity;
      }
      if(car.lane==='S')return south;
      return phase==='pullingOut'?north:Infinity;
    }
  };
}
