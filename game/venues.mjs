import {position} from './geometry.mjs';
import {hotelDoor as lobby} from './hotel-path.mjs';
import {hotelDrive} from './park.mjs';
import {weekday,ordinal} from './parish.mjs';
import {drawLocal} from './local-people.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';

// Published meetings at the hall, with six Monday evenings a year.
// https://amber-hill.parish.lincolnshire.gov.uk/homepage/meeting-dates
// https://amber-hill.parish.lincolnshire.gov.uk/council-business
// https://amber-hill.parish.lincolnshire.gov.uk/council-business/minutes-2025-26
const meetings=new Set(['2025-07-14','2025-09-15','2025-11-17','2026-01-19','2026-03-16','2027-01-18','2027-03-15']);
// Past events inform the variety, time of day and props. No live booking feed.
// https://www.lincolnshireworld.com/whats-on/things-to-do/a-model-way-to-support-the-lincs-and-notts-air-ambulance-1556214
// https://www.lincolnshireworld.com/news/model-show-at-hubberts-bridge-794440
// https://lincolnshire-south.thewi.org.uk/__data/assets/pdf_file/0007/634426/202303-lsfwi_newsletter_march_2023.pdf#page=6
// https://www.mahecas.org/international-food-tasting/
// https://www.thebettajivereview.com/the-bettajive-review-magazine-21.html
// https://www.needadisco.com/venuedetails.php?v=57417-Hubberts-Bridge-Community-Centre-Boston.php
const bookings={
  '2015-06-20':'food','2020-02-16':'models','2023-07-14':'craft',
};
const times={
  council:[19*60,20*60+15], models:[10*60,16*60], craft:[10*60,15*60],
  food:[13*60,19*60], dance:[19*60+30,22*60+45], party:[14*60,16*60+30]
};
function hash(key){
  let n=Math.imul(key^(key>>>16),0x45d9f3b);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return (n^(n>>>16))>>>0;
}

// Repeat visits outside published dates, and all private functions, are simulated.
// Boston West's wedding grounds and photography: https://cherishedweddingvenues.com/venues/boston-west
export function venueDay(iso){
  const day=ordinal(iso),dow=weekday(iso),month=Number(iso.slice(5,7)),date=Number(iso.slice(8));
  const seed=hash(day),third=date>=15&&date<=21;
  const closed=(month===12&&date>=24&&date<=26)||(month===1&&date===1);
  const known=meetings.has(iso);
  let kind=known?'council':bookings[iso];
  if(!kind&&!closed){
    if(dow===1&&month%2&&third&&iso!=='2025-07-21')kind='council';
    else if(dow===0&&month===2&&third)kind='models';
    else if(dow===5&&month===7&&date>=8&&date<=14)kind='craft';
    else if(dow===6&&month===6&&third)kind='food';
    else if((dow===6||dow===5)&&seed%5===0)kind='dance';
    else if((dow===6||dow===0)&&seed%4===1)kind='party';
    else if(dow===3&&seed%4===2)kind='craft';
  }
  const hall=kind?{kind,start:times[kind][0],end:times[kind][1],listed:known||!!bookings[iso]}:null;
  // Draw the entire weekend from one number so there is at most one wedding.
  const weekend=day+((6-dow+3)%7)-3;
  const draw=hash(weekend+127);
  const chosen=draw%10===0?5:draw%10===1?0:6;
  const season=month>=4&&month<=9;
  const wedding=!closed&&dow===chosen&&Math.floor(draw/10)%100<(season?45:18)
    ?{start:720+(seed%5)*30,theme:seed%3}:null;
  return {seed,hall,wedding};
}

