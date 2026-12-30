import { position } from './geometry.mjs';
import { drawLocal } from './local-people.mjs';
import { pixelsAt } from './postbox.mjs';

// UK kit examples, not a claim that every courier wears a uniform.
// Just Eat's 2024 press photo and UK delivery bike photos. Orange panels,
// black saddle and floor, jacket and insulated pack with the white house.
// https://newsroom.justeattakeaway.com/en-GB/243410-just-eat-tunes-into-electronics-retail-partnering-with-richer-sounds-for-on-demand-delivery/
// https://www.eskuta.com/pages/delivery-drivers
// Deliveroo's teal pack, contrasting shoulder yoke and white kangaroo.
// https://deliveroo.co.uk/about-us
// https://corporate.deliveroo.co.uk/our-marketplace/
// The particular scooters in Boston aren't known. The white step-through
// takes its proportions from a UK Vision 110, with no invented fleet marks.
// https://www.honda.co.uk/motorcycles/range/scooter/vision-110/specifications.html
// https://www.hondaofbournemouth.co.uk/products/scooters-honda-vision-110
const kits = {
  justEat: {
    body: 0xff7915, shade: 0xbf420b, lid: 0xffb443, yoke: 0xff8e21,
    fairing: 0xff7915, panel: 0xbf420b,
    person: { id: 92, coat: '#ff7915', skin: 2, hair: 0, cut: 'short' },
    logo: ['..#..', '.###.', '#####', '#.#.#', '#.#.#'],
  },
  deliveroo: {
    body: 0x00c8b4, shade: 0x006679, lid: 0x4fe3d2, yoke: 0x82efda,
    fairing: 0xfafaf1, panel: 0x9cacb5,
    person: { id: 93, coat: '#04abaf', skin: 1, hair: 0, cut: 'short' },
    logo: ['..#.#', '..#.#', '#####', '#.#.#', '.###.'],
  },
};
const dark = 0x161b26, ink = 0x293247, steel = 0xa5b2c1, white = 0xfffff6;

// Keep the mark the right way round even on the other side of the road.
function pack(p, x, y, facing, kit) {
  p(x-3,y-3,kit.shade,7,7);
  p(x-3,y-3,kit.lid,7);
  p(x-3,y-2,kit.body,7,5);
  p(x+(facing>0?3:-3),y-2,kit.shade,1,6);
  for (let j=0;j<5;j++) for (let i=0;i<5;i++)
    if (kit.logo[j][i]==='#') p(x-2+i,y-2+j,white);
}

function helmet(p,x,y,side,away,skin) {
  p(x-2,y-1,dark,5,3);
  p(x-1,y-2,ink,3);
  p(x-1,y-2,steel,2);
  p(x-1,y+2,dark,3);
  if (!away) {
    p(x-(side>0?0:2),y-1,0x53768c,3,skin?1:2);
    p(x,y-1,0xbed4d7);
    if (skin) {
      p(x-(side>0?0:2),y,skin,3,2);
      p(x+side,y,ink);
    }
  } else p(x+2*side,y,0x617991);
}

export function drawCourier(ctx,pose,light,time,kind,action,reduced,holding) {
  const [u,v,du,dv]=pose, kit=kits[kind], p=pixelsAt(ctx,light);
  const [x,y]=position(u,v);
  const side=du+dv>=0?1:-1, away=dv<du;
  const bob=action==='walk'&&!reduced&&Math.floor((time+kit.person.id*1.87)*10)%4===0?1:0;
  const shoulder=y-9+bob;
  if (!away) pack(p,x-4*side,shoulder+1,side,kit);
  drawLocal(ctx,pose,light,time,kit.person,action,reduced);
  p(x-2,shoulder,kit.yoke,5);
  p(x-2*side,shoulder,kit.shade,1,4);
  if (away) pack(p,x-2*side,shoulder+1,side,kit);
  helmet(p,x,shoulder-3,side,away,kind==='justEat'?0xd69a65:0xf5ba86);
  if (holding) {
    // A small kraft bag by the handles. The insulated pack stays on their back.
    const a=x+5*side, b=shoulder+(action==='talk'?0:2);
    p(x+(side>0?2:-5),b,kit.body,4);
    p(a-1,b,dark,3);
    for (const d of [-1,1]) p(a+d,b+1,0x986037,1,2);
    p(a-2,b+2,0x97582e,5,4);
    p(a-2,b+2,0xe3ae68,4,3);
    p(a-2,b+2,0xffdf9c,4);
    p(a,b+2,white,1,2);
  }
}

