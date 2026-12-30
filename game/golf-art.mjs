import { position } from './geometry.mjs';

// Boston West lists trolleys and buggy hire. The operator's bos-golf-buggy-2
// photo shows a light canopy and dark body. Make and markings unconfirmed.
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/things-to-do/golf/
// https://www.awayresorts.co.uk/discover/leisure/
// The club bought a John Deere 2500B triplex in 2017. Present fleet unknown.
// https://turfmatters.co.uk/exciting-times-boston-west/
// https://www.deere.co.th/th/mowers/riding-greens-mowers/2500b-diesel-mower/

// Same size, skin, hair and night shading as the other villagers.
const skins = [0xffd7ad,0xf5ba86,0xd69a65,0xb8754b,0x874c37];
const hair = [0x242332,0x743b28,0xca5e2c,0xe8b956,0xa1a5a3,0xf3eee2,0x4e3025];
const trousers = [0x334161,0x58464a,0x364153,0x42697f,0x665c4d];
const colours = new Map();
function palette({id=0,coat='#408c96',skin=1,hair:h=1}={}, light=1) {
  const level = Math.round(light*16);
  const key = [level,id%5,coat,skin,h].join('/');
  if (colours.has(key)) return colours.get(key);
  const shade = (rgb,gain=1) => 'rgb('+[16,8,0].map((shift,i)=>{
    const night = 1-level/16;
    return Math.round(Math.min(255,((rgb>>shift)&255)*gain*(1-[.47,.42,.24][i]*night)+[2,7,15][i]*night));
  }).join(',')+')';
  const polo = parseInt(coat.slice(1),16);
  const p = {
    polo:shade(polo), seam:shade(polo,.6), trim:shade(polo,1.23),
    skin:shade(skins[skin]), cheek:shade(skins[skin],.75), hair:shade(hair[h]),
    trousers:shade(trousers[id%5]), crease:shade(trousers[id%5],.66),
    ink:shade(0x131825), black:shade(0x282a35), steel:shade(0x505970),
    silver:shade(0xb7c4cc), white:shade(0xfcfcf1), canvas:shade(0xe2d6b5),
    green:shade(0x268135), leaf:shade(0x50ac3b), pine:shade(0x184e36), gold:shade(0xffcd2d)
  };
  colours.set(key,p);
  return p;
}

function pixels(ctx,x,y,side) {
  function dot(a,b,c,w=1,h=1) {
    ctx.fillStyle=c;
    ctx.fillRect(x+(side===1?a:1-w-a),y-b,w,h);
  }
  function line(a,b,c,d,colour,w=1) {
    const n=Math.max(1,Math.abs(c-a),Math.abs(d-b));
    for(let i=0;i<=n;i++)
      dot(Math.round(a+(c-a)*i/n),Math.round(b+(d-b)*i/n),colour,w);
  }
  return {dot,line};
}

const round = Math.round;
// Address, backswing, strike, follow-through, then hold the finish.
function stroke(t,putt) {
  const lift = t<.35 ? -Math.sin(t/.35*Math.PI/2) :
    t<.55 ? -Math.cos((t-.35)/.2*Math.PI/2) :
    Math.sin(Math.min(1,(t-.55)/.33)*Math.PI/2);
  const angle=lift*(putt ? .45 : 2.95);
  const hand=4+round(lift*(putt?1:lift<0?7:1));
  const height=5+round(lift*lift*(putt?0:6));
  const length=5+2*Math.abs(Math.sin(angle));
  return [hand,height,hand+round(length*Math.sin(angle)),height-round(length*Math.cos(angle))];
}

export function drawGolfer(ctx,[u,v,du=0,dv=1,z=0],player,action='stand',phase=0,light=1,reduced=false) {
  const [x,y]=position(u,v,z);
  const side=du+dv>=0?1:-1, back=dv<du;
  const shot=action==='swing'||action==='putt';
  // For a stroke the pose identifies the ball, not the golfer's shoes.
  const pen=pixels(ctx,shot?x-4*side:x,y,side);
  drawPlayer(pen,player,action,reduced?0:phase,light,back,shot);
}

