import { position } from './geometry.mjs';

// Each villager keeps a particular silhouette as well as their coat colour.
const skin = [0xffd7ad, 0xf5ba86, 0xd69a65, 0xb8754b, 0x874c37];
const hair = [0x242332, 0x743b28, 0xca5e2c, 0xe8b956, 0xa1a5a3, 0xf3eee2, 0x4e3025];
const cuts = ['short', 'bob', 'curls', 'ponytail', 'beard', 'bun', 'short', 'bald'];
const trousers = [0x334161, 0x58464a, 0x364153, 0x42697f, 0x665c4d];
const trim = [0xfbd369, 0xbd3630, 0x7fd2bf, 0xfcf4dc, 0xff9046, 0x4789bf];
const cache = new Map();

function palette(person, light) {
  const { id = 0, coat, skin: s, hair: h } = person;
  const level = Math.round(light * 16);
  const key = [id, coat, s, h, level].join('/');
  if (cache.has(key)) return cache.get(key);
  const shade = (rgb, gain = 1, amount = 1) => {
    const night = (1 - level / 16) * amount;
    return 'rgb(' + [16, 8, 0].map((shift,i) =>
      Math.round(Math.min(255, ((rgb >> shift) & 255) * gain * (1 - [0.47,0.42,0.24][i] * night) + [2,7,15][i] * night))
    ).join(',') + ')';
  };
  const face = skin[s] ?? skin[1], head = hair[h] ?? hair[1];
  const jacket = parseInt((coat || '#408c96').slice(1), 16);
  const leg = trousers[id % trousers.length];
  const p = {
    face: shade(face, 1, .75), cheek: shade(face,.77), hair: shade(head), hairDark: shade(head,.66),
    shine: shade(head,1.2), coat: shade(jacket), fold: shade(jacket,.67), sleeve: shade(jacket,1.19),
    denim: shade(leg), leg: shade(leg,.66), ink: shade(0x131825), cuff: shade(trim[id % trim.length]),
    pine: shade(0x305945), straw: shade(0xe0a24b), cream: shade(0xfff3ce), white: shade(0xf6faff,1,.6),
    red: shade(0xe23832), rust: shade(0x822e30), leather: shade(0x713c26), gold: shade(0xffcc43,1,.4),
    black: shade(0x24252e), slate: shade(0x45516b), silver: shade(0xc0c9d0), blue: shade(0x62bce1)
  };
  cache.set(key,p);
  return p;
}

// Foot positions relative to the hips, picked to keep one foot planted.
const steps = [[-3,0,1,0],[-2,1,0,0],[-1,2,-1,0],[1,1,-2,0],
               [1,0,-3,0],[0,0,-2,1],[-1,0,-1,2],[-2,0,1,1]];
const still = [-2,0,1,0];

