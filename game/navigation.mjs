import {position, width, height} from './geometry.mjs';
import {pubSessions,pubDoor,pubPatron,pubOpenness,pubInside,pubApron} from './pub.mjs';
import {drawLocal} from './local-people.mjs';

// The Environment Agency limits stays at Hubbert's Bridge to 48 hours.
// Boat visits and trips to the pub are fictional, tied to the village calendar.
// Leave enough time between slots even if the previous visit was overnight.
const day = 1440, berth = -254, shore = 128;
const clamp = n => Math.max(0,Math.min(n,1));
const isoDay = n => new Date(n*86400000).toISOString().slice(0,10);
function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}
let calendar;
function visits(iso) {
  if (calendar?.iso === iso) return calendar;
  const today = Date.parse(iso)/86400000;
  const slots = [];
  for (let k=Math.floor(today/3)-1;k<=Math.floor(today/3)+4;k++) {
    const seed=hash(k+94);
    const date=k*3+(seed%2);
    const month=new Date(date*86400000).getUTCMonth();
    const winter=month<2 || month>9;
    // Fewer visitors when the days are short. Every second slot remains open.
    if(winter && k%2 && seed%5) continue;
    const arrive=(date-today)*day+600+5*((seed>>>2)%37);
    const overnight=!!(seed&256);
    const depart=(date-today+(overnight?1:0))*day+
      (overnight?605:916)+5*((seed>>>9)%(winter?16:32));
    const dir=seed&4096?1:-1;
    const trip=pubTrip(isoDay(date),arrive-(date-today)*day,depart-(date-today)*day,dir);
    slots.push({seed,arrive,depart,date,dir,trip:trip&&{begin:trip.begin+(date-today)*day,end:trip.end+(date-today)*day}});
  }
  calendar={iso,today,slots};
  return calendar;
}
const underway = (v,m) => m < v.arrive || m >= v.depart;

export function boatDay(iso,minute=0) {
  const {slots,today}=visits(iso);
  const v=slots.find(v=>minute<v.depart+11);
  const present=minute>=v.arrive-18;
  const state=!present?'Pontoon clear':minute<v.arrive?'Narrowboat arriving':
    minute>=v.depart?'Narrowboat leaving':'Narrowboat moored';
  // Show the final approach and the short walk down the landing stage.
  // If moored already, show the boat as it is now.
  const start=present && minute>=v.arrive-17 ?
    Math.floor(minute) : v.arrive-17;
  return {state,iso:isoDay(today+Math.floor(start/day)),minute:start%day,at:[-237,136,6,2]};
}

// The anglers pick a seat just above the water. Both fish from the north side.
export function anglerSeat([u,v],level=0) {
  const water=Number.isFinite(level)?level:0;
  return [u,v-Math.round((clamp((water+1)/2)*2-1)*6)];
}

// A small integer rasteriser keeps the sprites on the same 2:1 grid as the
// scenery. In particular the narrowboat roof has no antialiased edges.
let palette,lighting;
function pens(ctx,light) {
  const key=Math.round(light*20);
  if(key!==lighting){palette=new Map();lighting=key;}
  function shade(hex) {
    if(key===20 || hex.length!==7)return hex;
    if(!palette.has(hex)) {
      const rgb=parseInt(hex.slice(1),16), n=1-key/20;
      const c=[16,8,0].map((s,i)=>Math.round(((rgb>>s)&255)*(1-n*[.68,.56,.25][i])+n*[2,6,16][i]));
      palette.set(hex,'rgb('+c.join(',')+')');
    }
    return palette.get(hex);
  }
  function dot(p,col,w=1,h=1) {
    ctx.fillStyle=shade(col);
    ctx.fillRect(...position(...p),w,h);
  }
  function line(a,b,col,w=1,h=1) {
    const [x,y]=position(...a),[xx,yy]=position(...b);
    const steps=Math.max(Math.abs(xx-x),Math.abs(yy-y),1);
    ctx.fillStyle=shade(col);
    for(let i=0;i<=steps;i++)ctx.fillRect(x+Math.round((xx-x)*i/steps),y+Math.round((yy-y)*i/steps),w,h);
  }
  function face(col,...pts) {
    const points=pts.map(p=>position(...p));
    const ys=points.map(p=>p[1]);
    const last=Math.max(...ys);
    ctx.fillStyle=shade(col);
    for(let y=Math.min(...ys);y<=last;y++) {
      let lo=Infinity,hi=-Infinity;
      for(let j=0;j<points.length;j++){
        const [x1,y1]=points[j],[x2,y2]=points[(j+1)%points.length];
        if(y<Math.min(y1,y2)||y>Math.max(y1,y2))continue;
        const x=y1===y2?x1:x1+(x2-x1)*(y-y1)/(y2-y1);
        lo=Math.min(lo,x);hi=Math.max(hi,x);
      }
      if(lo<=hi)ctx.fillRect(Math.round(lo),y,Math.round(hi)-Math.round(lo)+1,1);
    }
  }
  function box(u,v,w,d,z,h,top,wall,end) {
    const a=u+w,b=v+d,t=z+h;
    face(wall,[u,b,z],[a,b,z],[a,b,t],[u,b,t]);
    face(end,[u,v,z],[u,b,z],[u,b,t],[u,v,t]);
    face(top,[u,v,t],[a,v,t],[a,b,t],[u,b,t]);
  }
  return {dot,line,box,face,shade};
}