const coats=['#7c5c8b','#3e8299','#7b7c4a','#d4a14e','#4f566b','#b95034','#698d56','#c77185'];
const themes=[['#af6994','#f4aace','#a1325c'],['#58918a','#9de1d2','#1a5c61'],['#8574bb','#bbb5f3','#573f89']];
const dark='#282532',white='#fff9e5';
const clamp=f=>Math.min(1,Math.max(0,f));
function walk(p,a,b){
  const f=clamp(p);
  return [a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1]),b[0]-a[0],b[1]-a[1]];
}
function point(ctx,[u,v],light){
  const [x,y]=position(u,v);
  return (a,b,c,w=1,h=1)=>{
    const alpha=ctx.globalAlpha;
    ctx.globalAlpha*=.63+.37*light;
    ctx.fillStyle=c;
    ctx.fillRect(x+Math.round(a),y+Math.round(b),w,h);
    ctx.globalAlpha=alpha;
  };
}
function visitor(id,style='normal',colour=coats[id%8]){
  return {id,style,coat:colour,hair:(id*3+1)%7,skin:[0,1,3,1,0,2,4,1,2][id%9]};
}
// Both doorways face west. Their glass and opening mechanisms differ.
const porch={at:[-74,-376],sign:1,inside:[-62,-376],path:[[-84,-376]]};
const openings=new WeakMap();
function doorway(ctx,door,light,amount=0){
  const hall=door===porch,dir=door.sign;
  const open=Math.round(8*amount);
  const [x,y]=position(...door.at);
  const night=light<.58;
  const frame=night?'#677482':hall?'#f5e8be':'#c7d7d6';
  const edge=night?'#1e2533':'#33444b';
  const glass=night?'#283951':hall?'#43646b':'#597b89';
  const rail=night?'#51677b':'#b5cbc7';
  // Follow the one-pixel stair steps of the existing brick and glass.
  for(let i=-5;i<=5;i++){
    const a=x+i*dir,b=y+Math.round(i/2);
    const strip=(z,h,c)=>{ctx.fillStyle=c;ctx.fillRect(a,b-z,1,h);};
    strip(17,18,edge);
    strip(16,1,frame);
    if(Math.abs(i)===5)continue;
    if(Math.abs(i)===4){strip(15,15,frame);continue;}
    const exposed=hall?i+4<=open:Math.abs(i)*2<open;
    if(exposed){
      strip(15,15,night?'#f5bc70':'#292b33');
      strip(2,2,night?'#ffe09a':'#756356');
      if(night){
        for(let j=1;j<=8;j++){
          ctx.fillStyle=j<4?'#ffcd7559':'#ffb65025';
          ctx.fillRect(a-j*dir,b+Math.round(j/2),1,1);
        }
      }
    }else{
      strip(14,13,glass);
      strip(14,2,night?'#3e5369':'#89a6aa');
      strip(6,1,rail);
      if(hall)strip(4,4,edge);
      if(hall?i===open-3:Math.abs(i)===Math.ceil(open/2)){
        strip(15,15,edge);
        strip(8,3,night?'#edc77a':'#fae09b');
      }
    }
  }
}

// The closed doors are permanent even on days with no bookings. Render
// openings only once per group, wide enough for the last person through.
export function drawVenueDoors(ctx,light){
  const {e,f}=ctx.getTransform();
  openings.set(ctx,new Map());
  for(const door of [porch,lobby]){
    const [x,y]=position(...door.at);
    if(x+e>=-16&&x+e<=ctx.canvas.width+16&&y+f>=-12&&y+f<=ctx.canvas.height+20)
      doorway(ctx,door,light);
  }
}
function crossing(ctx,p,door,light,reduced){
  const depth=p[0]-door.at[0],v=p[1]-door.at[1];
  if(Math.abs(v)>.5||depth<=-10)return null;
  if(depth>=12)return door;
  const amount=reduced?1:clamp(Math.min((depth+10)/6,(12-depth)/3));
  const frame=openings.get(ctx);
  if(amount>(frame?.get(door)||0)){
    doorway(ctx,door,light,amount);
    frame?.set(door,amount);
  }
  return depth>=-4?door:null;
}
function entrant(ctx,door,draw){
  if(!door||!ctx.clip){draw();return;}
  // The near jamb and lintel mask progressively more of the moving person,
  // including hats, the wedding dress train, bags and carried trays.
  const [x,y]=position(...door.at);
  ctx.save();
  ctx.beginPath();
  for(let i=-16;i<=3;i++)ctx.rect(x+i*door.sign,y+Math.round(i/2)-15,1,36);
  ctx.clip();
  draw();
  ctx.restore();
}
export function drawVenueVisitor(ctx,pose,light,time,who,action,reduced,shopping=false,place){
  const door=crossing(ctx,pose,place==='hall'?porch:lobby,light,reduced);
  entrant(ctx,door,()=>drawLocal(ctx,pose,light,time,who,action,reduced,shopping));
}
// Share the same route in both directions. The short final leg is always
// square to the threshold, clear of the hedge and the porch side wall.
function excursion(door,target,f,returning=false){
  return along([door.inside,...door.path,target],f,returning,door);
}
function along(path,f,returning=false,door){
  const lengths=path.slice(1).map(([u,v],i)=>Math.hypot(u-path[i][0],v-path[i][1]));
  let d=clamp(returning?1-f:f)*lengths.reduce((a,b)=>a+b,0);
  for(let i=0;i<lengths.length;i++){
    if(d>lengths[i]&&i<lengths.length-1){d-=lengths[i];continue;}
    const p=walk(d/(lengths[i]||1),path[i],path[i+1]);
    if(returning){p[2]*=-1;p[3]*=-1;}
    if(door&&i===0)p.door=door;
    return p;
  }
}

