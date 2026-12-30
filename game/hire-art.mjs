import {position} from './geometry.mjs';

// Boston's hackneys carry a roof sign, a windscreen for-hire card and a white
// rear licence. Private hire cars have a yellow licence and no roof sign.
// https://www.boston.gov.uk/article/22116/Taxi-Passenger-Safety
// Nick's Taxis, centre Mercedes saloon with white and blue roof board.
// https://nickstaxis.co.uk/
// https://nickstaxis.co.uk/__l5e/assets-v1/a86a8f2a-4de9-4297-bc63-0410335c3435/fleet-line-up.jpg
// Boston's 2022 Uber Local Cab launch identified Acorn as the operator.
// This models a booking, not evidence of present driver availability.
// https://www.taxi-point.co.uk/post/uber-announces-latest-round-of-local-cab-locations-in-west-yorkshire-nottingham-and-lincolnshire
// https://westbridgfordwire.com/uber-launches-local-cab-in-nottingham/
// Acorn's own Bond Street fleet photo, Corolla hybrid estate, black glass,
// white paint, green and charcoal door and bonnet graphics. No Uber wrap.
// https://www.acorntaxisuk.com/fleet/
// https://www.acorntaxisuk.com/assets/acorn-toyota-corolla-hybrid-taxi-office-small-vHBzK8q0.webp
const sprites=new Map();
const size=48;
const tyre=0x141921,glass=0x1b3143,silver=0xb9cbd0,white=0xfffdf6;
const green=0x078451,navy=0x1c3863;

function build(canvas,car,q,r,light){
  const sprite=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(size,size):
    typeof document!=='undefined'?document.createElement('canvas'):new canvas.constructor(size,size);
  sprite.width=sprite.height=size;
  const ctx=sprite.getContext('2d');
  const taxi=car.kind==='taxi',half=car.length/2;
  const s=q>0?-1:1,face=r>0?1:-1;
  const panel=taxi?0x252832:0xd8dfdf,top=taxi?0x404452:0xf9f9ef;
  const shade=taxi?0x141922:0x9ba9af;
  const tint=[0x547485,0x466675,0x51778b,0x4c6577,0x607d8d][car.colour]??0x547485;
  const colours=new Map();
  function paint(rgb){
    if(!colours.has(rgb)){
      const channels=[16,8,0].map((shift,i)=>Math.round(((rgb>>shift)&255)*
        (1-(1-light)*[.48,.39,.23][i])+(1-light)*[2,4,11][i]));
      colours.set(rgb,'rgb('+channels.join(',')+')');
    }
    ctx.fillStyle=colours.get(rgb);
  }
  const at=([a,b,z])=>[24+Math.round(q*a+r*b),24+Math.round(.5*(r*a-q*b)-z)];
  function dot(p,c,w=1,h=1){
    const [x,y]=at(p);
    paint(c);ctx.fillRect(x-Math.floor(w/2),y-Math.floor(h/2),w,h);
  }
  // Keep hard pixel edges on the angled bonnet, glass and hinged door.
  function poly(c,...pts){
    const p=pts.map(at);
    if(c===null)ctx.fillStyle='#1216284c';else paint(c);
    const ys=p.map(v=>v[1]),bottom=Math.max(...ys);
    for(let y=Math.min(...ys);y<=bottom;y++){
      let left=size,right=0;
      for(let i=0;i<p.length;i++){
        const [x1,y1]=p[i],[x2,y2]=p[(i+1)%p.length];
        if(y<Math.min(y1,y2)||y>Math.max(y1,y2))continue;
        const x=y1===y2?x1:Math.round(x1+(x2-x1)*(y-y1)/(y2-y1));
        left=Math.min(left,x);right=Math.max(right,x);
      }
      if(left<=right)ctx.fillRect(left,y,right-left+1,1);
    }
  }
  function slab(a,b,w,z,c){poly(c,[a,-w,z],[b,-w,z],[b,w,z],[a,w,z])}
  function band(a,b,w,z,h,c){poly(c,[a,w,z],[b,w,z],[b,w,h],[a,w,h])}
  function across(a,b,w,z,h,c){poly(c,[a,-w,z],[a,w,z],[b,w,h],[b,-w,h])}
  function door(){
    // The rear door is hinged at the B pillar. Positive lateral offset
    // points to the left kerb, including while heading south on the bend.
    poly(null,[0,4,0],[-2.2,9,0],[-3,9,0],[-1,4,0]);
    poly(shade,[0,4,1],[-2.4,9,1],[-2.4,9,5],[0,4,5]);
    poly(panel,[0,4,2],[-2.4,9,2],[-2.4,9,5],[0,4,5]);
    poly(glass,[0,4,5],[-2.4,9,5],[-2.4,8.5,8],[0,4,8]);
    poly(top,[0,4,8],[-2.4,8.5,8]);
    poly(tint,[-2.4,9,5],[-2.4,8.5,7]);
    dot([-2,8,4],taxi?silver:green,2);
  }
  slab(-half,half,4.8,0,null);
  if(car.door&&s<0)door();
  slab(1-half,half-1,4,1,tyre);
  const side=s*4;
  band(-half,half,side,1,5,shade);
  band(-half,half,side,2,5,panel);
  if(taxi)band(-5.5,5.5,side,1.7,1.7,0x535862);
  across(face*half,face*half,4,1,5,shade);
  across(face*half,face*half,4,2,5,panel);
  slab(-half,half,4,5,top);
  const cabin=taxi?-5:-8,base=taxi?-8:-10;
  band(base,6,side,5,6,glass);
  poly(glass,[base,side,5],[cabin,3.4*s,9],[3,3.4*s,9],[6,side,5]);
  poly(tint,[base+1,side,6],[cabin,3.4*s,8],[3,3.4*s,8]);
  poly(shade,[0,side,5],[0,3.4*s,9]);
  poly(panel,[base,side,5],[cabin,3.4*s,9]);
  if(!taxi)poly(panel,[-5.4,side,5],[-6,3.4*s,8]);
  const foot=face>0?6:base,crown=face>0?3:cabin;
  across(foot,crown,3.5,5,9,glass);
  across((2*crown+foot)/3,crown,3.4,7,9,tint);
  slab(cabin,3,3.4,9,top);
  poly(taxi?0x707783:white,[cabin,-3.4*s,9],[3,-3.4*s,9]);
  if(taxi){
    poly(0x778592,[cabin,3.4*s,9],[3,3.4*s,9]);
    poly(0x586776,[3,3.4*s,9],[6,side,5]);
  }else{
    for(const k of [-1,1])poly(0x728189,[-7,3*k,9],[2,3*k,9]);
    // Acorn badge on bonnet and front door, booking number on rear door.
    slab(7,8.6,2.1,5,glass);
    dot([8.7,1.25,5],green,2,2);
    if(Math.abs(q)>.35){
      band(.5,4.8,side,3.3,3.5,glass);
      dot([4.5,side,4],green,2,2);
      band(-4,-1,side,3.4,3.4,green);
      dot([-4.5,side,4],glass);
    }
  }
  dot([4.4,side*1.17,5.7],panel,2,1);
  if(car.door&&s>0)band(-5,0,side,2,7,tyre);
  if(Math.abs(q)>.2){
    for(const a of [3-half,half-3.7]){
      dot([a,side,2],tyre,4,4);
      dot([a,side,2],silver,2,2);
      dot([a,side,2],0x6b7078);
    }
  }
  if(Math.abs(r)>.2){
    if(face>0){
      across(half,half,2.5,1.8,4.2,tyre);
      if(taxi)across(half,half,2.5,3,3,silver);
      dot([half,0,4],silver,taxi?2:1);
      dot([half,0,2],white,3);
    }else{
      dot([-half,0,3.7],0xffc629,3);
      dot([-half,1.4,2],taxi?white:0xffdc38,2);
      if(!taxi)for(const k of [-1,1])dot([-half,k*3.5,5],0xce283a,2,2);
    }
  }
  if(taxi){
    // Nick's blue lettering on the white roof board, lit while available.
    across(face*1.1,face*1.1,3,9,11,car.hired?0xaab8bf:0xfff5ca);
    band(-1.1,1.1,s*3,9,11,silver);
    slab(-1.1,1.1,3,11,car.hired?0xd6dcd9:white);
    if(Math.abs(r)>.25)for(const b of [-2,-1,1,2])dot([face,b,10.4],navy);
    else dot([0,s*3,10],navy,2);
    if(!car.hired&&face>0)dot([5.5,2.2,6],0xffd24e,2);
  }
  if(car.door&&s>0)door();
  return sprite;
}

