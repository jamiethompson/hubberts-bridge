import {staffCar} from './night-shift.mjs';
// One reversible walk from the foot of the steps to the two catches.
// A leaf only moves while its keeper is walking the arc with a hand on it.
const approach=1.22, swing=.98, latch=.09, changeEnds=.62;
const first=approach+latch, latched=first+swing;
const clamp=x=>Math.max(0,Math.min(1,x));
// Village days repeat the same timetable. Staff finishing times can vary.
const knockOff=[987,1110,1047,930,1174,1003];
export function staffShift(day,services){
  const standin=day%13===0;
  const last=services?.at(-1)?.depart??0;
  const paired=!standin&&day%9===8&&last<1375;
  const leave=paired?Math.max(1354,last+12):knockOff[day%knockOff.length];
  return {standin,paired,leave,arrival:351+day%6};
}
export function watchStep(t) {
  return t<5.2?clamp(Math.min((t-2.35)/.7,(5.13-t)/.36)):clamp(Math.min((t-6.75)/.62,(10.8-t)/.86));
}
export function makeGateCrew(alan,village,lanes) {
  const lift=staffCar(lanes);
  const keith={progress:0,atRoad:0,requested:false,quiet:true};
  let stage=0, returning=false, out=false, solo=false, wait=0, brisk=false;
  let date,revision,leave,away=false,glance=false,missedTea=-1;
  let landing=0,landingStart=0;
  let arrival,started=true,standin=false,paired=false,early=false;
  let quietAt=0,missedQuiet=false,missedDress=false;
  const off=()=>!started||away;
  const arriving=()=>started?-1:arrival-village.minute;
  const leaving=()=>away?village.minute-leave:-1;
  const quiet=()=>!village||standin||off()||missedQuiet||village.minute<quietAt||village.minute>=quietAt+18?
    -1:village.minute-quietAt;
  const straighten=()=>!village||started||standin||missedDress||arriving()>15||arriving()<=4?
    -1:15-arriving();
  // The path between the lay-by and the steps crosses the B1192 just
  // south of the junction. Let committed traffic pass before stepping out.
  let crossing=false;
  function limit(c,dir){
    if(dir==='E'||dir==='W')return lift.limit(c,dir);
    if(!crossing)return Infinity;
    return dir==='N'?-26-c.length/2:-30;
  }
  function roster(dt=0) {
    if(!village)return;
    const rollover=revision===village.revision;
    const resumed=date!==village.date||revision!==village.revision;
    if(resumed) {
      date=village.date;
      revision=village.revision;
      missedTea=-1;
      landing=landingStart=0;
      const rosterDay=village.staffDay??date;
      ({standin,paired,leave,arrival}=staffShift(rosterDay,village.rail?.services));
      started=village.minute>=arrival;
      quietAt=rosterDay%2===0?694+rosterDay%6:Infinity;
      early=rosterDay%3!==1;
      missedQuiet=missedDress=false;
      glance=early&&!standin&&!paired;
      away=village.minute>=leave;
      lift.reset(rollover);
      if(!out)keith.progress=0;
    }
    if(!started&&village.minute>=arrival)started=true;
    if(!away && village.minute>=leave) {
      // Finish the job, including the walk back upstairs, before clocking off.
      // On a shared late turn, relief takes over after the final movement.
      if(out||keith.progress>0||paired&&(alan.progress>0||alan.requested||
         village.rail?.active&&village.rail.info().group))leave=village.minute+.1;
      else away=true;
    }
    lift.update(dt,standin,paired,arriving(),leaving(),resumed);
    if(!started&&arriving()<=16&&lift.delayed)arrival+=dt;
    const t=off()?(started?leaving():arriving()):-1;
    crossing=!standin&&t>=6.5&&t<=(started&&paired?11.6:9.2);
    if(crossing&&lanes&&(started?t<6.6:t>9.1)){
      const busy=lanes.N.some(c=>c.s+c.length/2> -26&&c.s-c.length/2< -19)||
        lanes.S.some(c=>c.s> -30&&c.s-c.length/2<27);
      if(busy){
        if(started)leave+=dt;
        else arrival+=dt;
      }
    }
  }
  function reset() {
    alan.linger=returning && !solo;
    stage=wait=0;
    brisk=false;
    out=returning=keith.requested=false;
    alan.quiet=false;
  }
  function second(){return latched+latch+(solo?changeEnds:0);}
  function finish(){return second()+swing+latch;}
  function update(dt,closing,clear) {
    roster(dt);
    const tea=teaTime();
    if(closing||alan.progress>0||alan.requested||keith.progress>0){
      if(tea>=0)missedTea=tea;
      if(quiet()>=0)missedQuiet=true;
      if(straighten()>=0)missedDress=true;
    }
    // Remember which side of the doorway Alan is on if a call cuts
    // short his tea break or his goodbye. This only affects the sprite.
    if(alan.progress===0 && !closing && !alan.requested) {
      const t=tea>=0 && tea!==missedTea?village.minute-tea:-1;
      const q=quiet(),s=straighten();
      landing=t>=0?clamp(Math.min(t,13-t)):s>=0?clamp(Math.min(s,11-s)):
        q>=0?clamp(Math.min(q,18-q)):away&&glance?watchStep(village.minute-leave):0;
    } else if(landing>0) {
      landingStart=landing;
      landing=0;
    }
    if(alan.progress>=.38 || landing>0)landingStart=0;
    else if(!closing && !alan.requested)landingStart=Math.max(0,landingStart-dt/.26);
    if(!closing) {
      if(out)reset();
      // Keith goes straight back in. Alan sometimes lingers on the steps.
      if(keith.progress>0)keith.progress=Math.max(0,keith.progress-dt/1.65);
      return;
    }
    if(!out)solo=off();
    out=true;
    keith.requested=!solo;
    alan.quiet=!alan.requested || stage>0;
    if(!solo)keith.progress=Math.min(1,keith.progress+dt/1.65,Math.max(keith.progress,alan.progress*1.22-.22));
    // Wait on the verge until the road has actually emptied.
    if(!clear || alan.progress<1 || (!solo && keith.progress<1))return;
    const pace=(solo || stage>=second() ? alan.pace : 1)*(brisk?1.55:1);
    stage=Math.min(finish(),Math.max(0,stage+(returning?-1:1)*dt*pace));
    wait=stage===finish()?wait+dt:0;
  }
  function teaTime() {
    if(!village||!started||paired&&away)return -1;
    const m=village.minute;
    if(away)return early&&m>=1293&&m<1306?1293:-1;
    // Two quiet spells between services. A summons takes priority.
    if(m>=623 && m<636)return 623;
    if(m>=860 && m<873)return 860;
    return -1;
  }
  roster();
  return {
    update,reset,limit,keith,alan,
    open(shortGap=false){if(stage===finish()){returning=true;brisk=shortGap;}},
    hurry(){if(!returning)brisk=true;},
    get closed(){return stage===finish() && !returning;},
    get clear(){return returning && stage===0;},
    get opening(){return returning;},
    get gates(){return (clamp((stage-first)/swing)+clamp((stage-second())/swing))/2;},
    get phase(){
      if(!out)return '';
      if(returning)return stage<=first?'Walking back':'Opening gates';
      if(stage===finish())return 'Gates shut';
      return stage<first?(solo?(paired&&away?'Relief on duty':'Alan on duty'):standin?'Two on duty':'Alan & Keith'):'Closing gates';
    },
    get walking(){return stage>0;},
    get approach(){return clamp(stage/approach);},
    get changing(){return clamp((stage-latched-latch*.5)/changeEnds);},
    get time(){return stage;},
    get solo(){return out?solo:off();},
    get glance(){return !solo&&!standin && wait>.55 && (wait<1.8 || wait>3.3 && wait<4.7);},
    get leaving(){return leaving();},
    get arriving(){return arriving();},
    get straighten(){return straighten();},
    get quiet(){return quiet();},
    get standin(){return standin;},
    get paired(){return paired;},
    get handover(){return paired&&!away?leave-village.minute:-1;},
    get car(){return lift.car;},
    get landingStart(){return landingStart;},
    get watching(){return glance && !out && !alan.requested && alan.progress===0;},
    get tea(){
      const t=teaTime();
      return t<0 || t===missedTea ? -1 : village.minute-t;
    },
  };
}

