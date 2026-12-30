import {cottages,passDoor,sill} from './doors.mjs';
import {occupants as owners} from './neighbours.mjs';
import {drawVenueVisitor} from './venues.mjs';
import {groundPoint,onPath,pixelsAt} from './postbox.mjs';
import {position} from './geometry.mjs';
import {bins,binPads,forgottenBin,mistakenBin,setOut,bringIn,gardenTrip} from './parish.mjs';
import {drawLocal} from './local-people.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';

const crew=[{id:34,coat:'#ff8126',skin:1,hair:4,style:'cap'},{id:35,coat:'#e8e642',skin:2,hair:2,style:'cap'}];
const hallCrew=[{id:179,coat:'#8c6a45',skin:0,hair:4},{id:180,coat:'#5b7e87',skin:1,hair:3}];
const clamp=t=>Math.min(1,Math.max(0,t));
function visible(ctx,u,v){
  const [x,y]=position(u,v),t=ctx.getTransform();
  return x+t.e>=-250&&x+t.e<=ctx.canvas.width+250&&y+t.f>=-180&&y+t.f<=ctx.canvas.height+180;
}
function worker(ctx,u,v,light,t,n,action,reduced){
  drawLocal(ctx,[u,v,0,1],light,t,crew[n],action,reduced);
  const [x,y]=position(u,v);
  ctx.fillStyle='#e3f2d7';ctx.fillRect(x-2,y-7,5,1);ctx.fillRect(x-1,y-9,1,2);ctx.fillRect(x+1,y-9,1,2);
}
// The tall bin has a ribbed three-quarter lid, stepped moulding, two
// wheels and a small print mark. The smaller caddy has a locking handle.
export function wheelie(ctx,u,v,light,bin,z=0){
  const [x,y]=position(u,v,z),{body,lid,side,shine}=bins[bin];
  const px=pixelsAt(ctx,light);
  const p=(dx,dy,c,w=1,h=1)=>px(x+dx,y+dy,c,w,h);
  const ink=0x111823;
  if(!z){
    ctx.fillStyle='#15233154';
    ctx.fillRect(x-4,y-1,bin==='food'?6:8,2);
    if(bin!=='food')ctx.fillRect(x-5,y,5,2);
  }
  if(bin==='food'){
    p(-2,-4,side,5,4);p(-2,-3,body,3,3);
    p(-2,-5,lid,5);p(-1,-6,shine,3);p(-1,-4,lid,3);
    p(-2,-4,ink,1,3);p(2,-4,ink,1,3);p(-1,-2,ink,3);
    p(-1,-1,0x818185);
    return;
  }
  p(-3,-1,ink,2,2);p(1,-1,ink,2,2);
  p(-3,-8,side,7,6);p(-2,-2,side,5);
  p(-3,-8,body,4,5);p(-2,-3,body,3,2);
  p(2,-7,body,1,3);p(-2,-6,0xd9e1cc,2);p(-2,-5,0xa8b4ad);
  p(-4,-9,side,9,2);p(-2,-7,side,4);
  p(-3,-10,ink,6);p(-4,-11,ink,3);p(1,-11,ink,2);
  p(-4,-9,lid,9);p(-3,-10,lid,6);p(-2,-11,lid,3);
  p(-3,-8,lid,5);p(-2,-10,shine,3);p(2,-9,shine);
  p(-4,-9,shine,2);p(-1,-8,shine,2);
  // Subscription sticker, per clause 8 of the Council terms in parish.mjs.
  // Approximate placement. The address is below the game's pixel scale.
  if(bin==='brown')p(-2,-6,0xeee7c6,3,2);
}

const cycle=1440;
function kerb(front,i,kind){
  const pad=front?binPads.south[i]:binPads.north[i];
  return kind==='brown'?{bin:pad.garden}:pad;
}
const southPath=(door,pad)=>{
  const path=[sill(door,-9),sill(door,8)];
  if(door===cottages[2])path.push([1114,906],[1115,900]);
  if(door===cottages[3]){
    path.push([1109,956]);
    // Follow the pavement around the near gable to the garden bin.
    if(pad===binPads.south[3].garden)path.push([1111,944],[1115,939]);
  }
  return [...path,[pad[0]+5,pad[1]+2]];
};
const northDoor=[position(-62,-376),position(-74,-376),position(-86,-376)];
const northPath=pad=>[...northDoor,position(-98,-376),[pad[0]+6,pad[1]-1]];
const returnTrip=(t,at)=>t<at?null:t<at+7?{f:(t-at)/7,coming:false,carrying:false}:
  t<at+16?{f:1-(t-at-7)/9,coming:true,carrying:true}:null;

