import {calendarDay,validDate} from './dates.mjs';
import {groundPoint,pixelsAt,seedFor} from './postbox.mjs';
import {position} from './geometry.mjs';
import {bays} from './parked.mjs';
import {drawLocal} from './local-people.mjs';

// One outing per fortnight, tied to the village calendar. The dog, the
// people and the number of quite unsuccessful catches are all fictional.
// The meadow is south of the hotel drive, away from the wedding and roads.
const view=[...groundPoint([352,697]),5,2,142];
export function dogDay(iso){
  if(!validDate(iso))return null;
  const index=Math.floor(Date.parse(iso)/86400000)%14;
  const seed=seedFor(calendarDay(iso,-index),907);
  if(index!==seed%14)return null;
  return {iso,minute:592+(seed>>>11)%235,at:view};
}
export function nextDog(iso){
  if(!validDate(iso))return null;
  for(let i=0;i<28;i++){
    const visit=dogDay(calendarDay(iso,i));
    if(visit)return visit;
  }
  return null;
}

const people=[
  {id:194,coat:'#c34844',cut:'ponytail',hair:1,skin:1},
  {id:195,coat:'#34767e',style:'bag',hair:5,skin:0,cut:'bob'},
  {id:196,coat:'#d89b27',style:'cap',hair:0,skin:3,cut:'short'},
  {id:197,coat:'#694c88',hair:4,skin:1,cut:'beard'}
];
// Door ends are tied to the actual vehicles. Points are projected foot
// positions so the walkers use the empty spaces between two marked bays.
const parking=[1,0,3,4];
const garaged=parking.map(i=>{
  const [u,v]=bays[i];
  const [x,y]=position(u,v);
  return [x-4,y+2];
});
const routes=[
  [[.5,...garaged[0]],[2.5,285,688],[6,307,701],[8,308,701,'wave'],
    [12,337,701],[16,368,697],[19,388,690],[21,388,690,'wave'],
    [25,355,695],[28,339,700],[31,352,715],[35,385,726],
    [38,390,728],[41,390,728,'wave'],[47,390,728,'sit'],
    [52,346,718],[59,298,697],[61.5,282,686],[63.5,...garaged[0]]],
  [[3,...garaged[1]],[5,270,698],[9,295,712],[12,314,717],[16,338,718],
    [19,339,718,'stand'],[21,339,718,'wave'],[23,328,708],[27,322,707],
    [31,322,707,'wave'],[37,343,729],[40,369,735],[45,369,735,'stand'],
    [51,321,727],[55,292,711],[58,271,699],[60,...garaged[1]]],
  [[7,...garaged[2]],[9,332,667],[12,352,677],[17,382,677],
    [21,373,680],[23,355,675],[25,355,675,'wave'],[29,381,688],
    [34,393,712],[39,397,715,'stand'],[42,397,715,'wave'],[45,397,715,'stand'],
    [51,363,685],[55,332,667],[57,...garaged[2]]],
  [[10,...garaged[3]],[12,349,658],[16,391,658],[18,415,674],[21,412,699],
    [25,412,699,'wave'],[29,404,692],[31,426,695],[34,423,708],[38,416,723],
    [42,416,723,'stand'],[44,416,723,'wave'],[49,392,684],
    [54,350,659],[56,...garaged[3]]],
  [[1.4,...garaged[0]],[2.5,289,686],[6,318,703],[9,362,704],
    [10,364,704,'sniff'],[12,388,684],[14,409,682],[16,424,712],
    [18,395,725],[20,366,713],[22,340,689],[23,331,684],
    [24,330,684,'sniff'],[26,361,697],[28,395,706],[30,410,713],
    [31,410,713,'sniff'],[32.5,399,681],[34,366,672],
    [36,341,689],[39,367,709],[41,375,718],[42,375,718,'sniff'],
    [44,381,727],[47,381,727,'sit'],[52,335,718],[59,290,699],
    [61.5,276,688],[62.7,...garaged[0]]]
];
const clamp=x=>Math.min(1,Math.max(0,x));
const dog=4;
export function dogActors(t){
  const actors=[];
  for(const [id,route] of routes.entries()){
    if(t<route[0][0]||t>route.at(-1)[0])continue;
    const index=route.findIndex((a,i)=>i&&a[0]>=t);
    const [start,x,y]=route[index-1],[end,u,v,action='walk']=route[index];
    const s=(t-start)/(end-start);
    const age=Math.min(t-route[0][0],route.at(-1)[0]-t);
    // Crouch into the footwell, then close the door from the inside.
    actors.push({id,x:x+(u-x)*s,y:y+(v-y)*s,dx:u-x,dy:v-y,action,age,
      rise:clamp(age/(id===dog?.5:.9))});
  }
  const pet=actors.find(a=>a.id===dog);
  for(const p of actors){
    if(p.action!=='walk'&&pet){
      p.dx=p.id===dog?(t>40?1:-1):pet.x-p.x;
      p.dy=p.id===dog?0:pet.y-p.y;
    }
  }
  return actors;
}