// Opposite hinges at (-150,-24) and (-102,24). The two arcs overlap,
// so the north gate must be latched before the south one starts moving.
export function leaf(closed,south) {
  const t=clamp(closed*2-(south?1:0));
  const angle=Math.PI*.5*t*t*(3-2*t);
  const dir=south?-1:1;
  const u=-126-dir*24, v=-dir*24;
  const a=dir*Math.sin(angle), b=dir*Math.cos(angle);
  const point=(r,side=0)=>[u+r*a+side*b,v+r*b-side*a];
  return {u,v,dir,t,point};
}
function along(path,q,going,time) {
  let i=1;
  while(path[i][0]<q)i++;
  const [start,a,b]=path[i-1], [end,c,d]=path[i];
  const f=(q-start)/(end-start);
  return {pose:[a+(c-a)*f,b+(d-b)*f,(c-a)*going,(d-b)*going],action:'walk',time};
}
// south specifies the gate, not the person. When alone Alan walks from
// catch to catch over the empty crossing, reversing his steps to reopen it.
export function gatePose(crew,south) {
  if(!crew.walking)return null;
  const going=crew.opening?-1:1;
  if(crew.solo) {
    const q=crew.changing;
    if(q>0 && q<1) return south ? along([[0,-110,-29],[.43,-104,-27],[1,-107,-16]],q,going,crew.time) : null;
    if(south!==(q===1))return null;
  }
  const {t,point}=leaf(crew.gates,south);
  // Alan waits closer to his hinge until Keith's gate has swept past.
  const reach=south && !crew.solo ? 21+19*clamp((crew.time-first-swing*.69)/(.31*swing+latch*.4)) : 40;
  const [u,v]=point(reach,5);
  const [x,y]=point(reach);
  const q=crew.approach;
  if(q<1 && (!south || q<.78)) {
    const path=south?
      [[0,-109,-32],[.26,-103,-31],[.78,u,v]]:
      [[0,-109,-32],[.11,-111,-26],[.51,-145,-26],[1,u,v]];
    return along(path,q,going,crew.time*(south?1:1.6));
  }
  const moving=(t>0 && t<1) || (reach>21 && reach<40);
  const look=south && crew.glance;
  const southbound=south && t===1 && !look;
  return {pose:[u,v,look?1:x-u,look?-2:southbound?1:y-v],grip:[x,y,10],action:moving?'walk':'idle',time:crew.time*1.45};
}
