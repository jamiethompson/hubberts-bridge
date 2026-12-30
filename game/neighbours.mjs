import {calendarDay} from './dates.mjs';
import {cottages,passDoor,sill} from './doors.mjs';
import {holidayAt,holidayRevision} from './holidays.mjs';
import {ordinal,weekday,binDay,carryingBins} from './parish.mjs';
import {onPath,pixelsAt,seedFor,walker,groundPoint} from './postbox.mjs';
import {dailyRounds} from './rounds.mjs';

// The same coats, doors and paths on each appearance. Visits are fictional.
export const neighbours=[
  {id:36,coat:'#6b9bb8',skin:0,hair:0,style:'normal'},
  {id:37,coat:'#af6175',skin:1,hair:3,style:'normal'}
];
export const occupants=[{id:38,coat:'#7e9059',skin:0,hair:0},{id:39,coat:'#8d5670',skin:1,hair:1},...neighbours];
const cleaner={id:103,coat:'#184668',skin:2,hair:4,style:'cap'};
const checkDate=new Map();
let generation=holidayRevision;
const clamp=x=>Math.max(0,Math.min(1,x));
function events(iso){
  if(generation!==holidayRevision){checkDate.clear();generation=holidayRevision;}
  if(checkDate.has(iso))return checkDate.get(iso);
  const day=weekday(iso),n=seedFor(iso,244),plan={};
  if(checkDate.size>=120)checkDate.clear();
  checkDate.set(iso,plan);
  // A four-week round on Tuesdays. Neither routine crosses the bin lorry.
  const wash=day===2&&Math.floor(ordinal(iso)/7)%4===0&&!holidayAt(iso);
  if(day===4||(!wash&&n%4!==0))return plan;
  const home=binDay(iso).homes[1];
  const jobs=dailyRounds(iso).filter(j=>!j.bubble&&!j.pub&&!j.box&&j.house>=2);
  // Keep a resident from answering a delivery while leaning on the fence.
  const span=wash?61:66+((n>>>9)%13);
  for(let i=0;i<30;i++){
    const minute=552+(n%320+i*31)%423;
    if([2,3].some(h=>carryingBins(home,h,minute,minute+span)))continue;
    if(jobs.some(j=>minute<j.start+j.duration+28&&minute+span>j.start-10))continue;
    if(wash)plan.clean={iso,minute,at:[...groundPoint([1126,914]),6,2],span};
    else plan.chat={iso,minute,at:[...groundPoint([1115,933]),6,2],span};
    break;
  }
  return plan;
}
function next(iso,key){
  for(let i=0;i<100;i++){
    const event=events(calendarDay(iso,i))[key];
    if(event)return event;
  }
  return null;
}
export const nextClean=iso=>next(iso,'clean');
export const nextChat=iso=>next(iso,'chat');

function fence(p,x0,y0,length){
  for(let i=0;i<=length;i++){
    const x=x0+i,y=y0-Math.floor(i/2);
    p(x,y-1,0x85725d,1,2);
    p(x,y-3,0x815942);
    p(x,y-6,0x624734,1,2);
    p(x,y-6,0xc89158);
    if(i%3===0||i===length){
      p(x,y-7,0x714632,2,8);
      p(x,y-7,0xb58353,1,7);
      p(x,y-7,0xe0b07a,2);
    }
  }
}
const pathOut=i=>[sill(cottages[i],-9),sill(cottages[i],9)];
const meeting=[
  [...pathOut(2),[1113,924],[1111,929]],
  [...pathOut(3),[1107,961],[1109,949],[1113,940],[1120,936]]
];
const job=[...pathOut(3),[1107,957],[1103,940],[1105,932],[1114,927],[1123,925]];
const reversed=([x,y,dx,dy])=>[x,y,-dx,-dy];
function visitor(ctx,i,event,m,light,time,reduced){
  if(!event)return;
  const t=m-event.minute-(i?3:0),remaining=event.span-t-(i?6:0);
  if(t<0||remaining<0)return;
  const walk=i?9:6;
  let pose,action;
  if(t<walk||remaining<walk){
    pose=onPath(meeting[i],Math.min(t,remaining)/walk);
    if(remaining<t)pose=reversed(pose);
    action='walk';
  }else{
    const beat=(t+(i?3:0))%13;
    pose=[...meeting[i].at(-1),i?-1:1,i?-1:1];
    action=(i?beat>7:beat<5)?'talk':'stand';
    if(remaining<walk+2)action='wave';
  }
  passDoor(ctx,cottages[i+2],pose,light,()=>walker(ctx,pose,light,time,neighbours[i],action,reduced));
}

