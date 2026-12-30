// A lift on the south side of the crossing. The railway's operating day
// determines which passengers travel. All their personal arrangements are
// imagined, including the driver's generous interpretation of "in good time".
import {westWalk,westDoor,westKerb} from './replacements.mjs';
import {journeys,arrival} from './footfall.mjs';
import {residents} from './residents.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';
import {drawLocal} from './local-people.mjs';
import {seedFor} from './postbox.mjs';
import {calendarDay,dateName} from './dates.mjs';
import {clock} from './village.mjs';

const driver=31,stop=277,edge=-1080;
const verge=[-103,187,-.27917,.96024];
const wheel=[-109.5,187],rear=[-108,181];
const lookout=[wheel,[-109,174],[-109,147]];
const crossBridge=[rear,[-109,168],[-109,57],[-104,35],[-83,35,5]];
const clamp=t=>Math.max(0,Math.min(1,t));
const estate=()=>({kind:'estate',lift:true,lane:'S',length:23,colour:2,cruise:47,speed:0,haltAt:stop});
const door=(id)=>[-30+(id-28)*11,25,5];
const platform=(id)=>[-30+(id-28)*11,36,5];
const walkTime=id=>24+(id-28)*1.2;

// Select a single existing traveller per direction, never add passengers
// to the ORR estimate. Platform 2 uses its own entrance north of the tracks.
export function liftPlans(iso,services){
  const trips=journeys(iso,services),jobs=[];
  for(const drop of [true,false]){
    const trip=trips.find(t=>(drop?t.there:t.back).platform===1);
    if(!trip)continue;
    const train=drop?trip.there:trip.back;
    const n=seedFor(iso,drop?710:711)%5;
    const lead=drop?[88,109,122,132,141][n]:[129,114,98,86,63][n];
    const start=train.at-lead;
    // A Diary jump follows the usual convention of treating earlier
    // journeys as unimpeded. In continuous play only road motion parks it.
    const estimate=train.at-(drop?[29,32,34,38,43][n]:[66,59,48,36,15][n]);
    jobs.push({drop,train,id:trip.id,start,estimate,path:[...crossBridge,platform(trip.id)]});
  }
  return jobs.sort((a,b)=>a.start-b.start);
}

// Follow the tangent on the way off the carriageway and back into traffic.
export function liftPose(pose,car){
  const gap=car.s-stop,d=gap<0?22:32;
  if(Math.abs(gap)>=d)return pose;
  const t=1-Math.abs(gap)/d,f=t*t*(3-2*t),slope=-Math.sign(gap)*6*t*(1-t)/d;
  const [x,y,u,v]=pose,dx=16.20765,dy=1.66317;
  const a=u+dx*slope,b=v+dy*slope,len=Math.hypot(a,b);
  return [x+dx*f,y+dy*f,a/len,b/len];
}

