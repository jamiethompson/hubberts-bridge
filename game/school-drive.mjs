import {postCottages,passDoor,sill} from './doors.mjs';
import {onPath,pixelsAt} from './postbox.mjs';
import {drawSchoolPerson} from './school-art.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';
import {driveway,shuttle} from './school-run.mjs';

const home=postCottages[1],inside=sill(home,-9),step=sill(home,9);
const seats=[[1003,1119],[996,1120],[996,1120]];
const waits=[[1005,1126],[994,1126],[985,1128]];
const clamp=t=>Math.min(1,Math.max(0,t));
const windowAt=(time,open,close)=>clamp(Math.min(time-open,close-time));
const path=i=>[inside,step,[982,1129],waits[i]];

// A short set of tyre tracks in the gravel. Keep the verge and cottage
// threshold visible when the family is out.
function hardstanding(ctx,light){
  const p=pixelsAt(ctx,light);
  for(let i=0;i<34;i++){
    const x=976+i,top=1122-Math.floor(i/2);
    const bottom=1128-Math.floor(i*.16);
    const shade=i<9?0x817c5e:0xb5a686;
    p(x,top,shade,1,bottom-top);
    for(let y=top;y<bottom;y++){
      const d=y+Math.round(.2*i)-1121;
      if(Math.abs(d)===3)p(x,y,i<9?0x756f51:0xa19372);
      if((x*31+y*23)%17===0)p(x,y,i<9?0x978765:0xcab995);
    }
  }
}

// Coordinates and times are relative to the driveway, so the trip home can
// run late behind a train without anybody walking out of an empty parking bay.
export function familyAt(school,minute){
  const {phase,plan,leg,parkedAt}=school;
  const car=shuttle(),people=[];
  if(!plan)return {car,people};
  const place=(i,point,action,kit=false,board=0)=>people.push({i,point,action,kit,board});
  const walk=(i,route,t,kit=false,action='walk')=>place(i,onPath(route,t),action,kit);
  const wait=(i,action,kit)=>place(i,[...waits[i],i===0?-1:1,0],action,kit);
  function toSeat(i,age,duration,kit,gettingOut=false){
    const progress=clamp(age/duration);
    const points=i===2?[waits[i],[992,1126],seats[i]]:[waits[i],seats[i]];
    const point=onPath(gettingOut?points.reverse():points,progress);
    const board=clamp(((gettingOut?1-progress:progress)-.7)/.3);
    point[1]-=board*2;
    place(i,point,'walk',kit,board);
  }
  if(phase==='home'){
    const t=minute-leg.start,delay=plan.forgot?10:0;
    if(t<0)return {car,people};
    const driver=leg.drop?15+delay:6;
    car.driverDoor=windowAt(t,driver-1,driver+3.9);
    if(t<5.9)walk(0,path(0),t/5.9);
    else if(t<driver)wait(0,t>8&&t<11?'check':t>12&&t<15?'wave':'wait');
    else if(t<driver+2.6)toSeat(0,t-driver,2.6);
    else car.driver=true;
    if(leg.drop){
      car.rightDoor=windowAt(t,6.3,15.3+delay);
      if(t>=1.9&&t<7.1)walk(1,path(1),(t-1.9)/5.2);
      else if(t>=7.1&&t<8.3)wait(1,'wait');
      else if(t>=8.3&&t<10.9)toSeat(1,t-8.3,2.6);
      else if(t>=10.9)car.passengers++;
      if(t>=3.6&&t<8.5)walk(2,path(2),(t-3.6)/4.9,plan.kit&&!plan.forgot);
      else if(t>=8.5){
        if(plan.forgot&&t<10)wait(2,'check');
        else if(plan.forgot&&t<13.5)walk(2,path(2).reverse(),(t-10)/3.5,false,'run');
        else if(plan.forgot&&t<15.5){/* Behind the door. */}
        else if(plan.forgot&&t<19)walk(2,path(2),(t-15.5)/3.5,true,'run');
        else if(t<11+delay)wait(2,'wait',plan.kit);
        else if(t<14.2+delay)toSeat(2,t-11-delay,3.2,plan.kit);
        else car.passengers++;
      }
    }
  }else if(phase==='parked'){
    const t=minute-parkedAt;
    car.driverDoor=windowAt(t,.35,4.6);
    car.driver=t<1.35;
    if(t>=1.35&&t<4)toSeat(0,t-1.35,2.65,false,true);
    const leave=leg.drop?4:13;
    if(t>=4&&t<leave)wait(0,t>10?'check':'wait');
    if(t>=leave&&t<leave+6)walk(0,path(0).reverse(),(t-leave)/6);
    if(!leg.drop){
      car.rightDoor=windowAt(t,1.8,10);
      for(const i of [2,1]){
        const age=t-(i===2?3:6),kit=i===2&&plan.kit;
        if(age<0)car.passengers++;
        else if(age<3)toSeat(i,age,3,kit,true);
        else if(age<4)wait(i,'wave',kit);
        else if(age<9)walk(i,path(i).reverse(),(age-4)/5,kit,i===2?'run':'walk');
      }
    }
  }
  return {car,people};
}

export function drawDrive(ctx,school,minute,light,t,reduced){
  const {e,f}=ctx.getTransform();
  if(1018+e<0||950+e>ctx.canvas.width||1140+f<0||1084+f>ctx.canvas.height)return;
  hardstanding(ctx,light);
  if(school.phase!=='home'&&school.phase!=='parked')return;
  const {car,people}=familyAt(school,minute);
  drawLocalVehicle(ctx,driveway,light,t,car,reduced);
  for(const {i,point,action,kit,board} of people.sort((a,b)=>a.point[1]-b.point[1])){
    passDoor(ctx,home,point,light,()=>{
      if(board>0){
        const [x,y]=seats[i];
        ctx.save();
        ctx.beginPath();
        ctx.rect(x-8,y-17+Math.floor(10*board),16,Math.ceil(19*(1-board)));
        ctx.clip();
      }
      drawSchoolPerson(ctx,point,i,light,t,reduced,action,kit);
      if(board>0)ctx.restore();
    });
  }
}
