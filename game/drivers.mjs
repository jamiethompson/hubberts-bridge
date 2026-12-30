import {seedFor} from './postbox.mjs';
import {calendarDay,validDate} from './dates.mjs';
import {swanDay} from './swan.mjs';

// Fictional calls on Boardsides. Neither operator publishes job locations.
// All times are on the village clock. Use a private sequence for idle drivers
// so cosmetic decisions never draw a random number from the accident model.
const place=343,vanStop=305,kerb=-117,entry=-1100;
const opposite={E:'W',W:'E'};
const sign=dir=>dir==='E'?1:-1;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const bearing=(a,b)=>{const r=Math.hypot(a,b)||1;return [a/r,b/r];};
export function breakdownDay(iso){
  if(!validDate(iso)||swanDay(iso)!=null)return null;
  const key=seedFor(iso,792);
  if(key%4)return null;
  return {iso,minute:564+(key>>>9)%458,operator:key&16?'RAC':'AA',
    colour:(key>>>18)%5,at:[198,-111,6,2]};
}
export function nextBreakdown(iso,minute=0){
  if(!validDate(iso))return null;
  for(let n=0;n<=45;n++){
    const run=breakdownDay(calendarDay(iso,n));
    if(run&&(n||run.minute>=minute))return run;
  }
  return null;
}

// Relative to the original heading and right-hand normal. The wheels stop
// between each change of gear. The rear crosses the centre line in reverse.
const arcs=[
  [[0,0],[8,0],[10,6],[11,13]],
  [[11,13],[10,6],[10,5],[11,5]],
  [[11,5],[11,11],[8,18],[0,18]]
];
export function turnPose(dir,s,t){
  const i=t<2.5?0:t<4.5?1:2;
  const p=ease(i===0?t/2.25:i===1?(t-2.5)/1.65:(t-4.5)/2.5),q=1-p;
  const [a,b,c,d]=arcs[i],k=sign(dir);
  const axis=j=>q*q*q*a[j]+3*q*q*p*b[j]+3*q*p*p*c[j]+p*p*p*d[j];
  const angle=i===0?1.43*p:i===1?1.43+.32*p:1.75+(Math.PI-1.75)*p;
  return [-126+k*(s+axis(0)),-94+k*(axis(1)-9),k*Math.cos(angle),k*Math.sin(angle)];
}

function patrolCar(run,van){
  return {kind:van?run.operator:'car',speed:0,s:entry,length:van?26:20,
    driverScene:van?'patrol':'fault',cruise:van?62:57,colour:van?0:run.colour};
}
function pull(car,into){
  // Smooth lateral crossover. The vehicle remains in its real lane until
  // the whole body is clear, and rejoins only behind a usable gap.
  const stop=car.driverScene==='patrol'?vanStop:place;
  const p=clamp((car.s-stop)/63+(into?1:0));
  const offset=into?ease(p):1-ease(p),slope=(into?-1:1)*14*6*p*(1-p)/63;
  car.driverPose=[car.s-126,-103-14*offset,...bearing(1,slope)];
}

