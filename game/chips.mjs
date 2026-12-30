import {calendarDay,validDate} from './dates.mjs';
import {weekday,ordinal} from './parish.mjs';
import {venueDay,drawVenueVisitor} from './venues.mjs';
import {position} from './geometry.mjs';
import {onPath,pixelsAt} from './postbox.mjs';

// A simulated private supper, not a published village round. Lincolnshire
// caterer The Hungry Plaice hires out two converted Mk2 Ford Transits.
// https://www.the-hungryplaice.uk/vintage-fish-and-chip-van-hire-lincolnshire
// https://www.the-hungryplaice.uk/vintage-fish-and-chip-van-hire-about-us
// Red and blue vans, gold brow lettering, grille and raised serving hatch:
// https://the-hungryplaice.uk/how-much-does-vintage-fish-and-chip-van-hire-cost
// https://the-hungryplaice.uk/wedding-vintage-fish-and-chip-van-hire
const arrive=17*60+45,leave=arrive+102;
const at=[-86,-341,7,2];
const clamp=f=>Math.max(0,Math.min(1,f));

function supper(iso){
  // Keep the working yard free for all of the hall's other bookings.
  if(weekday(iso)!==5||Math.floor(ordinal(iso)/7)%3!==0||
    ['01-01','12-24','12-25','12-26','12-31'].includes(iso.slice(5)))return null;
  const {hall,seed}=venueDay(iso);
  return hall?null:seed;
}

export function nextChips(iso,minute){
  if(!validDate(iso))return null;
  for(let day=(5-weekday(iso)+7)%7;day<=180;day+=7){
    const date=calendarDay(iso,day);
    if(!validDate(date))return null;
    if(supper(date)!==null&&(day||minute<=arrive+21)){
      return {iso:date,minute:arrive+21,at};
    }
  }
  return null;
}

const guests=['#805986','#417880','#b35841','#47754f','#445475','#9a3956','#e69140','#5a7db2','#9a8b54']
  .map((coat,i)=>({coat,id:i+87,hair:(i*3+1)%7,skin:[1,3,0,2,1,0,4,1,2][i]}));
const inside=[-62,-376],step=[-84,-376],counter=[-84,-329];
const exit=[inside,step,[-70,-356],[-69,-346],[-66,-338],[-66,-329]];
const back=[counter,[-84,-322],[-60,-322],[-60,-341],[-70,-342],[-70,-348],[-78,-357],step,inside];

// Times relative to receiving a portion. The cook works down the line.
// Guests advance one space per order and take the outside aisle back.
function customer(age,who){
  if(age< -21||age>=14)return null;
  if(age< -11)return {who,pose:onPath(exit,(age+21)/10),action:'walk'};
  if(age>=0)return {who,pose:onPath(back,age/14),action:'walk',chips:true};
  const advance=clamp((age+10)/1.5)+clamp((age+5)/1.5);
  const walking=advance%1!==0;
  return {who,pose:[-66-advance*9,counter[1],walking?-1:0,walking?0:-1],
    action:walking?'walk':age> -2?'talk':'stand'};
}

let cachedDate,booking;
export function chipFrame({iso,minute}){
  if(!iso||!(minute>=arrive&&minute<leave))return null;
  if(iso!==cachedDate){
    cachedDate=iso;
    booking=supper(iso);
  }
  if(booking===null)return null;
  const age=minute-arrive,edge=Math.min(age,leave-minute);
  const people=[];
  // Two sittings keep people walking opposite ways apart at the porch.
  for(let i=0;i<7;i++){
    const due=i<4?22+i*5:73+(i-4)*5;
    const guest=customer(age-due,guests[(booking+i)%guests.length]);
    if(guest)people.push(guest);
  }
  people.sort((a,b)=>(a.pose[1]-a.pose[0])-(b.pose[1]-b.pose[0]));
  return {blue:!!(booking%2),u:-70-20*clamp(edge/4),v:-340,hatch:clamp((edge-4)/2),people};
}


