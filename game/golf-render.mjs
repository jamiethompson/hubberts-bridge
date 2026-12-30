import {position} from './geometry.mjs';
import {coverTrees} from './golf-canopy.mjs';
import {drawGolfer,drawGolfKit} from './golf-art.mjs';
import {clipRange} from './golf-practice.mjs';

function ball(ctx,a,light){
  const [x,y]=position(a.pose[0],a.pose[1]);
  const z=Math.round(a.z||0);
  ctx.fillStyle='#17253788';ctx.fillRect(x-1,y,3,1);
  ctx.fillStyle='#354333ad';ctx.fillRect(x-1,y-2-z,3,3);
  ctx.fillStyle=light<.36&&!a.range?'#9caec8':'#fffdeb';
  ctx.fillRect(x-1,y-z-2,2,2);
}
export function drawGolf(ctx,club,minute,light,reduced,depths,background){
  const {e,f}=ctx.getTransform();
  const w=ctx.canvas.width,h=ctx.canvas.height;
  // Include the car park and the drive east of the playing area.
  if(e+460<0||e-1200>w||f+860<0||f+78>h)return;
  const actors=club.frame(minute).filter(a=>{
    const [x,y]=position(a.pose[0],a.pose[1],a.z??0);
    a.depth=y;
    return x+e>=-28&&x+e<=w+28&&y+f>=-20&&y+f<=h+40;
  });
  if(!actors.length)return;
  function paint(a){
    const illumination=a.range?Math.max(.71,light):light;
    if(a.kind==='ball')ball(ctx,a,light);
    else if(a.kind==='golfer')drawGolfer(ctx,a.pose,a.player,a.action,a.phase,illumination,reduced);
    else drawGolfKit(ctx,a.pose,a.kind,a.passengers,illumination,a.phase,reduced);
    if(!a.range&&background)coverTrees(ctx,depths,background,a.pose,a.z);
  }
  actors.sort((a,b)=>a.depth-b.depth);
  if(actors.some(a=>a.range)){
    ctx.save();
    clipRange(ctx);
    for(const a of actors)if(a.range&&!a.z)paint(a);
    for(const a of actors)if(a.range&&a.z)paint(a);
    ctx.restore();
  }
  for(const a of actors)if(!a.range&&!a.z)paint(a);
  for(const a of actors)if(!a.range&&a.z)paint(a);
}
