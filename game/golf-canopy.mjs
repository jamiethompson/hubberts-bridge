import {position} from './geometry.mjs';

// Same world-pixel rectangle in the scenery generator and the renderer.
export const canopyBounds={left:-1200,top:100,width:1500,height:680};
const {left,top,width,height}=canopyBounds;

// Read just the small depth image once. The live background (with the
// current cloud and daylight tint) never needs a GPU readback.
export function readCanopy(image){
  const buffer=document.createElement('canvas');
  buffer.width=width;
  buffer.height=height;
  const ctx=buffer.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const pixels=ctx.getImageData(0,0,width,height).data;
  const depths=new Uint16Array(width*height);
  for(let i=0,j=0;i<depths.length;i++,j+=4){
    if(pixels[j+3])depths[i]=(pixels[j]<<8)|pixels[j+1];
  }
  buffer.width=buffer.height=1;
  return depths;
}

// Restore only pixels of a nearer tree. Draw actors in increasing foot Y,
// then draw airborne balls last so a following person cannot erase a shot.
export function coverTrees(ctx,depths,background,pose,z=0){
  if(!depths||z>0)return;
  const [x,y]=position(pose[0],pose[1]);
  if(y>=top+height+32||y<top-12||x<left-24||x>=left+width+24)return;
  const x0=Math.max(0,x-left-24),x1=Math.min(width,x-left+25);
  const y0=Math.max(0,y-top-32),y1=Math.min(height,y-top+13);
  let covered=false;
  for(let row=y0;row<y1;row++){
    const start=row*width;
    for(let col=x0;col<x1;){
      if(depths[start+col]<=y){col++;continue;}
      const from=col++;
      while(col<x1&&depths[start+col]>y)col++;
      if(!covered){ctx.beginPath();covered=true;}
      ctx.rect(left+from,top+row,col-from,1);
    }
  }
  if(!covered)return;
  ctx.save();
  ctx.clip();
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-over';
  const a=left+x0,b=top+y0,w=x1-x0,h=y1-y0;
  ctx.drawImage(background.canvas,a-background.left,b-background.top,w,h,a,b,w,h);
  ctx.restore();
  ctx.beginPath();
}
