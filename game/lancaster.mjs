import {position} from './geometry.mjs';
import {calendarDay,validDate} from './dates.mjs';

// 52.9754 N, 0.1101 W to 53.0932 N, 0.1661 W, roughly NNW.
// https://en.wikipedia.org/wiki/Hubberts_Bridge_railway_station
// https://www.aidu.mod.uk/aip/pdf/ad/EGXC-Coningsby-Textual.pdf
// These are imagined transits, never live movements or published routes.
// The 2026 season falls inside PA474's major maintenance at Duxford.
// May 2027 onwards assumes a return to flying as planned, not a firm date.
// https://www.raf.mod.uk/display-teams/battle-of-britain-memorial-flight/news/lancaster-pa474-major-maintenance-update-6/
// https://www.raf.mod.uk/display-teams/battle-of-britain-memorial-flight/news/new-markings-for-the-bbmf-lancaster-in-2027/
export function flypast(iso){
  const month=Number(iso.slice(5,7));
  if(iso<'2027-05-01'||iso>'2099-12-31'||month<5||month>9)return null;
  const day=Date.parse(iso)/86400000;
  const weekend=(day+4)%7===6||(day+4)%7===0;
  const seed=Math.imul(day^0x5e271,0x9e3779b1)>>>0;
  if(seed / 4294967296 > (weekend ? .18 : .018))return null;
  const direction=(seed&16)?'to Coningsby':'from Coningsby';
  return {iso,minute:(direction==='to Coningsby'?815:615)+seed%209,direction};
}

export function nextFlypast(iso,minute=0){
  if(!validDate(iso))return null;
  const first=iso<'2027-05-01'?'2027-05-01':iso;
  for(let i=0;i<730;i++){
    const slot=flypast(calendarDay(first,i));
    if(slot&&(slot.iso!==iso||slot.minute>=minute))return slot;
  }
  return null;
}

let date,slot;
export function transit(village){
  if(date!==village.iso){
    date=village.iso;
    slot=flypast(date);
  }
  // A fictional Westminster pass is independent of PA474's ordinary season.
  const active=village.visits?.flight(village.iso,village.minute)??slot;
  if(!active||Math.abs(village.minute-active.minute)>10)return null;
  const direction=active.direction==='to Coningsby'?-1:1;
  const distance=direction*(village.minute-active.minute)*116;
  return {direction,u:-126+distance*.275,v:distance*.9615};
}

// Lancaster B.I, 31.09 m span and 21.11 m length. Four Merlin nacelles,
// twin elliptical fins, glazed turrets, raised cockpit and tapered wings.
// Wing camouflage and roundels from BBMF photographs, fuselage and fin
// details from the RAF's published 2027 IX Squadron WS-Y scheme.
// https://www.raf.mod.uk/aircraft/lancaster/
// https://www.memorialflightclub.com/blog/official-club-calendar-2025-%E2%80%93-september-photo
// https://www.raf.mod.uk/sites/raf-beta/assets/BBMF/Lancaster_Scheme_1.jpg
const sprites=new Map();
const width=180,height=144;
const navy=0x152f58,red=0xc43d2f,gold=0xf5c044,white=0xfff9e4;
const black=0x20212a,glass=0x70939c,frame=0x343a40;
const engines=[-33,-17,17,33];

