import {sill,passDoor} from './doors.mjs';
import {pubDoor,pubOpenness,pubPatron,pubInside,pubApron} from './pub.mjs';
import {position} from './geometry.mjs';
import {homes} from './rounds.mjs';
import {drawCourier} from './takeaway-art.mjs';
import {drawLetters,walker,onPath,pixelsAt,groundPoint} from './postbox.mjs';
import {occupants} from './neighbours.mjs';
import {bins} from './parish.mjs';

const clamp=t=>Math.max(0,Math.min(1,t));
const mix=(a,b,t)=>a+(b-a)*t;
const step=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
const drivers={
  prime:{id:72,coat:'#184981',skin:2,hair:0,style:'cap'},
  whiteVan:{id:73,coat:'#d6e338',skin:1,hair:6,cut:'beard'},
  evri:{id:74,coat:'#1c3c80',skin:0,hair:2,cut:'bob'},
  dpd:{id:75,coat:'#292d37',skin:3,hair:0,style:'cap'},
  royalMail:{id:76,coat:'#db2836',skin:2,hair:1,style:'post'},
  groceries:{id:77,coat:'#c2d53d',skin:1,hair:0,cut:'short'},
  tesco:{id:78,coat:'#1848a2',skin:2,hair:1,style:'cap'},
  sainsburys:{id:79,coat:'#6b264d',skin:1,hair:4,cut:'bob'},
  ocado:{id:80,coat:'#2f253c',skin:3,hair:0,cut:'short'},
  iceland:{id:85,coat:'#d92333',skin:0,hair:2,cut:'beard'}
};
// Crate shadow, slats, rim and workwear trim. Photos are examples of kit,
// not a claim that every depot is issuing the same uniform or totes.
// https://reports.retail-week.com/top-30-ecommerce-retailers-2023/index.html
// https://www.retail-week.com/grocery/sainsburys-introduces-bagless-delivery-ahead-of-new-plastic-bag-rules/5078449.article
// https://www.ocadogroup.com/our-solutions/online-grocery/last-mile
// https://www.thegrocer.co.uk/news/iceland-trailing-bagless-home-deliveries-in-a-bid-to-cut-down-on-packaging/713991.article
const kit={
  groceries:[0x183432,0x4a6758,0x87993d,0xd9e5bc],
  tesco:[0x123c2c,0x1c734c,0x47a969,0xf14841],
  sainsburys:[0x9c3909,0xec6715,0xffa02b,0xf48928],
  ocado:[0x892030,0xd23c45,0xf55058,0xb393ee],
  iceland:[0x911427,0xeb2231,0xff6761,0x202736]
};
const guests=[
  {id:86,coat:'#d69233',skin:2,hair:1,cut:'beard'},
  {id:87,coat:'#ae4e68',skin:1,hair:0,cut:'bun'}
];
export function parkingPose([u,v,x,y],c){
  const {job}=c;
  const gap=job.stop-c.s;
  const p=clamp((gap<0?28+gap:36-gap)/(gap<0?28:36));
  const park=p*p*(3-2*p);
  const inset=(c.impatient?((job.n&8)?-2.4:6.6):c.kind==='evri'?1.6:3.6)*park;
  const skew=(c.impatient?((job.n&8)?-.37:.44):c.kind==='evri'?.12:job.loads?-.19:0)*park;
  return [u+y*inset,v-x*inset,x*Math.cos(skew)+y*Math.sin(skew),y*Math.cos(skew)-x*Math.sin(skew)];
}
function parcel(p,x,y,kind){
  if(kind==='royalMail'){
    p(x-2,y-2,0x8c684c,6,4);p(x-2,y-2,0xf7f1e6,6,3);p(x+2,y-2,0xca3043);return;
  }
  if(kit[kind]){
    const [shade,face,rim]=kit[kind];
    p(x-4,y-4,shade,9,6);p(x-3,y-3,face,7,4);p(x-4,y-5,rim,9);
    for(let i=-2;i<4;i+=2)p(x+i,y-2,shade,1,2);
    if(kind==='ocado'||kind==='iceland'){
      p(x-3,y-7,0xefe5d3,4,3);p(x+1,y-6,0xfffcf0,3,2);
      p(x-2,y-8,0xfffcf0);p(x+2,y-7,0xfffcf0);return;
    }
    p(x-3,y-7,0xf1db98,2,3);p(x+1,y-7,0x338630,3,3);p(x,y-5,0xe74f38,2);return;
  }
  p(x-3,y-4,0x603c2b,7,5);p(x-3,y-4,0xd39754,6,4);p(x-3,y-4,0xffd88c,6);
  p(x-1,y-4,kind==='prime'||kind==='whiteVan'?0x32333d:0xac6936,2,4);
  p(x+1,y-3,0xfff9e6,2,2);
}
function toss(p,from,to,t,kind){
  const k=clamp(t);
  const [x,y]=step(from,to,k);
  p(x-2,y+2,0x685848,5);
  parcel(p,x,y-6*(1-k)-Math.sin(k*Math.PI)*18,kind);
}
// The lower two cottages share the short fence where the neighbours meet.
const throws=[
  {from:[1125,819],to:[1135,828]}, {from:[1123,850],to:[1132,861]},
  {from:[1109,941],to:[1116,927]}, {from:[1107,931],to:[1118,939]}
];
const doorstep=h=>sill(h.door,8);
export function drawRounds(ctx,road,village,light,t,reduced,pose){
  const {active,left}=road.rounds;
  const {e,f}=ctx.getTransform();
  if(1240+e<0||885+e>ctx.canvas.width||1200+f<0||760+f>ctx.canvas.height)return;
  drawLetters(ctx,village,light,t,reduced);
  const p=pixelsAt(ctx,light);
  const actor=(at,person,action='walk')=>walker(ctx,at,light,t,person,action,reduced);
  function carrier(kind,at,holding,action='walk'){
    actor(at,drivers[kind],action);
    const [x,y,dx]=at;
    if(kind!=='royalMail'){
      const stripe=kit[kind]?.[3]??{dpd:0xec233c,prime:0x29c0e7,evri:0x5abef7,whiteVan:0xe5e6cf}[kind];
      p(x-2,y-8,stripe,5,1);
      if(kind==='whiteVan'||kind==='groceries')p(x-2,y-6,stripe,4,1);
    }
    if(holding)parcel(p,x+(dx>=0?4:-4),y-6,kind);
  }


  function resident(h,house,point,action,carrying){
    passDoor(ctx,h.door,point,light,()=>{
      actor(point,occupants[house],action);
      if(carrying)carrying(...point);
    });
  }
  // Give the householder time to come through the door and take the goods
  // back in. Use the same path for a second crate and a signed parcel.
  function answer(h,house,time,from,to,carrying){
    if(time<from||time>to)return;
    const amount=clamp(Math.min(time-from,to-time)/1.25);
    const pos=sill(h.door,mix(-9,2,amount));
    resident(h,house,[...pos,time<to-1.25?-1:1,0],amount===1?'talk':'walk',carrying);
  }
  for(const item of left){
    const h=homes[item.house],point=item.outcome==='fence'?throws[item.house].to:doorstep(h);
    const k=clamp((item.until-village.minute)/6);
    if(k>.5)parcel(p,...point,'plain');
    if(k<1){
      const corner=item.house===3&&item.outcome==='fence'?[[1109,953],[1110,940]]:[];
      const q=onPath([sill(h.door,-9),sill(h.door,3),...corner,point],1-Math.abs(2*k-1));
      if(k<=.5){q[2]*=-1;q[3]*=-1;}
      resident(h,item.house,q,'walk',k<=.5?(x,y)=>parcel(p,x+2,y-6,'plain'):null);
    }
  }
  for(const van of active){
    const {job,kind,stage}=van;
    if(stage==null||stage<0)continue;
    const {outcome,house,duration}=job;
    const [u,v,du,dv]=pose(van.dir,van);
    const [x,y]=position(u,v);
    const h=homes[house],a=[x+12,y+2],s=stage;
    if(outcome==='pickup'||outcome==='dropoff'){
      const pickup=outcome==='pickup',progress=pickup?s:duration-s;
      if(progress>=8)continue;
      const door=position(u-3*du+6*dv,v-3*dv-6*du);
      const guest=job.pub?guests[job.n%2]:occupants[house];
      const path=job.pub?[position(...pubInside),position(...pubApron),[1020,920],[1034,922],[1042,917],door]:
        [sill(h.door,-9),sill(h.door,6),[h.gate[0]-4,h.gate[1]+5],door];
      const phone=kind==='uber'&&pickup;
      const checking=phone&&s>=3.5&&s<4.9;
      const at=onPath(path,phone?(s-clamp((s-3.5)/1.4)*1.4)/6.6:progress/8);
      if(!pickup){at[2]*=-1;at[3]*=-1;}
      const action=checking?'photo':'walk';
      // Duck into the rear seat while the kerb-side door is still open.
      const boarding=progress>7.2&&ctx.clip;
      if(boarding){
        const head=at[1]-Math.round(18*clamp((8-progress)/.8));
        ctx.save();
        ctx.beginPath();
        ctx.rect(at[0]-11,head,22,Math.max(0,at[1]-head));
        ctx.clip();
      }
      if(job.pub){
        const [,,dx,dy]=at,place=[...groundPoint(at),dx/2-dy,dx/2+dy];
        pubDoor(ctx,light,pubOpenness(place));
        pubPatron(ctx,place,light,t,guest,action,reduced);
      }else resident(h,house,at,action);
      if(boarding)ctx.restore();
      if(checking){p(at[0]+3,at[1]-9,0x19212f,3,4);p(at[0]+4,at[1]-8,0xafefff,2,2);}
      continue;
    }
    if(outcome==='meal'){
      const path=[[x+6,y+1],[h.gate[0]-4,h.gate[1]+5],[h.gate[0]+4,h.gate[1]+4],[h.door[0]-9,h.door[1]+3]];
      const waiting=s>=6&&s<8;
      const q=s<8?onPath(path,s/6):onPath(path.reverse(),(s-8)/6);
      const [,,dx,dy]=q;
      drawCourier(ctx,[...groundPoint(q),dx/2-dy,dx/2+dy],light,t,kind,waiting?'talk':'walk',reduced,s<7);
      answer(h,house,s,4.5,9.5,s<7?null:(x,y)=>{
        p(x-5,y-8,0x6a4525,3,3);
        p(x-6,y-6,0x99542d,5,4);p(x-6,y-6,0xe3ae68,4,3);
      });
      continue;
    }
    if(outcome==='collect'){
      const route=[[x-9,y+1],[1012,1075],[1012,1085]];
      const q=s<3.5?onPath(route,s/3.5):s>7?onPath(route.reverse(),(s-7)/4):[1012,1085,-1,0];
      carrier(kind,q,false,s>=3.5&&s<=7?'talk':'walk');
      if(s>=5){
        p(q[0]-3,q[1]-7,0x9f2032,7,6);p(q[0]-3,q[1]-8,0xe64946,6,6);
        p(q[0]-2,q[1]-6,0xefbe4d,4,2);
      }
      continue;
    }
    if(outcome==='letters'){
      // One parked van. Walk to successive gates before returning to the van.
      const path=[a,[1120,856],[1127,837],doorstep(homes[0])];
      const next=[path.at(-1),[1123,841],[1118,868],doorstep(homes[1])];
      const ret=[next.at(-1),[1117,870],a];
      const q=s<8?onPath(path,s/8):s<10?[...path.at(-1),1,0]:
        s<18?onPath(next,(s-10)/8):s<20?[...next.at(-1),1,0]:onPath(ret,(s-20)/8);
      carrier(kind,q,s<9||s>12&&s<19,s>=8&&s<10||s>=18&&s<20?'talk':'walk');
      continue;
    }
    if(outcome==='bin'||outcome==='fence'){
      const bin=outcome==='bin',dest=bin?h.bin:throws[house].to;
      const takeOff=bin?[dest[0]+4,dest[1]+5]:throws[house].from;
      const arc=bin?.68:1.4;
      const q=s<4?onPath([a,takeOff],s/4):s<6?[...takeOff,bin?-1:1,0]:onPath([takeOff,a],(s-6)/(duration-6));
      if(bin){
        if(s>3.75&&s<6){
          const {bin}=road.parish.bins.homes.find(h=>h.round.key==='south');
          p(dest[0]-3,dest[1]-10,0x171c21,7,3);
          p(dest[0]-4,dest[1]-15,bins[bin].lid,2,7);
          p(dest[0]-3,dest[1]-16,bins[bin].shine,2,5);
        }
      }
      carrier(kind,q,s<4.4,s>=4&&s<6?'wave':'walk');
      if(s>=4.4&&s<4.4+arc)toss(p,takeOff,bin?[dest[0],dest[1]-9]:dest,(s-4.4)/arc,kind);
      if(!bin&&s>=4.4+arc)parcel(p,...dest,kind);
      continue;
    }
    const rapid=van.impatient,signature=outcome==='signed',crates=outcome==='crates';
    const journey=rapid?3.4:crates?5:signature?6:4;
    const half=crates?duration/job.loads:duration;
    const time=s%half;
    const leaving=time>half-journey;
    const path=[a,[h.gate[0]-4,h.gate[1]+5],[h.gate[0]+4,h.gate[1]+4],doorstep(h)];
    const q=leaving?onPath(path.reverse(),(time-half+journey)/journey):onPath(path,time/journey);
    const atDoor=time>=journey&&!leaving;
    const owner=signature||crates||outcome==='hand';
    if(owner)answer(h,house,time,journey-1.7,half-journey+1.9);
    if(signature&&time>=7&&time<11){
      // Square the parcel to the step and step back for proof of delivery.
      parcel(p,...doorstep(h),kind);
      const z=clamp(Math.min(time-7,11-time)*1.5);
      carrier(kind,[q[0]-11*z,q[1]+3*z,1,0],false,z===1?'photo':'walk');
      if(!reduced&&time>=9&&time<9.16)p(q[0]-3,q[1]-10,0xfffdee,4,4);
    }else{
      carrier(kind,q,time<journey+.42,atDoor?'talk':'walk');
    }
    if(rapid&&time>=journey+.42)parcel(p,...doorstep(h),kind);
    if(crates&&leaving){
      const [shade,face,rim]=kit[kind];
      p(q[0]-7,q[1]-7,shade,8,4);p(q[0]-6,q[1]-6,face,6,2);p(q[0]-7,q[1]-8,rim,8);
    }
  }
}
