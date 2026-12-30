import { position } from './geometry.mjs';
import { drawLocalVehicle } from './local-vehicles.mjs';

// Representative plots on the compressed village map. RPA CROME 2024,
// Lincolnshire, OS grid TF269436. AC03 beet east of the crossing, north
// of the A1121. AC66 winter wheat south of the village. The dates below
// are a simulated farming year, not observations of individual farms.
// © Rural Payments Agency copyright and/or database right 2024. All rights reserved.
// https://environment.data.gov.uk/dataset/0903079b-35a2-47de-b805-77a0cc0c57bf
const plots = [
  {u:130,v:494,w:256,d:132,crop:'Winter wheat',harvest:[805,806,807]},
  {u:-262,v:454,w:130,d:108,crop:'Winter wheat',harvest:[814,815,816]},
  {u:617,v:-310,w:150,d:120,crop:'Beet',harvest:[1106,1118,1129,1210,1221,1229]},
];
const jobs = new Map();
function work(field,stage,days,kind='tractor') {
  for(const date of days) jobs.set(date,{field,stage,kind});
}
work(2,'Cultivating',[109,122,204,216,228]);
work(0,'Checking the crop',[114,209,304,419,524,618,710,731]);
work(1,'Checking the crop',[129,222,312,403,427,529,628,719]);
work(2,'Preparing the seedbed',[308,318]);
work(2,'Drilling beet',[326]);
work(2,'Hoeing',[411,503,515,607,702]);
work(2,'Checking the crop',[723,824,916,1007,1025]);
work(0,'Cultivating',[829,909]);
work(1,'Cultivating',[923,1002]);
work(0,'Drilling wheat',[1011]);
work(1,'Drilling wheat',[1020]);
work(0,'Rolling',[1029]);
work(1,'Rolling',[1103]);
work(0,'Checking the crop',[1113,1203,1217]);
work(1,'Checking the crop',[1123,1223]);
for(const [index,p] of plots.entries()) {
  work(index,index===2?'Lifting beet':'Combining wheat',p.harvest,index===2?'lifter':'combine');
}
const clamp=n=>Math.min(1,Math.max(0,n));
const number=iso=>Number(iso.slice(5,7))*100+Number(iso.slice(8,10));

// A weekday jump or watching a later train should leave exactly the right
// amount of stubble behind. Each working day covers a pair of adjacent
// swathes at harvest, or the whole field for other operations.
function plan(p,day) {
  const beet=p.crop==='Beet',cut=p.harvest.indexOf(day);
  const task=jobs.get(day),working=task && plots[task.field]===p;
  let texture,stage;
  if(beet) {
    [texture,stage]=day<326?['soil','Furrows']:day<420?['drilled','Seedbed']:
      day<530?['tops','Young leaves']:['leaves','Leaf canopy'];
  } else {
    const early=p===plots[0];
    [texture,stage]=day<331?['shoots','Winter shoots']:day<605?['green','Green stems']:
      day<710?['lime','Ears forming']:day<(early?829:923)?['ripe','Ripening']:
      day<(early?1011:1020)?['soil','Furrows']:day<(early?1103:1112)?['drilled','Seedbed']:['shoots','Winter shoots'];
  }
  const harvested=texture==='ripe'||texture==='leaves';
  const rows=beet?12:6;
  const done=harvested?2*p.harvest.filter(d=>d<day).length:0;
  if(done===rows)stage=beet?'Lifted':'Stubble';
  else if(done>0)stage='Part harvested';
  const first=cut<0?0:2*cut;
  const passes=cut<0?6:2;
  const lane=p.d/(cut<0?6:rows);
  const length=p.w-54,turn=Math.PI*lane/2;
  const speed=p.w>200?4.3:2.7;
  const start=(cut<0?9:10)*60+((day*13)%37);
  return {texture,stage:working?task.stage:stage,kind:working?task.kind:'',
    done,after:beet?'lifted':'straw',cut,rows,first,passes,lane,length,turn,speed,start};
}
// Tangent-continuous semicircular turns on the headland.
function pass(p,job,minute) {
  const {length,turn,start,lane,passes,first,speed}=job;
  const distance=(minute-start)*speed;
  const active=!!job.kind && distance>=0 && distance<=passes*(length+turn)-turn;
  const i=Math.min(passes-1,Math.floor(Math.max(0,distance)/(length+turn)));
  const t=distance-i*(length+turn),sign=i%2?1:-1;
  const angle=Math.PI*clamp((t-length)/turn);
  const a=27+length*clamp(t/length)+lane/2*Math.sin(angle);
  const x=sign===1?a:p.w-a;
  const y=(i+first+1-Math.cos(angle)/2)*lane;
  const du=sign*Math.cos(angle),dv=Math.sin(angle);
  return {active,i,t,sign,pose:[p.u+x,p.v+y,du,dv],x,y,turning:t>length};
}
export function farmDay(iso) {
  const day=number(iso),index=jobs.get(day)?.field??(day>1000||day<400?2:0);
  const p=plots[index],job=plan(p,day);
  const time=Math.round(job.start+job.length*.44/job.speed);
  const [u,v]=pass(p,job,time).pose;
  return {crop:p.crop,stage:job.stage,kind:job.kind,working:!!job.kind,time,
    at:job.kind?[Math.round(u),Math.round(v),6,2]:[p.u+p.w/2,p.v+p.d/2,3,1]};
}

