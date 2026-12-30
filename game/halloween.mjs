import {cottages,passDoor,sill} from './doors.mjs';
import {groundPoint,onPath,pixelsAt,walker} from './postbox.mjs';
import {dailyRounds} from './rounds.mjs';
import {villageSun} from './weather.mjs';

// The families, their handmade costumes and their calls are fictional.
// Porch lantern reference, 2024 UK article, not a photograph of Station Road.
// https://www.tyla.com/news/how-to-avoid-trick-or-treaters-halloween-code-968587-20241023
export const halloweenView=[...groundPoint([1123,851]),6,2];
export const halloweenMinute=1074;

// Sills, gates and the pavement beside the white car in ground.png.
// The household in the second cottage sets out, then retraces its steps.
const home=cottages[1];
const inside=sill(home,-9),gate=[1118,868],step=[1126,869];
const sites=[
  {house:0,wait:[[1129,842],[1122,846],[1118,835]],via:[sill(home,4),step,gate,[1121,849],[1124,835]]},
  {house:2,wait:[[1110,917],[1103,923],[1106,905]],via:[[1123,836],[1120,851],gate,[1107,878],[1107,888],[1110,905]]},
  {house:3,wait:[[1104,972],[1097,976],[1102,957]],via:[[1108,914],[1104,935],[1102,958]]},
  {house:1,wait:[inside,inside,inside],via:[[1103,957],[1104,935],[1110,905],[1107,888],[1107,878],gate,step,sill(home,4)]}
];
// Match the neighbours from delivery-art. A second adult at home
// accompanies the children so the other can still take in parcels.
const grownUp={id:88,coat:'#2e97a0',skin:1,hair:2};
const kin=['#7e9059','#3f7886','#7c5a7e','#ab623c'].map((coat,i)=>({id:81+i,coat,skin:i,hair:i+1}));
const lanterns=[
  // First date in October, pumpkin position, candle out.
  [26,1137,832,1285],[28,1119,907,1303],[29,1112,961,1320],
  [30,1127,864,1266],[31,988,1073,1250],[31,966,1172,1270]
];
const clamp=f=>Math.min(1,Math.max(0,f));
let savedDate,stages;
function itinerary(iso){
  if(iso===savedDate)return stages;
  const jobs=dailyRounds(iso);
  let leave=1061,from=[inside,inside,inside];
  stages=sites.map(({house,wait,via},i)=>{
    let arrive=leave+[11,18,15,29][i];
    // Linger en route if the takeaway or a parcel is due at the same door.
    for(const j of jobs){
      if(j.house!==house||j.pub||j.box)continue;
      const first=j.start+j.approach,last=first+j.duration;
      if(arrive+10>first&&arrive<last+2)arrive=last+2;
    }
    const paths=from.map((point,n)=>[point,...via,wait[n]]);
    const stage={house,leave,arrive,paths,wait};
    leave=arrive+10;
    from=wait;
    return stage;
  });
  savedDate=iso;
  return stages;
}

function lantern(ctx,x,y,light,lit,seconds){
  const p=pixelsAt(ctx,lit?Math.max(.62,light):light);
  const flame=Math.sin(seconds*6.2+x)+.52*Math.sin(seconds*11+y);
  if(lit&&light<.9){
    ctx.fillStyle='#ff8d1e20';
    for(const radius of [10,7,4])for(let d=-5;d<=5;d++){
      const r=Math.round(radius*Math.sqrt(1-d*d/30));
      ctx.fillRect(x-r,y-4+d,r*2+1,1);
    }
  }
  p(x-3,y,0x4c2c25,7);
  p(x-2,y-7,0x944112,5,7);
  p(x-4,y-5,0xad3609,9,4);
  p(x-3,y-6,0xf6650a,7,5);
  p(x-2,y-6,0xff9b24,2,5);
  p(x+1,y-6,0xff8622,2,5);
  p(x,y-8,0x55742c,1,2);p(x+1,y-8,0x6a5026);
  const eyes=lit?(flame<-.7?'#ffca36':'#fff392'):'#462117';
  ctx.fillStyle=eyes;
  ctx.fillRect(x-2,y-5,1,2);ctx.fillRect(x+1,y-5,1,2);
  ctx.fillRect(x-2,y-2,4,1);ctx.fillRect(x-3,y-3,1,1);ctx.fillRect(x+2,y-3,1,1);
}