// Stand up on the far side of the parked car before walking away. Paint
// the emerging head first and let the car occlude the body on the way up.
function fromCar([u,v],destination,f,seat=[u+1,v-5]){
  const p=walk((f-.16)/.84,seat,destination);
  if(f<.16)p.seat=clamp(f/.16);
  return p;
}
function passenger(ctx,p,draw){
  if(p.seat==null||!ctx.clip){draw();return;}
  const [x,y]=position(p[0],p[1]),rise=Math.round(18*(1-p.seat));
  ctx.save();
  ctx.beginPath();ctx.rect(x-12,y-19,25,20-rise*.5);ctx.clip();
  ctx.translate(0,Math.round(rise/2));
  draw();
  ctx.restore();
}

// Small painter's list to let guests walk in front of and behind each other.
function stage(ctx,light,t,reduced){
  const items=[];
  function place(p,draw){
    items.push([p[1]-p[0],draw]);
  }
  function person(p,who,action,details){
    const door=p.door&&crossing(ctx,p,p.door,light,reduced);
    place(p,()=>entrant(ctx,door,()=>passenger(ctx,p,()=>{
      drawLocal(ctx,p,light,t,who,action,reduced);
      if(details)details(point(ctx,p,light),p[2]+p[3]>=0?1:-1);
    })));
  }
  function car(p,colour,speed,ribbon=false,opacity=1,reversing=false){
    place(p,()=>{
      const alpha=ctx.globalAlpha;
      ctx.globalAlpha*=opacity;
      drawLocalVehicle(ctx,p,light,t,{kind:'car',length:22,colour,speed,parked:speed===0,reversing},reduced);
      if(ribbon){
        // Fasten the ribbons to the bonnet as the car turns down the drive.
        const d=point(ctx,p,light),len=Math.hypot(p[2],p[3]);
        const q=(p[2]+p[3])/len,r=(p[3]-p[2])/len;
        for(const side of [-1,1])for(let i=0;i<=10;i++){
          const a=10-i/2,b=side*i*.4;
          d(q*a+r*b,(r*a-q*b)/2-5,white);
        }
        d(q*10-1,r*5-6,'#e397af',3,2);d(q*10,r*5-5,white);
      }
      ctx.globalAlpha=alpha;
    });
  }
  return {person,car,place,paint(){items.sort((a,b)=>a[0]-b[0]);for(const [,draw] of items)draw();}};
}

function prop(kind,i){
  return (d,side)=>{
    const a=side>0?-6:2;
    if(kind==='council'){
      d(a,-6,'#613f31',5,4);d(a+1,-6,'#faf1ce',4,3);d(a+2,-5,'#898b83',2);
    }else if(kind==='models'){
      d(-5,-6,'#765130',12,2);d(-4,-7,'#8aad55',10);
      d(-3,-9,'#cb5036',4,2);d(1,-9,'#345a66',4,2);d(-3,-10,dark);
    }else if(kind==='food'){
      d(-4,-6,'#83644a',10,2);d(-4,-7,white,10);d(-3,-8,'#b6572c',4);
      d(2,-9,'#79a539',3,2);d(2,-8,'#f29c37',2);
    }else if(kind==='craft'){
      d(a,-6,'#856140',6,4);d(a,-6,'#c69256',5,3);d(a+3,-9,dark,1,3);
      d(a,-7,'#cb404e',3,2);d(a+3,-7,'#fbd869',2,2);d(a+1,-8,'#86c3a9',2);
    }else if(kind==='party'){
      d(a,-7,coats[(i+2)%8],6,5);d(a+2,-7,white,1,5);d(a,-6,white,6);
    }
  };
}

