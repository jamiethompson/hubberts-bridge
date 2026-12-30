import {ordinal} from './parish.mjs';
import {position} from './geometry.mjs';
import {drawCrew} from './crew-art.mjs';
import {drawUnit} from './response-art.mjs';

// Fictional encounter east of the crossroads, on the A1121. Use the village
// date, never the road RNG, so looking again doesn't reshuffle the traffic.
export function swanDay(iso) {
  const day=ordinal(iso);
  if(!Number.isFinite(day))return null;
  const key=Math.imul(day,0x9e3779b1);
  const seed=Math.imul(key^(key>>>16),0x3432912d)>>>0;
  return seed%13===0 ? 510+(seed>>>8)%386 : null;
}
const centre=270, radius=69, arrival=5, end=48;
const stop={E:centre-radius,W:-centre-radius};
const world=(u,v,du,dv)=>[centre-126+u,-94+v,du,dv];

export function makeSwan(village,lanes) {
  let iso,revision,due,age=null,waiting=0,pending,blocking=false;
  // Cars already past either line must clear it, including their tails.
  // Leave the eastbound lane clear for the police to pass the standing queue.
  function committed(dir,reach) {
    return lanes[dir].some(c=>c.s>stop[dir]-Math.max(0,(c.length-20)/2)
      && c.s<(dir==='E'?centre:-centre)+reach+c.length/2);
  }
  function update(dt,incident) {
    if(!village)return;
    if(iso!==village.iso||revision!==village.revision) {
      iso=village.iso;
      revision=village.revision;
      due=swanDay(iso);
      age=null;
      waiting=0;
      blocking=false;
    }
    if(due==null||village.minute<due)return;
    const elapsed=village.minute-due;
    if(!blocking) {
      if(elapsed>=end||waiting>18) {
        due=null;
        return;
      }
      if(incident) {
        waiting+=dt;
        return;
      }
      pending=waiting>0?0:elapsed;
      waiting=0;
      blocking=true;
    }
    const next=age==null?pending:age+dt;
    if(committed('W',55)||committed('E',next>=arrival?470:55)) {
      waiting+=dt;
      if(waiting<=18)return;
    }
    if(next>=end||waiting>18) {
      due=null;
      blocking=false;
      age=null;
      return;
    }
    age=next;
  }
  function draw(ctx,light,time,reduced) {
    if(!blocking||revision!==village.revision||iso!==village.iso)return;
    const t=age??0; // The bird waits on the verge until both lanes are clear.
    for(const actor of swanScene(t)) {
      const {role,at,action}=actor;
      if(role==='bird') drawBird(ctx,at,light,t,action,reduced);
      else if(role==='car') drawUnit(ctx,'police',at,light,time,action,reduced);
      else drawCrew(ctx,'police',at,light,time,action,reduced);
    }
  }
  return {update,draw,stop,get blocking(){return blocking;},get age(){return age;}};
}

