import {postCottages,cottagePaths,sill,passDoor} from './doors.mjs';
import {calendarDay} from './dates.mjs';
import {weekday,ordinal} from './parish.mjs';
import {holidayAt,holidayRevision} from './holidays.mjs';
import {drawLocal} from './local-people.mjs';

// Royal Mail 000PE20172, PE20 3QT, 52.972601, -0.1144598.
// https://www.royalmail.com/find-locations/postbox/hubberts-bridge-pe20-3qt/000PE20172
// Cross-check https://postboxnearme.co.uk/postbox/hubberts-bridge-pe20172
// On the west verge, south of Frampton Lane. The village is compressed.
// An unmarked red letter box. No reliable photograph of its particular casing.
export const boxURL='https://www.royalmail.com/find-locations/postbox/hubberts-bridge-pe20-3qt/000PE20172';
export const boxPoint=[1007,1082];
export function groundPoint([x,y]){
  return [(x-1024)/2-(y-672),(x-1024)/2+(y-672)];
}
export const boxView=[...groundPoint(boxPoint),6,2];
export function lastCollection(iso){
  // https://www.royalmail.com/service-update (festive notice for 2026/27).
  const dow=weekday(iso);
  if(!dow||holidayAt(iso)||['12-25','12-26','01-01'].includes(iso.slice(5)))return null;
  return dow===6?480:975;
}
export function seedFor(iso,salt=0){
  let n=Math.imul(ordinal(iso)+salt*997,0x7feb352d);
  n=Math.imul(n^(n>>>16),0x846ca68b);
  return (n^(n>>>16))>>>0;
}
const seller={id:59,coat:'#168e8c',skin:1,hair:1,cut:'bun'};
const neighbour={id:61,coat:'#88629f',skin:2,hair:4,cut:'bob'};
const other={id:62,coat:'#cc823b',skin:0,hair:0,style:'cap'};
const cache=new Map();
let calendarRevision=holidayRevision;
const capacity=7; // Fictional spaces for a stack of pre-paid, large-letter packets.
export function boxDay(iso){
  if(calendarRevision!==holidayRevision){
    calendarRevision=holidayRevision;
    cache.clear();
  }
  if(cache.has(iso))return cache.get(iso);
  const due=lastCollection(iso),events=[];
  let used=0;
  // Rebuild only as far back as the most recent collection. The state thus
  // survives a reload, a weekend, a bank holiday and rewinding the clock.
  let back=1;
  while(back<9&&lastCollection(calendarDay(iso,-back))==null)back++;
  for(let i=-back;i<=0;i++){
    const day=calendarDay(iso,i),n=seedFor(day,3),at=lastCollection(day);
    const trips=[{at:506+(n>>>8)%84,person:other,count:1},
      {at:809+(n>>>17)%103,person:neighbour,count:1}];
    if(n%5!==0)trips.push({at:605+(n>>>3)%145,person:seller,count:n%4===0?3:5+(n>>>11)%3});
    if(at!=null)trips.push({at,empty:true});
    for(const trip of trips.sort((a,b)=>a.at-b.at)){
      const before=used;
      if(trip.empty)used=0;
      else used=Math.min(capacity,used+trip.count);
      if(!i)events.push({...trip,before,after:used,sent:trip.empty?0:used-before});
    }
  }
  const result={due,events};
  if(cache.size>10)cache.clear();
  cache.set(iso,result);
  return result;
}
export function boxState(iso,minute){
  const {events}=boxDay(iso);
  let used=events[0].before;
  for(const e of events){
    if(minute<e.at)break;
    used=e.empty?0:e.before+Math.min(e.sent,1+Math.floor((minute-e.at)/1.18));
  }
  return {used,full:used===capacity};
}
const clamp=t=>Math.min(1,Math.max(0,t));
export function pixelsAt(ctx,light) {
  const tint=1-light;
  return (x,y,colour,w=1,h=1)=>{
    const n=typeof colour==='string'?parseInt(colour.slice(1),16):colour;
    ctx.fillStyle='rgb('+[16,8,0].map((shift,i)=>Math.round(((n>>shift)&255)*(1-[.52,.45,.28][i]*tint)+[1,3,12][i]*tint)).join(',')+')';
    ctx.fillRect(Math.round(x),Math.round(y),w,h);
  };
}
export function drawBox(ctx,light,full=false,open=false){
  const [x,y]=boxPoint,p=pixelsAt(ctx,light);
  ctx.fillStyle='#1f273f52';ctx.fillRect(x-5,y-1,11,3);
  p(x-3,y-4,0x23232c,7,5);p(x-2,y-5,0x555459,2,5);
  p(x-3,y-14,0x651526,7,11);p(x-3,y-13,0xbf1425,6,10);
  p(x-2,y-13,0xf22a29,3,10);p(x-4,y-15,0x851c26,9,2);
  p(x-3,y-16,0xff4830,7,2);p(x-2,y-16,0xff8267,4);
  p(x-2,y-12,0x3d1920,5,2);p(x-2,y-12,0x140e17,5);
  p(x-2,y-9,0xf0e9d8,4,3);p(x-1,y-8,0x9c8880,2);p(x-1,y-5,0xefba74,2);
  if(open){p(x-2,y-10,0x381b22,5,7);p(x-5,y-10,0x991623,3,8);p(x-5,y-11,0xe33835,2,7);}
  else if(full){p(x-2,y-11,0xffebca,4);p(x+1,y-11,0x73dacc,2);}
}
// Walk in the projected plane along real paths on the pixel scenery.
export function onPath(points,f){
  let lengths=[],total=0;
  for(let i=1;i<points.length;i++){
    const len=Math.hypot(points[i][0]-points[i-1][0],(points[i][1]-points[i-1][1])*1.5);
    lengths.push(len);total+=len;
  }
  let left=clamp(f)*total;
  for(let i=0;i<lengths.length;i++){
    const [x,y]=points[i],[u,v]=points[i+1],len=lengths[i];
    if(left<=len||i===lengths.length-1){
      const t=clamp(left/(len||1));
      return [x+t*(u-x),y+t*(v-y),u-x,v-y];
    }
    left-=len;
  }
}
export function walker(ctx,pose,light,time,person,action,reduced){
  const [x,y,dx,dy]=pose;
  drawLocal(ctx,[...groundPoint(pose),dx/2-dy,dx/2+dy],light,time,person,action,reduced);
}
export function drawLetters(ctx,village,light,t,reduced){
  const [x,y]=boxPoint,{e,f}=ctx.getTransform();
  if(x+e< -70||x+e>ctx.canvas.width+100||y+f< -98||y+f>ctx.canvas.height+95)return;
  const {minute,iso}=village,{due,events}=boxDay(iso);
  drawBox(ctx,light,boxState(iso,minute).full,due!=null&&minute>=due-.6&&minute<due+2.4);
  const p=pixelsAt(ctx,light);
  for(const event of events){
    if(event.empty)continue;
    const person=event.person,bulk=person===seller;
    const index=person===other?0:bulk?1:2;
    const door=postCottages[index];
    const end=person===other?[999,1084]:bulk?[1000,1086]:[1001,1087];
    const way=[sill(door,-9),sill(door,8),...cottagePaths[index],end];
    const dwell=(event.count-event.sent?4:1.5)+event.sent*1.18;
    const span=person===other?8:bulk?13:18;
    const dt=minute-event.at;
    if(dt< -span||dt>dwell+span)continue;
    const onWay=dt<0,home=dt>dwell;
    const pose=onWay?onPath(way,1+dt/span):home?onPath(way.reverse(),(dt-dwell)/span):[...way.at(-1),1,-.1];
    const sent=dt<0?0:Math.min(event.sent,1+Math.floor(dt/1.18));
    const stuck=!onWay&&!home&&sent<event.count&&sent===event.sent;
    passDoor(ctx,door,pose,light,()=>{
      walker(ctx,pose,light,t,person,onWay||home?'walk':stuck?'wave':'talk',reduced);
      // Slim labelled poly mailers. On the way home unsuccessful callers
      // visibly still have the packet, even after trying the slot twice.
      let [cx,cy]=pose;
      const wobble=!reduced&&stuck?Math.max(0,Math.sin(dt*4))*2:0;
      for(let j=0;j<event.count-sent;j++){
        const col=bulk?[0x5bc9b8,0xf9eee2,0xe47b91,0x8ab0df][j%4]:0xfaf1d2;
        const a=cx+(home?-6:1)+wobble,b=cy-6-j*1.65-(stuck?3:0);
        p(a,b,0x433644,6,2);p(a,b,col,5);p(a+2,b,0xfff9e6,2);
      }
      if(!onWay&&!home&&sent>0&&dt<sent*1.18){
        const k=clamp((dt-(sent-1)*1.18)*1.8);
        if(k<1)p(cx+2+k*4,cy-8-7*k,0xf9f7de,Math.round(4-3*k),2);
      }
    });
  }
}