export function drawScooter(ctx,pose,light,time,car,reduced) {
  const [u,v,du,dv]=pose, [x,y]=position(u,v);
  const kit=kits[car.kind], p=pixelsAt(ctx,light);
  const length=Math.hypot(du,dv)||1;
  const q=(du+dv)/length, r=(dv-du)/length, side=q>=0?1:-1;
  const at=(a,b,z)=>[x+Math.round(a*q-b*r),y+Math.round((a*r+b*q)/2-z)];
  function line(a,b,c,w=1,h=1) {
    const [i,j]=at(...a), [k,l]=at(...b);
    const n=Math.max(1,Math.abs(i-k),Math.abs(j-l));
    for(let s=0;s<=n;s++) p(i+(k-i)*s/n,j+(l-j)*s/n,c,w,h);
  }
  const moving=!car.parked;
  const axle=car.length/2-2.3;
  ctx.fillStyle='#0a182549';
  for(let a=-axle;a<=axle;a+=.8) {
    const [i,j]=at(a,0,0);
    ctx.fillRect(i-1,j,4,2);
  }
  for(const a of [-axle,axle]) {
    const [i,j]=at(a,0,2), w=Math.max(1,Math.round(Math.abs(q)*1.6));
    p(i-w,j-1,dark,2*w+1,3);
    p(i-w+1,j-2,dark,2*w-1,5);
    p(i-w+1,j-1,ink,2*w-1,3);
    p(i,j,steel);
    if(w===2) {
      const phase=moving&&!reduced?Math.floor(time*7)%2:0;
      p(i+phase,j+1-phase,0x778693);
    }
  }
  // Engine cover, footboard, seat and grab rail.
  line([-5,0,4],[-1,0,3],kit.panel,2,2);
  line([-5,0,5],[-1,0,4],kit.fairing,2,2);
  line([-5,0,6],[-1,0,5],dark,2,2);
  line([-1,0,2],[3,0,2],dark,2,2);
  line([-1,0,2],[2,0,2],kit.panel);
  line([-5,.9*side,3],[-2,.9*side,3],ink,1,2);
  if (!moving) line([0,0,2],[-1,1,0],dark);
  const front=()=>{
    line([axle,0,2],[3,0,7],steel);
    line([2,0,3],[4,0,6],kit.panel,2,2);
    line([3,0,4],[4,0,7],kit.fairing,2,2);
    line([3,-2,7],[3,2,7],dark);
    for(const b of [-2,2]) {
      line([3,b,7],[3,b*1.25,9],ink);
      p(...at(3,b*1.25,9),dark,2);
    }
    if(r>-.4) {
      const [i,j]=at(4,0,7);
      p(i-1,j,kit.fairing,3,3);
      p(i-1,j+1,moving?0xffffbf:steel,3);
    }
  };
  if(r<0)front();
  if(moving) {
    const [bx,by]=at(-3.3,0,9);
    if(r>=0) {
      if(Math.abs(q)>.5)pack(p,bx,by+1,side,kit);
      else p(x-3,y-10,kit.shade,7,5);
    }
    for(const b of [-1,1]) {
      line([-1,b,6],[1,b,5],ink,2,2);
      line([1,b,5],[1,b,3],dark,2,2);
    }
    p(x-2,y-10,kit.shade,5,5);
    p(x-1,y-10,kit.body,4,4);
    p(x-2,y-10,kit.yoke,5,2);
    for(const b of [-1,1]) {
      line([0,1.6*b,9],[3,2*b,7],kit.body,2,2);
      p(...at(3,2*b,7),dark,2);
    }
    const [hx,hy]=at(.8,0,12);
    helmet(p,hx,hy,side,r<0);
    if(r>0&&Math.abs(q)<.5) {
      p(hx-2,hy-1,0x53768c,5,2);
      p(hx-1,hy-1,0xbed4d7,2);
    }
    if(r<0)pack(p,bx,by,side,kit);
  }
  if(r>=0)front();
  if(r<.4) {
    const [i,j]=at(-5.5,0,5);
    p(i-1,j,moving?0xff3340:0x912633,3);
    p(i-1,j+1,0xffcf36,3);
  }
  if(moving&&light<.55) {
    const [i,j]=at(9,0,0);
    const beam=ctx.createRadialGradient(i,j,0,i,j,7);
    beam.addColorStop(0,'#fff2ae57');beam.addColorStop(1,'#fff2ae00');
    ctx.fillStyle=beam;
    ctx.fillRect(i-7,j-7,14,14);
    const [a,b]=r>0?at(4,0,7):at(-5.5,0,5);
    ctx.fillStyle=r>0?'#fff6bd':'#ff4642';
    ctx.fillRect(a-1,b+(r>0?1:0),3,1);
  }
}