// Waypoints in road coordinates. A pose lasts until the next waypoint.
// Both officers insist on giving the bird plenty of personal space.
const first=[
  [11,35,1,'walk'],[13,22,-3,'radio'],[15,22,-3,'walk'],
  [17,12,-5,'inspect'],[18.4,12,-5,'stop'],[19.5,24,-3,'walk'],
  [20.5,34,1,'stand'],[22,34,1,'talk'],[24,34,1,'walk'],
  [26,23,-5,'radio'],[28.4,23,-5,'walk'],[29.6,37,0,'stand'],
  [32.5,37,0,'walk'],[35,19,-4,'stand'],[37.3,19,-4,'walk'],[39.4,35,1],
];
const second=[
  [12,35,15,'walk'],[14,16,12,'stand'],[18.8,16,12,'walk'],
  [20,35,15,'radio'],[22,35,15,'talk'],[23,35,15,'walk'],
  [25.4,14,12,'stand'],[26.5,14,12,'walk'],[27.7,7,9,'inspect'],
  [28.5,7,9,'stop'],[29.5,22,13,'walk'],[30.2,34,16,'stand'],
  [33,34,16,'walk'],[35,18,10,'wave'],[37,18,10,'walk'],[39.1,35,15],
];
const bird=[
  [0,-11,28,'walk'],[4,-9,5,'stand'],[7,-9,5,'walk'],[10,-2,-3,'stand'],
  [17.6,-2,-3,'warn'],[18.3,-2,-3,'charge'],[19.6,9,-2,'warn'],
  [20.5,9,-2,'stand'],[22,9,-2,'walk'],[24.8,0,-2,'stand'],
  [27.7,0,-2,'warn'],[28.4,0,-2,'charge'],[29.8,6,6,'warn'],
  [30.8,6,6,'stand'],[32,6,6,'walk'],[34,1,-6,'fly'],[48,-220,-1000],
];
function actor(role,frames,t) {
  const i=frames.findIndex(([when])=>when>t);
  if(i<=0)return;
  const [start,u,v,action]=frames[i-1], [finish,x,y]=frames[i];
  const p=(t-start)/(finish-start);
  const k=action==='fly'?p:p*p*(3-2*p);
  // Back away still watching the swan. Only turn to confer or get back in.
  let du=t>=37||(action==='talk'&&role==='first')?1:-1;
  if(role==='bird')du=action==='fly'||(action==='walk'&&x+y<u+v)?-1:1;
  return {role,action,at:world(u+(x-u)*k,v+(y-v)*k,du,0)};
}
function patrol(t) {
  if(t<arrival||t>=end)return;
  // Pull across in front of the queue. Turn back towards Boston only once
  // the two officers have returned to the car.
  if(t<11) {
    const k=(11-t)/6;
    const u=37+410*k*k;
    const turn=Math.min(1,(u-37)/21);
    return {role:'car',action:'blue',at:world(u,8-17*turn*turn*(3-2*turn),-1,4*turn*(1-turn))};
  }
  if(t<40)return {role:'car',action:'blue',at:world(37,8,-1,0)};
  if(t<42) {
    const a=Math.PI*(t-40)/2;
    return {role:'car',action:'blue',at:world(37-8*Math.sin(a),8*Math.cos(a),-Math.cos(a),-Math.sin(a))};
  }
  const k=(t-42)/6;
  return {role:'car',action:'off',at:world(37+410*k*k,-8,1,0)};
}
export function swanScene(t) {
  const depth=({at:[u,v]})=>v-u;
  return [patrol(t),actor('first',first,t),actor('second',second,t),actor('bird',bird,t)]
    .filter(Boolean).sort((a,b)=>depth(a)-depth(b));
}

// Adult mute swan, black feet and mask, orange bill, S-shaped neck.
// https://www.rspb.org.uk/birds-and-wildlife/mute-swan/
// Existing police sprites, including checked caps and reflective vests.
// Local uniform reference (2024), not evidence for a particular patrol car.
// https://www.lincs.police.uk/SysSiteAssets/media/downloads/lincolnshire/about-us/neighbourhood-policing-plans/wolds-policing-plan-2024.pdf#page=12
function drawBird(ctx,[u,v,side],light,t,action,reduced) {
  const flying=action==='fly', charging=action==='charge';
  const [x,y]=position(u,v,flying?(t-34)*14:0);
  const white=light>.55?'#fffef5':'#ccd4e9', grey=light>.55?'#c7d5dc':'#8c9bb5', ink='#19202b';
  function dot(a,z,c,w=1,h=1) {
    ctx.fillStyle=c;
    ctx.fillRect(x+side*a-(side<0?w-1:0),y-z,w,h);
  }
  if(!flying) {
    const moving=action==='walk'||charging;
    const step=!reduced&&moving?Math.round(Math.sin(t*12)):0;
    dot(-4,0,'#1520346a',9);
    dot(-1,2,ink,1,2); dot(1,2,ink,1,2);
    dot(-1-step,0,ink,2); dot(1+step,0,ink,2);
  }
  dot(-3,5,grey,6,4); dot(-5,6,white,3);
  dot(-4,5,white,8,2); dot(-2,6,white,5); dot(-2,3,white,5);
  if(action==='warn'||charging||flying) {
    const lift=reduced?2:Math.round(2+2*Math.cos(t*(flying?7:13)));
    for(let i=0;i<6;i++) {
      const z=6+Math.round(i*(lift-(flying?2:0))/4);
      dot(-2-i,z,grey,2,3); dot(-2-i,z,white,2,2);
      dot(i-1,z+1,white,1,3);
    }
  } else dot(-3,4,grey,4);
  const reach=flying||charging;
  if(reach)dot(2,6,white,6,2);
  else {
    dot(3,7,white,2,3);
    dot(2,8,white,2,2);
    dot(1,9,white,2,2);
  }
  const a=reach?7:2,z=reach?7:11;
  dot(a,z,white,3,3);
  dot(a+3,z,ink); dot(a+2,z-1,ink,2); dot(a+3,z-2,'#ff8c22',2);
  dot(a+5,z-2,ink);
}
