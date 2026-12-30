import {calendarDay} from './dates.mjs';
import {polls,fixtures} from './district.mjs';
import {postCottages,sill,passDoor,driveDoor as front} from './doors.mjs';
import {pixelsAt,onPath,walker,groundPoint,seedFor} from './postbox.mjs';
import {weekday,ordinal} from './parish.mjs';

const cap=q=>Math.max(0,Math.min(1,q));
const washer={id:156,coat:'#21517e',style:'cap',skin:0,hair:1};
const workView=[...groundPoint([1180,973]),5,2];
const start=537;
const cache=new Map();
export function washDay(iso){
  if(cache.has(iso))return cache.get(iso);
  if(cache.size>80)cache.clear();
  const sun=weekday(iso)===0,slot=Math.floor(ordinal(iso)/7);
  const job=sun&&slot%5===0?'paving':!sun&&seedFor(iso,737)%16===0?'car':null;
  cache.set(iso,job);
  return job;
}
export function nextWash(iso){
  for(let d=0;d<36;d++){
    const day=calendarDay(iso,d);
    if(washDay(day)==='paving')return {iso:day,minute:start+11,at:workView};
  }
}
function stroke(p,from,to,col,dash=1){
  const [x,y]=from,dx=to[0]-x,dy=to[1]-y;
  const n=Math.max(Math.ceil(Math.hypot(dx,dy)),1);
  for(let i=0;i<=n;i+=dash)p(x+dx*i/n,y+dy*i/n,col);
}

// Use game minutes, including on replay. During a break both feet and the
// clean edge of the drive stay exactly where he left them.
export function pavingPhase(age){
  let work=age,rest='';
  for(const [at,minutes,kind] of [[143,22,'tea'],[272,36,'tea'],[359,14,'hose']]){
    if(age<at)break;
    work-=Math.min(minutes,age-at);
    if(age<at+minutes)rest=kind;
  }
  const row=Math.min(6,Math.floor(work/50)),pass=cap((work-50*row)/25);
  const section=work%50;
  let travel=24*Math.min(section/25,2-section/25);
  if(work>=350)travel=work<367?0:work<385?16*(work-367)/18:
    work<406?16+Math.sin((work-385)*Math.PI*2/7)*1.2:16*cap((415-work)/9);
  const action=rest||(work<350?'clean':work<367?'inspect':work<385?'walk':
    work<406?'patch':work<415?'walk':'pack');
  return {row,pass,travel,action,patch:cap((work-385)/21)};
}