// Short aluminium extension pole, steel channel, green grip and rectangular
// wash bucket. https://www.ungerglobal.com/uk/products/ergotec-complete-kit-6in1
function straight(p,x,y,u,v,c){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))));
  for(let i=0;i<=n;i++)p(x+(u-x)*i/n,y+(v-y)*i/n,c);
}
function bucket(p,x,y){
  p(x-3,y-3,0x0c463b,7,4);p(x-3,y-3,0x198553,5,3);
  p(x-4,y-4,0x38aa5e,9);p(x-2,y-4,0xa1dbe1,5);
  p(x-2,y-6,0x354452,5);p(x-3,y-5,0x354452);p(x+3,y-5,0x354452);
}
function work(ctx,p,event,m,light,time,reduced){
  if(!event)return;
  const t=m-event.minute;
  if(t<0||t>=event.span)return;
  const age=Math.min(t,event.span-t);
  const working=age>=13,relax=clamp((age-12)/2);
  const returning=event.span-t<t;
  const f=clamp(age/12);
  let pose=onPath(job,f);
  if(returning&&!working)pose=reversed(pose);
  const stage=clamp((t-13)/8.6),cycle=(t-13)/8.6;
  const pane=Math.min(3,Math.max(0,Math.floor(cycle)));
  const stroke=cycle-pane;
  const [a,b]=[[1131,902],[1136,905],[1136,912],[1131,910]][pane];
  if(working)pose=[1123,925,1,-1];
  const [x,y]=pose;
  const sign=age>10||pose[2]>=0?1:-1;
  passDoor(ctx,cottages[3],pose,light,()=>{
    walker(ctx,pose,light,time,cleaner,working?'talk':'walk',reduced);
    const down=clamp((age-10)/2);
    bucket(p,x+4-8*down,y-2+down*2);
    const h=x+3*sign,k=y-8;
    const travel=reduced?2:Math.min(5,Math.floor((stroke*3%1)*6));
    const reach=relax*clamp(stage*9);
    const u=Math.round(h+2*sign+(a-h-2*sign)*reach);
    const v=Math.round(k-8+(b+travel-k+8)*reach);
    straight(p,h+1,k,u+1,v,0x233743);straight(p,h,k,u,v,0xc1cfd4);
    p(h-1,k,0x1d8651,3,2);p(h,k+2,0x135f39);
    p(u-2,v,0x1e384c,5);p(u-2,v-1,0xa3b4bc,5);p(u,v+1,0x1b995a);
    if(working&&reach>.96){
      p(u-2,v-2,0xd3f8ff,3);
      if(!reduced&&travel<4)p(u+2,v+2,0x9cd4db);
    }
  });
}
export function drawNeighbours(ctx,village,light,seconds,reduced){
  const {e,f}=ctx.getTransform();
  if(e+1148<0||e+1088>ctx.canvas.width||f+984<0||f+803>ctx.canvas.height)return;
  const {iso,minute}=village;
  const {chat,clean}=events(iso),p=pixelsAt(ctx,light);
  visitor(ctx,0,chat,minute,light,seconds,reduced);
  // Keep thresholds, bin pads and the route round the cottages clear.
  fence(p,1128,825,11);
  fence(p,1127,856,8);
  fence(p,1106,938,17);
  visitor(ctx,1,chat,minute,light,seconds,reduced);
  work(ctx,p,clean,minute,light,seconds,reduced);
}