function banks(ctx,pen,level) {
  const {dot,shade}=pen;
  const {e,f}=ctx.getTransform();
  for(const d of [1,-1]) {
    const bank=d===1?77:148;
    const change=-Math.round(level*(d===1?7:5));
    // Draw the dark wet margin and the exposed clay in narrow, stepped runs.
    const left=Math.floor((-e-width/2-bank-14)/2)*2;
    const right=left+ctx.canvas.width+30;
    // Every two horizontal pixels move the bank one row upwards. Clip
    // the run before hashing and shading, including the waterline jitter.
    const [,startY]=position(left,bank);
    const row=startY+f+d*change;
    const first=left+2*Math.max(0,Math.ceil(row-ctx.canvas.height-16));
    const last=Math.min(right,left+2*(Math.floor(row+16)+1));
    if(first>=last)continue;
    const low=change>0;
    const mud=shade('#755e45'),sand=shade('#897450'),wet=shade('#4c4d3b');
    const deep=shade('#2a6875'),green=shade('#2a5959'),shoreline=shade('#3d7266');
    for(let u=first;u<last;u+=2) {
      if(u>-175 && u<-91)continue;
      const bits=hash(u+d*17);
      const edge=change+(bits%4===0?1:0);
      const [x,original]=position(u,bank);
      const y=original+d*edge;
      if(y+f<-15 || y+f>ctx.canvas.height+15)continue;
      if(change!==0) {
        const span=Math.abs(edge)+2;
        const top=Math.min(y,original)-1;
        ctx.fillStyle=low?mud:deep;
        ctx.fillRect(x,top,2,span);
        ctx.fillStyle=low?sand:green;
        ctx.fillRect(x,original+(edge>0?d:-d)*(bits%2),2,2);
        ctx.fillStyle=low?wet:shoreline;
        ctx.fillRect(x,y,2,1);
        if(bits%5===0){
          ctx.fillStyle=low?sand:shoreline;
          ctx.fillRect(x,y-d*Math.trunc(edge*.54),3,1);
        }
        if(bits%11===0){
          ctx.fillStyle=low?green:deep;
          ctx.fillRect(x,y+d,3,1);
        }
      }
      if((bits&7)>1 || (d<0 && u>-308 && u<-175))continue;
      // The rushes protrude further above the water as the level falls.
      const stem=3+(bits>>>5)%5+Math.floor(change*.4);
      const a=bank+d*(edge-1);
      dot([u-d*edge,a,stem],bits&2?'#95a83d':'#677832',1,stem+1);
      dot([u-d*edge+1,a,stem-2],'#a9b859',1,Math.max(1,stem-1));
      if(bits&64)dot([u-d*edge,a,stem+1],'#75482f',1,2);
    }
  }
}

// Floating timber pontoon with steel guide piles, a life ring and an
// articulated access ramp. Only the pier end of the ramp rises with the boat.
function landing({box,line,dot,face},z) {
  box(-295,134,92,6,z,2,'#b99870','#56483e','#4b4139');
  for(let u=-294;u<=-204;u+=4) line([u,134,z+2],[u,140,z+2],'#8e7155');
  line([-295,140,z+2],[-203,140,z+2],'#ddbe86');
  for(const u of [-293,-276,-233,-204]){
    box(u,138,2,2,-2,9,'#d7d3b8','#59636a','#343b42');
    dot([u,139,6],'#faf3d5',2);
    dot([u-1,135,z+3],'#33363c',3,2);
  }
  face('#8a857a',[-206,135,z+2],[-202,131,z+2],[-169,152,1],[-173,156,1]);
  const ramp=(i,d)=>[-206+i*33+d,135+i*21-d,z+2-i*(z+1)];
  for(let i=0;i<=12;i++){
    const p=ramp(i/12,0),q=ramp(i/12,4);
    line(p,q,i%2?'#74716a':'#c9b790');
  }
  for(const d of [0,4]) {
    const rail=i=>{const [u,v,h]=ramp(i,d);return [u,v,h+5];};
    for(const i of [0,.5,1]) line(ramp(i,d),rail(i),'#535f60');
    line(rail(0),rail(1),'#d3dacd');
  }
  line([-212,137,z+1],[-212,137,z+10],'#413e3d',2);
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    dot([-215+3*Math.cos(a),137,z+7+3*Math.sin(a)-1.5*Math.cos(a)],i%5<2?'#fff2da':'#f25b2b',2,2);
  }
}

