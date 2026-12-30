import {entrances,doorHeight} from './thresholds.mjs';
import {visible} from './door-masks.mjs';
export * from './thresholds.mjs';

const frames=new WeakMap();
const clamp=n=>Math.max(0,Math.min(1,n));
export const sill=([x,y,face],depth=0)=>[x+depth*face,y+depth/2];

// Closed doors are part of the wall artwork. Reveal only the gap in
// the leaf, keeping the lintel, jambs and anything in front of it intact.
function paint(ctx,door,light,open){
  const [x,y,face]=door,mask=visible[door],h=doorHeight(door);
  const gap=Math.round(open*5),night=light<.55;
  for(let i=0;i<gap;i++){
    const a=x+(i-2)*face,b=y-Math.floor((i-2)/2);
    for(let z=1;z<=h;z++){
      if(!(mask[i] & (1<<z)))continue;
      if(z===1)ctx.fillStyle=night?'#ffdc8b':'#a08a70';
      else if(z===h)ctx.fillStyle=night?'#86452c':'#735537';
      else if(i===0)ctx.fillStyle=night?'#a35831':'#32292a';
      else ctx.fillStyle=night?'#e29a53':'#514039';
      ctx.fillRect(a,b-z,1,1);
    }
  }
}
export function beginDoorFrame(ctx){
  frames.set(ctx,new Map());
}

// A visitor steps along the path normal to the door. Draw the person and
// everything they're carrying through one mask. The door swings shut behind.
export function passDoor(ctx,door,point,light,draw){
  const [x,y,face]=door;
  const distance=face*(point[0]-x);
  if(distance>10||Math.abs(point[1]-y-distance/2)>2.5){draw();return;}
  if(distance<=-9)return;
  const amount=clamp(Math.min((10-distance)/6,(distance+9)/4));
  const frame=frames.get(ctx);
  if(amount>(frame?.get(door)||0)){
    paint(ctx,door,light,amount);
    frame?.set(door,amount);
  }
  if(distance>=5||!ctx.clip){draw();return;}
  ctx.save();
  ctx.beginPath();
  const mask=visible[door],h=doorHeight(door);
  for(let k=-2;k<=2;k++){
    const b=y-Math.floor(k/2);
    for(let z=1;z<=h;z++){
      if(mask[k+2] & (1<<z))ctx.rect(x+face*k,b-z,1,1);
    }
    if(distance>0)ctx.rect(x+face*k,b,1,18);
  }
  // A coat or a parcel on the street side is clear of the jamb.
  ctx.rect(face>0?x+3:x-22,y-23,20,46);
  ctx.clip();
  draw();
  ctx.restore();
}
export function atEntrance(ctx,point,light,draw){
  const door=entrances.find(([x,y])=>Math.abs(point[0]-x)<=10&&Math.abs(point[1]-y)<=7);
  if(door)passDoor(ctx,door,point,light,draw);
  else draw();
}