// Two pairs of trainers, a bedsheet and an oversized cardboard brim.
// The buckets swing with the arms and lift towards the sweet bowl.
function costume(ctx,pose,light,seconds,n,walking,asking){
  const [x,y,dx,dy]=pose,face=dx<0?-1:1;
  const pixel=pixelsAt(ctx,light);
  const dot=(a,b,c,w=1,h=1)=>pixel(x+face*a-(face<0?w-1:0),y-b,c,w,h);
  const foot=walking?Math.round(Math.sin(seconds*11+n)*1.6):1;
  const bob=walking&&Math.abs(foot)<1?1:0;
  dot(-3,0,0x243049,7);
  dot(-foot,3,0x27203d,2,4);dot(foot,3,0x393052,2,4);
  dot(-foot,0,0xd3352e,3);dot(foot,0,0xff5339,3);
  dot(foot+2,0,0xfff9d4);
  if(n===0){
    dot(-2,6+bob,0x503276,5,4);dot(-3,4+bob,0x783db7,7,2);
    dot(-1,6+bob,0xab60d6,3,4);dot(1,5+bob,0xffc444);
    dot(-2,10+bob,0x452829,5,4);
    dot(-3,9+bob,0xc46526,2,4);dot(-2,8+bob,0xe38a33,1,4);
    dot(0,9+bob,0xffc093,3,3);dot(2,9+bob,0x342535);
    dot(-4,11+bob,0x261b3c,10,2);dot(-2,13+bob,0x402557,6,3);
    dot(-2,12+bob,0xff922d,6);dot(-1,15+bob,0x533583,3,2);
    dot(-2,16+bob,0x72418d,3);dot(-3,15+bob,0x533583);
  }else{
    dot(-3,8+bob,0xb6b4cf,7,6);dot(-2,10+bob,0xfffdf2,5,7);
    dot(-1,11+bob,0xeeeff9,3);dot(2,9+bob,0xe5e2ee,2,6);
    for(const i of [-3,0,3])dot(i,3+bob,0xecebf5,1,2);
    dot(-3,6+bob,0xd1cddd,2,4);
    if(dy>=-1){dot(0,9+bob,0x201c31,1,2);dot(2,9+bob,0x201c31,1,2);}
  }
  const h=asking?7:5+bob;
  dot(3,h,0xf4ba89,2);
  dot(4,h-1,0x39223c,2);dot(3,h-2,0x39223c,4);
  dot(3,h-3,n===0?0xff842a:0xd8619c,4,2);
  dot(4,h-3,0xffc258);
}

function callers(ctx,v,light,seconds,reduced){
  const m=v.minute,porch=light+.52*(1-light);
  const party=[];
  let bowl;
  for(const [index,stage] of itinerary(v.iso).entries()){
    const {arrive,house,leave,paths,wait}=stage,age=m-arrive;
    if(m<leave||age>=14)continue;
    if(index<3&&age>=2.6&&age<9.8){
      const door=cottages[house];
      const depth=clamp(Math.min(age-2.6,9.8-age)/1.45);
      const point=sill(door,-9+depth*11);
      party.push([point,()=>passDoor(ctx,door,point,light,()=>{
        walker(ctx,[...point,age>8.35?1:-1,0],porch,seconds,kin[house],depth===1?'talk':'walk',reduced);
        if(depth===1){
          bowl=[point[0]-4,point[1]-7];
          const [x,y]=bowl,p=pixelsAt(ctx,porch);
          p(x-2,y,0x752353,5,2);p(x-1,y+1,0xd43c71,3);
          p(x-2,y-1,0xf2cf3e,2);p(x,y-1,0x4aaae8);p(x+1,y-1,0xff6e44);
        }
      })]);
    }
    for(let i=0;i<3;i++){
      const delay=i*2,elapsed=m-leave-delay;
      if(elapsed<0||age>=10+delay)continue;
      const moving=m<arrive+delay;
      if(index===3&&!moving)continue;
      const p=moving?onPath(paths[i],elapsed/(arrive-leave)):[...wait[i],1,0];
      const paint=()=>{
        const lit=moving?light+.2*(1-light):porch;
        if(i===2)walker(ctx,p,lit,seconds,grownUp,moving?'walk':'stand',reduced);
        else costume(ctx,p,lit,seconds,i,moving&&!reduced,!moving&&age>=4&&age<8);
      };
      party.push([p,()=>{
        if(index===0||index===3)passDoor(ctx,home,p,light,paint);
        else paint();
      }]);
    }
    if(index<3&&age>=4.8&&age<7.9&&!reduced){
      const child=age<6.4?0:1,dt=age-(child?6.4:4.8);
      if(dt<1.3)party.push([[0,Infinity],()=>{
        if(!bowl)return;
        const [a,b]=bowl,t=dt/1.3;
        const x=a+(wait[child][0]+4-a)*t,y=b+(wait[child][1]-4-b)*t-6*Math.sin(t*Math.PI);
        const p=pixelsAt(ctx,1);
        p(x-1,y,0xffdd66,3);p(x,y,child?0x63bdf0:0xf07091);
      }]);
    }
  }
  for(const [,draw] of party.sort(([a],[b])=>a[1]-b[1]))draw();
}

export function drawHalloween(ctx,village,light,seconds,reduced=false){
  const {iso,minute}=village,date=iso.slice(5);
  if(date<'10-26'||date>'10-31')return;
  const {e,f}=ctx.getTransform();
  if(1165+e<0||940+e>ctx.canvas.width||801+f>ctx.canvas.height||1195+f<0)return;
  const day=Number(date.slice(-2)),time=reduced?0:seconds,start=villageSun(iso).set;
  for(const [since,x,y,out] of lanterns){
    if(day>=since)lantern(ctx,x,y,light,minute>=start&&minute<out,time);
  }
  if(day===31&&minute>=1061&&minute<1240)callers(ctx,village,light,time,reduced);
}