function drawPlayer({dot,line},player,action,t,light,back,shot=false) {
  const p=palette(player,light), id=player.id;
  const seated=action==='ride', search=action==='search', looking=action==='watch';
  const stride=action==='walk'?round(2*Math.sin(t*Math.PI*2)):0;
  const [hx,hy,cx,cy]=shot?stroke(t,action==='putt'):[0,0,0,0];
  const offset=search?3:shot&&hy<8?1:0;
  const shoulder=(seated?7:9)-(search?2:Math.abs(stride)===2||offset?1:0);
  if(seated) {
    dot(-2,3,p.crease,7,2); dot(3,3,p.crease,2,3);
    dot(-2,3,p.trousers,5); dot(1,2,p.trousers,2,2); dot(1,0,p.white,3);
  } else {
    dot(-3,0,'#09112e52',8); dot(-2,1,'#0911343a',5);
    for(const sign of [1,-1]) {
      const x=(sign<0?-2:shot?0:1)+sign*stride;
      line(sign<0?-2:0,5,x,1,sign<0?p.trousers:p.crease,2);
      dot(x,0,p.ink,3); dot(x+1,1,p.white,2);
    }
  }
  const belt=seated?3:5;
  line(-2,belt,-2+offset,shoulder,p.seam,5);
  line(-1,belt+1,-1+offset,shoulder,p.polo,4);
  dot(-2,belt,p.crease,5);
  dot(offset,shoulder,p.white,2);
  dot(offset-1,shoulder-1,p.trim,2);
  // Peaked caps and the occasional ponytail.
  const face=(a,b,c,w,h)=>dot(a+offset,b+shoulder,c,w,h);
  const cap=id%3===0?p.white:id%3===1?p.polo:p.trousers;
  face(-2,4,p.hair,5,4);
  if(id%5===3) {face(-3,3,p.trim);face(-4,2,p.hair,2,3);}
  if(!back) {
    face(0,4,p.skin,3,4);face(-1,2,p.cheek);face(2,3,p.ink);face(3,2,p.skin);
    if(id%7===4){face(0,3,p.ink,4);face(1,3,p.silver);}
  } else face(2,2,p.skin);
  face(-1,6,cap,4,2);face(-2,5,cap);face(0,6,p.white);
  face(0,4,p.ink,5);face(2,5,cap,3);
  const arm=(x,h)=>{
    line(offset-2,shoulder,x,h,p.seam,2);
    dot(offset-2,shoulder,p.trim,2);
    dot(x,h,p.skin,2);
  };
  if(shot) {
    line(hx,hy,cx,cy,p.silver);
    dot(cx,cy,p.ink,2);
    arm(hx-1,hy);
    dot(hx,hy,p.white,2);
  } else if(looking) {
    line(-2,shoulder,0,shoulder+1,p.seam,2);
    line(0,shoulder+1,3,shoulder+4,p.skin);
    face(3,4,p.skin,2);
  } else if(search) {
    arm(offset-1,4);
    line(offset+2,shoulder,offset+3,3,p.polo);
    dot(offset+3,2,p.skin);
  } else if(seated) arm(3,6);
  else if(action==='wait') {
    line(4,6,4,0,p.silver);dot(3,0,p.ink,2);arm(3,6);
  } else {
    dot(2,shoulder-1,p.seam,2,3);dot(2,shoulder-4,p.skin,2);
    arm(-3-stride,5);
  }
}

function bag({dot,line},x,h,p) {
  // Padded pocket, contrasting strap, irons and a covered driver.
  dot(x-2,h+7,p.ink,5,8);
  dot(x-1,h+6,p.polo,3,6);
  dot(x-1,h+5,p.white,3);dot(x-2,h+4,p.seam,2,3);
  line(x-1,h+7,x-2,h+10,p.silver);
  dot(x-3,h+11,p.black,2,2);dot(x-3,h+11,p.trim,2);
  dot(x,h+9,p.steel,1,3);dot(x,h+10,p.silver,2);
  dot(x+2,h+8,p.steel,1,2);dot(x+2,h+9,p.white,2);
}