const colours={
  soil:   [0x704c39,0x906144,0xa87850,0xc18d60,0xd5a576],
  drilled:[0x704832,0x865737,0x9b7045,0xb88956,0xc89e65],
  shoots: [0x634e31,0x795c39,0x896d3d,0x739338,0x9ebf44],
  green:  [0x476031,0x53752f,0x688935,0x86aa3e,0xa7c658],
  lime:   [0x68672c,0x818931,0x96a53f,0xb3c950,0xd7dc64],
  ripe:   [0x90632f,0xb27f32,0xd5a13b,0xedc04e,0xffe381],
  straw:  [0x9f703a,0xb9884c,0xc89e5d,0xebbf6a,0xf9de95],
  tops:   [0x684729,0x8f603a,0xa97a48,0x558132,0x94b74a],
  leaves: [0x34512c,0x41672e,0x4d7a31,0x729936,0x9ebd4a],
  lifted: [0x493829,0x64482f,0x7b583a,0x966a40,0xc3975a],
};
function lit(n,light) {
  const t=1-light;
  return [Math.round((n>>16)*(1-.68*t)+6*t),Math.round((n>>8&255)*(1-.59*t)+11*t),
    Math.round((n&255)*(1-.28*t)+28*t)];
}
function sheet(ctx,w,h) {
  if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);
  if(typeof document==='undefined')return new ctx.canvas.constructor(w,h);
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
}
const textures=new Map();
function texture(ctx,p,stage,light) {
  const key=[p.w,stage,light].join('/');
  if(textures.has(key))return textures.get(key);
  const w=p.w+p.d+1,h=(w+1)/2;
  const c=sheet(ctx,w,h),view=c.getContext('2d'),img=view.createImageData(w,h);
  const palette=colours[stage].map(n=>lit(n,light));
  let seed=p.w*57;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>16)/65536;
  const leaves=stage==='leaves'||stage==='tops';
  const green=stage==='lime'||stage==='green'||stage==='ripe';
  const spacing=leaves?5:4;
  const gap=p.d/(p.crop==='Beet'?12:6);
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      const u=(x+p.w)*.5-y,v=x-u;
      if(u<0||u>p.w||v<0||v>p.d)continue;
      const row=Math.floor(v)%spacing;
      let n=[0,1,3,2,2][row];
      const noise=rnd();
      if(leaves) {
        const leaf=Math.floor(u+Math.floor(v/spacing)*2)%5;
        n=row===0||leaf===0?1:row===1?0:row===2&&leaf<4?4:3;
        if(stage==='tops' && (row===4||leaf===4))n=2;
      } else if(stage==='shoots')n=row===2?(noise<.33?4:3):row===1?0:2;
      else if(green)n=[1,2,3,3][row]+(noise<.32?1:0);
      else if(stage==='straw' && Math.abs(v%gap-gap/2)<2)n=noise<.45?4:3;
      else if(stage==='lifted')n=noise<.2?3:row===0?1:2;
      if(noise>.90)n=Math.max(0,n-1);
      if(noise<.09)n=Math.min(4,n+1);
      // Tramlines and the headland framing the crop rows.
      if(Math.abs(Math.abs(v%(gap*2)-gap)-4)<.85)n=Math.max(0,n-2);
      if(Math.min(u,p.w-u)<6)n=noise<.25?1:2;
      if(v<1||u<1)n=0;
      if(v>=p.d-1||u>=p.w-1)n=3;
      const k=4*(x+y*w);
      [img.data[k],img.data[k+1],img.data[k+2]]=palette[n];
      img.data[k+3]=255;
    }
  }
  view.putImageData(img,0,0);
  if(textures.size>=12)textures.delete(textures.keys().next().value);
  textures.set(key,c);
  return c;
}

