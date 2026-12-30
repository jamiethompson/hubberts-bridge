import {weekday,ordinal} from './parish.mjs';
import {outingDay} from './holidays.mjs';
import {postCottages,sill,passDoor} from './doors.mjs';
import {onPath,groundPoint} from './postbox.mjs';
import {drawLocal} from './local-people.mjs';
import {position} from './geometry.mjs';

// Wheatsheaf Bar & Grill, CAMRA Fenland survey. Normal weekly hours only.
// https://camra.org.uk/pubs/wheatsheaf-bar-grill-hubberts-bridge-167985
// Staffing, last orders, visitors, outdoor seating and special dates are simulated.
const weekdayHours=[[720,870],[1020,1380]],weekendHours=[[720,1380]];
// Fictional New Year's Eve lock-in. Represent one unbroken session on both
// calendar days, so a visitor's journey and last orders survive a time jump.
export const lockInClose=3*60+37;
const eveHours=[[weekdayHours[0],[1020,1440+lockInClose]],[[720,1440+lockInClose]]];
const weekend=day=>day===0||day===6;
export function pubSessions(iso){
  const day=weekday(iso);
  if(iso.endsWith('-12-31'))return eveHours[+weekend(day)];
  const hours=weekend(day)?weekendHours:weekdayHours;
  if(iso.endsWith('-01-01')){
    const [start]=eveHours[+weekend((day+6)%7)].at(-1);
    return [[start-1440,lockInClose],...hours];
  }
  return hours;
}
export const lockInMidnight=(start,end)=>start<0||end>1440?end-lockInClose:null;
export function pubStatus(iso,minute){
  const open=pubSessions(iso).some(([a,b])=>minute>=a&&minute<b);
  const food=open&&minute>=720&&(weekday(iso)===0?minute<870:minute<840||(minute>=1020&&minute<1260));
  return {open,food};
}

const regulars=[
  {id:171,coat:'#af6b4a',hair:2,skin:1,cut:'beard'},
  {id:172,coat:'#498c8c',hair:5,skin:0,cut:'bob'},
  {id:173,coat:'#5f63ac',hair:6,skin:2,cut:'ponytail'},
  {id:174,coat:'#724d55',hair:3,skin:3,cut:'short'}
];
const clamp=t=>Math.max(0,Math.min(t,1));
// The real doorway in ground.png is under the flowered canopy. Only the
// bottom four rows of the green door show between x 999 and 1006.
export const pubEntrance=[-246,225];
const [jamb,threshold]=pubEntrance;
export const pubInside=[jamb,threshold-5],pubApron=[jamb,threshold+12];
const lintel=x=>903-Math.floor((x-1003)/2);

export function pubOpenness([u,v]){
  if(Math.abs(u-jamb)>4)return 0;
  return clamp(Math.min((v-pubInside[1])/3,(pubApron[1]-v)/6));
}

export function pubDoor(ctx,light,openness){
  // The closed door is already in the scene. Leave it alone if a different
  // group is using the entrance in the same frame.
  const gap=Math.round(clamp(openness)*8);
  if(!gap)return;
  for(let x=999;x<999+gap;x++){
    const y=lintel(x);
    ctx.fillStyle=x===998+gap?'#583923':'#bd7542';
    ctx.fillRect(x,y,1,4);
    ctx.fillStyle=light<.6?'#ffdf8a':'#fac36c';
    ctx.fillRect(x,y+1,1,3);
    ctx.fillStyle='#ffb73e66';
    for(let k=0;k<gap;k++)ctx.fillRect(x+k,lintel(x+k)+4+k,1,1);
  }
  if(gap<8){
    const edge=999+gap;
    ctx.fillStyle='#28373a';ctx.fillRect(edge,lintel(edge),1,4);
    ctx.fillStyle='#d2aa54';ctx.fillRect(edge,lintel(edge)+1,1,1);
  }
}

