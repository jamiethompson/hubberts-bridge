import {ordinal} from './parish.mjs';
import {validDate} from './dates.mjs';
import {position} from './geometry.mjs';
import {affected} from './district.mjs';
import {pixelsAt} from './postbox.mjs';

// Record just the physical state of the yard fence. Keep dated changes so
// that a Diary visit to the past never breaks a fence in an earlier scene.
const key='hubberts-bridge:yard-fence:1';
export function yardFence(storage){
  let events=[],last;
  try{
    const rows=JSON.parse(storage?.getItem(key));
    if(Array.isArray(rows))events=rows.filter(e=>validDate(e?.day)&&e.m>=0&&e.m<1440&&Number.isFinite(e.m)).slice(-64);
  }catch{}
  function condition(day,m){
    const when=ordinal(day)+m/1440;
    const hit=events.findLast(e=>ordinal(e.day)+e.m/1440<=when);
    if(!hit)return 'old';
    const age=when-ordinal(hit.day)-hit.m/1440;
    return age<.12?'broken':age<15?'barrier':age<38?'new':'old';
  }
  function observe(v,incident){
    if(!incident||incident===last||incident.age<0)return;
    last=incident;
    if(incident.kind!=='rescue'||!validDate(v.iso)||condition(v.iso,v.minute)!=='old')return;
    events.push({day:v.iso,m:Math.floor(v.minute)});
    events.sort((a,b)=>a.day.localeCompare(b.day)||a.m-b.m);
    events=events.slice(-64);
    try{storage?.setItem(key,JSON.stringify(events));}catch{}
  }
  return {observe,condition};
}

// B/25/0233, a replacement flat-roofed extension approved 24 July 2025.
// https://plota.co.uk/application/r5lulkc5  https://services.boston.gov.uk/agile/planApp.aspx?query=weekly
// Use a fictional cottage and build programme. Permission says nothing
// about whether work actually started at the address in the application.
const approved=ordinal('2025-07-24');
export function buildPhase(iso){
  const day=ordinal(iso)-approved;
  return day<0?'before':day<21?'notice':day<36?'footings':day<56?'brick':day<70?'roof':'complete';
}
const near=(ctx,x,y,w,h)=>{
  const t=ctx.getTransform();
  return x+t.e>=-w&&x+t.e<ctx.canvas.width+w&&y+t.f>=-h&&y+t.f<ctx.canvas.height+h;
};
function pen(ctx,light){
  const p=pixelsAt(ctx,light);
  const line=(x,y,u,v,c,w=1)=>{
    const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
    for(let j=0;j<=n;j++)p(x+(u-x)*j/n,y+(v-y)*j/n,c,w);
  };
  function solid(u,v,w,d,z,h,roof,end,side){
    for(let a=0;a<w;a++)for(let b=0;b<d;b++){
      const [x,y]=position(u+a,v+b,z+h);
      if(a===0||b===d-1)p(x,y,a===0?end:side,1,h+1);
      p(x,y,roof);
    }
  }
  return {p,line,solid};
}
function boundary(ctx,v,light){
  const {p,line}=pen(ctx,light);
  const status=v.fence?.condition(v.iso,v.minute)??'old';
  const broken=status==='broken'||status==='barrier';
  const rail=status==='new'?0xffcf8a:0xd0a373;
  for(const lift of [2,5]){
    if(broken){
      line(812,648-lift,820,645,0x663d29,2);
      line(822,646,831,639-lift,rail);
      line(817,647,825,648,0x966044);
    }else{
      line(812,649-lift,831,639-lift,0x594633);
      line(812,648-lift,831,638-lift,rail);
    }
  }
  for(let i=0;i<3;i++){
    if(i===1&&broken)continue;
    const x=812+10*i,y=648-5*i;
    p(x,y-6,0x4a3527,2,7);p(x,y-7,rail,1,7);
  }
  if(status==='barrier'){
    // Temporary works barrier. White retroreflective stripes, black feet.
    for(let i=0;i<22;i++){
      const x=813+i,y=651-Math.floor(i/2);
      p(x,y-7,0xde4b19,1,2);p(x,y-6,0xff842b,1,2);
      if(i%8<4)p(x,y-6,0xfff3d2,1,2);
      p(x,y-1,0xfb6620);if(!(i%3))p(x,y-4,0xe45617,1,4);
      if(!i||i===21)p(x-2,y,0x253240,5,2);
    }
  }
}

