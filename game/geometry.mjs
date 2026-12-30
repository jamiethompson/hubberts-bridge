// The Poacher line runs along u towards Boston. v increases towards the drain.
// The western park extends beyond the original texture. Keep every world
// coordinate, saved view, station animation and road on its existing origin.
export const west = 1536;
export const width = 2048,
  height = 1344;
export function position(u, v, z = 0) {
  return [Math.round(u + v + width / 2), Math.round((v - u) / 2 - z + height / 2)];
}

// Leave room to follow a walker or pan without rebuilding the scenery
// on every frame. All offsets stay in whole, unscaled world pixels.
export function sceneryRegion(previous,x,y,w,h){
  const margin=96;
  const cols=Math.min(width+west,w+2*margin),rows=Math.min(height,h+2*margin);
  if(previous && previous.cols===cols && previous.rows===rows &&
     x>=previous.left && x+w<=previous.left+cols &&
     y>=previous.top && y+h<=previous.top+rows)return previous;
  const left=Math.max(-west,Math.min(width-cols,x-margin));
  const top=Math.max(0,Math.min(height-rows,y-margin));
  return {left,top,cols,rows};
}