function hallVisit(ctx,s,hall,seed,m,light,reduced){
  const {start,end,kind}=hall;
  const group=[[-86,-373],[-83,-364],[-89,-382],[-83,-387]];
  if(light<.8&&m>=start-23&&m<end+21){
    // The side windows in ground.png are normally dark. Leave the lights on
    // until the last person has cleared up, including the odd late departure.
    ctx.save();ctx.globalAlpha=1-light;
    for(let i=0;i<4;i++){
      const u=-58+23*i;
      for(let a=1;a<=10;a++){
        if(a===6)continue;
        const [x,y]=position(u+a,-346,9);
        ctx.fillStyle=i%2?'#ffc768':'#ffd68e';
        ctx.fillRect(x,y,1,3);
      }
    }
    ctx.restore();
  }
  const social=kind==='dance'||kind==='party';
  // Park in the gaps on the paved forecourt. The two cars by the side wall
  // use the marked parking spaces and always have clear access.
  const bays=[[-92,-401],[-94,-337],[-82,-353]];
  for(const [i,bay] of bays.entries()){
    const age=m-(start-26+i*6),remaining=end+25-i*3.5-m;
    if(age<0||remaining<0)continue;
    const drive=Math.min(age,remaining);
    const p=walk(drive/3,[-108,bay[1]],bay);
    s.car([p[0],p[1],1,0],(seed+i*3)%5,drive<3?17:0);
  }
  if(kind==='party'||kind==='food'){
    const d=point(ctx,[-77,-366],light);
    const shift=reduced?0:Math.round(Math.sin(m*1.7));
    for(let j=0;j<3;j++){
      const offset=(j-1)*4;
      for(let y=0;y<14;y++)d((offset+shift)*y/14,-y,white);
      d(offset+shift-2,-16,coats[j+1],5,5);d(offset+shift-1,-17,coats[j+1],3,7);
      d(offset+shift-1,-16,white,2);
    }
  }
  if(kind==='models'&&m>=start-6&&m<end+5){
    // A model railway beside a real one. A tiny train runs round a portable
    // display which the last exhibitor takes back inside.
    const table=[-93,-381];
    s.place(table,()=>{
      const d=point(ctx,table,light);
      d(-9,0,'#27293366',20,2);
      for(const x of [-8,7])d(x,-5,'#51382a',2,6);
      d(-10,-6,'#87603c',21,3);
      d(-10,-7,'#799142',21,3);d(-8,-8,'#799142',17,5);
      d(-7,-7,'#494448',15,3);d(-6,-6,'#b2ad72',13);
      const angle=reduced?0:m*1.3;
      const x=7*Math.cos(angle),y=1.5*Math.sin(angle)-6;
      d(x-2,y-2,'#aa2027',4,2);d(x-1,y-3,dark,2);d(x-2,y,dark,4);
    });
  }
  // Family groups share cars. The last passenger is back in the car
  // before the driver backs out. Keep the way through the porch clear.
  const n=kind==='council'?8:10;
  for(let i=0;i<n;i++){
    const seat=[0,3,6,1,2,4,5,7,8,9][i];
    const bay=bays[Math.floor(seat/3)];
    const arrive=start-22+seat*2;
    const leave=end+(n-1-seat)*1.2;
    const inbound=m<start+10;
    const age=inbound?m-arrive:12-(m-leave)*1.2;
    if(age<0||age>=12)continue;
    const meet=group[i%4];
    const p=age<5?fromCar(bay,meet,age/5):excursion(porch,meet,(age-8)/4,true);
    const action=age>=5&&age<8?'talk':'walk';
    if(!inbound){p[2]*=-1;p[3]*=-1;}
    const who=visitor(100+i+seed%7,kind==='dance'&&i===0?'case':kind==='party'&&i%3===0?'child':'normal');
    s.person(p,who,action,i<3?prop(kind,i):null);
  }
  if(m<start+10||m>end-2)return;
  if(kind==='council'){
    // The last attendee doubles back for their folder.
    const f=m-start-11;
    if(f>=0&&f<12){
      const p=excursion(porch,[-93,-392],(f%6)/6,f>=6);
      s.person(p,visitor(100+seed%7),'walk',f>=6?prop(kind,0):null);
    }
    return;
  }
  const period=kind==='models'?26:38;
  const since=m-start-10-seed%6;
  const phase=since%period;
  if(since<0||phase>25||m-phase+25>end-2)return;
  for(let i=0;i<2;i++){
    const age=phase-i*2;
    if(age<0||age>23)continue;
    const pos=kind==='models'?group[1+i]:group[1-i];
    const here=age<4?excursion(porch,pos,age/4):excursion(porch,pos,(age-19)/4,true);
    let action=age<4||age>19?'walk':i?'talk':'stand';
    if(kind==='dance'&&action!=='walk'&&!reduced){
      here[0]+=Math.sin(age*1.4)*2;here[1]+=Math.cos(age*1.4)*2;
      action=Math.sin(age*1.4)>0?'wave':'walk';
    }
    const show=kind==='models'&&i===1;
    const style=(kind==='party'||show)&&i?'child':'normal';
    s.person(here,visitor(109+i+seed%7,style),action,
      i===0&&!social&&kind!=='models'?prop(kind,i):null);
  }
}

