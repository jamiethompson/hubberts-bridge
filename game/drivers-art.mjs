import {position} from './geometry.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';
import {drawLocal} from './local-people.mjs';
import {breakdownDay} from './drivers.mjs';

const gazer={id:88,coat:'#974b91',skin:2,hair:0,cut:'bob'};
const owner={id:89,coat:'#35618f',skin:1,hair:1,cut:'short'};
const crew={
  AA:{id:90,coat:'#ffda12',style:'cap',skin:1,hair:1},
  RAC:{id:91,coat:'#ff7319',style:'cap',skin:2,hair:0}
};
const clamp=t=>Math.max(0,Math.min(1,t));

// Add these to the same depth sort as all the passing traffic. Parked
// patrols are physically on the grass verge, never on top of a bus.
export function driverActors(actors,drivers){
  const {job,scene}=drivers;
  if(scene?.kind==='look'){
    const t=scene.car.driverAge;
    const k=scene.dir==='W'?-1:1;
    const d=Math.min(t,scene.duration-t);
    if(d>.27){
      const out=clamp(d/1.2),walk=clamp((d-1.2)/1.45),facing=t>scene.duration-2.65?-k:k;
      // Walk up the nearside, watch the queue, then retrace the same route.
      actors.push({pose:[-126+k*(scene.s+2+11*walk),-94-k*(12+9*out),facing,0],
        person:gazer,action:d<2.65?'walk':t<4.25?'wave':'stand'});
    }
  }
  if(!job)return;
  const {car,van,operator,age}=job;
  for(const c of [car,van])if(c.onVerge)
    actors.push({car:c,pose:c.driverPose,colour:c.colour});
  if(!car.onVerge)return;
  const [u,v]=car.driverPose;
  const delay=age==null?0:clamp((age-18)/3.7);
  if(delay<.98){
    const staying=clamp((job.ownerOut??5)/3.7)*(1-delay);
    if(staying>.05)actors.push({pose:[u+2-6*staying,v-3-6*staying,delay?1:-1,0],person:owner,
      action:staying>=1?(age==null?'talk':'stand'):'walk'});
  }
  if(age==null||age<.4||age>19)return;
  const span=clamp(Math.min((age-.45)/5.7,(19-age)/5.7));
  const p=van.driverPose;
  const x=p[0]+4+(u+12-p[0]-4)*span;
  const y=v-4-4*clamp(span*6)+7*clamp((span-.89)/.11);
  actors.push({pose:[x,y,age>13.3?-1:1,0],person:crew[operator],action:span===1?'talk':'walk'});
}

function lamp(ctx,x,y,colour,size=1){
  ctx.fillStyle=colour+'44';ctx.fillRect(x-2,y-2,5,5);
  ctx.fillStyle=colour;ctx.fillRect(x-1,y-1,size+1,size+1);
}
function lid(ctx,x,y,value,light){
  if(value<=0)return;
  // Bonnet tilted towards the windscreen, with a dark underside.
  const h=Math.round(4*value);
  for(let i=-4;i<=4;i++){
    const X=x+i,Y=y+Math.round(i*.5);
    ctx.fillStyle='#1b222d';ctx.fillRect(X+10,Y-10,1,2);
    ctx.fillStyle=light<.5?'#78839d':'#a8b5ba';
    ctx.fillRect(X+8,Y-10-h,1,h+2);
    ctx.fillStyle=light<.5?'#a8adba':'#e7e7dc';
    ctx.fillRect(X+8,Y-10-h,2,1);
  }
}

export function drawDriverCar(ctx,pose,light,time,car,reduced,paint){
  const role=car.driverScene;
  const [u,v,du,dv]=pose,[x,y]=position(u,v);
  const at=(a,b,z)=>position(u+du*a+dv*b,v+dv*a-du*b,z);
  if(role==='patrol'||role==='fault'){
    const van=role==='patrol';
    const responding=van&&(car.onVerge||car.driverPose&&car.driverPose[1]<-103.3);
    const stranded=!van&&(car.onVerge||car.driverPose&&car.driverPose[1]<-103.3);
    drawLocalVehicle(ctx,pose,light,time,{...car,kind:van?car.kind:'hatch',
      parked:car.onVerge,hazards:false},reduced);
    if(stranded&&(reduced||time%.8<.38)){
      for(const b of [-3.4,3.4])lamp(ctx,...at(-10,b,4),'#ffb51b');
    }
    if(car.onVerge&&!van)lid(ctx,x,y,car.bonnet??1,light);
    if(responding){
      for(const b of [-3,3]){
        const on=reduced||(time+(b>0?.31:0))%.62<.28;
        if(on)lamp(ctx,...at(3.4,b,12.4),'#ffbc24');
      }
    }
    return true;
  }
  if(!paint)return false;
  paint(ctx,pose,car.colour,light,car.speed<2&&!car.reversing,false);
  const t=car.driverAge;
  if(role==='flash'&&!reduced&&(t<.25||(t>.47&&t<.73))){
    for(const b of [-3,3])lamp(ctx,...at(10,b,4),'#fffac2');
    const [ax,ay]=at(14,0,0);
    ctx.fillStyle='#fffcc658';ctx.fillRect(ax-4,ay-2,9,5);
  }
  if(role==='turn'&&(reduced||time%.88<.45)){
    for(const k of [-1,1])lamp(ctx,...at(k*10,-3.7,4),'#ffb414');
  }
  if(car.reversing)lamp(ctx,...at(-10,3,4),'#faffff');
  if(role==='look'&&(t<1.12||t>6.65)){
    const amount=clamp(Math.min(t,7.8-t)*2.7);
    for(let i=0;i<5;i++){
      const [a,b]=at(4-i*(1-amount*.7),4+i*amount,6);
      ctx.fillStyle=light>.5?'#26384d':'#131e32';ctx.fillRect(a,b-2,1,6);
      ctx.fillStyle='#7290ab';ctx.fillRect(a,b-1,1,2);
    }
  }
  return true;
}

export function drawBreakdownThumbnail(ctx,iso){
  const job=breakdownDay(iso);if(!job)return;
  job.age=9;
  job.car={driverScene:'fault',colour:job.colour,kind:'car',length:20,speed:0,onVerge:true,driverPose:[217,-117,1,0]};
  job.van={driverScene:'patrol',colour:0,kind:job.operator,length:26,speed:0,onVerge:true,driverPose:[179,-117,1,0]};
  const actors=[];driverActors(actors,{job});
  actors.sort((a,b)=>a.pose[1]-a.pose[0]-b.pose[1]+b.pose[0]);
  for(const {car,pose,person,action} of actors){
    if(car)drawDriverCar(ctx,pose,1,0,car,true);
    else drawLocal(ctx,pose,1,0,person,action,true);
  }
}
