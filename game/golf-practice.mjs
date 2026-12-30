// Published range hours, twenty covered bays, no golf bags in the bays.
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/things-to-do/golf/
// Visitors, shots, weather cut-offs and the maintenance rota are fictional.
import {shotWind} from './wind.mjs';
import {position} from './geometry.mjs';
import {rangeOpen,rangePoint} from './park.mjs';

const coats=['#844955','#eec369','#307698','#538868','#b73842','#62609c','#ece8d0','#474761'];
const regulars=Array.from({length:36},(_,i)=>({
  id:150+i,coat:coats[(i*3+Math.floor(i/8))%8],hair:(5*i)%7,skin:[0,1,3,2,0,1,4][i%7]
}));
const keeper={id:190,coat:'#376d51',skin:2,hair:3};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const forward=[-.18,-1];
const depth=31.5;
const targets=[[29,58],[86,91],[45,143],[80,205]];

// Only the playing edge is visible beyond the back of the shed. Visitors
// appear from behind its roof as they approach the mat, then step back in.
export function clipRange(ctx){
  const [x,y]=position(...rangePoint(0,18),15);
  const [a,b]=position(...rangePoint(120,18),15);
  const slope=(b-y)/(a-x);
  ctx.beginPath();
  ctx.moveTo(x-370,y-330);
  ctx.lineTo(a+30,y-330);
  ctx.lineTo(a+30,b+30*slope-1);
  ctx.lineTo(x-370,y-370*slope-1);
  ctx.closePath();
  ctx.clip();
}

function stream(day){
  let state=day*997+1117;
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}

// Separate adjacent swings in projection by leaving two bays in between.
// A visitor retains their appearance and preferred practice rhythm.
// The bay slot, ball flight and roll can be reconstructed at any minute.
let cached;
function rota(iso){
  if(cached?.iso===iso)return cached;
  const day=Math.floor(Date.parse(iso)/86400000);
  const random=stream(day);
  const weekend=(day+3)%7>=5;
  const open=rangeOpen({iso,minute:420})?420:480;
  const slots=[];
  for(let i=0;i<6;i++){
    const a=24+i*18;
    const lane=[];
    for(let hour=7;hour<21;hour++){
      const at=hour*60+(i*23)%60;
      const start=Math.max(open,at+random()*6);
      const end=Math.min(1260,at+47+random()*13);
      if(end-start<13)continue;
      const index=i*6+((hour+day%6+Math.floor(random()*2))%6);
      const player=regulars[index];
      const demand=(hour>=16 ? .67 : hour<9 ? .33 : .47)+(weekend ? .15 : 0);
      const threshold=random()-demand;
      const strikes=[];
      let target=index%4;
      for(let t=start+3+random()*1.5;t<end-4;t+=4.1+index%4*.45+random()*1.35){
        if(random()<.36)target=Math.floor(random()*4);
        const [centre,d]=targets[target];
        // A short chip cannot travel diagonally across the other bays.
        const b=clamp(d+(random()-.5)*(d*.28),48,223);
        const aim=a+clamp(centre-a,-(b-depth)*.24,(b-depth)*.24);
        const side=clamp(aim+(random()-.5)*b*.12,12,112);
        strikes.push({t,side,b,flight:.7+.005*b,drift:random()-.5});
      }
      lane.push({start,end,player,a,threshold,strikes});
    }
    slots.push(lane);
  }
  cached={iso,slots,day};
  return cached;
}

function visit(actors,session,minute,weather){
  const {wind=0}=weather;
  const {a,player,start,end,strikes}=session;
  const entry=minute-start,exit=end-minute;
  const step=Math.min(entry,exit);
  const tee=rangePoint(a,depth);
  const feet=[tee[0]+2,tee[1]+2];
  const golfer=(p,action,phase=0,heading=forward)=>{
    actors.push({kind:'golfer',pose:[...p,...heading],action,phase,player,range:true});
  };
  if(step<1.5){
    const [u,v]=rangePoint(a,11+(depth-11)*step/1.5);
    golfer([u+2,v+2],'walk',(step*2.4)%1,entry<exit?forward:[.18,1]);
    return;
  }
  const shot=strikes.find(s=>minute-s.t>=-1.3&&minute-s.t<s.flight+1.35);
  if(!shot){
    golfer(feet,'wait');
    return;
  }
  const {t,flight,b,side,drift}=shot;
  const age=minute-t;
  if(age>=-.55&&age<.45)golfer(tee,'swing',age+.55);
  else golfer(feet,age<0?'stand':'watch');
  // The club contacts the ball at phase 0.55. The last 8% of the shot
  // carries through a low bounce and decelerating roll. Wind acts in flight.
  const air=clamp(age/flight,0,1);
  const roll=clamp((age-flight)/.75,0,1);
  const along=air*.92+.08*roll*(2-roll);
  const {tail,cross}=shotWind(weather,...forward,t);
  // A chip only spends a fraction of a drive in the air. Keep its
  // downrange speed positive and all shots inside the practice nets.
  const exposure=air*air*Math.min(1,(b-depth)/60);
  const lateral=clamp(a+(side-a)*along+clamp(wind*.24*drift+cross*.22,-12,12)*exposure,1,119);
  const point=rangePoint(lateral,depth+(b-depth)*along+clamp(tail*.32,-14,12)*exposure);
  const bounce=clamp(roll*2.5,0,1);
  const z=4*air*(1-air)*(6+b*.106)+4*bounce*(1-bounce)*2;
  actors.push({kind:'ball',pose:[...point,...forward],z,player,range:true});
}