export function drawLocal(ctx, [u,v,du=0,dv=1,z=0], light, time, person, action='stand', reduced=false, shopping=false) {
  const [x,y]=position(u,v,z);
  const {id=0,style='normal'}=person;
  const p=palette(person,light);
  const side=du+dv>=0?1:-1, back=dv<du;
  const dot=(a,b,c,w=1,h=1)=>{
    ctx.fillStyle=c;
    ctx.fillRect(x+(side===1?a:1-w-a),y-b,w,h);
  };
  const line=(a,b,c,d,colour,width=1)=>{
    const n=Math.max(1,Math.abs(c-a),Math.abs(d-b));
    for(let i=0;i<=n;i++)dot(Math.round(a+(c-a)*i/n),Math.round(b+(d-b)*i/n),colour,width);
  };
  const t=reduced?0:time+id*1.87;
  const child=style==='child', senior=style==='stick';
  const walking=!reduced&&action==='walk', fishing=action==='fish';
  const sitting=action==='sit'||fishing;
  const cut=person.cut||(senior?'bald':child?'short':cuts[id%cuts.length]);
  const frame=Math.floor(t*(child?13:senior?7:10))&7;
  const feet=walking?steps[frame]:still;
  const bob=walking&&frame%4===0?-1:0;
  const hip=child?3:sitting?3:5;
  const shoulder=hip+(child?3:4)+bob-(senior?1:0);
  const near=walking?Math.round((feet[2]-feet[0])/2):0;
  const chat=action==='talk' && (reduced||Math.sin(t*4)>-.2);
  const raised=action==='wave';
  const photo=action==='photo';
  const peaked=style==='cap'||style==='post';
  const hat=style==='angler';
  const leaning=senior||fishing?1:0;

  dot(-3,0,'#09112e52',8); dot(-2,1,'#0911343a',5);
  if(sitting){
    if(fishing){ // Folding tackle stool
      dot(-3,3,p.pine,6,2);
      line(-2,1,2,0,p.silver);line(-2,0,2,1,p.silver);
    }
    dot(-2,hip,p.leg,7,2);
    dot(3,hip,p.leg,2,hip); dot(3,0,p.ink,3);
    dot(-2,hip+1,p.denim,5,2); dot(1,hip,p.denim,2,hip); dot(1,0,p.ink,3);
  }else{
    for(const i of [2,0]){
      const foot=feet[i], h=child?Math.min(1,feet[i+1]):feet[i+1];
      const knee=Math.round((foot+(i===0?-2:1))/2)+(h>0?1:0);
      const col=i?p.leg:p.denim;
      line(i?0:-2,hip,knee,h+1,col,2);
      dot(foot,h+1,col,2);
      dot(foot,h,child?p.red:p.ink,3);
      if(child||style==='rucksack')dot(foot+2,h,p.white);
    }
  }
  // The rear sleeve is obscured by the coat in the three-quarter view.
  const arm=(a,b,c,d,front)=>{
    const root=front?-2:2, col=front?p.fold:p.coat;
    line(root,shoulder,a,b,col,2);
    line(a,b,c,d+1,front?p.coat:p.fold,2);
    dot(c,d,p.face,2);
  };
  if(raised)arm(4,shoulder+1,5+(reduced?0:Math.round(Math.sin(t*9))),shoulder+4,false);
  else if(chat||photo)arm(4,shoulder-2,4,shoulder+(photo?2:0),false);
  else if(style==='dog'||senior||fishing)arm(3,shoulder-2,4,shoulder-2,false);
  else arm(2,shoulder-2,2-near,hip+(sitting?1:0),false);
  dot(-2,shoulder,p.fold,5,shoulder-hip+1);
  dot(-1,shoulder,p.coat,4,shoulder-hip);
  dot(-1,shoulder,p.sleeve,4);
  dot(0,shoulder,p.fold,2);
  if(!back)dot(1,shoulder-1,p.fold,1,Math.max(1,shoulder-hip-1));
  if(style==='apron'){
    if(!back){dot(0,shoulder-1,p.cream,3,shoulder-hip+1);dot(1,hip,p.straw,2);}
    dot(-2,hip+1,p.white,5);
    if(back)dot(0,hip,p.cream,2,2);
  } else if(style==='post'){
    dot(-2,shoulder-1,p.white,5);
    line(2,shoulder,-2,hip,p.ink);
  } else if(style==='camera'){
    line(0,shoulder,3,hip+2,p.ink);
    if(!photo){dot(2,hip+2,p.black,3,2);dot(4,hip+2,p.silver);}
  } else if(child||id%4===2){
    dot(-2,shoulder,p.cuff,5);
    dot(back?-2:1,shoulder-1,p.cuff,1,2);
  }
  if(style==='rucksack'||child){
    const a=back?-2:-4;
    dot(a,shoulder,p.ink,4,5);dot(a,shoulder,p.cuff,3,4);
    dot(a,shoulder,p.cream,2);dot(a,shoulder-2,p.fold,3);
  }
  // Heads, hair, glasses, collars and hats are constructed on a 5x6 grid.
  const face=(a,b,c,w,h)=>dot(a+leaning,b+shoulder,c,w,h);
  face(-1,4,back?p.hairDark:p.face,4,4);
  face(-1,2,p.cheek,1,2);
  face(-1,5,p.hair,4);
  face(-2,4,p.hair,3);
  face(-2,3,p.hairDark,2,2);
  face(-1,5,p.shine,2);
  if(!back){
    face(2,3,p.ink);
    face(3,2,p.face);
    face(2,1,chat?p.ink:p.cheek);
    face(-1,2,p.face);
    if(senior||id%7===4){
      face(0,3,p.black,4);face(2,3,p.blue);
      face(2,2,p.black,2);
    }
    if(cut==='beard'){face(0,1,p.hairDark,4);face(1,0,p.hair,2);}
  }else{
    face(-1,4,p.hair,4,3);face(2,2,p.face);
  }
  if(cut==='bob'||cut==='bun'||cut==='ponytail'){
    face(-2,4,p.hair,2,4);face(-2,1,p.hairDark,2);
    if(back)face(-1,1,p.hair,4);
    if(cut==='bun')face(-3,5,p.hairDark,2,2);
    if(cut==='ponytail'){
      face(-3,4,p.cuff);
      face(-4,4,p.hair,1,walking&&frame<4?2:3);
      face(-5,walking&&frame<4?3:2,p.hairDark,2);
    }
  } else if(cut==='bald'){
    face(0,5,p.face,3);face(-1,4,p.face,4);face(-2,4,p.hair,1,3);
  } else if(cut==='curls'){
    face(-2,5,p.hair,5,2);face(-1,6,p.shine,2);face(-3,4,p.hairDark,1,2);face(3,4,p.hair);
  }
  if(peaked||hat){
    const cap=hat?p.pine:style==='post'?p.red:p.coat;
    face(-1,6,cap,4,2);face(-2,5,cap,2);
    face(hat?-3:0,4,hat?p.straw:p.black,hat?8:5);
    face(0,6,hat?p.straw:p.white);
  }
  if(photo){
    arm(1,shoulder-2,3,shoulder+1,true);
    dot(3,shoulder+4,p.ink,4,3);
    dot(6,shoulder+3,p.silver,2,2);dot(8,shoulder+3,p.blue,1,2);
    dot(4,shoulder+4,p.white);
  } else if(fishing) {
    arm(0,shoulder-2,3,shoulder-2,true);
    const h=shoulder-2, tip=h+7+(reduced?0:Math.round(Math.sin(t*1.7)));
    line(2,h-1,16,tip,p.black);line(16,tip,21,tip+2,p.black);
    dot(5,h,p.silver,2);
    const water=back?5:-9;
    line(21,tip+1,22,water+1,'#cedbd889');
    dot(22,water+1,p.red,1,2);dot(21,water-1,p.white,3);
  } else {
    const baggage=style==='case'||style==='bag'||style==='post';
    const wrist=baggage?-3:sitting?1:-2+near;
    arm(-2,shoulder-2,wrist,hip+(sitting?1:0),true);
    if(style==='case'){
      line(-3,hip,-5,4,p.silver);dot(-7,4,p.rust,5,4);dot(-6,4,p.red,3,3);
      dot(-6,0,p.ink);dot(-3,0,p.ink);dot(-7,3,p.gold,4);
    }
    if(style==='bag'||style==='post'){
      const h=hip+(style==='post'?1:0);
      dot(-4,h,p.leather,3);
      dot(-5,h-1,style==='post'?p.rust:p.straw,5,3);
      dot(-4,h-1,style==='post'?p.red:p.cream,4,2);
      dot(-3,h-2,style==='post'?p.gold:p.red,2);
    }
  }
  if(shopping){
    // A stripy market bag with some conspicuously long leeks.
    const lift=walking&&frame<4?1:0;
    dot(-6,5+lift,p.cream,4);dot(-6,5+lift,p.cream,1,2);dot(-3,5+lift,p.cream,1,2);
    dot(-6,7+lift,'#346736',2,3);dot(-7,8+lift,'#8fac4e',1,2);
    dot(-5,6+lift,p.red,2,2);
    dot(-7,4+lift,p.gold,6,4);dot(-6,4+lift,p.cream,1,4);dot(-3,4+lift,p.cream,1,4);
    dot(-7,lift,p.leather,6,1);
  }
  if(senior){
    const foot=5+near;
    line(5,shoulder-3,foot,0,p.leather);
    dot(4,shoulder-2,p.straw,3);dot(foot,0,p.ink);
  }
  if(style==='dog'){
    // Terrier follows the same bearing, sniffs the verge and wags when waiting.
    const lead=walking?12:11, lift=back?4:-4;
    const dog=(a,b,c,w,h)=>dot(a+lead,b+lift,c,w,h);
    const sniff=!walking&&!reduced&&Math.sin(t*2)>.5?2:0;
    const wag=reduced?0:Math.round(Math.sin(t*12));
    const paw=walking?Math.round(Math.sin(t*17)):0;
    line(4,shoulder-2,7,lift+3,p.leather);
    line(7,lift+3,lead+2,lift+4,p.leather);
    dog(-4,0,'#09112e50',10);dog(-3,3,p.cream,7,2);
    dog(-3+paw,2,p.straw,1,3);dog(2-paw,2,p.cream,1,3);
    dog(-2-paw,2,p.cream,1,3);dog(3+paw,2,p.straw,1,3);
    dog(-3,3,p.leather,2,2);dog(2,4,p.red,1,2);
    dog(-4,4,p.cream);dog(-5,5+wag,p.cream,1,2);
    dog(3,5-sniff,p.cream,3,3);dog(3,6-sniff,p.leather,1,3);
    dog(5,5-sniff,p.ink);dog(6,4-sniff,p.ink);
  }
}