// The ceremony remains out of sight. Guests gather on the lawn south
// of the hotel while the photographer faces back towards the two wings.
const forecourt=[-252,-524];
const party=[[-216,-548],[-227,-548],[-238,-548],[-291,-535],[-282,-548],[-294,-548],[-249,-548]];
const couple=[[-271,-548],[-260,-548]];
// Wedding traffic is local scenery. The tree cover at the private entrance
// conceals the handover, leaving both simulated lanes on Langrick Road clear.
const drive=[...hotelDrive,[-305,-524],[-301,-519],[-295,-516]];
const pullIn=[drive.at(-1),[-262,-516],[-256,-517],[-252,-520],forecourt];
const backOut=[forecourt,[-252,-520],[-248,-517],[-243,-516],[-235,-516]];
// The wheels follow the drive. Use both sides of each bend to steer the body
// without a sudden quarter-turn, especially while reversing out of the bay.
function steer(path,f,span,reverse=false){
  const p=along(path,f),a=along(path,f-span),b=along(path,f+span);
  const sign=reverse?-1:1;
  return [p[0],p[1],(b[0]-a[0])*sign,(b[1]-a[1])*sign];
}
function weddingCar(s,age){
  if(age< -29||age>=66)return;
  const leaving=age>38,parked=age>=-1&&!leaving;
  let p,speed,opacity=1,reversing=false;
  if(age< -6||age>=43){
    const f=leaving?(66-age)/23:(age+29)/23;
    p=steer(drive,f,.025,leaving);
    speed=20;
    opacity=clamp((f-.025)*14);
  }else if(age<=38){
    p=steer(pullIn,clamp((age+6)/5),.07);
    speed=parked?0:9;
  }else if(age<40){
    p=steer(backOut,(age-38)/2,.15,true);
    reversing=true;
    speed=7;
  }else{
    p=walk((age-40)/3,backOut.at(-1),drive.at(-1));
    speed=17;
  }
  s.car(p,0,speed,!leaving,opacity,reversing);
}
function dress(colours,bride=false){
  return (d,side)=>{
    const [fabric,light,shade]=colours;
    d(-2,-9,fabric,5,5);d(-3,-5,fabric,7,4);d(-3,-4,shade,1,3);
    d(1,-7,light,1,5);d(-2,-6,light,5);
    if(bride){
      d(-4,-3,white,9,4);d(-6,-1,white,12,2);d(-7,0,'#dad5e8',12);
      d(-2,-15,white,5);d(-3,-14,white,2,3);d(-4,-12,'#eeeef4',2,5);
      d(-5,-8,'#dad5e8',2,4);d(-6,-6,'#eeeef4',2,4);
      d(side*4-1,-7,'#547649',3,3);d(side*4-2,-9,'#d84a6b',4,3);
      d(side*4-1,-10,'#ffadb1',2,3);d(side*4+1,-9,white);
    }else{
      d(-2,-15,light,5,2);d(-4,-14,fabric,9);d(-3,-16,fabric,3);d(2,-15,white);
    }
  };
}
function suit(d){
  d(-2,-9,dark,5,5);d(-1,-9,white,3);d(0,-8,white,1,2);
  d(2,-8,'#fb89a1');d(-1,-9,'#734b62');d(1,-9,'#734b62');
}
function weddingVisit(ctx,s,wedding,seed,m,light,reduced){
  const age=m-wedding.start,colours=themes[wedding.theme];
  const photo=age>=74&&age<120;
  const when=photo?age-74:age;
  const parked=age>=-1&&age<=38;
  weddingCar(s,age);
  if(parked){
    const step=Math.min(age+1,38-age)/2;
    const p=fromCar(forecourt,[-238,-531],step,[-246,-526]);
    if(age>36){p[2]*=-1;p[3]*=-1;}
    s.person(p,visitor(148,'cap','#2e3747'),step>=1?'stand':'walk');
  }
  // Reception guests come out in pairs. Leave enough time to walk back
  // through the doors before the next group photograph or the last taxi.
  if(age>=46&&!photo){
    const start=[46,120,168,216,303,356].find(at=>age>=at&&age<at+27);
    if(start==null)return;
    for(let i=0;i<2;i++){
      const t=age-start-i*2;
      if(t<0||t>=25)continue;
      const p=t<8?excursion(lobby,party[i+4],t/8):excursion(lobby,party[i+4],(t-17)/8,true);
      s.person(p,visitor(150+i,'normal',i?dark:colours[0]),t<8||t>17?'walk':'talk',i?suit:dress(colours));
    }
    return;
  }
  for(let i=0;i<party.length;i++){
    const first=photo?i*1.45:-25+i*2.5;
    const last=22+i*1.5;
    if(when<first||when>last+9)continue;
    const pos=party[i];
    const arrived=when>=first+8&&when<=last;
    const p=when<last?excursion(lobby,pos,(when-first)/8):excursion(lobby,pos,(when-last)/9,true);
    const child=i===3;
    if(arrived){
      p[2]=i%2?1:-1;p[3]=1;
      if(child&&!reduced){
        const play=clamp(Math.min(when-first-8,last-when));
        p[0]+=5*Math.sin(when*.85)*play;p[1]+=4*Math.sin(when*1.7)*play;
      }
    }
    const outfit=i%2?dark:colours[0];
    const guest=visitor(120+i+seed%5,child?'child':'normal',outfit);
    const action=!arrived||child?'walk':!photo&&when>7&&when<13?'wave':i%2?'talk':'stand';
    s.person(p,guest,action,child?null:i%2?suit:dress(colours));
  }
  for(let i=0;i<2;i++){
    const destination=couple[i];
    const start=i*1.7+(photo?2:0),leave=34+i*1.5;
    if(when<start||when>=leave+10)continue;
    const f=(when-start)/9;
    const p=when>=leave?excursion(lobby,destination,(when-leave)/10,true):
      photo?excursion(lobby,destination,f):fromCar(forecourt,destination,f,[-257,-522]);
    const moving=when<start+9||when>=leave;
    if(!moving){p[2]=1;p[3]=1;}
    const person=visitor(i?133:131,'normal',i?dark:white);
    person.cut=i?'short':'bun';
    s.person(p,person,moving?'walk':'stand',i?suit:dress([white,'#fff','#dddce0'],true));
  }
  if(!photo&&!reduced&&when>9&&when<15){
    const d=point(ctx,[-265,-548],light);
    for(let i=0;i<27;i++){
      const t=(when-9-(i%8)*.34)/3;
      if(t>=0&&t<=1)d((i%2?-1:1)*(14-i%7-t*17),-9-46*t*(1-t)+8*t,[white,colours[1],'#ffcc6e'][i%3],i%2+1);
    }
  }
  const first=photo?0:-7;
  if(when>=first&&when<42.5){
    const spot=[-276,-531];
    const p=when<32.5?excursion(lobby,spot,(when-first)/10):excursion(lobby,spot,(when-32.5)/10,true);
    const snap=when>11&&when<29;
    if(snap){p[2]=10;p[3]=-17;}
    s.person(p,visitor(141,'camera','#435469'),snap?'photo':when<first+10||when>=32.5?'walk':'stand');
  }
}

let cachedDate,events;
export function drawVenues(ctx,village,light,t,reduced){
  const {iso,minute}=village;
  if(iso!==cachedDate){
    cachedDate=iso;
    events=venueDay(iso);
  }
  const {hall,wedding,seed}=events;
  const meeting=hall&&minute>=hall.start-26&&minute<hall.end+25;
  const reception=wedding&&minute>=wedding.start-29&&minute<wedding.start+385;
  if(!meeting&&!reception)return;
  const {e,f}=ctx.getTransform();
  function visible(u,v,w,h){
    const [x,y]=position(u,v);
    return x+e>=-w&&x+e<=ctx.canvas.width+w&&y+f>=-h&&y+f<=ctx.canvas.height+h;
  }
  const s=stage(ctx,light,t,reduced);
  if(meeting&&visible(-87,-374,100,90))hallVisit(ctx,s,hall,seed,minute,light,reduced);
  if(reception&&visible(-255,-713,245,205))weddingVisit(ctx,s,wedding,seed,minute,light,reduced);
  s.paint();
}