const schemes=[
  ['#174c48','#113639','#cf5140','#e89b51'],
  ['#314e76','#20344b','#387493','#d5aa58'],
  ['#923c38','#662e37','#779064','#f7cf82'],
  ['#283f50','#162e43','#b56239','#cfaf6a'],
];
const crew=[
  {id:41,style:'cap',skin:0,hair:4,coat:'#c5533b',cut:'beard'},
  {id:42,style:'normal',skin:1,hair:5,coat:'#38a18c',cut:'bob'}
];
function boat(ctx,pen,v,m,z,light,time,reduced) {
  const {line,dot,box,face}=pen;
  const {dir,seed,arrive,depart}=v;
  const moving=underway(v,m);
  const gap=Math.max(0,arrive-m,m-depart);
  const distance=gap<18?gap*gap/3:(gap-9)*12;
  const u=berth+Math.round(dir*(m<arrive?-1:1)*distance);
  const a=clamp(distance/98);
  const y=shore-Math.round(18*a*a*(3-2*a));
  const [cx,cy]=position(u,y,z),{e,f}=ctx.getTransform();
  if(cx+e<-60 || cx+e>ctx.canvas.width+60 || cy+f<-45 || cy+f>ctx.canvas.height+55)return;
  ctx.save();
  if(u>-234 && u<-15) {
    // Two water-side half planes mask the hull under the B1192. The arch
    // itself is painted by the foreground layer over the western portal.
    ctx.beginPath();
    for(const [edge,outer] of [[-146,-600],[-94,600]]){
      ctx.moveTo(...position(edge,30));
      for(const p of [[edge,215],[outer,215],[outer,30]])ctx.lineTo(...position(...p));
      ctx.closePath();
    }
    ctx.clip();
  }
  const offset=(t,d,h=0)=>[u+dir*t,y+d,z+h];
  const [wall,end,roof,trim]=schemes[(seed>>>17)%schemes.length];
  if(!reduced && moving && gap>3){
    for(let j=0;j<17;j++) {
      const dist=(j*4+time*8)%36;
      const side=j%2?-1:1;
      dot(offset(-31-dist,side*(dist*.24+3)),'#b4e2cd92',2+j%4);
      if(j%3===0)dot(offset(27-dist*.65,side*(dist*.12+3)),'#cfedd9af',3);
    }
  }
  // The waterline and reflection extend a pixel past the dark steel hull.
  face('#143b49b0',offset(-31,-3),offset(27,-4),offset(31,0),offset(26,8),offset(-32,7));
  for(let i=-29;i<=27;i+=4){
    dot(offset(i,7+Math.round(Math.sin(i+time))),light<.4?'#e7a2516a':'#9cbcab5b',3);
  }
  const outline=(h)=>[[-31,-3],[-29,-5],[23,-5],[30,-2],[32,0],[30,2],[23,5],[-29,5],[-31,3]].map(([t,d])=>offset(t,d,h));
  for(let h=0;h<=4;h++)face(h===4?'#685445':h===2?'#912f2b':'#151e2d',...outline(h));
  line(offset(23,5,4),offset(32,0,4),trim);
  line(offset(-28,5,4),offset(23,5,4),'#e1d5a8');
  box(u-22,y-4,44,8,z+4,7,roof,wall,end);
  line([u-22,y+4,z+5],[u+22,y+4,z+5],trim);
  line([u-22,y+4,z+10],[u+22,y+4,z+10],'#ffdd95');
  for(const k of [-17,-10,-3,4,11,18]){
    const glass=light<.4 && (k!==4 && k!==-10)?'#ffcc72':'#87bbca';
    line([u+k-2,y+4,z+9],[u+k+1,y+4,z+9],'#272e36',1,4);
    line([u+k-2,y+4,z+9],[u+k+1,y+4,z+9],glass,1,2);
    dot([u+k-2,y+4,z+9],'#ffedc4');
  }
  line([u-22,y-4,z+11],[u+22,y-4,z+11],'#f0cb8c');
  line([u-22,y+4,z+11],[u+22,y+4,z+11],'#f2ce8b');
  box(u-6,y-3,9,5,z+11,1,'#9cb3b5','#445465','#49505e');
  line([u-2,y-3,z+12],[u-2,y+2,z+12],'#e6dcb9');
  box(u+14*dir-1,y-2,2,2,z+11,5,'#bbc0a2','#3d3d44','#232a33');
  for(const p of [-15,-11]){
    const q=offset(p,0,13);
    dot(q,'#9b4931',4,3);dot(offset(p,-1,14),'#38843e',5,2);
    dot(offset(p,0,15),seed&16?'#ffd844':'#ee739a',2,2);
  }
  for(const t of [-20,19])dot(offset(t,5,4),'#1f242b',3,4);
  line(offset(-30,0,4),offset(-30,0,9),'#24252d');
  line(offset(-30,0,9),offset(-26,0,9),'#f0c168');
  if(moving || m<arrive+3 || m>depart-3) {
    drawLocal(ctx,[u-26*dir,y,dir,0,z+4],light,time,crew[0],'stand',reduced);
  }
  if(!moving){
    for(const t of [-1,1])line([u+t*26,y+4,z+4],[t<0?-293:-205,135,z+2],'#dfc58a');
  }
  ctx.restore();
}

