import {ordinal} from './parish.mjs';
import {position,height,width} from './geometry.mjs';
import {roof} from './field-mask.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';
import {drawLocal} from './local-people.mjs';
import {drawCrew} from './crew-art.mjs';
import {drawUnit} from './response-art.mjs';

// An invented stop in the spare grass plot beside Boardsides. All visits,
// conversations and clearances here are fictional. Dates survive time jumps.
const day=1440;
export function campDay(iso) {
  const n=ordinal(iso);
  if(!Number.isFinite(n))return null;
  const block=Math.floor(n/141);
  const seed=Math.imul(block,0x9e3779b1)>>>0;
  const age=n-block*141-8-(seed>>>8)%92;
  return visitDay(iso,age,seed);
}
export const campDuration=seed=>3+(seed>>>16)%7;
function visitDay(iso,age,seed){
  const days=campDuration(seed);
  const litter=seed%3===0;
  if(age<0||age>days+3)return null;
  const phase=age===0?'arrival':age<days?'stay':age===days?'departure':
    age===days+1&&litter?'cleanup':'regrowth';
  const summer=['05','06','07','08'].includes(iso.slice(5,7));
  const fireNight=d=>d>0&&d<days&&(d+(seed>>>24))%3===1;
  const fire=fireNight(age)?(summer?1320:1220):null;
  let ash=false;
  for(let i=1;i<age;i++)if(fireNight(i))ash=true;
  return {age,days,litter,phase,fire,ash,visit:age===1||age===5&&days>5,
    objections:age===2||age===6&&days>6};
}
// A special visit opens the gate now. The second outfit follows later,
// then all daily routines use the ordinary clock, including across midnight.
export function currentCamp(village){
  const {iso,minute}=village;
  const extra=village.visits?.camp(iso);
  if(!extra)return campDay(iso);
  if(!extra.age&&minute<extra.minute)return null;
  const visit=visitDay(iso,extra.age,extra.seed);
  return {...visit,first:extra.minute+3};
}
export function bonfire(village,light) {
  const start=currentCamp(village)?.fire;
  return start!=null&&light<.48&&village.minute>=start&&village.minute<start+83;
}

function flames(ctx,u,v,t,heat) {
  const [x,y]=position(u,v);
  const alpha=ctx.globalAlpha;
  for(let i=0;i<10;i++){
    const rise=(t*6+i*4.2)%42;
    const left=Math.round(x+rise*.37+Math.sin(rise*.31+t)*3);
    const w=3+Math.floor(rise*.18);
    ctx.globalAlpha=alpha*(1-rise/42)*.26;
    ctx.fillStyle='#aab3be';
    ctx.fillRect(left-2,y-6-Math.floor(rise),w,3);
    ctx.fillRect(left,y-8-Math.floor(rise),w-2,2);
  }
  ctx.globalAlpha=alpha;
  for(const d of [-1,1])line(ctx,[u-6,v+d*5],[u+6,v-d*5],'#513534',2,3);
  for(let i=-6;i<=6;i++) {
    const h=Math.max(1,Math.round(heat*(10-Math.abs(i)+3*Math.sin(t*5+i*3)+2*Math.cos(t*7+i))));
    ctx.fillStyle='#fc5b18';ctx.fillRect(x+i,y-h,1,h);
    if(h>1){ctx.fillStyle='#ffc228';ctx.fillRect(x+i,y-Math.ceil(h*.6),1,Math.ceil(h*.6));}
    if(h>4&&Math.abs(i)<4){ctx.fillStyle='#fff2aa';ctx.fillRect(x+i,y-4,1,5);}
  }
  for(let j=0;j<8*heat;j++) {
    const p=(t*12+j*11)%27;
    ctx.fillStyle=p<18?'#ffcc56':'#ff8d38';
    ctx.fillRect(x+Math.round(5*Math.cos(j*2+p*.3)+p*.22),y-8-Math.floor(p),1,1);
  }
}

const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const pitches=[
  // pitch, arrival, departure on the last day, tow vehicle
  [135,-276,562,915,'transit'],[229,-277,832,802,'sprinter'],
  [185,-290,day+527,670,'transit'],[163,-225,day+766,586,'sprinter'],
  [230,-203,2*day+570,489,'transit']
];
const coats=['#486d99','#bc6158','#f0b422','#3a8d77','#86679a','#703435','#b97846'];
const dark='#29313f',silver='#9daeb5',white='#fffef7',shade='#dce0db';
function line(ctx,a,b,c,w=1,h=1) {
  const [x,y]=position(...a),[xx,yy]=position(...b);
  const n=Math.max(1,Math.abs(xx-x),Math.abs(yy-y));
  ctx.fillStyle=c;
  for(let i=0;i<=n;i++)ctx.fillRect(x+Math.round((xx-x)*i/n),y+Math.round((yy-y)*i/n),w,h);
}