// One machine works a rotating strip between the tree belts, well away
// from the putting surfaces, ponds and bunkers. Four passes are connected
// by semicircles so both wheels follow the turn at the ends of each run.
function mow(holes,day,minute,dawn,dusk,firstTee){
  const end=Math.min(firstTee-5,dusk,505);
  const start=Math.max(dawn+3,end-66);
  if(minute<start||minute>=end||end-start<28)return;
  const plot=day%3,section=holes[[0,6,8][plot]];
  const hole=section?.points??section;
  if(!hole||hole.length<3)return;
  const [u,v]=hole[1],[x,y]=hole[2];
  const length=Math.hypot(x-u,y-v),du=(x-u)/length,dv=(y-v)/length;
  const radius=4,turn=radius*Math.PI,run=length*.71;
  // Join from the tree belt and return to it after the fourth pass.
  // Tangents on the approach and exit agree with the ends of the cut.
  const [a,b]=[[-418,-785],[-704,-1135],[-918,-696]][plot];
  const approach=Math.hypot(a-u,b-v)+length*.145;
  const total=4*run+3*turn;
  const travel=(minute-start)/(end-start)*(total+2*approach)-approach;
  const machine=pose=>({kind:'mower',pose,phase:((travel+approach)/5)%1,
    player:keeper,passengers:[keeper],range:false});
  if(travel<0||travel>total){
    const direction=travel<0?1:-1;
    const f=1+(travel<0?travel:total-travel)/approach;
    const g=1-f;
    const p=u+3*radius*direction*dv,q=v-3*radius*direction*du;
    const dx=g*(p-a)+f*du*length*.145,dy=g*(q-b)+f*dv*length*.145;
    const scale=direction/(Math.hypot(dx,dy)||1);
    return machine([a*g*g+p*(1-g*g)+f*f*du*length*.145,
      b*g*g+q*(1-g*g)+f*f*dv*length*.145,dx*scale,dy*scale]);
  }
  const pass=Math.min(3,Math.floor(travel/(run+turn)));
  const here=travel-pass*(run+turn),sign=pass%2?-1:1;
  const angle=Math.max(0,here-run)/radius;
  const forward=length*.145+(pass%2?run-Math.min(run,here):Math.min(run,here))
    +sign*radius*Math.sin(angle);
  const aside=(pass*2-3)*radius+radius*(1-Math.cos(angle));
  const dx=sign*Math.cos(angle),dy=Math.sin(angle);
  const pose=[u+du*forward-dv*aside,v+dv*forward+du*aside,du*dx-dv*dy,dv*dx+du*dy];
  return machine(pose);
}

export function practiceFrame(iso,minute,conditions,holes,firstTee=1440){
  const {rain=0,wind=0,dawn=360,dusk=1200}=conditions;
  const actors=[];
  const practice=rangeOpen({iso,minute})&&wind<40;
  if(!practice&&minute>=Math.min(505,firstTee-5))return actors;
  const {day,slots}=rota(iso);
  if(rain<.45&&wind<25){
    const machine=mow(holes,day,minute,dawn,dusk,firstTee);
    if(machine)actors.push(machine);
  }
  if(practice){
    const weather=.25*rain+Math.max(0,wind-14)*.009;
    for(const lane of slots){
      const session=lane.find(s=>minute>=s.start&&minute<s.end);
      if(session&&session.threshold+weather<0)visit(actors,session,minute,conditions);
    }
  }
  return actors;
}