export function drawGolfKit(ctx,[u,v,du=0,dv=1,z=0],kind,passengers=[],light=1,phase=0,reduced=false) {
  const [x,y]=position(u,v,z);
  const side=du+dv>=0?1:-1, back=dv<du;
  const pen=pixels(ctx,x,y,side), {dot,line}=pen;
  const p=palette(passengers[0],light);
  const spin=reduced?0:round(Math.sin(phase*2*Math.PI));
  if(kind==='trolley') {
    dot(-4,0,'#09112e52',10);
    line(-2,1,5,8,p.steel);dot(4,8,p.ink,3);
    bag(pen,0,2,p);
    dot(-3,3,p.black,3,4);dot(-2,2,p.silver);
    dot(3,2,p.ink,2,3);dot(3,1,p.steel);
    return;
  }
  const slope=back?-1:1;
  // Coordinates along the vehicle, across towards the viewer and up.
  const at=(a,b,h)=>[a-b*slope,h-Math.floor((a*slope+b)/2)];
  const beam=(a,b,h,c,d,j,col,w)=>line(...at(a,b,h),...at(c,d,j),col,w);
  const deck=(a,b,c,d,h,col)=>{
    for(let i=a;i<=c;i++) beam(i,b,h,i,d,h,col,2);
  };
  const shadow=()=>{
    // One translucent span per column, avoiding overdraw on the diagonals.
    for(let i=-13;i<=13;i++) {
      const start=Math.max(-4,-9-i*slope), end=Math.min(4,9-i*slope);
      dot(i,-Math.floor(i*slope/2)-start,'#09112e40',1,end-start+1);
    }
  };
  const mower=kind==='mower';
  const wheel=(a,b)=>{
    const [i,j]=at(a,b,2);
    dot(i-2,j+1,p.ink,5,3);dot(i-1,j+2,p.black,3,5);
    dot(i-1,j+1,mower?p.gold:p.silver,3,3);
    dot(i,j,p.steel);dot(i+spin,j+1,mower?p.leaf:p.white);
  };
  const rider=(who,b)=>{
    if(!who) return;
    const [i,j]=at(-1,b,3);
    drawPlayer(pixels(ctx,x+side*i,y-j,side),who,'ride',0,light,back);
  };

  shadow();
  const reel=(b)=>{
    beam(8,b-2,1,8,b+2,1,p.ink,4);
    beam(8,b-2,2,8,b+2,2,p.black,4);
    beam(7,b-2,3,7,b+2,3,p.green,2);
    dot(...at(9,b+2,1),p.silver,2);
  };
  if(mower) {
    wheel(-6,0);wheel(4,-4);
    if(back){reel(-3);reel(3);}
    deck(-7,-3,5,3,3,p.black);
    deck(-7,-3,-2,3,5,p.green);
    beam(-7,-3,6,-7,3,6,p.gold);
    deck(-7,-3,-2,3,7,p.leaf);
    beam(-4,-3,7,-4,-3,16,p.green,2);
    beam(-4,-3,16,-4,3,16,p.green,2);
    beam(-4,-3,17,-4,3,17,p.leaf);
    deck(-3,-2,0,2,5,p.gold);
    rider(passengers[0],0);
    beam(-4,3,7,-4,3,16,p.pine);
    beam(-7,3,6,-3,3,6,p.gold);
    beam(-7,3,5,-3,3,5,p.green);
    beam(5,0,3,3,0,8,p.ink,2);
    beam(3,-2,8,3,2,8,p.black,2);
    wheel(4,4);
    if(!back){reel(-3);reel(3);}
    return;
  }

  for(const a of [-6,6])wheel(a,-4);
  deck(-8,-4,8,4,3,p.ink);
  deck(-7,-4,7,4,4,p.steel);
  for(const a of [-5,6])beam(a,-4,4,a,-4,18,p.black);
  deck(-8,-4,-2,4,6,p.black);
  deck(-3,-4,0,4,6,p.canvas);
  beam(-3,-4,8,-3,4,8,p.canvas,2);
  const bags=()=>{
    for(const b of [-2,3])bag(pen,...at(-8,b,5),palette(passengers[b<0?0:1],light));
  };
  if(!back)bags();
  const bonnet=()=>{
    deck(5,-4,8,4,6,p.black);
    beam(5,-4,7,5,4,7,p.steel);
    beam(8,-4,4,8,4,4,p.ink,2);
    if(!back)for(const b of [-3,2])dot(...at(8,b,5),p.canvas,2);
  };
  if(back)bonnet();
  rider(passengers[back?0:1],-2);
  rider(passengers[back?1:0],3);
  if(!back)bonnet();
  if(back)bags();
  for(const a of [-6,6])wheel(a,4);
  for(const a of [-5,6])beam(a,4,5,a,4,18,p.black);
  deck(-7,-5,7,5,18,p.canvas);
  deck(-7,-5,7,5,19,p.white);
  for(const b of [-3,0,3])beam(-5,b,19,5,b,19,p.canvas);
}