export function pubPatron(ctx,pose,light,time,person,action,reduced,shopping=false,drink=false){
  const [u,v]=pose;
  let target=ctx;
  if(Math.abs(u-jamb)<8 && v>=pubInside[1] && v<pubApron[1]){
    // Occlude the head first under the awning. The jamb then hides each
    // boot as it crosses the sill. Keep both layers on the same pixel grid.
    const feet=position(u,v)[1];
    const step=Math.round(v-pubInside[1]);
    target={
      set fillStyle(c){ctx.fillStyle=c;},
      fillRect(x,y,w,h){
        for(let i=x;i<x+w;i++){
          if(v<threshold&&(i<999||i>1006))continue;
          if(v<233&&(i===995||i===996||i===1016||i===1017))continue;
          const start=Math.max(y,lintel(i),feet+1-step);
          if(start<y+h)ctx.fillRect(i,start,1,y+h-start);
        }
      }
    };
  }
  drawLocal(target,pose,light,time,person,action,reduced,shopping);
  if(drink){
    const [x,y]=position(u,v),side=pose[2]+pose[3]>=0?1:-1;
    const up=action==='wave';
    const dx=up?5+(reduced?0:Math.round(Math.sin((time+person.id*1.87)*9))):3;
    const hand=x+dx*side,height=y-(up?13:7);
    target.fillStyle='#c19366';target.fillRect(hand,height,1,2);
    target.fillStyle='#813e21';target.fillRect(hand-1,height-3,3,4);
    target.fillStyle='#ec9326';target.fillRect(hand-1,height-3,2,3);
    target.fillStyle='#fff2cf';target.fillRect(hand-1,height-3,3,1);
  }
}
function walk(a,b,t){
  return [a[0]+(b[0]-a[0])*clamp(t),a[1]+(b[1]-a[1])*clamp(t),b[0]-a[0],b[1]-a[1]];
}
function forecourt(ctx,where,light){
  const [x,y]=position(...where);
  return (a,b,c,w=1,h=1)=>{
    const alpha=ctx.globalAlpha;
    ctx.globalAlpha*=.58+.42*light;
    ctx.fillStyle=c;ctx.fillRect(x+a,y+b,w,h);ctx.globalAlpha=alpha;
  };
}
function board(d,food){
  d(-5,0,'#2421296b',12,2);
  d(-4,-10,'#8f552f',9,9);d(-4,-3,'#5a3722',2,4);d(3,-3,'#5a3722',2,4);
  d(-3,-9,'#243a34',7,7);d(-4,-10,'#e0ae70',9);
  d(-2,-8,'#efd299',5);d(-2,-6,'#edf1d9',3);d(2,-6,'#edf1d9');
  if(food){d(-2,-4,'#fff2df',5);d(-1,-3,'#fff2df',3);d(0,-5,'#fc9737');}
}
function pint(d,x,y){
  d(x,y,'#ffebc6',3,4);d(x,y+1,'#b75d21',2,3);
  d(x,y,'#fff8e6',3);
}
function table(d,occupied,meal){
  d(-7,0,'#211d2777',15,2);d(-5,-5,'#5e402e',2,6);d(4,-5,'#5e402e',2,6);
  d(-7,-6,'#764938',15,3);d(-6,-7,'#c3884e',13,2);d(-4,-8,'#dca569',9);
  if(!occupied)return;
  pint(d,-6,-10);pint(d,4,-10);
  if(meal){d(-2,-8,'#fff9df',5,2);d(-1,-9,'#ae602f',3,2);d(1,-9,'#a3aa42');}
}

// The simulated lunchtime crowd uses a second table between the parked cars.
// A bank holiday changes footfall, never the opening or kitchen hours.
export function holidayLunch(iso){
  return outingDay(iso)?753+ordinal(iso)%6:null;
}
const lunchGuests=[
  {id:175,coat:'#d94851',hair:3,skin:1,cut:'curls'},
  {id:176,coat:'#4189b3',hair:6,skin:2,style:'cap'},
  {id:177,coat:'#d29535',hair:0,skin:3,cut:'ponytail'}
];
const lunchSpots=[[-281,245],[-265,245],[-266,238]];
// Projected footpath from the cottage, around the hedge and between the cars.
const home=postCottages[0];
const toLunch=[sill(home,-9),sill(home,10),[997,1079],[1007,1066],[1010,1031],
  [1028,983],[1049,942],[1044,918],[1032,921],[1020,918],position(...pubApron)];