export function makeDrivers(village,lanes){
  let iso,revision,run,job,phase,scene,flash,note,elapsed=0,quiet=0,choice=0;
  let waiting=new WeakMap(),reversed=new WeakSet();
  const say=(area,line)=>{note={area,line};};
  const remove=(lane,c)=>{
    const i=lane.indexOf(c);
    if(i>=0)lane.splice(i,1);
  };
  const space=(lane,s,length,margin=11)=>!lane.some(c=>Math.abs(c.s-s)<(c.length+length)/2+margin);
  function insert(c,s,speed){
    c.s=s;c.speed=speed;
    lanes.E.push(c);lanes.E.sort((a,b)=>b.s-a.s);
  }
  function park(c,stop){
    remove(lanes.E,c);
    c.s=stop;c.speed=0;c.driverPose=[stop-126,kerb,1,0];c.onVerge=true;
  }
  function endAction(item){
    if(!item)return;
    const c=item.car;
    delete c.driverScene;delete c.driverPose;delete c.driverAge;delete c.reversing;
    waiting.delete(c);
  }
  function reset(){
    endAction(scene);endAction(flash);
    if(job){
      remove(lanes.E,job.car);remove(lanes.E,job.van);
    }
    scene=flash=job=note=null;
    elapsed=0;quiet=0;choice=0;nextOffer=7;waiting=new WeakMap();reversed=new WeakSet();
    iso=village.iso;revision=village.revision;
    run=breakdownDay(iso);
    phase='pending';
    if(!run)return;
    const age=village.minute-run.minute;
    if(age>=32){phase='done';return;}
    if(age< -46)return;
    job={...run,car:patrolCar(run,false),van:patrolCar(run,true),age:null};
    // Reconstruct an in-progress visit without putting a vehicle in the
    // junction or inside another car after a date or timetable jump.
    if(age< -22){
      let s=Math.min(-135,entry+(age+46)*54);
      for(const c of lanes.E)if(Math.abs(c.s-s)<c.length/2+23)s=c.s-c.length/2-23;
      insert(job.car,s,48);phase='limping';return;
    }
    park(job.car,place);phase='called';
    if(age< -18)return;
    if(age<4){
      let s=Math.min(vanStop-4,165+age*35);
      if(s<130)s=Math.min(-140,s);
      if(space(lanes.E,s,26)&&s>=-1060){
        insert(job.van,s,40);
        phase='responding';pull(job.van,true);return;
      }
    }
    park(job.van,vanStop);job.age=Math.max(0,age-4);phase='repair';
  }
  function manageCall(dt,setup){
    if(!run||phase==='done')return;
    const age=village.minute-run.minute;
    if(phase==='pending'){
      if(age< -46||setup||!space(lanes.E,entry,20,26))return;
      job={...run,car:patrolCar(run,false),van:patrolCar(run,true),age:null};
      insert(job.car,entry,55);phase='limping';
    }
    const {car,van}=job;
    if(phase==='limping'){
      if(car.s>place-63){pull(car,true);car.cruise=23;}
      if(car.s>=place-.01){
        park(car,place);phase='called';job.ownerOut=0;say('Boardsides','“It was only serviced on Tuesday.”');
      }
    }
    if(car.onVerge){
      job.ownerOut=(job.ownerOut??5)+dt;
      car.bonnet=clamp(Math.min(job.ownerOut-1,18-(job.age??0)));
    }
    if(phase==='called'&&!setup&&space(lanes.E,entry,26,26)){
      insert(van,entry,60);phase='responding';
    }
    if(phase==='responding'){
      if(van.s>vanStop-63){pull(van,true);van.cruise=23;}
      if(van.s>=vanStop-.01){
        park(van,vanStop);phase='repair';job.age=0;
        say(run.operator,'“Go on then. Try it now.”');
      }
    }
    if(phase==='repair'){
      job.age+=dt;
      if(job.age>22&&space(lanes.E,place,20,38)){
        car.onVerge=false;insert(car,place,0);car.cruise=36;
        phase='moving';job.departed=elapsed;
      }
    }
    if(phase==='moving'){
      pull(car,false);
      if(elapsed-job.departed>2&&space(lanes.E,vanStop,26,39)){
        van.onVerge=false;insert(van,vanStop,0);van.cruise=41;phase='away';
      }
    }
    if(phase==='away'){
      pull(car,false);pull(van,false);
      if(van.s>vanStop+63){
        car.cruise=57;van.cruise=62;
        delete car.driverPose;delete van.driverPose;
        if(!lanes.E.includes(van)&&!lanes.E.includes(car)){
          phase='done';job=null;
        }
      }
    }
  }

  function actions(dt,avoid){
    if(flash){
      flash.car.driverAge+=dt;
      if(flash.car.driverAge>2.1||avoid){endAction(flash);flash=null;}
    }
    if(scene){
      const {dir,car,s,kind}=scene;
      const t=car.driverAge+=dt;
      if(kind==='turn'){
        car.driverPose=turnPose(dir,s,t);
        car.reversing=t>=2.25&&t<4.5;
        if(t>=7){
          remove(lanes[dir],car);
          car.s=-s;car.speed=0;
          const lane=lanes[opposite[dir]];
          lane.push(car);lane.sort((a,b)=>b.s-a.s);
        }
      }
      if(kind==='reverse'){
        const k=sign(dir);
        car.s=s-6*ease(t/1.55);
        car.driverPose=[-126+k*car.s,-94-9*k,k,0];car.reversing=t<1.55;
      }
      if(t>=scene.duration){
        endAction(scene);scene=null;quiet=elapsed+52;
      }
      return;
    }
    if(flash||avoid)return;
    for(const dir of ['W','E']){
      const lane=lanes[dir],other=lanes[opposite[dir]];
      for(const [i,c] of lane.entries()){
        if(c.kind!=='car'||c.driverScene||c.touring||c.lift||c.staffLift||c.s< -342||c.s>(dir==='E'?-182:-81))continue;
        if(c.speed>.1){waiting.delete(c);continue;}
        const wait=(waiting.get(c)||0)+dt;
        waiting.set(c,wait);
        if(wait<.12)continue;
        const s=c.s;
        const back=lane[i+1];
        const lorry=other.find(o=>['lorry','grain','beet','flatbed'].includes(o.kind)&&o.s< -s-22&&o.s>Math.max(28,-s-193));
        let kind,duration;
        if(lorry&&!reversed.has(c)&&(!back||s-back.s>c.length/2+back.length/2+7)){
          reversed.add(c);
          kind='reverse';duration=2.7;
          say('A1121','“You could get a bus through there.”');
        }else if(wait>6&&s<=-158&&elapsed>=quiet){
          const leave=seedFor(iso,193+choice++)%2;
          if(leave&&space(other,-s,34,54)){
            kind='turn';duration=7;
            say('A1121','“We’ll go the other way.”');
          }else{
            kind='look';duration=7.8;
            say('A1121','Someone has gone to see what it is.');
          }
        }
        if(kind){
          scene={dir,s,car:c,kind,duration};
          c.driverScene=kind;c.driverAge=0;
          return;
        }
      }
    }
  }
  function update(dt,setup,avoid){
    if(!village)return;
    if(village.iso!==iso||village.revision!==revision)reset();
    elapsed+=dt;
    manageCall(dt,setup);
    actions(dt,avoid);
  }
  let nextOffer=0;
  function offer(enabled){
    if(!village||!enabled||scene)return false;
    if(flash)return true;
    if(elapsed<nextOffer)return false;
    // Only offer a gap to a waiting driver. Both main-road lanes still have
    // to clear before the existing junction controller transfers priority.
    const recipient=['S','N'].some(d=>lanes[d].some(c=>c.s>=-45&&c.s<=-29&&c.speed<1));
    if(!recipient)return false;
    for(const dir of ['W','E']){
      const c=lanes[dir].find(c=>c.s<=-30);
      if(!c||c.kind!=='car'||c.driverScene||c.lift||c.staffLift||c.s< -106)continue;
      nextOffer=elapsed+38+(seedFor(iso,329+choice++)%65);
      c.driverScene='flash';c.driverAge=0;flash={dir,car:c};
      say('A1121','“I was letting you out.”');
      return true;
    }
    return false;
  }
  function limit(c,d){
    if(job){
      if(c===job.car&&phase==='limping')return place;
      if(c===job.van&&phase==='responding')return vanStop;
    }
    if(scene){
      if(scene.car===c)return c.s;
      if(scene.kind==='turn'&&d!==scene.dir)return -scene.s-50-Math.max(0,(c.length-20)/2);
    }
    return Infinity;
  }
  return {update,offer,limit,
    get scene(){return scene;},get job(){return job;},get phase(){return phase;},
    get note(){return note;},
    get approaching(){
      return !!job&&((phase==='limping'&&job.car.s<80)||(phase==='responding'&&job.van.s<80));
    }
  };
}
