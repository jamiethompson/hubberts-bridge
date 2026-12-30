import {holes,between,vector,clamp,onBank} from './golf-layout.mjs';
import {flightAt} from './golf-round.mjs';

// Offset across the isometric ground by x and y pixels.
function beside(p,x,y){return [p[0]+x*.5-y,p[1]+x*.5+y];}
const follow=(path,f)=>vector(path.at(f-.035),path.at(f+.035));

function findStep(steps,m){
  let low=0,high=steps.length;
  while(low<high){
    const i=(low+high)>>>1;
    if(steps[i].end<=m)low=i+1;else high=i;
  }
  return steps[low];
}
export function groupFrame(group,m){
  if(m<group.start||m>=group.finish)return;
  const s=findStep(group.steps,m);
  const {kind,shot,path,at}=s,h=holes[at];
  const age=m-s.start,f=clamp(age/(s.end-s.start));
  const advance=kind==='move';
  const run=s.ride?clamp((age-.29)/(s.end-s.start-.58)):f;
  const centre=advance?path.at(run):s.anchor;
  const pose=(p,v)=>[...onBank(p,centre),...v];
  const heading=advance?follow(path,run):vector(centre,s.aim??h.pin);
  const actors=[],walk=(m*2.3)%1;
  const {members,buggy}=group;
  const swing=kind==='shot',leaving=kind==='back';
  const search=kind==='search';
  const aimed=shot?.from.p??s.target??s.aim??h.pin;
  const party=members.length;
  function person(i,p,action,phase=0,dir=vector(p,aimed)){
    actors.push({kind:'golfer',pose:pose(p,dir),player:members[i],action,phase});
  }
  // Clear the fairway before anyone else tees off. The group waits
  // together short of the tee box while another group finishes the hole.
  const board=s.ride&&run>0&&run<1;
  const first=advance&&s===group.steps[0],last=advance&&s===group.steps.at(-1);
  const gather=first?clamp(age*3):last?clamp((s.end-m)*3):1;
  // Park the buggy behind the players. On drives, load the passengers,
  // pull out, then walk away from the vehicle again after it stops.
  const embarking=s.ride?clamp(Math.min(age,s.end-m)/.29):0;
  const out=board?clamp(Math.min(run,1-run)*path.length/32):0;
  const cart=beside(centre,-5*(1-out),14*(1-out));
  if(buggy)actors.push({kind:'buggy',pose:pose(cart,heading),
    passengers:board?members:[],phase:board?walk:0});
  for(let i=0;i<party;i++){
    const p=members[i],side=i%2?1:-1;
    const row=i<2?0:1;
    const station=beside(centre,side*(15+row*13)*gather,(row?3:-5)*gather);
    if(!advance&&!buggy&&p.trolley)
      actors.push({kind:'trolley',pose:pose(beside(station,side*5,6),heading),passengers:[p],phase:0});
    if(board)continue;
    if(advance){
      // File through the car-park aisle, then fan out onto the course.
      const narrow=first||last;
      const offset=narrow?(i-1.5)*1.45:side*(5+row*7);
      const stagger=Math.min(path.length*.42,i*(narrow?11:6));
      const lead=path.at(clamp(run-stagger/path.length),offset);
      const ease=clamp(Math.min(age,s.end-m)*4);
      const pos=s.ride?between(station,beside(cart,side*4,0),embarking):
        between(station,lead,ease);
      person(i,pos,'walk',(walk+i*.28)%1,heading);
      if(!buggy&&p.trolley&&gather>.3){
        const offset=between([side*5,6],[heading[0]+heading[1]<0?-7:7,2],ease);
        actors.push({kind:'trolley',pose:pose(beside(pos,...offset),heading),passengers:[p],phase:walk});
      }
    }else if((swing||leaving)&&shot.i===i){
      const dir=vector(shot.from.p,shot.to.p);
      const feet=beside(shot.from.p,dir[0]+dir[1]>=0?-4:4,0);
      const phase=(m-s.contact)/s.swing+.55;
      if(leaving||age<s.approach){
        const a=leaving?feet:station,b=leaving?station:feet;
        person(i,between(a,b,leaving?f:age/s.approach),'walk',walk,vector(a,b));
      }else if(phase<=1)person(i,shot.from.p,shot.putt?'putt':'swing',clamp(phase),dir);
      else person(i,feet,'watch',0,dir);
    }else if(search&&s.i===i){
      const reach=clamp(Math.min(age,s.end-m)/.85);
      const moving=reach<1;
      const look=beside(s.target,Math.sin(age*2.35)*5,1);
      person(i,between(station,look,reach),moving?'walk':'search',walk,
        moving?vector(station,look):[Math.sin(age*2),1]);
    }else{
      const looking=swing&&m>=s.contact;
      person(i,station,looking?'watch':kind==='wait'?'wait':'stand',0,looking?vector(station,shot.to.p):vector(station,aimed));
    }
  }
  for(const [i,p] of (s.balls??[]).entries()){
    if(p&&(!swing||i!==shot.i))actors.push({kind:'ball',pose:p,z:0});
  }
  if(swing)actors.push({kind:'ball',...flightAt(shot,(m-s.contact)/shot.flight)});
  return {actors,centre,step:s};
}