export function drawHire(ctx,[u,v,du,dv],light,time,car,reduced=false){
  const [x,y]=position(u,v);
  const angle=Math.round(Math.atan2(dv,du)*32/Math.PI)*Math.PI/32;
  const q=Math.cos(angle)+Math.sin(angle),r=Math.sin(angle)-Math.cos(angle);
  const level=Math.round(light*12)/12;
  const key=[car.kind,car.colour,car.length,!!car.door,!!car.hired,angle,level].join('/');
  let sprite=sprites.get(key);
  if(!sprite){
    sprite=build(ctx.canvas,car,q,r,level);
    if(sprites.size>=240)sprites.delete(sprites.keys().next().value);
    sprites.set(key,sprite);
  }
  const point=(a,b,z)=>[x+Math.round(q*a+r*b),y+Math.round(.5*(r*a-q*b)-z)];
  function glow(x,y,c,radius){
    const g=ctx.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,c);g.addColorStop(1,'#00000000');
    ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  if(light<.55)glow(...point(car.length/2+6,0,0),'#fff4ba54',12);
  ctx.drawImage(sprite,x-24,y-24);
  if(car.kind==='taxi'&&!car.hired&&light<.7)glow(...point(0,0,11),'#fff6cfa5',5);
  const blink=car.hazards&&(reduced||time%.8<.38);
  for(const end of [-1,1])for(const side of [-1,1]){
    if(end*r<=.15&&side*q>=-.15)continue;
    const [a,b]=point(end*(car.length/2-.25),side*3.5,4);
    const stop=end<0&&car.speed<12;
    if(blink||stop)glow(a,b,blink?'#ff9900c2':'#fc281c59',4);
    ctx.fillStyle=blink?'#ffbc29':end>0?'#fff3bd':stop?'#ff3933':'#bd2424';
    ctx.fillRect(a-1,b-1,2,Math.abs(r)>.65?2:1);
  }
}