// A couple can walk ashore before opening, but must reach the door during
// service and set off back in time to untie. Times are relative to arrival day.
const walkingTime=dir=>dir>0?37:29;
export function pubTrip(iso,arrive,depart,dir){
  const travel=walkingTime(dir);
  for(const [open,close] of pubSessions(iso)){
    const begin=Math.max(arrive+3,open+4-travel);
    const end=Math.min(depart-6,close-4+travel,begin+travel*2+42);
    if(end-begin>=2*travel+18)return {begin,end};
  }
  return null;
}
function visitors(ctx,v,m,z,light,time,reduced) {
  const {trip,dir}=v;
  if(!trip)return;
  // Walk round the red car, then under the canopy to the same doorway
  // used by the regulars. Keep the walk synchronised with pubTrip.
  const start=berth-dir*26;
  const path=[[start,shore,z+4],[start,137,z+2],[-204,134,z+2],
    [-171,154,1],[-170,166,0],[-179,202,0],[-217,244,0],[-234,252,0],
    [-244,253,0],[...pubApron,0],[...pubInside,0]];
  const distance=path.reduce((sum,[u,v],i)=>i?sum+Math.hypot(u-path[i-1][0],v-path[i-1][1]):0,0);
  const walkers=[];
  for(let i=0;i<2;i++){
    const begin=trip.begin+i*1.7;
    const end=trip.end-i*1.7;
    if(m<=begin || m>=end)continue;
    const back=m>=(end+begin)/2;
    let n=distance*(back?end-m:m-begin)/walkingTime(dir);
    if(n>=distance)continue;
    for(let j=1;j<path.length;j++){
      const [u,y,h]=path[j-1],du=path[j][0]-u,dv=path[j][1]-y;
      const span=Math.hypot(du,dv);
      if(n<span){
        const p=n/span,sign=back?-1:1;
        const pose=[u+p*du,y+p*dv,sign*du/span,sign*dv/span,h+p*(path[j][2]-h)];
        walkers.push({pose,person:crew[i]});
        break;
      }
      n-=span;
    }
  }
  pubDoor(ctx,light,Math.max(0,...walkers.map(p=>pubOpenness(p.pose))));
  for(const {pose,person} of walkers)pubPatron(ctx,pose,light,time,person,'walk',reduced);
}

export function drawNavigation(ctx,village,light,time,reduced,level=0) {
  const pen=pens(ctx,light);
  const water=Math.max(-1,Math.min(1,Number.isFinite(level)?level:0));
  banks(ctx,pen,water);
  const z=Math.round(water*2);
  const m=village.minute;
  const visit=visits(village.iso).slots.find(v=>m>=v.arrive-125 && m<v.depart+125);
  if(visit)boat(ctx,pen,visit,m,z,light,time,reduced);
  const {e,f}=ctx.getTransform();
  const [x,y]=position(berth,136);
  if(x+e>=-110 && x+e<ctx.canvas.width+52 && y+f>=-30 && y+f<ctx.canvas.height+55)landing(pen,z);
  if(visit && !underway(visit,m))visitors(ctx,visit,m,z,light,time,reduced);
}