// K 2 Power Control shape, yellow body, open handle, black wheels and wand.
// https://www.kaercher.com/int/home-garden/pressure-washers/k-2-power-control-16736000.html
function sunday(ctx,v,weather,light,time,reduced){
  let job=washDay(v.iso),at=start;
  // A rare extra wash before forecast rain at the station. Never invent rain.
  if(!job&&weather?.rainAt&&weather.rainDate===v.iso&&weather.rainAt>540&&weather.rainAt<1080){
    job='car';at=weather.rainAt-42;
  }
  if(!job)return;
  const m=v.minute-at,drive=job==='paving',length=drive?487:29;
  if(m<0||!drive&&m>length+15)return;
  const p=pixelsAt(ctx,light);
  const walkIn=[sill(front,-9),sill(front,9),[1171,981]];
  const t=cap(m/7),exit=cap((m-length-8)/7);
  const foot=onPath(walkIn,exit>0?1-exit:t);
  if(m<7||!drive&&exit>0){
    passDoor(ctx,front,foot,light,()=>walker(ctx,foot,light,time,washer,'walk',reduced));
    return;
  }
  const age=m-7,phase=drive?pavingPhase(age):null,tea=phase?.action==='tea';
  const progress=cap(age/length),clock=reduced?0:time;
  const k=age%32,travel=phase?.travel??20*Math.max(0,Math.min(1,k/16,2-k/16,age/5,(length-age)/5));
  const x=1171+travel,y=981-travel*.27+Math.sin(travel*.09)*2;
  const nozzle=[x+3,y-2],tip=[x+5+Math.sin(clock*3)*1.4,drive?985-(phase.action==='patch'?3:phase.row)-Math.round((travel+1)*.28):y-9];
  if(drive){
    for(let i=0;i<27;i++)for(let j=0;j<7;j++){
      if(j>phase.row||j===phase.row&&i>Math.round(phase.pass*26))continue;
      if(j>=2&&j<=4&&i>=15&&i<=18&&i-15>=phase.patch*4)continue;
      p(1175+i,985-j-Math.round(i*.28),i%7===0||j%4===0?0x716b5e:0x91856b);
    }
    if(exit>0){
      if(exit<1)passDoor(ctx,front,foot,light,()=>walker(ctx,foot,light,time,washer,'walk',reduced));
      return;
    }
    stroke(p,[1167,978],[1160,975],0x507142);
    stroke(p,[1166,979],[1171,986],0x283138);
    const kink=phase.action==='hose';
    const bend=[1170+travel*.5,985-travel*.13+(kink?2:0)];
    stroke(p,[1171,986],bend,0x283138);
    if(kink){stroke(p,bend,[bend[0]+3,bend[1]+2],0x263542);stroke(p,[bend[0]+3,bend[1]+2],[bend[0]+2,bend[1]-1],0x263542);}
    stroke(p,bend,[x-1,y-5],0x283138);
    p(1164,971,0x2c343c,5,8);p(1165,972,0xc8bd9d,3,2);
    p(1164,974,0xf8c415,5,5);p(1165,975,0x252a30,3);
    p(1163,978,0x191e24,2,3);p(1168,978,0x191e24,2,3);
  }else{
    p(1165,976,0x226a93,5,5);p(1164,976,0x91dfef,7);
    if(age<length-3)for(let i=0;i<14*progress;i++)p(1178+i,968-Math.floor(i/2),0xe6faff,2,2);
  }
  walker(ctx,[x,y,1,drive?1:-1],light,clock,washer,tea?'talk':phase?.action==='walk'?'walk':'stand',reduced);
  if(tea){p(x+3,y-10,0xffede0,3,3);p(x+3,y-10,0xb46634,3);p(x+6,y-9,0xffede0);return;}
  if(drive&&phase.action!=='clean'&&phase.action!=='patch'){
    stroke(p,[x+1,y-7],[x+7,y-4],0x22262d);
    return;
  }
  if(drive){
    stroke(p,[x+1,y-7],nozzle,0x22262d);stroke(p,nozzle,tip,0xd2f5ff);
    for(let i=0;i<6;i++)p(tip[0]+Math.sin(i+clock*8)*3,tip[1]-Math.abs(Math.sin(i*7+clock*3))*3,0xc1e2ec);
  }else{
    const h=Math.sin(clock*6)*1.6;
    stroke(p,[x+1,y-9],[x+4,y-11+h],0x25466e);
    p(x+3,y-12+h,0xfee974,3,2);
  }
}

const fans=[{id:147,style:'normal',coat:'#ffb01d',skin:1,hair:2},{id:148,style:'cap',coat:'#1d2834',skin:0,hair:3}];
const voter={id:149,style:'bag',coat:'#9b4452',skin:0,hair:4};
const door=postCottages[2];
const south=[sill(door,-9),sill(door,9),[979,1170],[983,1187],[979,1222],[959,1324],[950,1366]];
export const matchView=[...groundPoint([970,1190]),7,2];
export function drawErrands(ctx,v,light,time,reduced,weather){
  const {e,f}=ctx.getTransform();
  if(1225+e>=0&&1150+e<=ctx.canvas.width&&1000+f>=0&&942+f<=ctx.canvas.height)
    sunday(ctx,v,weather,light,time,reduced);
  if(1015+e<0||920+e>ctx.canvas.width||1380+f<0||1130+f>ctx.canvas.height)return;
  const match=fixtures.get(v.iso),election=polls.has(v.iso);
  if(!match&&!election)return;
  const p=pixelsAt(ctx,light);
  const out=match?match.kick-68:1066,back=match?match.kick+147:1112;
  for(const [i,person] of (match?fans:[voter]).entries()){
    const age=v.minute-i*1.65;
    const home=age>=back,t=home?(age-back)/28:(age-out)/28;
    if(t<0||t>1)continue;
    const pt=onPath(home?[...south].reverse():south,t);
    passDoor(ctx,door,pt,light,()=>{
      walker(ctx,pt,light,time,person,'walk',reduced);
      const [x,y]=pt;
      if(match){
        // Tiny amber and black scarves, with the home shirt pinstripes.
        if(!i)for(let j=-1;j<=1;j+=2)p(x+j,y-8,0x45372c,1,3);
        for(let j=-3;j<=3;j++)p(x+j,y-10,j%3?0xffb81d:0x211f23,1,2);
        for(let j=0;j<5;j++)p(x+3,y-9+j,j%3?0xffb81d:0x211f23,2);
      }else if(!home)p(x+4,y-6,0xf1efda,4,3);
    });
  }
}
