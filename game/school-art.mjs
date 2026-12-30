import {pixelsAt} from './postbox.mjs';

// Plain jumpers, white polos, grey trousers, black shoes and a drawstring
// kit bag. The colours are local examples. No school is assigned to the family.
// https://www.swineshead.lincs.sch.uk/information/uniform.html
// Collar and gathered bag shapes, without badges or supplier marks:
// https://www.irontreedesigns.co.uk/kids-v-neck-sweatshirt
// https://price-buckland.co.uk/pottery-primary-pe-bag-30683a14555-p
const ink=0x161c2b,skin=0xf6bd89,cheek=0xc07e54,white=0xfff9e8;
const footfalls=[[-3,0,1,0],[-2,1,0,0],[-1,2,-1,0],[1,1,-2,0],
  [1,0,-3,0],[0,0,-2,1],[-1,0,-1,2],[-2,0,1,1]];

// Projected foot position and bearing, as for the postbox walkers.
export function drawSchoolPerson(ctx,point,person,light,seconds,reduced,action='wait',kit=false){
  const [x,y,dx=1,dy=0]=point,sign=dx<0?-1:1,back=dy<0;
  const p=pixelsAt(ctx,light);
  const dot=(a,b,c,w=1,h=1)=>p(x+sign*a-(sign<0?w-1:0),y-b,c,w,h);
  const parent=person===0,small=person===2;
  const jacket=parent?0xd98927:0x2b436d,fold=parent?0x985327:0x1c2c50;
  const trim=parent?0xffba4d:0x456598,leg=parent?0x344e6c:0x595b66;
  const hair=parent?0x543024:small?0x733a2a:0xc85924;
  const shade=parent?0x321f24:small?0x50222b:0x893915;
  const time=reduced?0:seconds+person*.57;
  const running=action==='run',checking=action==='check',wave=action==='wave';
  const moving=!reduced&&(running||action==='walk');
  const frame=Math.floor(time*(running?19:parent?10:13))&7;
  const [a,b,c,d]=moving?footfalls[frame]:[-2,0,1,0];
  const lift=moving&&frame%4===0?(running?1:-1):0;
  const hip=(parent?5:small?3:4),shoulder=hip+(parent?4:3)+lift;
  const swing=moving?Math.round((c-a)/2):0;
  const pat=checking&&!reduced?Math.round(Math.sin(time*8)):0;
  const lean=running||checking?1:0;

  ctx.fillStyle='#09112e52';
  ctx.fillRect(Math.round(x)-3,Math.round(y),7,1);
  for(const [foot,up,near] of [[c,d,false],[a,b,true]]){
    const h=Math.min(hip-1,up+(running&&up?1:0));
    const toe=foot+(running&&moving&&Math.abs(swing)===2?Math.sign(foot):0);
    const knee=Math.round((foot+(near?-2:1))/2)+(h?1:0);
    const colour=near?leg:0x303549;
    dot(knee,hip,colour,2,hip-h);
    if(Math.abs(knee-toe)>=2)dot(Math.round((toe+knee)/2),h+1,colour,2);
    dot(toe,h+1,colour,2);
    dot(toe,h,ink,3);
    if(near)dot(toe+2,h,0x2d3341);
  }
  // Far arm. A wave stays legible if motion is turned off.
  let handX=3,handY=hip;
  if(wave){
    handX=5+Math.round(Math.sin(time*9));
    handY=shoulder+3;
    dot(2,shoulder,jacket,3,2);
    dot(4,shoulder+2,trim,2,3);
  }else if(checking||kit||running){
    handX=4;
    handY=shoulder-2+(checking?pat:running?Math.sign(swing):0);
    dot(2,shoulder,fold,2,3);
    dot(3,shoulder-1,jacket,2,2);
  }else{
    handX=2-Math.sign(swing);
    dot(2,shoulder,fold,2,shoulder-hip);
  }
  if(kit)handY=Math.max(5,handY);
  dot(handX,handY,skin,2,2);
  dot(-2,shoulder,fold,5,shoulder-hip+1);
  dot(-1,shoulder,jacket,4,shoulder-hip);
  dot(-1,shoulder,trim,4);
  if(!back){
    dot(1,shoulder-1,fold,1,Math.max(1,shoulder-hip-1));
    dot(0,shoulder,parent?0x287577:white,3);
    dot(1,shoulder-1,parent?0x65acaf:white);
  }
  if(!parent){
    // Reflective strip and a little label on the flap.
    const start=back?-2:-4,span=back?5:3;
    dot(start,shoulder,ink,span,4);
    dot(start,shoulder,small?0xe43b50:0x169d9a,span-1,3);
    dot(start,shoulder-2,small?0xff9780:0x7ce3da,span-1);
    dot(start,shoulder,white,2);
  }
  // The near hand pats a pocket. The head dips to look at the bag.
  const elbow=checking?-3:-2,reach=checking?-1:-2+swing;
  dot(elbow,shoulder-1,fold,2,2);
  dot(Math.round((reach+elbow)/2),hip+1,fold,2);
  dot(reach,hip+1+(checking?pat:0),jacket,2);
  dot(reach,hip+(checking?pat:0),skin,2);
  const top=shoulder+(small?4:5)-(checking?1:0);
  const head=(u,v,colour,w,h)=>dot(u+lean,top-v,colour,w,h);
  head(-1,1,back?shade:skin,4,small?3:4);
  head(-2,1,hair,5);
  head(-1,0,hair,4);
  head(-2,1,shade,2,3);
  head(-1,0,parent?0x82462d:small?0xaa5534:0xf48735,2);
  if(back){
    head(-1,1,hair,4,2);
    head(2,3,skin);
  }else{
    head(2,2,ink);
    head(3,3,skin);
    head(1,small?3:4,cheek,2);
  }
  if(parent){
    head(-3,1,shade,2,2);
    head(-2,0,shade);
    head(-3,1,0x6bb8bf);
  }else if(small){
    head(-4,1,hair,2,moving&&frame<4?2:3);
    head(-4,0,0xffc52c,1,2);
    head(-2,0,0xffc52c,1,2);
    head(-3,1,0xffec78);
  }else{
    head(-1,0,0xf7a342);
    head(1,1,0xf48735);
    head(2,0,shade);
  }

  if(kit){
    // The drawstrings tighten at the hand. The bag lags behind each step.
    const u=handX-Math.sign(swing),v=handY-2;
    dot(handX,v+1,ink,2);
    dot(u-1,v,0x495e27,4);
    dot(u,v,0xdaf45c,2);
    dot(u-2,v-1,0x486028,5,3);
    dot(u-1,v-1,0xb3e22c,4,2);
    dot(u,v-1,0xedff86,1,2);
    dot(u-1,v-3,0x85b630,3);
  }
}