function build(target,direction){
  const q=1.2365*direction,r=.6865*direction;
  const at=(a,b,z)=>[90+Math.round(q*a+r*b),72+Math.round((r*a-q*b)/2-z)];
  function surface(){
    const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,height):
      typeof document!=='undefined'?document.createElement('canvas'):new target.constructor(width,height);
    canvas.width=width;canvas.height=height;
    return canvas;
  }
  const body=surface(),shadow=surface();
  const ctx=body.getContext('2d'),ground=shadow.getContext('2d');
  const paint=ctx.createImageData(width,height),shade=ground.createImageData(width,height);
  const depth=new Float32Array(width*height).fill(-30);
  function dot(a,b,z,c,tone=1){
    const [sx,sy]=at(a,b,0);
    const s=4*(sx+sy*width);
    shade.data[s]=17;shade.data[s+1]=22;shade.data[s+2]=33;shade.data[s+3]=255;
    const [x,y]=at(a,b,z);
    const i=x+y*width;
    if(depth[i]>z)return;
    depth[i]=z;
    const p=i*4;
    paint.data[p]=(c>>16)*tone;paint.data[p+1]=(c>>8&255)*tone;
    paint.data[p+2]=(c&255)*tone;paint.data[p+3]=255;
  }
  function camouflage(a,b){
    return Math.sin(b*.19+a*.21+Math.sin(b*.3)*.9)+.5*Math.cos(a*.41-b*.15)>0?0x846745:0x535938;
  }
  // Sample the visible surfaces in local airframe coordinates. The same
  // samples projected onto z=0 make a flat shadow, not a duplicate sprite.
  for(let b=-69;b<=69;b+=.4){
    const span=Math.abs(b);
    const taper=Math.max(0,span-16)/53;
    const tip=Math.max(0,span-64)**2*.14;
    const trailing=-1+10*taper+tip,leading=26-6*taper-tip;
    for(let a=trailing;a<=leading;a+=.4){
      const f=(a-trailing)/(leading-trailing);
      const z=3*taper+1.7*Math.sin(Math.PI*f)*(1-.48*taper);
      let c=camouflage(a,b);
      const radius=Math.hypot(a-14,span-53);
      if(radius<6.4)c=radius<2.55?red:navy;
      dot(a,b,z,c,f<.07||Math.abs(f-.22)<.016?.74:f>.93?1.22:1);
      if(f>.96||f<.04)dot(a,b,z-.85,black);
    }
    if(span<=22){
      for(let a=-41+span*.06;a<-28-span*.14;a+=.4)
        dot(a,b,1,camouflage(a,b),a<-38?.68:1);
    }
  }
  function hull(a0,a1,b,z,profile,colour){
    for(let a=a0;a<=a1;a+=.35){
      const [w,h]=profile(a);
      for(let i=0;i<48;i++){
        const t=i*Math.PI/24;
        const x=w*Math.cos(t),y=h*Math.sin(t);
        dot(a,b+x,z+y,colour(a,x,y),.79+.21*Math.sin(t)-.08*Math.cos(t));
      }
    }
  }
  hull(-46,46,0,0,a=>{
    const f=Math.min(1,(a+63)/57,Math.sqrt((47-a)/4));
    return [4.45*f,5.65*f];
  },(a,b,z)=>z<2.5?black:camouflage(a,b));
  for(const b of engines){
    const inner=Math.abs(b)<24;
    const nose=inner?33:30;
    hull(inner?-1:8,nose,b,-.25,a=>{
      const f=Math.min(1,(a-(inner?-3:6))/12,(nose+4-a)/6);
      return [3.15*f,3.85*f];
    },(a,x,z)=>z<1?black:camouflage(a,b));
    hull(nose,nose+2.5,b,0,a=>[nose+2.7-a,nose+2.7-a],()=>black);
    for(let i=0;i<6;i++)dot(nose-1.5-i*.92,b-direction*3.1,1.25,0xa78a68);
  }
  function canopy(a,b,z,l,w,h){
    hull(a-l,a+l,b,z,x=>{
      const f=Math.sqrt(Math.max(0,1-((x-a)/l)**2));
      return [f*w,f*h];
    },(x,y,v)=>Math.abs(y)<.34||Math.abs((x-a)%3)<.42?frame:v>h*.6?0xb8d4d9:glass);
  }
  canopy(29,0,5,9,3.6,3.45);
  canopy(43,0,2.7,3.3,3,3.4);
  canopy(-14,0,4.25,3,2.7,2.6);
  canopy(-44,0,.4,3.8,2.3,2.9);
  canopy(45,0,-1.4,2.7,2.8,2.3);
  for(const sign of [-1,1]){
    for(let a=0;a<4;a+=.4){
      dot(45+a,sign,3,black);dot(-46-a,sign,1,black);
    }
    for(let a=-41.7;a<-29;a+=.3)for(let z=-5.8;z<12;z+=.3){
      if(((a+35.5)/6.2)**2+((z-2)/9.4)**2>1)continue;
      let c=black;
      if(Math.abs(a+35.5)<2.35&&Math.abs(z-1)<1.6)c=a>-35.3?red:a<-35.9?navy:white;
      if(z>3&&z<9&&Math.abs(Math.abs(a+35.5)-Math.max(0,z-5)*.56)<.6)c=gold;
      dot(a,sign*21.5,z,c,z>9?1.4:1);
    }
    dot(15,sign*69,3.5,sign>0?red:0x39aa87);
  }
  // Side roundel and miniature red codes with yellow keylines, WS ⦿ Y
  // on both sides. Place each mark along the visible flank.
  const code=[
    'R.R.R.RRR..GGG..R.R',
    'R.R.R.R...GNWNG.R.R',
    'R.R.R.RRR.GWRWG..R.',
    'RR.RR...R.GNWNG..R.',
    'R...R.RRR..GGG...R.',
  ];
  const ink={R:red,G:gold,N:navy,W:white};
  const [cx,cy]=at(-12.5,-3.7*direction,0);
  for(let i=0;i<19;i++)for(let j=0;j<5;j++){
    const c=ink[code[j][i]]??(j>0&&code[j-1][i]==='R'?0xd38f36:null);
    if(!c)continue;
    const x=cx+i-9,y=cy+Math.round((i-9)*r/(2*q))+j-2;
    const index=y*width+x;
    if(!paint.data[4*index+3]||depth[index]>2.9)continue;
    paint.data.set([c>>16,c>>8&255,c&255,255],4*index);
  }
  ctx.putImageData(paint,0,0);
  ground.putImageData(shade,0,0);
  return {body,shadow,at,depth};
}

function sprite(ctx,direction){
  if(!sprites.has(direction))sprites.set(direction,build(ctx.canvas,direction));
  return sprites.get(direction);
}

export function drawLancasterShadow(ctx,village,light,weather){
  const pass=transit(village);
  if(!pass)return;
  const [x,y]=position(pass.u,pass.v);
  ctx.save();
  ctx.globalAlpha=(.16+.21*light)*(1-.45*(weather?.cloud||0));
  ctx.drawImage(sprite(ctx,pass.direction).shadow,x-90,y-72);
  ctx.restore();
}

export function drawLancaster(ctx,village,light,seconds,reduced=false){
  const pass=transit(village);
  if(!pass)return;
  const [x,y]=position(pass.u,pass.v,122);
  const {body,at,depth}=sprite(ctx,pass.direction);
  ctx.save();
  ctx.globalAlpha=.78+.22*light;
  ctx.drawImage(body,x-90,y-72);
  // Three blades per Merlin, each hidden where a nearer surface occludes it.
  for(const b of engines)for(let k=0;k<3;k++){
    const angle=(reduced?0:seconds*16)+b*.18+k*Math.PI*2/3;
    for(let length=1.5;length<9;length+=.5){
      const z=Math.sin(angle)*length;
      const [px,py]=at(Math.abs(b)<24?34.6:31.6,b+Math.cos(angle)*length,z);
      if(depth[py*width+px]>z+.6)continue;
      ctx.fillStyle=length>7.75?'#f0be4b':'#242530c4';
      ctx.fillRect(x-90+px,y-72+py,1,1);
    }
  }
  ctx.restore();
}