// 2022 Challenger 650 reference, dark three-part front window, twin axle,
// roof vents, slim graphics. A touring outfit, not a permanent park home.
// https://www.swiftgroup.co.uk/media/xazn2dpm/2022_challenger.pdf#page=11
// https://campers4sale.co.uk/advert/2022-swift-challenger-650
function caravan(ctx,u,v,du,dv,light,occupied) {
  const p=(a,b,z)=>[u+a*du-b*dv,v+a*dv+b*du,z];
  const strip=(a,b,z,c,h=1)=>line(ctx,p(a,-6,z),p(b,-6,z),c,1,h);
  const end=(z,c,h=1)=>line(ctx,p(-16,-6,z),p(-16,6,z),c,1,h);
  const lit=occupied&&light<.48?'#ffdc87':'#273847';
  const roof=light<.48?'#9daeca':white;
  strip(-17,17,2,'#23253869',4);
  strip(-16,16,13,light<.48?'#778bab':shade,11);
  end(13,light<.48?'#697c96':'#b7c4c9',11);
  for(let a=-16;a<=16;a++) {
    const z=14-Math.max(0,a-12)*.5;
    line(ctx,p(a,-6,z),p(a,6,z),a===-16?silver:roof,2,2);
  }
  for(const a of [-9,5])line(ctx,p(a,-2,15),p(a,2,15),'#92acba',3,2);
  strip(-14,13,5,'#61758a');
  strip(-15,-3,11,lit,4);
  strip(5,13,11,lit,4);
  strip(-14,-5,11,'#7691a6');
  strip(-1,3,12,'#a2acb5',10);
  strip(0,2,11,roof,9);
  strip(0,2,10,dark,3);
  strip(11,16,12,dark,4);
  end(11,lit,4);
  end(4,'#657584',2);
  for(const b of [-5,5]) {
    line(ctx,p(-16,b,7),p(-16,b,4),'#b32836',2);
    line(ctx,p(16,b,3),p(21,0,2),silver);
  }
  line(ctx,p(-16,-1,4),p(-16,1,4),'#ffd44d');
  for(const a of [-5,0]) {
    const [x,y]=position(...p(a,-6,2));
    ctx.fillStyle=dark;ctx.fillRect(x-2,y-2,4,5);
    ctx.fillStyle=silver;ctx.fillRect(x-1,y-1,2,2);
  }
}

// UK L3H2 Transit and longer L3 Sprinter, unmarked white panel vans.
// https://www.ford.co.uk/content/dam/guxeu/uk/documents/brochures/cars/BRO-transit_van_25.5MY.pdf#page=11
// https://motusrentals.co.uk/assets/vehicle-ford-transit-350-l3h2-Cvn90jtK.jpg
// https://www.mercedes-benz.co.uk/vans/models/sprinter/panel-van/overview.html
// https://img.cdn.dragon2000.net/C2408/U3162/IMG_75377-large.jpg
function van(ctx,u,v,du,dv,model,light,t,reduced,moving) {
  const ford=model==='transit',length=ford?28:33;
  drawLocalVehicle(ctx,[u,v,du,dv],light,t,
    {kind:'whiteVan',length,colour:ford?0:1,speed:moving?10:0,hazards:moving},reduced);
  const edge=(a,z)=>[u+a*du+5*dv,v+a*dv-5*du,z];
  const z=ford?12:13;
  line(ctx,edge(4,4),edge(1-length/2,4),dark,1,2);
  line(ctx,edge(0,6),edge(0,z),silver);
  line(ctx,edge(-length/2,4),edge(-length/2,z-3),'#9c212c');
}