export function makeLifts(village,lanes){
  let iso,revision,services,active,plan=[],job,car,missed,message;
  const now=()=>village.minute;
  const timetable=()=>village.rail?.plan?.booked??village.rail?.services;
  const duration=j=>j.coach?47:walkTime(j.id);
  function remove(){
    if(car&&lanes.S.includes(car))lanes.S.splice(lanes.S.indexOf(car),1);
  }
  function reset(){
    remove();
    iso=village.iso;revision=village.revision;
    services=timetable();active=village.rail?.active;
    job=car=missed=message=null;
    plan=active?liftPlans(iso,services):[];
    for(const j of plan){
      j.phase='pending';
      if(!j.drop&&village.rail.replacement?.(j.train)){
        j.coach=true;
        j.path=[rear,[-109,168],...westWalk];
      }
      if(now()<j.start)continue;
      const due=arrival(village.rail,j.train,now());
      if(now()>=due+(j.drop?5:duration(j)+10)){j.phase='done';continue;}
      if(now()>=j.estimate){
        job=j;car=estate();
        park(j.estimate);
      }else j.resume=true;
    }
  }
  function join(s){
    car.s=s;
    lanes.S.push(car);
    lanes.S.sort((a,b)=>b.s-a.s);
  }
  function start(j){
    let at=j.resume?Math.max(edge,stop-(j.estimate-now())*44):edge;
    // A jump must not insert a car between the gates, in the junction or
    // inside the one-way working on Langrick Road.
    const clear=x=>x>-54&&x<151?-54:x> -566&&x< -342?-566:x;
    at=clear(at);
    for(const c of lanes.S){
      const room=c.length/2+24;
      if(Math.abs(at-c.s)<room)at=clear(c.s-room);
    }
    if(at<edge-90)return;
    job=j;car=estate();car.speed=at< -600?47:0;
    job.phase='approach';
    join(at);
  }
  function park(time){
    remove();
    car.s=stop;car.speed=0;car.parked=true;
    job.phase='parked';job.parked=time;
    if(!job.drop)message=time<=job.train.at-30?'“We might as well set off now.”':'“I’m here.”';
  }
  function departure(){
    const first=job.parked+1;
    const ready=first+walkTime(job.id);
    const due=arrival(village.rail,job.train,now());
    const leave=due+job.train.depart-job.train.at;
    const board=Math.max(ready,due);
    if(board+.55>leave){
      // Find out on the walk, hesitate for a moment and retrace the
      // distance actually covered. No evening alighting after a missed trip.
      const turn=Math.min(ready,Math.max(first+3,leave));
      return {first,ready,turn,home:turn+3+turn-first};
    }
    return {first,ready,board,leave};
  }
  function pickup(){
    const due=arrival(village.rail,job.train,now());
    const reach=due+.85+duration(job);
    const meet=job.parked==null?Infinity:Math.max(reach,job.parked+1);
    return {due,reach,meet};
  }
  // The driver gets out, goes to the end of the bridge to look, then
  // returns and tries sitting in the car again. Never start a new round
  // when the passenger is already alongside.
  function checkAt(m,meet){
    const t=m-job.parked-2;
    if(t<0)return null;
    const age=t%25;
    if(age>=15||m-age>=meet)return null;
    return age;
  }
  function update(){
    if(!village)return;
    if(iso!==village.iso||revision!==village.revision||services!==timetable()||
       active!==village.rail?.active)reset();
    if(!active)return;
    const m=now();
    if(!job){
      const next=plan.find(j=>j.phase==='pending'&&m>=j.start);
      if(next)start(next);
      if(!job)return;
    }
    if(job.phase==='leaving'){
      if(!lanes.S.includes(car)){
        job.phase='done';job=car=null;
      }
      return;
    }
    if(job.phase==='approach'){
      if(car.s<stop-.001)return;
      park(m);
    }
    if(job.drop){
      const {turn,home,board,leave}=departure();
      if(turn!=null&&m>=turn){
        if(!missed)message='“It was that one.”';
        missed=job.id;
      }
      if(turn==null&&m>=board&&job.parked+1+walkTime(job.id)+.55>job.train.depart&&!job.lucky){
        job.lucky=true;message='“Good job it was late.”';
      }
      if(m<(turn!=null?home+1:leave+1.5))return;
    }else{
      const {meet}=pickup();
      const age=checkAt(m,meet);
      if(age!=null&&age>=4&&age<11){
        const frame=village.rail.animation(1)||village.rail.animation(2);
        if(frame&&frame.train.id!==job.train.id&&!job.wrong){
          job.wrong=m;message='“Oh. Sorry.”';
        }
      }
      if(m<meet+3||age!=null)return;
    }
    job.ready??=m;
    // The parked vehicle is outside the lane. If nobody offers a gap,
    // meter the next car only, letting those alongside finish passing.
    if(lanes.S.some(c=>c.s+c.length/2>stop-39&&c.s-c.length/2<stop+23))return;
    job.phase='leaving';
    car.parked=false;car.haltAt=Infinity;
    join(stop);
  }
  function limit(c,d){
    if(d==='S'&&c!==car&&job?.phase==='parked'&&job.ready!=null&&now()>=job.ready+2)
      return stop-46-c.length/2;
    return Infinity;
  }
  function populate(cars){
    if(job?.phase==='parked')cars.push({car,pose:verge,colour:car.colour});
  }
  function ride(id,pose){
    if(!job||!car||!pose)return null;
    if(id!==driver&&(id!==job.id||
      !(job.drop&&job.phase==='approach'||job.phase==='leaving'&&(!job.drop||missed===job.id))))return null;
    if(job.phase==='parked'){
      if(id===driver&&!job.drop&&checkAt(now(),pickup().meet)!=null)return null;
      return verge;
    }
    if(car.s< -745||car.s>745)return null;
    return pose('S',car);
  }
  function person(id,walk,here){
    if(!active)return null;
    const m=now();
    if(id===driver){
      if(!job||job.drop){
        // The photographer's late second outing is given up on lift days.
        if(m>=1176&&plan.some(j=>!j.drop))return here(null,'indoors');
        return null;
      }
      if(job.phase!=='parked')return here(null,'driving');
      const {meet}=pickup();
      const age=checkAt(m,meet);
      if(age==null)return here(null,'driving');
      if(age<4)return walk(lookout,age/4,'alighting');
      if(age>=11)return walk([...lookout].reverse(),(age-11)/4,'boarding');
      const wave=job.wrong!=null&&m-job.wrong<1.9||m>=meet-6;
      return here(lookout.at(-1),'waiting',wave?'wave':age<8?'stand':'photo',0,-1);
    }
    if(!job||job.id!==id)return missed===id?here(null,'indoors'):null;
    if(job.drop){
      if(job.phase==='approach')return here(null,'riding');
      if(job.phase==='leaving')return here(null,missed===id?'riding':'away');
      const {first,ready,turn,home,board,leave}=departure();
      if(m<first)return here(null,'riding');
      if(turn!=null&&m>=turn){
        if(m>=home)return here(null,'riding');
        const state=walk(job.path,(turn-first-Math.max(0,m-turn-3))/(ready-first),'boarding');
        state.pose[2]*=-1;state.pose[3]*=-1;
        if(m<turn+3)state.action='stand';
        return state;
      }
      if(m<ready)return walk(job.path,(m-first)/(ready-first),'alighting');
      if(m<board)return here(platform(id),'waiting','stand',0,-1);
      const duration=Math.min(.8,leave-board);
      if(m<board+duration)return walk([platform(id),door(id)],(m-board)/duration,'boarding');
      return here(null,'away');
    }
    const {due,reach,meet}=pickup();
    if(m<due+.12)return here(null,'away');
    if(m<due+.85)return walk(job.coach?[westDoor,westKerb]:[door(id),platform(id)],(m-due-.12)/.73,'alighting');
    const path=[...job.path].reverse();
    path[path.length-1]=[-103,172];
    if(m<reach)return walk(path,(m-due-.85)/duration(job),'alighting');
    if(m<meet)return here(path.at(-1),'waiting','stand',0,-1);
    if(m<meet+2)return walk([path.at(-1),rear],(m-meet)/2,'boarding');
    return here(null,'riding');
  }
  const api={update,limit,populate,ride,person,
    get car(){return car;},get job(){return job;},get message(){return message;}};
  if(village)village.lifts=api;
  return api;
}

export function liftMoment(iso,schedules,drop=false,reduced=false){
  for(let i=0;i<28;i++){
    const day=calendarDay(iso,i);
    const job=liftPlans(day,schedules.trains(day)).find(j=>j.drop===drop&&(drop||j.estimate<j.train.at-42));
    if(!job)continue;
    const minute=job.estimate+(drop?(reduced?1:-3):4);
    if(minute<0)continue;
    return {title:drop?'Cutting it fine':'A lift home',detail:job.train.headcode+' · '+(drop?'To the station':'Waiting by the bridge'),
      iso:day,minute,kind:'lift',at:[-102,118,6,1,172],drop,rider:job.id,when:dateName(day,'short')+' · '+clock(minute)};
  }
  return null;
}
export function previewLift(canvas,item,scene){
  scene.preview([-108,161,6],canvas);
  const ctx=canvas.getContext('2d');
  drawLocalVehicle(ctx,verge,1,0,{...estate(),parked:true},true);
  drawLocal(ctx,item.drop?[-109,151,0,-1]:[...lookout.at(-1),0,-1],1,1,
    residents[item.drop?item.rider:driver],item.drop?'walk':'wave',true);
}
