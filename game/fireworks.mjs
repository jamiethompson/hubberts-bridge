import {celebrations} from './celebrations.mjs';

// Colour and shape reference for the red stars and hanging gold trails:
// https://www.visitlincolnshire.com/wp-content/uploads/bis-images/39471/lincs-showground-gala-fireworks-780x470-cc.jpg
// One village minute takes one second on screen. Sample analytic trajectories
// so a new frame, a time jump and a reload all see the same display.
const palettes=[
  ['#ff9138','#ffcb61','#fff2af'],['#f42e58','#ff6970','#ffe0bd'],
  ['#12cfbd','#5af4db','#d2fff0'],['#9857fa','#cd8bff','#ffe4ff'],
  ['#499cff','#a0dfff','#f6feff']
];
const clamp=n=>Math.max(0,Math.min(1,n));
const tau=Math.PI*2;
function point(ctx,x,y,colour,alpha,size=1){
  if(alpha<.025)return;
  ctx.globalAlpha=clamp(alpha);
  ctx.fillStyle=colour;
  ctx.fillRect(Math.round(x),Math.round(y),size,size);
}
function glow(ctx,x,y,radius,colour,alpha){
  if(alpha<=.01)return;
  const g=ctx.createRadialGradient(x,y,0,x,y,radius);
  g.addColorStop(0,colour);
  g.addColorStop(1,colour+'00');
  ctx.fillStyle=g;
  ctx.globalAlpha=clamp(alpha);
  ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
}
function launch(ctx,r,age){
  const [x,y]=r.from;
  const f=1+age/r.rise;
  glow(ctx,x,y,17,'#ffb942',.44*clamp(1-4*f));
  for(let i=17;i>=0;i--){
    const t=f-i*.012;
    if(t<0||t>1)continue;
    const wobble=Math.sin(i*29+r.seed);
    const px=x+(r.x-x)*t+Math.sin(Math.PI*t)*(r.seed%17-8);
    const py=y+(r.y-y)*t*(1.4-.4*t);
    if(!i)glow(ctx,px,py,7,'#ffad4d',.45);
    point(ctx,px+wobble*i*.13,py,i===0?'#ffffef':i<6?'#ffdc7c':'#ff994c',
      (1-i/18)*(.9+.15*wobble),i<2?2:1);
  }
}
function burst(ctx,r,age,wind,light){
  const ring=r.shape==='ring',willow=r.shape==='willow';
  const life=willow?3.25:2.22;
  if(age>=life)return;
  const [dark,lit,white]=palettes[r.colour];
  const count=ring?43:willow?61:77;
  const drag=t=>1-Math.exp(-2.75*t);
  const drift=t=>-wind*t*drag(t);
  const gravity=willow?6.8:5;
  const x=r.x,y=r.y;
  glow(ctx,x+drift(age),y+gravity*age*age,10+drag(age)*r.radius*1.32,
    dark,(.44-.18*light)*clamp(1-age/life));
  glow(ctx,x,y,19,white,.59*clamp(1-age*3));
  // A sphere viewed in projection, or a thin circular shell. Stars lose
  // speed to drag, then fall away at independent times. Long tails sag.
  for(let i=0;i<count;i++){
    const s=Math.imul(r.seed+i*1973,0x6c8e9cf5)>>>0;
    const random=((s^(s>>>16))&1023)/1024;
    const a=i*tau/count+r.seed%17+(ring?0:random*.15);
    const z=2*((s>>>10)%991)/991-1;
    const v=r.radius*(ring?1:Math.sqrt(1-z*z)*(.89+.23*random));
    const vx=v*Math.cos(a),vy=v*Math.sin(a)*(ring?.87:1);
    const lifespan=life*(.56+.44*random);
    const fade=clamp((lifespan-age)*1.65);
    if(fade<=0)continue;
    const tail=willow?14:ring?3:6;
    const glitter=age<.65?1:.77+.23*Math.sin(19*age+s);
    for(let j=tail;j>=0;j--){
      const t=age-j*(willow?.047:.032);
      if(t<0)continue;
      const distance=drag(t);
      const px=x+vx*distance+drift(t);
      const py=y+vy*distance+gravity*t*t;
      const tint=j>2?dark:j?lit:age<.36||i%3===0?white:lit;
      point(ctx,px,py,tint,fade*glitter*(j?.85*(1-j/(tail+1)):1.35),!j&&i%3===0&&age<1.55?2:1);
    }
    if(!ring&&i%3===0&&age<1.45){
      const inner=drag(age)*.41;
      point(ctx,x+vx*inner,y+vy*inner+gravity*age*age*.7,white,(1.45-age)*glitter,i%6===0?1:2);
    }
  }
  // Little broken lines of reflected colour on the South Forty Foot Drain.
  // Skip the bridge, the towpath and the railway embankment.
  if(y<680||light>.9)return;
  for(let i=0;i<24;i++){
    const px=x+Math.sin(i*31+r.seed+age*2)*(8+i*.68);
    const bank=87+i*1.55;
    const u=px-1024-bank;
    if(u> -183&&u< -78)continue;
    const py=672+bank-(px-1024)*.5;
    ctx.globalAlpha=(.3+.15*Math.cos(i*4-age*7))*(1-age/life)*(1-light);
    ctx.fillStyle=i%3?lit:white;
    ctx.fillRect(Math.round(px),Math.round(py),2+i%7,1);
  }
}

export function drawFireworks(ctx,village,light,weather,reduced=false){
  const {shows,offset}=celebrations(village.iso);
  const now=village.minute-offset;
  for(const show of shows){
    if(now<show.start||now>=show.end)continue;
    // With reduced motion, hold a single arrangement. No glitter, flashing
    // or moving launch trails, including across the year boundary.
    if(reduced&&now<show.at)continue;
    const t=reduced?show.at+1.15:now;
    const wind=reduced?0:Math.min(6,(weather.wind||0)*.17);
    ctx.save();
    ctx.globalCompositeOperation='screen';
    for(const r of show.rockets){
      const age=t-r.burst;
      if(age< -r.rise||age>3.3)continue;
      if(!reduced&&age<.31)launch(ctx,r,age);
      if(age>=0)burst(ctx,r,age,wind,light);
    }
    ctx.restore();
  }
}
