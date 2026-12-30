// Open-Meteo reports the bearing the wind comes FROM. World u runs
// eastwards along the railway, v southwards towards the drain.
import {position,west} from './geometry.mjs';
import {holes} from './golf-layout.mjs';

export function windLabel({wind,direction}){
  const points=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  const from=Number.isFinite(direction)&&wind>0?points[Math.round(direction/22.5)%16]+' · ':'';
  return from+wind+' mph';
}

// Gust is a peak, not a continuous extra force. Sample an occasional
// pulse with a repeatable phase, independent of the road simulation.
export function windAt({wind=0,gust,direction},seconds=0){
  const wave=.5+.32*Math.sin(seconds*1.53)+.18*Math.sin(seconds*.77+.2);
  const speed=wind+Math.max(0,(gust??wind)-wind)*wave**3;
  if(!Number.isFinite(direction))return {u:0,v:0,x:0,y:0,speed};
  const angle=direction*Math.PI/180;
  const u=-Math.sin(angle)*speed,v=Math.cos(angle)*speed;
  return {u,v,x:(u+v)*Math.SQRT1_2,y:(v-u)*Math.SQRT1_2,speed};
}

export function shotWind(weather,du,dv,phase){
  const {u,v}=windAt(weather,phase);
  const length=Math.hypot(du,dv)||1;
  return {tail:(u*du+v*dv)/length,cross:(v*du-u*dv)/length};
}

export function drawFlags(ctx,wind,seconds,light){
  const {e,f}=ctx.getTransform();
  for(const hole of holes){
    const [x,y]=position(...hole.pin,18);
    if(x+e < -13 || x+e>ctx.canvas.width+13 || y+f< -12 || y+f>ctx.canvas.height+12)continue;
    const flutter=Math.sin(seconds*5+hole.n);
    const stretch=wind.x||wind.y?Math.min(1,wind.speed/11):0;
    const length=wind.speed||1;
    for(let k=0;k<10;k++){
      const reach=k*stretch;
      const dx=Math.round(reach*wind.x/length);
      const dy=Math.round(k*.65*(1-stretch)+reach*(.45*wind.y/length+.12*flutter));
      ctx.fillStyle=light<.33?'#938058':(k===4?'#e2a411':'#ffda36');
      ctx.fillRect(x+dx,y+dy,1,6-Math.floor(k/4));
    }
  }
}

// Sample the existing tree and hedge palettes once at 1/8 resolution.
// Only the outer leaf clusters move, with no movement of the trunks or
// change to the fixed depth mask used by pedestrians.
export function foliage(ground){
  const sample=document.createElement('canvas');
  sample.width=ground.width/8;sample.height=ground.height/8;
  const ctx=sample.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(ground,0,0,sample.width,sample.height);
  const pixels=ctx.getImageData(0,0,sample.width,sample.height).data;
  const colours=new Set([0x71983a,0x5d9242,0x93ab39,0x60a057,0x4c7730,0x3b7135,0x74852c,0x407447]);
  const leaves=[];
  for(let i=0;i<pixels.length;i+=4){
    const rgb=(pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2];
    if(!colours.has(rgb))continue;
    const x=(i/4%sample.width)*8+4-west,y=Math.floor(i/4/sample.width)*8+4;
    leaves.push([x,y,Math.sin(x*7+y)*.7+(x+y)*.013]);
  }
  return (dst,wind,t,light)=>{
    if(wind.speed<3||light<.1||!t)return;
    const {e,f}=dst.getTransform();
    const scale=Math.min(.19,2.4/wind.speed);
    dst.save();
    dst.globalAlpha=.5*light;
    for(const [x,y,phase] of leaves){
      if(x+e< -4||x+e>dst.canvas.width+4||y+f< -3||y+f>dst.canvas.height+3)continue;
      const sway=(.62+.38*Math.sin(phase+t*3.3))*scale;
      const dx=Math.round(wind.x*sway),dy=Math.round(wind.y*sway*.55);
      if(!dx&&!dy)continue;
      dst.fillStyle='#31572c';dst.fillRect(x-1,y,3,1);
      dst.fillStyle='#afc755';dst.fillRect(x-1+dx,y+dy,2,1);
    }
    dst.restore();
  };
}