function transit(ctx,{u,v,blue,hatch},light,t){
  const [x,y]=position(u-15,v+5);
  const p=pixelsAt(ctx,light),warm=pixelsAt(ctx,.72+light*.28);
  const [paint,trim,shade,roof]=blue?[0x2767ae,0x508dcb,0x193d7b,0x397cc4]:[0xb72e2d,0xea5040,0x842327,0xd94336];
  const ink=0x191f2a,glass=0x364e62;
  const side=(a,z,c,w=1,h=1,pen=p)=>{
    for(let i=a;i<a+w;i++)pen(x+i,y-Math.round(i/2)-z,c,1,h);
  };
  const front=(a,z,c,w=1,h=1)=>{
    for(let i=a;i<a+w;i++)p(x-i,y-Math.round(i/2)-z,c,1,h);
  };
  const top=(a,b,z,c,w)=>{
    for(let j=0;j<10;j++)for(let i=a;i<b;i++)
      p(x+i-j,y-z-Math.round((i+j)/2),j===0?w:c);
  };
  ctx.fillStyle='#1c202958';
  for(let i=-2;i<30;i++)ctx.fillRect(x+i-3,y-Math.round(i/2)-5,1,8);
  front(1,5,ink,9,3);
  side(0,6,ink,30,4);
  side(1,8,paint,9,5);
  side(4,15,paint,7,10);
  side(10,17,shade,20,14);
  side(11,16,paint,18,13);
  for(const axle of [4,24]){
    side(axle-2,5,ink,5,5);side(axle-1,4,ink,3,5);
    side(axle-1,4,0x636570,3,3);side(axle,3,0xc6c2b3);
  }
  // Recessed front grille, black bumper and square lamps.
  front(0,8,shade,10,6);front(0,7,ink,10,4);
  front(2,6,0x6d7277,6);front(2,4,0x6d7277,6);
  front(4,6,0x355583,2);
  for(const i of [0,8]){
    front(i,7,0xffefbd,2,2);front(i,5,0xeb8527,2);
  }
  front(0,3,ink,10,2);front(3,3,0xdfdee0,4);
  top(0,4,8,paint,trim);
  // Tall screen, gold script on the brow and the shortened bonnet.
  for(let i=0;i<10;i++){
    const h=y-Math.round((i+4)/2);
    p(x+3-i,h-14,shade,1,7);
    if(i>0&&i<9)p(x+3-i,h-13,glass,1,5);
    if(i===3||i===7)p(x+3-i,h-12,0x84a8b9,1,3);
    p(x+4-i,h-16,paint,1,3);
    if(i>0&&i<9)p(x+4-i,h-15,0xffcf77,1,i%3===0?1:2);
  }
  top(4,30,17,roof,trim);
  side(4,15,paint,6,7);side(5,14,glass,4,5);
  side(5,14,0xa3bbc4,2);side(6,13,0x698799,1,3);
  side(3,12,ink,2,2);side(8,9,ink,2);
  side(29,7,0xf06534,1,2);
  side(12,15,shade,16,9);
  const lift=Math.round(8*hatch);
  if(lift){
    side(13,14,0x553e35,14,7,warm);
    side(13,14,0xffefa1,14,1,warm);
    side(14,12,0xbd8b4d,3,5,warm);
    const serve=17+Math.round(Math.sin(t*1.6));
    side(serve,11,0xffc787,3,3,warm);side(serve-1,12,0xfff3dc,5,1,warm);
    side(serve+1,10,ink);side(serve-1,8,0xf8ebd3,5,2,warm);
    side(24,12,0xdad1be,2,4);
    side(12,7,0xf8f0cf,16,1,warm);
    for(let i=13;i<27;i++)side(i,6,Math.floor(i/2)%2?0xfcddd3:paint,1,2);
    const reach=Math.round(4*hatch);
    for(let i=1;i<=reach;i++)side(12+i,16-i,roof,16);
    side(12+reach,16-reach,trim,16);
  }
  if(lift<8)side(13,14,paint,14,8-lift);
}

export function drawChips(ctx,village,light,time,reduced){
  const frame=chipFrame(village);
  if(!frame)return;
  const {e,f}=ctx.getTransform();
  const [x,y]=position(...at);
  if(x+e< -70||x+e>ctx.canvas.width+65||y+f< -50||y+f>ctx.canvas.height+65)return;
  const t=reduced?0:time;
  const guest=({pose,who,action,chips})=>{
    drawVenueVisitor(ctx,pose,light,t,who,action,reduced,false,'hall');
    if(!chips||pose[1]===-376&&pose[0]>-78)return;
    const [x,y]=position(...pose),p=pixelsAt(ctx,light);
    const a=x+(pose[2]+pose[3]>0?2:-6);
    p(a,y-7,0xfff7d8,5,2);p(a+1,y-5,0xc7af84,3);
    p(a+1,y-8,0xffb939,3);p(a+2,y-9,0xffe092);
  };
  // The van masks feet on the walk out. Draw the waiting line in front.
  const behind=g=>g.pose[1]<frame.v+5;
  for(const g of frame.people)if(behind(g))guest(g);
  transit(ctx,frame,light,t);
  for(const g of frame.people)if(!behind(g))guest(g);
}