function extension(ctx,iso,light){
  const stage=buildPhase(iso);
  if(stage==='before')return;
  const {p,line,solid}=pen(ctx,light);
  // Keep the site inside a gravelled strip of garden.
  solid(-480,345,32,27,0,0,0x997f59,0x99815a,0x99815a);
  if(stage==='notice'){
    p(916,1063,0x654829,2,18);p(913,1065,0xf4e4a5,9,10);
    for(let i=0;i<4;i++)p(914,1066+i*2,0x6c5540,7-i);return;
  }
  const h=stage==='footings'?1:stage==='brick'?8:14;
  solid(-470,350,23,20,0,h,0xbb8562,0x844131,0xbb6246);
  // Front corner projects to (923, 1092). Follow each face separately.
  for(let z=2;z<h;z+=3)for(let i=z%2;i<19;i+=5){
    p(924+i,1091-Math.floor(i/2)-z,0xda8962,3);
    p(904+i,1082+Math.floor(i/2)-z,0x6d382c,2);
  }
  if(h>8){
    for(let i=0;i<13;i++){
      const x=928+i,y=1089-Math.floor(i/2);
      p(x,y-11,0xf5edcd,1,9);
      if(i%6){p(x,y-10,0x344554,1,7);p(x,y-9,0x7396a7,1,2);}
      p(x,y-2,0xe5d7c1);
    }
    solid(-471,349,25,22,14,2,0x535964,0x393843,0x383c43);
    line(902,1066,923,1077,0x343845);
    line(923,1077,947,1065,0x343845);
    line(923,1076,947,1064,0xc8c3b1);
    line(923,1077,923,1092,0x252937,2);
  }
  if(stage==='complete')return;
  // Galvanised poles, timber boards, a diagonal brace and open builder's skip.
  // https://bourneskiphire.biz/skip-hire-boston/
  for(const x of [899,911,923]){
    const y=1084+(x-899)/2;
    p(x,y-26,0x424857,2,27);p(x,y-27,0xb9c4be,1,27);
    p(x-2,y,0x715948,6,2);
  }
  for(const z of [7,16,24]){
    line(899,1084-z,923,1096-z,0x424959,2);
    line(899,1083-z,923,1095-z,z===24?0xd4dbdc:0xe2ba83);
  }
  line(899,1084,911,1066,0xa6b3bd);line(911,1090,923,1072,0xc1cccb);
  p(885,1104,0x545838,16,2);
  for(let n=0;n<8;n++){
    const w=6+Math.floor(n/2);
    p(892-w,1104-n,0xcb781f,w*2);p(892-w,1104-n,0xffae2e,3);
    p(891+w,1104-n,0x82421f);
  }
  p(884,1095,0x633e2b,17,2);p(886,1094,0xad7652,8,2);
  p(893,1092,0x923a24,5,4);p(881,1096,0xffdc64,22);
  p(887,1100,0xfff6cf,2,2);p(896,1098,0xfff6cf,2,2);
}

export function vergeState(iso,m){
  const day=ordinal(iso),month=Number(iso.slice(5,7));
  const cut=(day+4)%34,summer=month>=4&&month<=10;
  const hole=day%67;
  return {cut,high:summer?(cut===0&&m<560?5:Math.min(5,Math.floor(cut/5))):1,mowing:summer&&cut===0&&m>=560&&m<586,
    pothole:hole<19?'tarmac':hole<43?'small':hole<61?'large':'marked',
    board:day%233<34?(day%233<24?'sale':'sold'):null};
}

export function drawVerges(ctx,v,light){
  if(near(ctx,822,644,24,20))boundary(ctx,v,light);
  if(near(ctx,915,1082,39,32))extension(ctx,v.iso,light);
  const {p}=pen(ctx,light);
  const state=vergeState(v.iso,v.minute);
  if(near(ctx,614,767,78,62)){
    const {pothole}=state;
    const size=pothole==='small'?4:7;
    for(let j=-size;j<=size;j++){
      const y=772-Math.floor(j/2)+(j*j%3===1?1:0),n=Math.abs(j)>=size-1?2:4;
      p(647+j,y,0x41434a,1,n);
      if(pothole!=='tarmac'){
        p(647+j,y,0x2e2f36,1,n-1);p(647+j,y+n,0x878078);
        if(pothole==='marked'){p(647+j,y-2,0xf7f691);p(647+j,y+n+1,0xf7f691);}
      }
    }
  }
  // Cut the grass west of the junction footway, never the pavement or wall.
  if(near(ctx,516,810,80,58)){
    const {mowing,high}=state;
    const x=452+(v.minute-560)*5;
    for(let i=0;i<130;i+=2){
      const y=841-(i>>1)+(i*i%3),blade=mowing&&452+i>x?5:high;
      p(452+i,y-blade,i%8?0x618d34:0x476c2c,1,blade+1);
      if(blade>2)p(453+i,y-blade-1,i%3?0xb5bf45:0xffe6af);
    }
    if(mowing){
      const y=842-Math.floor((x-452)/2);
      p(x-7,y-4,0x264036,13,5);p(x-5,y-6,0xeeb331,10,4);
      p(x-3,y-10,0x305666,6,5);p(x-4,y-12,0xfac329,9,2);
      p(x-4,y,0x202839,4,3);p(x+3,y-3,0x202839,4,3);
    }
  }
  if(state.board&&near(ctx,987,1072,18,25)){
    p(992,1054,0x503c36,2,18);p(992,1054,0xf5ead3,1,18);
    p(985,1054,0x263f65,16,10);
    // Four tiny, independently drawn capitals. A private board, no agent.
    const glyphs={S:[7,4,7,1,7],A:[2,5,7,5,5],L:[4,4,4,4,7],E:[7,4,6,4,7],O:[7,5,5,5,7],D:[6,5,5,5,6]};
    for(const [i,k] of [...state.board.toUpperCase()].entries())for(let y=0;y<5;y++)
      for(let j=0;j<3;j++)if(glyphs[k][y]&(4>>j))p(986+i*4+j,1056+y,0xfff4d2);
    p(985,1063,state.board==='sale'?0xd5463a:0xeaa634,16);
  }
  if(affected(v)&&near(ctx,1144,844,28,20)){
    for(let i=0;i<3;i++)for(let j=0;j<4-i;j++){
      const x=1132+j*7+i*3,y=843-3*j-i*4;
      p(x,y,0x776446,8,4);p(x,y,0xd0b788,7,3);p(x+2,y,0xf1d399,4);
    }
  }
}