// Three-quarter views are generated from the same cuboids at each heading.
// Resolve depth on the native pixel grid so tyres and the header comb keep
// the same sharp edges when the machine turns at the end of a row.
const sprites=new Map();
function harvester(ctx,angle,light,beet) {
  const key=[angle,light,beet].join('/');
  if(sprites.has(key))return sprites.get(key);
  const c=sheet(ctx,84,84),view=c.getContext('2d'),img=view.createImageData(84,84);
  const depth=new Float32Array(84*84).fill(-1);
  const q=Math.cos(angle)+Math.sin(angle),r=Math.sin(angle)-Math.cos(angle);
  const ink=0x17232c,black=0x1a1b1d,glass=0x2f5568,shine=0x8ebbc0;
  const red=0xd3482c,cream=0xfff4cd,metal=0xaeb1a9,lemon=0xffcf3e;
  const paint=beet?0xf5ae2d:0x9ac53c,trim=beet?0xac471f:0x537627;
  const shadow=0x2e2115;
  function dot(x,y,z,col,alpha=255) {
    const i=(42+y)*84+42+x;
    if(depth[i]>z)return;
    depth[i]=z;
    img.data.set(col,4*i);img.data[4*i+3]=alpha;
  }
  function box(a,b,l,h,bottom,top,colour) {
    const base=lit(colour,light);
    const shades=[1,.74,.88].map(f=>base.map(k=>Math.round(k*f)));
    const left= Math.floor(Math.min(q*a,q*b)+Math.min(r*l,r*h));
    const right=Math.ceil(Math.max(q*a,q*b)+Math.max(r*l,r*h));
    const up=Math.floor((Math.min(r*a,r*b)-Math.max(q*l,q*h))/2-top);
    const down=Math.ceil((Math.max(r*a,r*b)-Math.min(q*l,q*h))/2-bottom);
    for(let y=up;y<=down;y++) for(let x=left;x<=right;x++) {
      const A=q*x/2+r*y,B=r*x/2-q*y;
      const za=Math.abs(r)<1e-5?99:((r>0?b:a)-A)/r;
      const zb=Math.abs(q)<1e-5?99:(B-(q>0?l:h))/q;
      const z=Math.min(za,zb,top),s=A+r*z,t=B-q*z;
      if(z<bottom-.05||s<a-.05||s>b+.05||t<l-.05||t>h+.05)continue;
      dot(x,y,z,shades[z===top?0:z===za?1:2],colour===shadow?97:255);
    }
  }
  function slab(a,b,w,z,t,col){box(a,b,-w,w,z,t,col);}
  function axle(u,radius) {
    for(const sign of [-1,1]){
      for(let i=0;i<=2*radius;i+=.4) {
        const span=Math.sqrt(Math.max(0,radius*radius-(i-radius)**2));
        box(u-span,u+span,sign*6-1.45,sign*6+1.45,i,i+.4,black);
      }
      const b=sign*7.5;
      box(u-2,u+2,b-.3,b+.3,radius-1.6,radius+1.6,beet?metal:red);
      box(u-.7,u+.7,b-.5,b+.5,radius-.7,radius+.7,ink);
    }
  }
  slab(-15,14,8,0,0,shadow);
  slab(-14,12,5.8,2.6,6,ink);
  axle(-9,beet?4.2:3.3);
  if(beet)axle(-1.7,3.5);
  axle(6.7,4.65);
  slab(-14,6,6,5.5,11,paint);
  slab(-14,-11,5.7,6,9,trim);
  slab(-14,-12,5.7,9,11.2,ink);
  for(const side of [-1,1]) {
    const b=side*6.05;
    box(-12,5,b-.2,b+.2,8,9,cream);
    box(-10,-7,b-.25,b+.25,8,9.2,red);
    for(let i=-11;i<-3;i+=2)box(i,i+.71,b-.2,b+.2,9.4,10.8,trim);
    box(-14.3,-13.9,side*5-.9,side*5+.9,6,7.2,red);
  }
  // Open beet hopper with a heaped load or a folded grain tank and auger.
  if(beet) {
    slab(-10,4,6.5,10.9,14.2,trim);
    slab(-10,4,6.5,14,14.8,lemon);
    slab(-9,3,5.5,14.8,15,0x7c4d2a);
    for(let i=-8;i<3;i+=2)for(let j=-4;j<5;j+=2) {
      const v=Math.sin(i+j*23);
      box(i-1,i+1,j-1,j+1,15,16+v,v>.1?0xc99b65:0x9c703d);
    }
    slab(-14,-11,4,11,12,paint);
  } else {
    slab(-9,4,5.9,10,13,cream);
    slab(-4,4,6.1,13,15,ink);
    slab(-3,3,5.2,15,15.1,0x586060);
    box(-16,2,5,6.6,12,13.5,paint);
    box(-17,-15,5,6.7,10,13.5,black);
    for(let i=-11;i<-7;i++)slab(i,i+.6,3,12.9,13.3,metal);
  }
  slab(5,12,5.4,6.5,9,trim);
  slab(6,12,5,9,15,glass);
  slab(6,12,5.05,13.4,14.6,shine);
  for(const s of [6,9,11.6])slab(s,s+.55,5.12,9,15,ink);
  slab(12.05,12.22,4.4,10,14.3,glass);
  slab(12.15,12.4,4.4,13.2,14,shine);
  slab(5.4,12.7,5.5,15,16.1,beet?lemon:cream);
  box(6.8,9.4,-1.7,1.7,16.1,16.6,metal);
  box(3.8,4.7,-5,-4,10,17.5,black);
  slab(11,15,3,3,6.3,trim);
  const N=beet?5.3:11;
  slab(14,19,N,0,0,shadow);
  slab(13,18,N,1.2,3.4,beet?lemon:red);
  slab(14,17.5,N-.8,3.4,4.7,ink);
  for(let a=-N;a<=N;a+=2)box(17,19,a,a+.8,1,2.7,beet?trim:cream);
  if(!beet) {
    slab(15.5,16.5,N,5.3,6.4,ink);
    for(let a=-N;a<=N;a+=5.5)box(14.4,17.6,a,a+.65,2.9,6.7,red);
  }
  view.putImageData(img,0,0);
  if(sprites.size>=96)sprites.delete(sprites.keys().next().value);
  sprites.set(key,c);
  return c;
}