// A small tricolour terrier. The folded ears, tail, red collar and white
// socks stay identifiable when the dog doubles back through the helpers.
function terrier(ctx,actor,light,time,reduced){
  const {x,y,dx,action}=actor,side=dx<0?-1:1;
  const p=pixelsAt(ctx,light);
  const brown=0xb86932,dark=0x322833,cream=0xffefd4,ink=0x161929;
  const sit=action==='sit',still=sit||action==='sniff';
  const gait=still||reduced?0:Math.sin(time*18);
  const stride=Math.round(gait*1.5);
  const hop=gait>.55?1:0;
  const wag=reduced?0:Math.round(Math.sin(time*(sit?16:11)));
  const dot=(a,b,c,w=1,h=1)=>p(x+side*a+(side<0?1-w:0),y-b-hop,c,w,h);
  ctx.fillStyle='#24303b56';ctx.fillRect(Math.round(x)-5,Math.round(y),11,1);
  if(sit){
    dot(-3,1,cream,4,2);dot(-4,2,brown,4,2);dot(-5,1+wag,cream,2);
  }else{
    dot(-4,4+wag,brown,2);dot(-5,5+wag,cream,2);
    dot(-3+stride,2,0xd5b889,1,3);dot(-2-stride,2,cream,1,3);
  }
  dot(2-stride,2,0xd5b889,1,3);dot(3+stride,2,cream,1,3);
  dot(-3,4,cream,7,3);dot(-3,4,brown,2,2);dot(-1,4,dark,3,2);
  const dip=action==='sniff'?2:0;
  dot(2,5-dip,0xe23931,2,2);
  dot(3,6-dip,brown,3,3);dot(3,6-dip,dark,1,3);
  dot(5,5-dip,ink);dot(5,4-dip,cream,3,2);dot(7,4-dip,ink);
}

function door(ctx,index,light,t){
  const route=routes[index];
  const age=Math.min(t-route[0][0]+.45,route.at(-1)[0]+.45-t);
  if(age<0||age>2.6)return;
  const amount=clamp(Math.min(age*2,(2.6-age)*1.4));
  const [x,y]=garaged[index],p=pixelsAt(ctx,light);
  const colour=[0x3c79ac,0x46556c,0xecece3,0xcc3b37][index];
  if(amount>.3)p(x-2,y-7,0x172636,5,6);
  for(let i=0;i<5;i++){
    const a=x+2-i,b=y+Math.round(1-i*.5+amount*i);
    p(a,b-7,0x234357,1,6);p(a,b-7,colour);
    p(a,b-4,colour,1,3);p(a,b-1,0x222834);
  }
}

function leash(ctx,a,b,light,t){
  if(!a||!b||t<2.2||t>61.7||(t>6.4&&t<45))return;
  const p=pixelsAt(ctx,light);
  const x=a.x+Math.sign(b.x-a.x)*3,y=a.y-(a.action==='sit'?4:7);
  const r=b.x+Math.sign(b.dx)*2,s=b.y-4;
  for(let i=0;i<=14;i++){
    const f=i/14;
    p(x+(r-x)*f,y+(s-y)*f+6*f*(1-f),0x353c41);
  }
}

export function drawLooseDog(ctx,village,light,seconds,reduced){
  const {e,f}=ctx.getTransform();
  if(440+e<0||247+e>ctx.canvas.width||751+f<0||627+f>ctx.canvas.height)return;
  const visit=dogDay(village.iso);
  if(!visit)return;
  const t=village.minute-visit.minute;
  if(t<0||t>64)return;
  const actors=dogActors(t);
  for(let i=0;i<4;i++)door(ctx,i,light,t);
  leash(ctx,actors.find(a=>a.id===0),actors.find(a=>a.id===dog),light,t);
  for(const a of actors.sort((a,b)=>a.y-b.y)){
    if(a.rise<=0)continue;
    if(a.rise<1){
      ctx.save();
      ctx.beginPath();
      ctx.rect(Math.round(a.x)-9,Math.round(a.y)-16,19,Math.ceil(17*a.rise));
      ctx.clip();
    }
    if(a.id===dog)terrier(ctx,a,light,seconds,reduced);
    else{
      const [u,v]=groundPoint([a.x,a.y]);
      // The coat, bag and walking cycle match the rest of the village.
      const dx=a.dx/2-a.dy,dy=a.dx/2+a.dy;
      drawLocal(ctx,[u,v,dx,dy],light,seconds,people[a.id],a.action,reduced);
    }
    if(a.rise<1)ctx.restore();
  }
}
