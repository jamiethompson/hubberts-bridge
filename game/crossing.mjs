import { position } from './geometry.mjs';
import { leaf } from './gate-crew.mjs';

// Include the entire sweep of both gates, their lamps and the box steps.
// Both the live map and the small Village previews use translated canvases.
const [centreX,centreY]=position(-126,0);
export function crossingVisible(ctx) {
  if(!ctx.getTransform || !ctx.canvas)return true;
  const {e,f}=ctx.getTransform();
  const x=centreX+e,y=centreY+f;
  return x>=-72 && x<=ctx.canvas.width+72 && y>=-48 && y<=ctx.canvas.height+112;
}

// These full-width gates swing between the track and the road. The two arcs
// overlap, so the north-west gate must reach its catch before the other moves.
export function drawGates(ctx, closed, light, foreground) {
  if(!crossingVisible(ctx))return;
  const {u,v,dir,point}=leaf(closed,foreground);
  const [x, y] = position(u, v);
  const [endX, endY] = position(...point(47));
  const length = Math.abs(endX - x);

  function shade(day, night) {
    const rgb = [16, 8, 0].map((shift) => {
      const a = (day >> shift) & 255,
        b = (night >> shift) & 255;
      return Math.round(b + (a - b) * light);
    });
    return 'rgb(' + rgb.join(',') + ')';
  }
  const white = shade(0xfffdf1, 0xa2b5cb);
  const grey = shade(0xdadeda, 0x798da5);
  const steel = shade(0x858c88, 0x3f536a);
  const iron = shade(0x35363b, 0x192236);

  ctx.save();
  function dot(a, b, colour, w = 1, h = 1) {
    ctx.fillStyle = colour;
    ctx.fillRect(a, b, w, h);
  }
  function post(a, b) {
    dot(a - 2, b - 10, steel, 4, 11);
    dot(a - 1, b - 10, grey, 3, 10);
    dot(a - 1, b - 11, white, 2, 1);
    dot(a, b - 8, iron, 1, 6);
    for (const z of [3, 8]) dot(a - 1, b - z, iron, 3, 1);
  }
  // The north-east catch is beyond both tracks, the south-west one in front.
  if (!foreground) post(...position(-102, -24));
  // Batch by colour. The ground shadow always clears the bottom rail.
  function strip(colour,paint) {
    ctx.fillStyle=colour;
    for(let i=1;i<=length;i++)paint(x+dir*i,y+Math.round(i*(endY-y)/length),i/length);
  }
  strip('#131a2a52',(a,b)=>ctx.fillRect(a+2,b+1,1,2));
  strip(grey,(a,b,k)=>{
    const brace = Math.round(6 * Math.abs(((k * 3) % 1) - 0.5) * 2);
    ctx.fillRect(a,b-3-brace,1,1);
    ctx.fillRect(a,b-9+brace,1,1);
    ctx.fillRect(a,b-3,1,1);
  });
  strip(steel,(a,b)=>{
    ctx.fillRect(a,b-9,1,1);
    ctx.fillRect(a,b-2,1,1);
  });
  strip(white,(a,b)=>ctx.fillRect(a,b-10,1,1));
  dot(endX, endY - 10, grey, 1, 9);
  post(x, y);
  if (foreground) post(...position(-150, 24));

  // Red target, lamp bracket and the small red light above the top rail.
  const cx = Math.round((x + endX) / 2),
    cy = Math.round((y + endY) / 2) - 6;
  dot(cx - 1, cy - 6, iron, 3, 4);
  const paint = shade(0xd62229, 0xb42d3e);
  for (let j = -3; j <= 3; j++) {
    const r = Math.abs(j) === 3 ? 1 : Math.abs(j) === 2 ? 2 : 3;
    dot(cx - r, cy + j, j === 3 ? '#81252a' : paint, r * 2 + 1);
  }
  dot(cx - 1, cy - 2, '#ff5740', 2);
  if (light < 0.8) {
    const halo = ctx.createRadialGradient(cx, cy - 7, 0, cx, cy - 7, 7);
    halo.addColorStop(0, '#ff492ca0');
    halo.addColorStop(1, '#ff492c00');
    dot(cx - 7, cy - 14, halo, 14, 14);
  }
  dot(cx - 1, cy - 8, '#ff3826', 3, 3);
  dot(cx, cy - 8, '#ffad68', 1, 2);
  ctx.restore();
}