function machine(ctx,p,job,m,light,time,reduced) {
  const [u,v,du,dv]=m.pose;
  const [x,y]=position(u,v);
  const q=du+dv,r=dv-du;
  const point=(a,b,z)=>[x+Math.round(a*q+b*r),y+Math.round((a*r-b*q)/2-z)];
  const pixel=(a,b,z,colour,w=1,h=1)=>{
    ctx.fillStyle=colour;
    ctx.fillRect(...point(a,b,z),w,h);
  };
  const tractor=job.kind==='tractor';
  if(tractor) {
    const body={kind:'tractor',length:22,speed:6,colour:p.crop==='Beet'?2:0};
    const tool=job.stage!=='Checking the crop';
    if(tool) {
      const tint=light>.55?'#c34428':'#752d26';
      const drill=job.stage.startsWith('Drilling');
      for(let i=-14;i<-8;i+=.5)pixel(i,0,2,'#302c24',2);
      for(let i=-8;i<=8;i+=.5) {
        pixel(-14,i,1,'#272e32',2,2);
        pixel(-13,i,3,tint,2,2);
        if(i%2===0)pixel(-15,i,2,'#8a969a',1,2);
        if(drill&&Math.abs(i)<6)pixel(-13,i,5,light>.5?'#f6d052':'#836138',3,2);
      }
    }
    drawLocalVehicle(ctx,m.pose,light,time,body,reduced);
    if(!tool || m.turning)return;
  } else {
    const angle=Math.round(Math.atan2(dv,du)*24/Math.PI)*Math.PI/24;
    ctx.drawImage(harvester(ctx,angle,light,job.kind==='lifter'),x-42,y-42);
    pixel(7,4,17,!reduced&&time%1<.32?'#ffeb77':'#fa8d20',2,2);
    if(light<.6) for(const s of [-4,4])pixel(12,s,15,'#fff4b9',2,1);
    if(m.turning)return;
  }
  if(reduced)return;
  const straw=job.kind==='combine';
  ctx.save();
  for(let i=0;i<23;i++) {
    const t=(time*(1.1+(i%7)/9)+i*.295)%1;
    ctx.globalAlpha=(1-t)*(.28+.72*light);
    const b=Math.sin(i*39.7)*(2+t*5);
    pixel(-14-t*(8+i%13),b,3+Math.sin(t*Math.PI)*4-t*3,
      straw?i%2?'#ffd477':'#fff1bb':i%2?'#9d6d3b':'#d7b17b',i%3+1,1+i%2);
  }
  ctx.restore();
}