export function drawCamp(ctx,village,light,t,reduced) {
  const visit=currentCamp(village);
  if(!visit)return;
  const {age,days,litter,visit:police,objections}=visit;
  const m=village.minute,now=age*day+m,last=days*day;
  const first=visit.first??562;
  if(now<(visit.first==null?530:first-3))return;
  // The roof and the hedge are closer to the camera than every pitch.
  // Clip tyre tracks, vans and firelight to the same pixel silhouette.
  const {e,f}=ctx.getTransform();
  if(e+1220<0||e+740>ctx.canvas.width||f+610<0||f+300>ctx.canvas.height)return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,0,width,height);
  for(const [x,y,w] of roof)ctx.rect(x,y,w,height-y);
  ctx.clip('evenodd');
  const fire=bonfire(village,light),clock=reduced?0:t;
  const heat=fire ? .12+.88*smooth(Math.min(m-visit.fire+1,visit.fire+83-m)/16) : 0;
  const queue=[];
  const add=(u,v,draw)=>queue.push([v-u,draw]);
  function person(id,u,v,action='stand',dir=1,style='normal') {
    add(u,v,()=>drawLocal(ctx,[u,v,dir,0],light,t,
      {id,style,coat:coats[id%coats.length],hair:(id+1)%7,skin:id%4},action,reduced));
  }
  function crew(role,u,v,action,du=-1) {
    add(u,v,()=>drawCrew(ctx,role,[u,v,du,0],light,t,action,reduced));
  }
  // Grass worn to earth in two parallel strips, then slowly growing over.
  const wear=clamp((now-first+12)/(day*3))*(1-clamp((now-last-900)/(day*3)));
  const groundAlpha=ctx.globalAlpha;
  for(const [i,[u,v,booked,leave,model]] of pitches.entries()) {
    const arrive=i===0?first:Math.max(booked,first+110*i);
    if(now<arrive)continue;
    const remaining=last+leave-now;
    const f=smooth(Math.min(now-arrive,remaining)/24);
    const track=remaining<24?1:f;
    const x=k=>185+(u-185)*smooth(k*1.8);
    const y=k=>-144+(v+144)*k;
    for(let j=0;j<track*40;j++) {
      const a=j/40,b=(j+1)/40;
      ctx.globalAlpha=groundAlpha*(.16+wear*.48)*clamp((last+day*4-now)/day);
      for(const d of [-4,4])line(ctx,[x(a)+d,y(a)],[x(b)+d,y(b)],
        (j+i)%5?'#866237':'#af9060',1+Math.round(wear),2);
    }
    ctx.globalAlpha=groundAlpha;
    if(remaining<=0)continue;
    const a=x(f),b=y(f);
    // Look ahead towards the pitch, maintaining a short drawbar. Reverse
    // through the same opening when leaving rather than crossing the hedge.
    const dx=x(f+.24)-a;
    const du=Math.max(-.52,Math.min(.52,dx/Math.hypot(dx,.24*(v+144))));
    const dv=-Math.sqrt(1-du*du),length=model==='transit'?35:37;
    const front=a+du*length,north=b+dv*length;
    add(a,b,()=>caravan(ctx,a,b,du,dv,light,f===1&&m<1350));
    add(front,north,()=>van(ctx,front,north,du,dv,model,light,t,reduced,f<1));
    if(f<1||m<445||m>1250||fire)continue;
    const stroll=(m+i*14)%45;
    const walk=stroll<14;
    const p=walk?Math.sin(Math.PI*stroll/14):0;
    person(i,a-12,b+18*p,walk?'walk':i%2?'sit':'talk',stroll<7?1:-1);
    if(i===0)person(9,a+26,b+12*Math.sin(m*.25),'walk',1,'child');
  }

  // Swing the timber access gate inwards, then close it behind the last van.
  const opening=(visit.first==null?smooth((now-532)/20):smooth((now-first+3)/3))*(1-smooth((now-last-917)/18));
  const gate=[172+28*Math.cos(opening*Math.PI/2),-137-28*Math.sin(opening*Math.PI/2)];
  add(172,-137,()=>{
    for(const u of [172,200])line(ctx,[u,-137,0],[u,-137,8],'#78502f',2);
    for(const z of [3,7])line(ctx,[172,-137,z],[...gate,z],'#b68b50',1,2);
    line(ctx,[172,-137,2],[...gate,7],'#80532f');
  });
  if(now<562||Math.abs(last+926-now)<11)person(3,gate[0]+2,gate[1],'talk',-1);
  // A washing line, coloured pegs and a low wall of staggered blocks on
  // longer stops. Everything comes down before the first departure.
  if(now>day+555&&now<last+446) {
    add(133,-239,()=>{
      for(const u of [121,151])line(ctx,[u,-239],[u,-239,12],dark,2);
      line(ctx,[121,-239,11],[151,-239,11],white);
      for(let i=0;i<5;i++)line(ctx,[123+i*6,-239,10],[127+i*6,-239,10],
        [white,'#a03f37','#3c75a3',white,'#d2a432'][i],1,5+i%3);
    });
  }
  if(days>=5&&now>3*day+490&&now<last+430) {
    const total=Math.min(21,Math.floor((now-3*day-490)/6),Math.floor((last+430-now)/4));
    for(let i=0;i<total;i++) {
      const row=Math.floor(i/7),u=202+(i%7)*6+row%2*3;
      add(u,-164,()=>{
        const z=3+row*3;
        line(ctx,[u,-164,z],[u+5,-164,z],light<.48?'#525773':'#74685a',1,3);
        line(ctx,[u,-164,z],[u+4,-164,z],light<.48?'#798295':i%3?'#c0afa1':'#d2c09f',1,2);
        if(row===2)line(ctx,[u,-165,z],[u+5,-165,z],light<.48?'#94a4b8':'#ece2c3');
      });
    }
    if(total<21)person(6,202+total%7*6,-172,'talk');
  }

  // A tentative visit. Both officers pause, one goes back to the radio.
  if(police&&m>=906&&m<985) {
    const k=smooth(Math.min(m-906,985-m)/8);
    const u=144+15*k;
    add(u,-134,()=>drawUnit(ctx,'police',[u,-134,1,0],light,t,'off',reduced));
    if(k===1) {
      const reach=smooth((m-919)/12)-.6*smooth((m-935)/5)+.44*smooth((m-948)/12)-.84*smooth((m-963)/11);
      crew('police',164+17*reach,-141-32*reach,m>939&&m<948?'radio':'walk',1);
      crew('police',142,-146,m<939?'stand':'radio',1);
      person(11,192,-185,'talk',-1);
    }
  }
  if(objections&&m>=635&&m<702) {
    const k=smooth(Math.min(m-635,702-m)/14);
    for(let i=0;i<3;i++)person(8+i,132+k*29+i*8,-128-i*3,k<1?'walk':i?'talk':'wave',1);
    person(12,196,-156,'talk',-1);
  }
  // A separate litter draw. Only some visits need a collection. The
  // council vehicle is the same Boston Borough lorry as on the bin round.
  const clear=now-last-day-562;
  if(litter&&now>last+730&&clear<100) {
    for(let i=0;i<11;i++) {
      if(clear>22+6*i)continue;
      const u=152+(i*37)%68,v=-180-(i*23)%62;
      const [x,y]=position(u,v);
      ctx.fillStyle=i%3?i%2?'#ecede1':'#bc5638':dark;
      ctx.fillRect(x,y,3+i%2,i%3?2:4);
      if(clear>=16+6*i)crew('recovery',u+3,v,'kneel');
    }
    if(clear>=0) {
      const k=smooth(Math.min(clear,100-clear)/12);
      add(185,-144-27*k,()=>drawLocalVehicle(ctx,[185,-144-27*k,0,-1],light,t,
        {kind:'refuse',colour:0,length:39,speed:0},reduced));
      if(k===1)crew('recovery',177,-180,'walk');
    }
  }
  if(visit.ash||fire||(visit.fire!=null&&m>=visit.fire+83)){
    const [x,y]=position(186,-226);
    ctx.globalAlpha=groundAlpha*.78*clamp((last+4*day-now)/(3*day));
    ctx.fillStyle='#423935';
    ctx.fillRect(x-9,y-1,19,3);ctx.fillRect(x-6,y-3,13,7);
    ctx.fillStyle='#928881';
    for(let i=0;i<9;i++)ctx.fillRect(x+(i*5)%13-6,y+i%5-2,2,1);
    ctx.globalAlpha=groundAlpha;
  }
  if(fire) {
    add(186,-226,()=>flames(ctx,186,-226,clock,heat));
    person(1,170,-229,'sit');
    person(0,181,-211,'talk',-1);
    person(3,202,-226,'sit',-1);
    person(4,186,-242,'talk');
  }
  for(const [,draw] of queue.sort((a,b)=>a[0]-b[0]))draw();
  if(fire) {
    const [x,y]=position(186,-226,5);
    const r=(72+3*Math.sin(clock*4))*Math.sqrt(heat);
    const glow=ctx.createRadialGradient(x,y,2,x,y,r);
    glow.addColorStop(0,'#ff9b328a');
    glow.addColorStop(.5,'#ff731945');
    glow.addColorStop(1,'#ff5e0000');
    ctx.save();
    ctx.globalAlpha*=Math.sqrt(heat);
    ctx.globalCompositeOperation='screen';
    ctx.fillStyle=glow;
    ctx.fillRect(x-r,y-r,2*r,2*r);
    ctx.restore();
  }
  ctx.restore();
}