// A resident has brought out the wrong bin. Take a few steps up the
// pavement to compare lids, look back, then quietly put it away again.
export function binAt(event,i,minute){
  const t=event.age*cycle+minute;
  if(event.houses&&!event.houses.includes(i))return null;
  const wrong=i===2&&mistakenBin(event);
  const extra=event.bin==='brown'?gardenTrip:0;
  const out=setOut[i]-extra-cycle,back=bringIn(i)+extra;
  const late=i===2&&forgottenBin(event);
  const wheelBack=back+(late?3*cycle:0);
  if(t<out||t>=wheelBack+16)return null;
  let elapsed=t-out;
  if(wrong&&elapsed<34){
    if(elapsed<9)return {bin:wrong,person:{f:elapsed/9,coming:false,carrying:true}};
    if(elapsed<21)return {bin:wrong,person:{f:1,look:elapsed-9}};
    if(elapsed<30)return {bin:wrong,person:{f:1-(elapsed-21)/9,coming:true,carrying:true}};
    return null;
  }
  if(wrong)elapsed-=34;
  const food=event.food&&t<back+16;
  if(elapsed<16){
    const going=elapsed<9;
    return {bin:event.bin,food,person:{f:going?elapsed/9:1-(elapsed-9)/7,coming:!going,carrying:going}};
  }
  const collect=late&&food&&t>=back;
  return {bin:event.bin,food,person:returnTrip(t,collect?back:wheelBack),foodOnly:collect};
}

function household(ctx,front,i,state,light,time,reduced){
  const {bin,food,person,foodOnly}=state;
  const pad=kerb(front,i,bin),door=cottages[i];
  function drawBins(){
    wheelie(ctx,...groundPoint(pad.bin),light,bin);
    if(food)wheelie(ctx,...groundPoint(pad.food),light,'food');
  }
  if(!person){drawBins();return;}
  const path=front?southPath(door,pad.bin):northPath(pad.bin);
  const {f,coming,carrying,look}=person;
  const checking=look!=null;
  const dir=coming?-1:1;
  const pt=onPath(path,f);
  let action='walk';
  if(checking){
    const q=clamp(Math.min(look,12-look)/4);
    pt[0]+=q*5;pt[1]-=q*9;
    pt[2]=look<6?-1:-.5;pt[3]=look<6?-1:1;
    if(q===1)action='stand';
  }
  const at=[...groundPoint(pt),(pt[2]/2-pt[3])*dir,(pt[2]/2+pt[3])*dir];
  if(!carrying)drawBins();
  if(foodOnly&&carrying)wheelie(ctx,...groundPoint(pad.bin),light,bin);
  const actor=()=>{
    if(front)drawLocal(ctx,at,light,time,owners[i],action,reduced);
    else drawVenueVisitor(ctx,at,light,time,hallCrew[i],'walk',reduced,false,'hall');
    if(!carrying||f<.05)return;
    const carry=(point,kind)=>{
      const hide=clamp((1-f)*10),raised=kind==='food'?Math.round(hide*2):0;
      const end=path.at(-1);
      const x=pt[0]+(point[0]-end[0])*(1-hide)+(kind==='food'?3:-4)*hide;
      const y=pt[1]+(point[1]-end[1])*(1-hide)+hide;
      wheelie(ctx,...groundPoint([x,y]),light,kind,raised);
    };
    // The porch hides carried objects behind its near jamb as well.
    const [x,y]=northDoor[1],mask=!front&&pt[0]>x-6&&ctx.clip;
    if(mask){
      ctx.save();ctx.beginPath();ctx.rect(x-16,y-24,20,44);ctx.clip();
    }
    if(!foodOnly)carry(pad.bin,bin);
    if(food)carry(pad.food,'food');
    if(mask)ctx.restore();
  };
  if(front)passDoor(ctx,door,pt,light,actor);
  else actor();
}

export function drawBinCheck(ctx,event,light){
  for(const i of [1,2]){
    const bin=i===2?event.wrong:event.bin;
    household(ctx,true,i,i===2?{bin,person:{f:1,look:5}}:{bin},light,0,true);
  }
}

function present(ctx,road,minute,light,front,time,reduced,pose){
  const street=road.parish;
  for(const home of street.bins.homes){
    render(home,street.truck);
    if(home.garden)render(home.garden,street.gardenTruck);
  }
  function render(event,lorry){
    const {round,age}=event;
    if((round.key==='south')!==front||age< -1||age>3||!visible(ctx,...round.at))return;
    for(let index=0;index<round.stops.length;index++){
      const i=event.houses?.[index]??index;
      const state=binAt(event,i,minute);
      if(!state)continue;
      const lifting=lorry?.index===index&&lorry.stage>0&&age===0;
      if(!lifting){
        household(ctx,front,i,state,light,time,reduced);
        continue;
      }
      const pad=kerb(front,i,event.bin);
      const p=clamp(lorry.stage/7.8),progress=Math.min(p,1-p);
      const arrive=clamp(progress/.14),approach=clamp((progress-.14)/.23),raised=clamp((progress-.37)*11);
      const [cx,cy,cu,cv]=pose('S',lorry);
      // Tip the wheelie at the rear. A second worker carries the caddy
      // to the separate food compartment immediately behind the cab.
      const lift=(point,kind,along,across,n)=>{
        const [a,b]=groundPoint(point);
        const x=a+(cx+cu*along+cv*across-a)*approach;
        const y=b+(cy+cv*along-cu*across-b)*approach;
        const food=kind==='food';
        const z=food?Math.round(3*clamp(approach*3)+4*raised):Math.round(8*raised);
        const back=food?11:-10;
        const wx=(1-arrive)*(cx+cu*back)+arrive*(x-3*cu+cv*3);
        const wy=(1-arrive)*(cy+cv*back)+arrive*(y-3*cv-cu*3);
        worker(ctx,wx,wy,light,time,n,raised?'wave':'walk',reduced);
        wheelie(ctx,x,y,light,kind,z);
      };
      lift(pad.bin,state.bin,-22,3,1);
      if(state.food)lift(pad.food,'food',7,8,0);
      else if(pad.food)worker(ctx,...groundPoint(pad.food),light,time,0,'stand',reduced);
      else worker(ctx,cx+cu*8+cv*11,cy+cv*8-cu*11,light,time,0,'stand',reduced);
    }
  }
}
const worksVan=[-117,-593,0,1];
const worksLights=[[-104,-641,'S'],[-148,-477,'N']];
const worksCrew=[[-116,-569],[-111,-551]];
const cones=Array.from({length:14},(_,i)=>[-126+Math.max(0,2-i,i-11)*4,-612+8*i]);