function birds(ctx,m,light,time,reduced) {
  // Gulls keep a few yards behind the implement, occasionally fluttering up.
  if(m.turning)return;
  const [u,v,du]=m.pose;
  for(let i=0;i<4;i++) {
    const t=(time*.17+i*.28)%1;
    const rise=reduced?0:Math.max(0,Math.sin(t*Math.PI*2))**2;
    const [x,y]=position(u-du*(24+i*3+rise*2),v+Math.sin(i*5)*7);
    const z=Math.round(10*rise);
    const wing=z?Math.round(Math.sin(t*71)*1.25):0;
    ctx.fillStyle='#251f234c';ctx.fillRect(x-1,y,4,1);
    ctx.fillStyle=light>.5?'#fffce8':'#858ba9';
    ctx.fillRect(x-1,y-z-1,3,1);ctx.fillRect(x-du,y-z-2,1,1);
    if(z>0){
      ctx.fillRect(x-2,y-z-1+wing,2,1);ctx.fillRect(x+1,y-z-1+wing,2,1);
    }
  }
}

function paintField(ctx,p,job,m,light) {
  const [x,y]=position(p.u,p.v);
  const rows=job.rows,step=p.d/rows;
  const count=job.done+(job.cut>=0?m.i+(m.t>=job.length?1:0):0);
  const draw=name=>ctx.drawImage(texture(ctx,p,name,light),x,y-p.w/2);
  if(count===rows)draw(job.after);
  else {
    draw(job.texture);
    if(count || job.cut>=0&&m.active) {
      ctx.save();
      ctx.beginPath();
      function patch(a,b,w,d) {
        for(const [i,[u,v]] of [[a,b],[a+w,b],[a+w,b+d],[a,b+d]].entries()){
          const X=x+u+v,Y=y+(v-u)/2;
          if(i===0)ctx.moveTo(X,Y);
          else ctx.lineTo(X,Y);
        }
        ctx.closePath();
      }
      if(count)patch(0,0,p.w,count*step);
      if(job.cut>=0 && m.active && m.t<job.length) {
        const edge=m.x+17*m.sign;
        patch(m.sign===1?0:edge,count*step,m.sign===1?edge:p.w-edge,step);
      }
      ctx.clip();
      draw(job.after);
      ctx.restore();
    }
  }
  if(job.after==='straw'&&count>=2) {
    // A growing stack of little square bales by the gate.
    const shade=light>.55?['#8e612e','#b47c34','#ffe392','#865b2c']:['#392f30','#533c29','#806438','#392d23'];
    for(let j=0;j<count;j++){
      const [a,b]=position(p.u+8+(j%2)*9,p.v+9+Math.floor(j/2)*7);
      ctx.fillStyle=shade[0];ctx.fillRect(a-4,b-3,10,5);
      ctx.fillStyle=shade[1];ctx.fillRect(a-3,b-4,8,4);
      ctx.fillStyle=shade[2];ctx.fillRect(a-3,b-5,8,2);
      ctx.fillStyle=shade[3];ctx.fillRect(a-2,b-5,1,6);ctx.fillRect(a+3,b-5,1,6);
    }
  }
}

export function drawFields(ctx,village,light,time,reduced=false) {
  const {e,f}=ctx.getTransform();
  const day=number(village.iso),tone=Math.round(light*12)/12;
  for(const p of plots) {
    const [x,y]=position(p.u,p.v);
    if(x+e-32>ctx.canvas.width||y+f-p.w/2-40>ctx.canvas.height||
      x+e+p.w+p.d+32<0||y+f+p.d/2+20<0)continue;
    const job=plan(p,day);
    const m=pass(p,job,village.minute);
    paintField(ctx,p,job,m,tone);
    if(m.active) {
      if(job.kind!=='tractor'||job.stage==='Cultivating')birds(ctx,m,tone,time,reduced);
      machine(ctx,p,job,m,tone,time,reduced);
    }
  }
}