function lunchParty(patrons,iso,m,weather){
  const start=holidayLunch(iso);
  if(start===null)return null;
  const wet=weather.intensity>0||['rain','storm','snow'].includes(weather.kind);
  const inside=wet||weather.kind==='fog'||weather.wind>=23||(weather.temperature??15)<10;
  const seed=ordinal(iso);
  for(const [i,spot] of lunchSpots.entries()){
    const person=lunchGuests[(i+seed)%3];
    const coming=m-(start-33+2*i),going=824+2*i+25-m;
    const trip=Math.min(coming,going);
    if(trip<0)continue;
    if(trip<=25){
      // Hurry to the awning in the rain, then pause to shake off the water.
      const homeward=going<coming;
      const pace=wet&&!homeward?21.7:23;
      const [x,y,dx,dy]=onPath(toLunch,trip/pace);
      const pose=trip>=23?walk(pubApron,pubInside,(trip-23)/2):[...groundPoint([x,y]),dx/2-dy,dx/2+dy];
      if(homeward){pose[2]*=-1;pose[3]*=-1;}
      const shake=trip>=pace&&trip<23;
      patrons.push({person,pose,action:shake?'talk':'walk',trip:true,shake});
      continue;
    }
    // The last visitor out stays for a chat and goes back in first.
    const out=m-start-2*i,back=(i===2?783:814-2*i)-m,age=Math.min(out,back);
    if(inside||age<0)continue;
    let pose;
    if(age<2)pose=walk(pubInside,pubApron,age/2);
    else if(i!==0)pose=walk(pubApron,spot,(age-2)/4);
    else if(age<5)pose=walk(pubApron,[-271,238],(age-2)/3);
    else pose=walk([-271,238],spot,(age-5)/2);
    if(back<out){pose[2]*=-1;pose[3]*=-1;}
    const there=age>=(i===0?7:6);
    if(there){pose[2]=i?-1:1;pose[3]=0;}
    patrons.push({person,pose,action:there?(i===2?'talk':'sit'):'walk',drink:i===2});
  }
  return inside?null:m>=start+10&&m<804;
}
// Steady coloured lamps along the lower edge of the canopy in south.mjs.
// The board has gone in for the night, but the bulbs are still on.
function festoon(ctx,light){
  const shades=['#fd994f','#f6d583','#8ae6aa','#ffa281','#a1b6f5'];
  for(let i=0;i<15;i++){
    const [x,y]=position(-277+i*4,232,13-(i%5===2?2:i%5===1||i%5===3?1:0));
    const c=shades[i%shades.length];
    ctx.fillStyle='#302b31';ctx.fillRect(x,y-1,1,2);
    if(light<.7){
      ctx.fillStyle=c+'24';ctx.fillRect(x-2,y-1,5,5);
      ctx.fillStyle=c+'47';ctx.fillRect(x-1,y,3,3);
    }
    ctx.fillStyle=c;ctx.fillRect(x,y,1,2);
  }
}
// Somebody has to be a little late with the toast.
const watchers=[[-278,238],[-270,240],[-263,242],[-255,242]];
function midnightDrinks(patrons,minute){
  for(const [i,spot] of watchers.entries()){
    const out=minute+13-i*1.5,back=18-i*2-minute;
    const age=Math.min(out,back);
    if(age<0)continue;
    const pose=age<2?walk(pubInside,pubApron,age/2):walk(pubApron,spot,(age-2)/4);
    if(back<out){pose[2]*=-1;pose[3]*=-1;}
    const watching=age>=6,toast=minute-(i===2?3:i*.27);
    if(watching){pose[2]=i===3?-1:1;pose[3]=0;}
    const action=!watching?'walk':toast>=0&&toast<2.4?'wave':'stand';
    patrons.push({person:regulars[i],pose,action,drink:true});
  }
}
export function drawPub(ctx,village,light,t,reduced,weather={}){
  const {minute:m,iso}=village;
  if(m<720&&!iso.endsWith('-01-01')||m>=1380&&!iso.endsWith('-12-31'))return;
  const [x,y]=position(-269,238),{e,f}=ctx.getTransform();
  if(x+e< -90||y+f< -170||x+e>ctx.canvas.width+90||y+f>ctx.canvas.height+60)return;
  const session=pubSessions(iso).find(([a,b])=>m>=a&&m<b);
  if(!session)return;
  const [start,end]=session,midnight=lockInMidnight(start,end);
  const {food}=pubStatus(iso,m),last=end-m<=15;
  if(midnight===null||m<midnight-60)board(forecourt(ctx,[-263,229],light),food);
  if(midnight!==null&&m>=midnight-420)festoon(ctx,light);
  // The two regulars make a last trip to the door before closing.
  const seed=Math.abs(ordinal(iso)-(start<0?1:0));
  // Keep the regulars free to watch the fireworks. Their table visits
  // finish before they emerge to watch, then resume after the display.
  const before=midnight!==null&&m<midnight+19;
  const first=(midnight!==null&&!before?midnight+24:start+4)+seed%12;
  const visit=Math.floor((m-first)/72);
  const begin=last?end-15:first+72*visit;
  const outing=m-begin;
  // A change of kitchen shift should not move anybody out of a seat.
  const dining=pubStatus(iso,begin).food;
  const duration=last?15:Math.min(dining?58:35,(before?midnight-15:end-15)-begin);
  const outside=last||(begin>=first&&duration>=18&&outing<=duration);
  const seats=[[-284,238],[-298,240]],patrons=[];
  if(outside)for(let i=0;i<2;i++){
    const person=regulars[(i+seed+(last?1:visit)*2)%4];
    const out=outing-i*1.3,back=duration-outing-(1-i)*1.3;
    const elapsed=Math.min(out,back);
    if(elapsed<0)continue;
    const pose=elapsed<2?walk(pubInside,pubApron,elapsed/2):walk(pubApron,seats[i],(elapsed-2)/4);
    if(back<out){pose[2]*=-1;pose[3]*=-1;}
    const seated=elapsed>=6;
    if(seated){pose[2]=i?1:-1;pose[3]=0;}
    patrons.push({person,pose,action:seated?(last?'talk':'sit'):'walk'});
  }
  if(midnight!==null)midnightDrinks(patrons,m-midnight);
  const lunch=m>=720&&m<870?lunchParty(patrons,iso,m,weather):null;
  if(midnight===null&&patrons.length>2)patrons.sort((a,b)=>(a.pose[1]-a.pose[0])-(b.pose[1]-b.pose[0]));
  pubDoor(ctx,light,Math.max(0,...patrons.map(p=>pubOpenness(p.pose))));
  for(const {pose,person,action,drink,trip,shake} of patrons){
    const paint=()=>pubPatron(ctx,pose,light,t,person,action,reduced,false,drink);
    if(trip)passDoor(ctx,home,position(pose[0],pose[1]),light,paint);
    else paint();
    if(shake&&!reduced){
      const [a,b]=position(...pubApron);
      ctx.fillStyle='#a4c8dc';
      for(let i=0;i<4;i++){
        const n=(t*2+i*.25)%1;
        ctx.fillRect(a+(i%2?1:-1)*(3+Math.round(n*4)),b-9+Math.round(n*n*9),1,2);
      }
    }
  }
  // The meal changes to drinks only when the kitchen closes.
  table(forecourt(ctx,[-290,240],light),!last&&outside&&outing>=9&&outing<duration-7,dining&&food);
  if(lunch!==null)table(forecourt(ctx,[-273,245],light),lunch,food);
}