// Follow the diagonal line of cones in projected pixels. Keep the open
// lane and nearby fields outside the target, even at the wider zoom.
const targets=[
  ...cones.map(([u,v])=>[...position(u,v,4),8]),
  ...worksCrew.map(([u,v])=>[...position(u,v,7),14]),
  ...worksLights.flatMap(([u,v])=>[4,15].map(z=>[...position(u,v,z),8])),
  [...position(worksVan[0],worksVan[1],7),18],
  [...position(-114,-539),11],
];
export function hitsRoadworks(x,y,scale){
  return targets.some(([a,b,r])=>(x-a)**2+(y-b)**2<=Math.max(r,12/scale)**2);
}

export function drawRoadworks(ctx,signal,light=1,t=0,reduced=true){
  if(signal==='off'||!visible(ctx,-126,-554))return;
  function mark(u,v,c,w,h,z=0){
    ctx.fillStyle=c;ctx.fillRect(...position(u,v,z),w,h);
  }
  function lightHead(u,v,dir) {
    const [x,y]=position(u,v);
    const green=signal===dir;
    ctx.fillStyle='#232735';ctx.fillRect(x-5,y-1,10,3);ctx.fillRect(x-1,y-18,2,18);ctx.fillRect(x-3,y-20,6,12);
    ctx.fillStyle='#f5c53c';ctx.fillRect(x-3,y-4,6,3);
    ctx.fillStyle=green?'#662c2c':'#ff4b33';ctx.fillRect(x-2,y-19,4,3);
    ctx.fillStyle='#865823';ctx.fillRect(x-2,y-15,4,2);
    ctx.fillStyle=green?'#7aff73':'#235750';ctx.fillRect(x-2,y-12,4,3);
    ctx.fillStyle=green?'#e8ffb9':'#ffe5a7';ctx.fillRect(x-1,y-(green?11:18),2,1);
  }
  for(let i=0;i<32;i++){
    mark(-121,-566+i,'#624735',9,2);
    mark(-119,-565+i,'#302c30',5,1);
    mark(-110+Math.sin(i)*2,-566+i,'#926743',4,2,1);
  }
  for(let i=0;i<3;i++)mark(-114,-571+12*i,'#6aafbe',6,4,1);
  for(const [u,v] of cones) {
    mark(u-2,v,'#313340',6,2);mark(u-1,v,'#f35a15',4,5,5);
    mark(u,v,'#fff6d5',2,2,5);mark(u,v,'#f57a13',2,2,7);
  }
  drawLocalVehicle(ctx,worksVan,light,t,{kind:'van',length:24,colour:0,speed:0},reduced);
  if(!reduced&&t%1.2<.42)mark(worksVan[0],worksVan[1],'#ffb42c',3,2,15);
  worker(ctx,...worksCrew[0],light,t,0,!reduced&&t%7<2?'wave':'stand',reduced);
  worker(ctx,...worksCrew[1],light,t,1,'talk',reduced);
  for(const head of worksLights)lightHead(...head);
}
export function drawStreet(ctx,road,village,light,front,t,reduced,pose) {
  const street=road.parish;
  if(!front)drawRoadworks(ctx,street.signal,light,t,reduced);
  if(street.field.working&&village.minute>street.field.time-20){
    const beet=street.field.crop==='Beet';
    if(front!==beet){
      const [u,v]=beet?[590,-94]:[-138,209];
      if(visible(ctx,u,v)){
        ctx.fillStyle='#61452da0';
        for(let i=0;i<63;i++){
          const a=(i*29%81)-40,b=Math.sin(i*32)*3+(i%2?11:5);
          const p=beet?[u+a,v-b]:[u-.64*a+b,v+.77*a+b];
          ctx.fillRect(...position(...p),i%4+1,1+i%2);
        }
      }
    }
  }
  present(ctx,road,village.minute,light,front,t,reduced,pose);
}
