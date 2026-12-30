// Regenerate the fixed pixel scenery with Node and @napi-rs/canvas 0.1.100.
// The shipped game only loads the finished layers.
import { createRequire } from 'node:module';
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
import {houseArt} from './house-art.mjs';
import {postCottages} from './game/thresholds.mjs';
import {stationBay} from './boardsides.mjs';
import { north } from './north.mjs';
import { stops } from './game/village.mjs';
import { south, roadCurve } from './south.mjs';
import { writeFileSync } from 'node:fs';
import { position, width, height, west } from './game/geometry.mjs';
import { canopyBounds } from './game/golf-canopy.mjs';

export function createLandscape() {
  let seed = 9641;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const roll = (n) => Math.floor(random() * n);
  const one = (list) => list[roll(list.length)];
  function layer(extra=0) {
    const c=createCanvas(width+extra,height).getContext('2d');
    c.translate(extra,0);
    return c;
  }
  const ground = layer(west),
    front = layer(),
    lights = layer(west),
    frontLights = layer();
  // A pane belongs to the last visible surface at its world pixel. Keep
  // foreground sprites separate since they are composited after the village.
  let hasLights=false,hasFrontLights=false;
  // Save the skyline of the foreground terrace for animated visitors in
  // the field behind it. One entry per column, on the native pixel grid.
  const skyline=new Map();
  let inFront=false;
  function cover(x,y,w,h) {
    if(inFront)for(let i=x;i<x+w;i++)skyline.set(i,Math.min(y,skyline.get(i)??height));
    if(ctx===front){
      if(hasFrontLights)frontLights.clearRect(x,y,w,h);
    }else if(hasLights&&ctx!==lights&&ctx!==frontLights)lights.clearRect(x,y,w,h);
  }
  const lamps = [];
  const bulbs = new Map();
  let ctx = ground;
  // During the northern pass, record the base Y of each visible tree
  // pixel, including the trunk but excluding shadows. Subsequent ground
  // details clear old depths wherever they paint over a tree.
  const area=canopyBounds;
  const depths=new Uint16Array(area.width*area.height);
  let recording=false,treeBase=0;
  function stamp(x,y,w,h){
    if(ctx!==ground)return;
    const from=Math.max(0,x-area.left),to=Math.min(area.width,x-area.left+w);
    if(from>=to)return;
    const end=Math.min(area.height,y-area.top+h);
    for(let row=Math.max(0,y-area.top);row<end;row++){
      const i=row*area.width;
      depths.fill(treeBase,i+from,i+to);
    }
  }
  let omitFoliage=false,collecting=null;
  function dot(x, y, colour, w = 1, h = 1) {
    if(omitFoliage)return;
    if(collecting){
      (treeBase?collecting.crown:collecting.shadow).push([x,y,colour,w,h]);
      return;
    }
    ctx.fillStyle = colour;
    x=Math.round(x);
    y=Math.round(y);
    ctx.fillRect(x, y, w, h);
    cover(x,y,w,h);
    if(recording)stamp(x,y,w,h);
  }
  function pixelLine(x, y, xx, yy, colour, size = 1) {
    const steps = Math.max(Math.abs(xx - x), Math.abs(yy - y), 1);
    for (let k = 0; k <= steps; k++)
      dot(x + ((xx - x) * k) / steps, y + ((yy - y) * k) / steps, colour, size, size);
  }
  function line(a, b, colour, size) {
    pixelLine(...position(...a), ...position(...b), colour, size);
  }
  // Scan the faces on the native pixel grid to preserve the 2:1 stair steps.
  function face(colour, ...corners) {
    const points = corners.map((p) => position(...p));
    ctx.fillStyle = colour;
    const ys = points.map((p) => p[1]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      let left = Infinity,
        right = -Infinity;
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i],
          [x2, y2] = points[(i + 1) % points.length];
        if (y < Math.min(y1, y2) || y > Math.max(y1, y2)) continue;
        const x = y1 === y2 ? x1 : x1 + ((x2 - x1) * (y - y1)) / (y2 - y1);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      if (left <= right) {
        const x=Math.round(left),w=Math.round(right)-x+1;
        ctx.fillRect(x,y,w,1);
        cover(x,y,w,1);
        if(recording)stamp(x,y,w,1);
      }
    }
  }
  function floor(u, v, w, d, colour, z = 0) {
    face(colour, [u, v, z], [u + w, v, z], [u + w, v + d, z], [u, v + d, z]);
  }
  function box(u, v, w, d, z, h, top, side, end) {
    const a = u + w,
      b = v + d,
      t = z + h;
    face(side, [u, b, z], [a, b, z], [a, b, t], [u, b, t]);
    face(end, [u, v, z], [u, b, z], [u, b, t], [u, v, t]);
    floor(u, v, w, d, top, t);
  }
  function ellipse(x, y, rx, ry, colour) {
    for (let k = -ry; k <= ry; k++) {
      const half = Math.round(rx * Math.sqrt(1 - (k * k) / (ry * ry)));
      dot(x - half, y + k, colour, half * 2 + 1);
    }
  }
  function lit(callback) {
    const before = ctx;
    if(before===front){ctx=frontLights;hasFrontLights=true;}
    else {ctx=lights;hasLights=true;}
    callback();
    ctx = before;
  }
  function glow(u, v, z, radius, colour) {
    lamps.push({ at: position(u, v, z), radius, colour });
  }
  function railFence(u, v, w, d, h, base = 0, metal = false) {
    const n = Math.ceil(Math.max(Math.abs(w), Math.abs(d)) / (metal ? 6 : 10));
    const dark = metal ? '#58616b' : '#56463b';
    const pale = metal ? '#e0dfc8' : '#cfa77a';
    for (const z of [base + h - 1, base + 2]) {
      line([u, v, z - 1], [u + w, v + d, z - 1], dark);
      line([u, v, z], [u + w, v + d, z], pale);
    }
    for (let i = 0; i <= n; i++) {
      const x = u + (w * i) / n,
        y = v + (d * i) / n;
      line([x, y, base], [x, y, base + h], dark, 2);
      line([x, y, base + 2], [x, y, base + h + 1], pale);
    }
  }

  const grass = ['#91b347', '#87ac45', '#98b950', '#799e3c', '#88ad4c'];
  const farm = [
    ['#b6b34e', '#cfca61', '#a19237'],
    ['#749642', '#90b449', '#5a823f'],
    ['#b77f46', '#d3a35d', '#935f39'],
    ['#76943c', '#8ca941', '#5d7835'],
  ];
  dot(0, 0, '#8baa44', width, height);
  for (let i = 0; i < 191000; i++) dot(roll(width), roll(height), one(grass), 1 + roll(4));
  // A planted field crossing the texture seam keeps the original crop.
  const crops=new Map();
  function field(u, v, w, d) {
    const key=u+','+v, choice=one(farm);
    const [base, highlight, shade] = crops.get(key)??choice;
    crops.set(key,[base,highlight,shade]);
    floor(u, v, w, d, base);
    for (let i = 2; i < w - 2; i += 4) {
      line([u + i, v], [u + i, v + d], shade);
      line([u + i + 1, v], [u + i + 1, v + d], highlight);
    }
    for (let n = 0; n < (w * d) / 9; n++)
      dot(...position(u + roll(w), v + roll(d)), one([base, shade, highlight]), 2);
  }
  // Keep the original seeded shapes, even when a later pass lays a road
  // through this patch. Replay shadows on the ground and then whole plants
  // in foot order, using the same depth for the golfers' occlusion mask.
  function planting(){
    const plants=[];
    return {
      add(draw,u,v,size){
        const plant={y:position(u,v)[1],shadow:[],crown:[]};
        plants.push(plant);
        collecting=plant;
        try { draw(u,v,size); } finally { collecting=null; }
      },
      paint(){
        plants.sort((a,b)=>a.y-b.y);
        for(const plant of plants)for(const pixel of plant.shadow)dot(...pixel);
        for(const plant of plants){
          treeBase=plant.y;
          for(const pixel of plant.crown)dot(...pixel);
        }
        treeBase=0;
        plants.length=0;
      }
    };
  }
  const pondVerge=planting();
  // The four map corners are farmland. Extend the planted rows off screen.
  for (let n = -6; n < 6; n++) {
    for (let i = 0; i < 7; i++) {
      field(n * 200 + 7, -1180 + i * 172, 186, 158);
      field(n * 200 + 7, 225 + i * 172, 186, 158);
    }
  }
  function clump(x, y, r, palette) {
    const [black, dark, mid, light, lime] = palette;
    const ry = Math.round(r * 0.8);
    ellipse(x, y, r, ry, black);
    for (let j = 0; j < 13; j++) {
      const a = random() * Math.PI * 2;
      const dx = Math.round(Math.sin(a) * r * 0.72);
      const dy = Math.round(Math.cos(a) * ry * 0.75);
      const s = Math.max(2, Math.round(r * (0.25 + random() * 0.28)));
      ellipse(x + dx, y + dy, s, s, dy > 0 ? black : dark);
    }
    ellipse(x - 1, y - 1, r - 1, ry, dark);
    for (let j = 0; j < r * r * 0.8; j++) {
      const dx = roll(r * 2) - r,
        dy = roll(ry * 2) - ry;
      if ((dx * dx) / (r * r) + (dy * dy) / (ry * ry) > 1) continue;
      const value = random() * 2.5 - ((dy + 0.35 * dx) / r) * 2;
      const colour = value > 3.45 ? lime : value > 2.5 ? light : value > 1.1 ? mid : dark;
      dot(x + dx, y + dy, colour, 1 + roll(3), 1 + roll(2));
    }
  }
  const trees = [
    ['#283f29', '#35592d', '#4c7730', '#71983a', '#a0b744'],
    ['#243c2d', '#2a5232', '#3b7135', '#5d9242', '#8fb34c'],
    ['#344630', '#536528', '#74852c', '#93ab39', '#b7c445'],
    ['#244134', '#2d5940', '#407447', '#60a057', '#87bb65'],
  ];
  function bush(u, v, r = 5) {
    const [x, y] = position(u, v);
    ellipse(x + 2, y, r + 2, Math.ceil(r * 0.45), '#526f32');
    treeBase=y;
    clump(x, y - r + 1, r, trees[1]);
    treeBase=0;
  }
  function hedge(u, v, w, d, start=0) {
    const count = Math.ceil(Math.max(Math.abs(w), Math.abs(d)) / 6);
    const previous=omitFoliage;
    for (let i = 0; i < count; i++) {
      omitFoliage=previous || i<start;
      bush(u + (w * i) / count, v + (d * i) / count, 4 + roll(3));
    }
    omitFoliage=previous;
  }
  function tree(u, v, size = 1) {
    const [x, y] = position(u, v);
    const palette = one(trees);
    const r = Math.round((10 + roll(6)) * size);
    const h = Math.round(r * 1.65);
    ellipse(x + 6, y + 1, r + 5, Math.floor(r * 0.49), '#547734');
    ellipse(x, y, r - 2, Math.floor(r * 0.34), '#435c32');
    treeBase=y;
    dot(x - 2, y - h, '#443d30', 5, h);
    dot(x - 1, y - h, '#926a43', 2, h);
    pixelLine(x, y - 6, x - 7, y - 16, '#4a422e', 2);
    pixelLine(x, y - 7, x + 6, y - 13, '#463932', 2);
    clump(x + 4, y - h + 2, r, palette);
    clump(x - 5, y - h - 1, r - 2, palette);
    clump(x - 2, y - h - 7, r - 3, palette);
    treeBase=0;
  }
  for (let n = -6; n < 6; n++) {
    // Two old field boundaries now meet the side road by the ponds.
    // Leave its verges clear on both sides of the old bitmap seam.
    hedge(n * 200 + 4, -1030, 0, 876,n===0||n===1?8:0);
    hedge(n * 200 + 3, 232, 0, 840);
  }
  for (let i = 0; i < 420; i++) {
    const u = roll(2200) - 1100;
    const v = one([-995, -836, -667, -500, -327, -158, 217, 390, 563, 735, 910]) + roll(10);
    const size=0.7+random()*0.65;
    if(u>=-99&&u<=279&&v>=-995&&v<=-986)pondVerge.add(tree,u,v,size);
    else tree(u,v,size);
  }

  // Finish the fields and roads on the far side of the old bitmap seam.
  // Keep subsequent random streams stable when redrawing the park.
  const savedSeed=seed;
  ctx.save();
  ctx.beginPath();ctx.rect(-west,0,west,height);ctx.clip();
  dot(-west,0,'#8baa44',west,height);
  for(let i=0;i<125000;i++)dot(-1-roll(west),roll(height),one(grass),1+roll(4));
  for(let u=-11;u<=1;u++)for(let v=-5;v<=5;v++){
    const a=u*200+7,b=-1180+172*v;
    if(a+b>0||a+b< -2960||Math.abs(b-a)>1690)continue;
    field(a,b,186,158);
  }
  ctx.restore();
  seed=savedSeed;
  // South Forty Foot Drain and its sloping, reed-lined banks.
  function strip(v, d, colour) {
    floor(-1240, v, 2480, d, colour);
  }
  strip(59, 98, '#719042');
  strip(62, 92, '#607e35');
  strip(68, 84, '#426438');
  strip(75, 75, '#6c6340');
  strip(77, 71, '#304e49');
  strip(79, 68, '#266068');
  strip(84, 57, '#2b7586');
  strip(92, 43, '#358294');
  for (let i = 0; i < 7300; i++) {
    const u = roll(2200) - 1100,
      v = 79 + roll(68);
    const shade =
      v < 85 || v > 138 ? ['#285159', '#386f62', '#486a52'] : ['#51979d', '#458992', '#397f88', '#59a6af'];
    dot(...position(u, v), one(shade), 2 + roll(6));
  }
  for (let i = 0; i < 4300; i++) {
    const u = roll(2200) - 1100,
      v = one([74, 78, 149]) + roll(4) - 2;
    const [x, y] = position(u, v);
    dot(x, y, one(['#496132', '#a4a349', '#57742f', '#918a40', '#709347']), 1, 1 + roll(3));
    if (roll(3) === 0) dot(x, y - 3, '#5b8033', 1, 4);
  }
  strip(159, 10, '#a29264');
  strip(161, 6, '#c6b57f');
  for (let i = 0; i < 245; i++) {
    const u = roll(2110) - 1055;
    if (Math.abs(u + 127) > 38) bush(u, 69 - roll(5), 3 + roll(5));
  }

  function road(u, v, w, d, across) {
    floor(u - 2, v - 2, w + 4, d + 4, '#998f70');
    floor(u, v, w, d, '#777772');
    floor(u + 2, v + 2, w - 4, d - 4, '#636769');
    for (let i = 1; i < (across ? d : w) - 1; i += 14) {
      if (across) line([u + w / 2, v + i], [u + w / 2, v + i + 7], '#ebe3c5');
      else line([u + i, v + d / 2], [u + i + 7, v + d / 2], '#ebe3c5');
    }
    for (const t of [3, (across ? w : d) - 3]) {
      if (across) line([u + t, v], [u + t, v + d], '#d5d0b6');
      else line([u, v + t], [u + w, v + t], '#d5d0b6');
    }
  }
  // Boardsides runs parallel to the line. Langrick Road crosses it at grade.
  road(-1602, -112, 2742, 36, false);
  road(-145, -1626, 38, 1796, true);
  floor(-148, -116, 44, 45, '#636769');
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      const u = -126 + 19 * x,
        v = -94 + 18 * y;
      face('#737370', [u, v], [u + 11 * x, v], [u, v + 11 * y]);
      face('#636769', [u - 3 * x, v - 3 * y], [u + 8 * x, v - 3 * y], [u - 3 * x, v + 8 * y]);
    }
    for (let i = 0; i < 7; i++) floor(-144 + i * 5.25, -94 + x * 21, 3, 1, '#e3e0c8');
    for (let i = -143; i < -109; i += 12) floor(i, -94, 5, 1, '#dcdac7');
  }
  // Rubber crossing panels. Leave the flangeways free.
  floor(-149, -23, 46, 46, '#383c3e');
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++)
      floor(-148 + i * 9, -22 + j * 9, 8, 8, one(['#555755', '#484b4e', '#505450']));
  for (const u of [-144, -109]) floor(u, -22, 1, 44, '#e9e1cd');
  for (const v of [-30, 30]) floor(-142, v, 32, 2, '#efe6cd');
  floor(-130, 33, 8, 137, '#636769');
  for (const u of [-127.5, -124.5]) line([u, 33], [u, 170], '#ede5d1');
  floor(-142, 35, 1, 135, '#707272');
  floor(-110, 35, 1, 135, '#707272');
  // The road crosses a single brick arch with a stone coping.
  function parapet(u) {
    box(u, 58, 4, 105, -2, 8, '#b9a78c', '#6a5747', '#65574b');
    for (let j = 0; j < 99; j += 3) {
      line([u, 60 + j, 2], [u, 62 + j, 2], one(['#8c7055', '#705846', '#75614b']));
      line([u, 60 + j, 4], [u, 62 + j, 4], one(['#765345', '#62493c', '#594d46']));
    }
    box(u - 1, 57, 6, 106, 6, 2, '#c6b896', '#736b5e', '#998966');
    for (let i = 59; i < 162; i += 7) line([u - 1, i, 8], [u + 5, i, 8], '#92836c');
    line([u - 1, 58, 8], [u - 1, 162, 8], '#e6d5ad');
    for (const v of [57, 158]) box(u - 1, v, 6, 5, 0, 9, '#d0bf99', '#645448', '#867051');
  }
  parapet(-108);
  function arch() {
    // The lower edge follows the reflection on the water.
    for (let v = 69; v <= 154; v++) {
      const t = (v - 112) / 36;
      const depth =
        Math.abs(t) > 1
          ? Math.max(1, Math.min(20, 2 * (v - 68), 2 * (156 - v)))
          : Math.round(20 - 16 * Math.sqrt(1 - t * t));
      const [x, y] = position(-146, v);
      if (Math.abs(t) <= 1) {
        dot(x, y + depth, '#102a30c0', 1, 21 - depth);
        dot(x, y + 22, '#193e44aa', 1, 1 + roll(4));
      }
      dot(x, y, '#604b41', 1, depth);
      for (let k = 1; k < depth; k += 2) dot(x, y + k, one(['#805544', '#8b604b', '#96644d', '#785349']));
      if (Math.abs(t) < 1.06) dot(x, y + depth - 3, v % 5 === 0 ? '#766457' : '#b29b75', 1, 3);
    }
    parapet(-147);
  }

  // Parked vehicles now use the same renderer as approaching traffic.
  // The poles are rendered with the people so the hedges cannot hide them.
  for (const {at:[u,v]} of [stops.E,stops.W]) floor(u - 15,v - 3,30,6,'#b5a995');
  function windowPane(u, v, z, w, h, along = true, warm = true) {
    const frame = (off, dz, length, height, c) => {
      const a = u + (along ? off : 0),
        b = v + (along ? 0 : off);
      face(
        c,
        [a, b, z + dz],
        [a + (along ? length : 0), b + (along ? 0 : length), z + dz],
        [a + (along ? length : 0), b + (along ? 0 : length), z + dz + height],
        [a, b, z + dz + height],
      );
    };
    frame(-1, -1, w + 2, h + 2, '#eee1bc');
    frame(0, 0, w, h, '#2a434e');
    frame(1, 1, w - 2, h - 2, one(['#648792', '#527385', '#516e77']));
    if (warm) lit(() => frame(1, 1, w - 2, h - 2, one(['#ffae50', '#ffcc67', '#ffb55b'])));
    for (let i = 0; i < 2; i++) {
      const paint = () => {
        frame(Math.round(w / 2), 0, 0, h, '#eddfba');
        frame(0, Math.round(h * 0.67), w, 0, '#f4ebcb');
      };
      if (i === 0) paint();
      else if (warm) lit(paint);
    }
  }
  const {entrance,masks}=houseArt(dot,ground);
  function cottage(u, v, variant) {
    const w = 42 + roll(12),
      d = 29,
      h = variant === 2 ? 15 : 23;
    const [wall, shade] = variant === 0 ? ['#e7c993', '#bc9968'] : ['#b95f40', '#8c4839'];
    floor(u + 2, v + 3, w + 10, d + 6, '#4a6835');
    box(u, v, w, d, 0, h, wall, wall, shade);
    for (let j = 1; j < h - 1; j += 3) {
      for (let k = 0; k < w; k += 6) {
        if (!roll(3)) line([u + k, v + d, j], [u + k + 3, v + d, j], variant === 0 ? '#d8b77d' : '#d67e4f');
      }
    }
    face(shade, [u, v, h], [u, v + d, h], [u, v + d / 2, h + 13]);
    for (let k = 5; k < w - 5; k += 16) {
      if (k === 21) {
        const [x,y]=position(u+k+4,v+d);
        const home=postCottages.findIndex(([a,b])=>Math.abs(a-x)<9&&Math.abs(b-y)<5);
        if(home>=0)entrance(postCottages[home],['blue','red','oak'][home]);
        else entrance([x,y,1],['navy','front','oak','cream','red'][Math.abs(u)%5]);
      } else windowPane(u + k, v + d, 4, 6, 6, true, !!roll(2));
      if (h > 16) windowPane(u + k, v + d, 14, 6, 6, true, !!roll(3));
    }
    windowPane(u, v + 11, 5, 6, 7, false, !!roll(2));
    const roof = variant === 0 ? '#ae5036' : '#465063';
    face(
      '#343947',
      [u - 2, v - 2, h],
      [u + w + 2, v - 2, h],
      [u + w + 2, v + 15, h + 14],
      [u - 2, v + 15, h + 14],
    );
    face(
      roof,
      [u - 2, v + 15, h + 14],
      [u + w + 2, v + 15, h + 14],
      [u + w + 2, v + d + 2, h],
      [u - 2, v + d + 2, h],
    );
    for (let j = 0; j <= 16; j += 3) {
      line(
        [u - 2, v + 31 - j, h + j * 0.875],
        [u + w + 2, v + 31 - j, h + j * 0.875],
        variant === 0 ? '#d87644' : '#5e6977',
      );
    }
    line([u - 2, v + 15, h + 15], [u + w + 2, v + 15, h + 15], variant === 0 ? '#f79555' : '#74828a', 2);
    line([u - 2, v + 31, h - 1], [u + w + 2, v + 31, h - 1], '#363942', 2);
    line([u - 2, v + 15, h + 14], [u - 2, v - 2, h], '#e1c9a3', 2);
    line([u - 2, v + 15, h + 14], [u - 2, v + 31, h], '#e1c9a3', 2);
    box(u + 6, v + 13, 5, 5, h + 9, 12, '#e7985b', '#b85434', '#87382a');
    box(u + 5, v + 12, 7, 7, h + 20, 2, '#c17750', '#763925', '#7b462b');
    for (let k = 0; k < 2; k++) box(u + 6 + k * 3, v + 14, 2, 2, h + 22, 3, '#683329', '#bd6543', '#a4482f');
  }
  // Grass verge between the A1121 and the railway.
  floor(-1120, -69, 967, 34, '#7ca046');
  floor(-98, -69, 1240, 32, '#82a546');
  for (let n = 0; n < 7300; n++) {
    const a = roll(2140) - 1070,
      b = -67 + roll(32);
    if (Math.abs(a + 126) > 30) dot(...position(a, b), one(grass), 1 + roll(3));
  }
  const tools = {
    planting,pondVerge,
    fieldFront(draw){inFront=true;draw();inFront=false;},
    isolated(draw){const saved=seed;draw();seed=saved;},
    resumePark(){seed=2645431839;},
    restartVillage(){seed=3700884339;},
    dot,
    pixelLine,
    line,
    face,
    floor,
    box,
    ellipse,
    lit,
    glow,
    railFence,
    field,
    bush,
    hedge,
    tree,
    windowPane,
    cottage,
    entrance,
    lamp,
    roll,
    one,
    random,
    position,
  };
  const edgeSeed=seed;
  for(const [u,v,w,d] of [[-1510,-69,405,34],[-1450,-35,410,71]]){
    floor(u,v,w,d,'#7ca046');
    for(let i=0;i<w*d/13;i++)dot(...position(u+roll(w),v+roll(d)),one(grass),3);
  }
  for(let a=-1420;a< -1080;a+=8)bush(a,-61,4+roll(4));
  for(let a=-1428;a< -1090;a+=26)railFence(a,-43,26,0,5);
  seed=edgeSeed;
  recording=true;
  north(tools);
  seed=1742954589; // Keep the original roadside planting south of here.
  recording=false;
  const canopy=createCanvas(area.width,area.height);
  const canopyContext=canopy.getContext('2d');
  const mask=canopyContext.createImageData(area.width,area.height);
  for(let i=0,j=0;i<depths.length;i++,j+=4){
    const depth=depths[i];
    if(!depth)continue;
    mask.data[j]=depth>>8;
    mask.data[j+1]=depth&255;
    mask.data[j+3]=255;
  }
  canopyContext.putImageData(mask,0,0);

  for (let i = -1100; i < 1100; i += 12 + roll(10)) {
    if (Math.abs(i + 126) < 39) continue;
    // Keep both the pull-in and the late shift's parking and exit clear.
    // Still consume the same planting rolls for the rest of the village.
    omitFoliage=(i>=-300 && i<=-195)||(i>=111 && i<=150);
    if (i < -167 || i > 133) {
      bush(i, -60, 3 + roll(5));
      if (!roll(3)) tree(i, -51, 0.6 + random() * 0.65);
    } else if (i > -61) bush(i, -64, 3 + roll(3));
    omitFoliage=false;
  }
  tools.isolated(()=>stationBay(tools));
  for (let i = -1090; i < 1080; i += 26) {
    if (i < -165 || i > 128) railFence(i, -43, 26, 0, 5);
  }
  // A small give-way triangle on the south approach to Boardsides.
  line([-103, -70, 0], [-103, -70, 15], '#b7bbb9', 2);
  const [sx, sy] = position(-103, -70, 17);
  for (let i = 0; i < 8; i++) {
    const half = Math.ceil((8 - i) / 2);
    dot(sx - half, sy + i, '#db4036', 2 * half + 1);
    if (half > 1 && i > 0) dot(sx - half + 2, sy + i, '#fff8da', 2 * half - 3);
  }

  // Double track to the west, merging into the Boston single line to the east.
  function track(u, lane) {
    if (lane === 1 || u < 110) return lane * 15;
    const t = Math.min(1, (u - 110) / 92);
    return -15 + 30 * (3 * t * t - 2 * t * t * t);
  }
  for (const lane of [-1, 1]) {
    const limit = lane === 1 ? 1190 : 201;
    const laneSeed=seed;
    for (let u = -1400; u <= limit; u++) {
      if(u===-1190)seed=laneSeed;
      if (u > -145 && u < -107) continue;
      const centre = track(u, lane);
      line([u, centre - 12], [u, centre + 12], '#877666', 2);
      line([u, centre - 10], [u, centre + 10], '#8c8378', 2);
      for (let i = 0; i < 10; i++) {
        dot(
          ...position(u, centre + roll(25) - 12),
          one(['#554d46', '#afa08a', '#6f675d', '#635a51', '#7d7265']),
          2,
        );
      }
    }
  }
  for (const lane of [-1, 1]) {
    const limit = lane === 1 ? 1190 : 201;
    for (let u = -1400; u < limit; u += 5) {
      if (u > -145 && u < -107) continue;
      const centre = track(u, lane);
      line([u, centre - 8], [u, centre + 8], '#382d2c', 3);
      line([u, centre - 8], [u, centre + 8], '#604b3d', 2);
    }
    for (let u = -1400; u < limit; u++) {
      for (const rail of [-4, 4]) {
        const v = track(u, lane) + rail;
        dot(...position(u, v), '#352e30', 3, 3);
        dot(...position(u, v, 1), '#76695c', 3, 2);
        dot(...position(u, v, 1), '#ddd6c3', 2);
      }
    }
  }
  for (const u of [-148, -104]) {
    railFence(u, -45, 0, 19, 6, 0, true);
    railFence(u, 26, 0, 30, 6, 0, true);
  }
  function lamp(u, v, z) {
    const [x, y] = position(u, v, z);
    dot(x, y - 22, '#41454a', 2, 23);
    dot(x, y - 22, '#eddbac', 1, 21);
    dot(x - 1, y - 3, '#434849', 4, 4);
    dot(x - 1, y - 23, '#3a464c', 8, 3);
    dot(x, y - 22, '#feebaf', 6, 2);
    lit(() => dot(x, y - 22, '#fff8cc', 6, 2));
    glow(u + 2, v + 2, z + 21, 14, '#ffba48');
    glow(u + 3, v + 4, z + 3, 29, '#ffc04e');
    for(const halo of lamps.slice(-2))bulbs.set(halo,[x,y-22]);
  }
  function platform(u, v, w, near) {
    box(u, v, w, 23, 0, 5, '#aba89a', '#796455', '#8b7960');
    floor(u, v, w, 23, '#bcb8a5', 5);
    floor(u + 2, v + 2, w - 4, 19, '#838789', 5);
    for (let j = 0; j < w * 3; j++)
      dot(...position(u + 2 + roll(w - 4), v + 2 + roll(19), 5), one(['#95988f', '#787b7c', '#818785']));
    const edge = near ? v : v + 20;
    floor(u, edge, w, 3, '#eee7cf', 5);
    floor(u, near ? v + 4 : v + 18, w, 1, '#f5cf71', 5);
    for (let i = 0; i < w; i += 7) {
      line([u + i, edge, 5], [u + i, edge + 2, 5], '#9b988c');
      if (near) line([u + i, v + 23, 0], [u + i, v + 23, 4], '#463c32');
    }
    const outside = near ? v + 22 : v + 1;
    railFence(u, outside, w, 0, 6, 5, true);
    if (near) {
      floor(u, v + 22, w, 1, '#eeecce', 5);
      line([u, v + 23, 1], [u + w, v + 23, 1], '#525756');
    }
    for (const p of [u + (near ? 11 : 38), u + w - 12]) lamp(p, outside, 5);
  }
  platform(-63, -49, 173, false);
  platform(-83, 26, 150, true);
  function steps(u, v) {
    for (let i = 0; i < 10; i++) floor(u - 22 + i * 2.2, v, 3, 12, '#a8a79a', i / 2);
    for (const j of [0, 12]) {
      line([u - 22, v + j, 6], [u, v + j, 11], '#e8ead0', 2);
      for (let i = 0; i < 21; i += 5) line([u - i, v + j, 5 - i / 4], [u - i, v + j, 11 - i / 4], '#595d5b');
    }
  }
  steps(-63, -39);
  steps(-83, 29);

  // The 1961 box, with a cantilevered white cabin and exterior green staircase.
  function signalBox() {
    const u = -89,
      v = -64,
      b = -34;
    // Dark engineering brick with a plain track-facing wall.
    floor(-102, -68, 51, 37, '#b8af9c');
    box(u, v, 32, 30, 0, 24, '#423a39', '#594840', '#413638');
    for (let z = 1; z < 24; z += 2) {
      for (let i = z % 4; i < 30; i += 5) {
        line([u + i, b, z], [u + i + 3, b, z], one(['#68534a', '#534841', '#5e4e46']));
        line([u, v + i, z], [u, v + i + 3, z], one(['#433d3a', '#514341', '#3e3839']));
      }
    }
    // Trackside cabinets and the white-trimmed ground floor doorway.
    for (const j of [0, 1, 2]) {
      box(-52 + j * 8, -49, 6, 4, 5, 12, '#efefdc', '#b7b6a8', '#86867c');
      line([-50 + j * 8, -45, 6], [-50 + j * 8, -45, 15], '#d5d4c7');
    }
    box(u - 1, v + 15, 1, 10, 0, 18, '#dfdfce', '#e0e1dc', '#d2c9ba');
    box(u - 2, v + 16, 1, 8, 0, 16, '#40444b', '#263a3d', '#1c3939');
    box(u - 3, v + 17, 1, 6, 8, 6, '#b4b6aa', '#c7cdbf', '#b8c3b5');
    line([u - 3, v + 20, 8], [u - 3, v + 20, 14], '#264541');
    box(u - 2, v + 26, 1, 4, 7, 5, '#e7e2c3', '#ceb39b', '#f3dfc9');
    line([u - 2, v + 26, 11], [u - 2, v + 30, 11], '#b62d33');
    box(u - 2, v + 4, 2, 7, 3, 9, '#9b9e94', '#706f63', '#9c9d92');
    box(u + 1, b, 7, 1, 9, 4, '#daced6', '#b33f35', '#614947');
    line([u + 2, b + 1, 10], [u + 6, b + 1, 10], '#efdabc');
    // Projecting upper storey with a continuous ribbon of windows.
    box(u - 4, v - 2, 42, 37, 23, 5, '#d4cab4', '#a88c6d', '#7d6758');
    line([u - 4, b + 5, 24], [u + 38, b + 5, 24], '#654d3e', 2);
    line([u - 4, b + 5, 28], [u + 38, b + 5, 28], '#e1ccb1');
    box(u - 2, v - 1, 39, 35, 28, 21, '#e4e4d8', '#f9f9ee', '#d4d5cd');
    for (let j = 42; j < 49; j += 2) {
      line([u - 2, b + 4, j], [u + 37, b + 4, j], '#d5d9d3');
      line([u - 2, v + 11, j], [u - 2, b + 4, j], '#a5b0ae');
    }
    box(u - 2, b + 4, 39, 0, 29, 12, '#dcdaca', '#2b494c', '#254045');
    for (let i = 0; i < 5; i++) {
      const a = u - 1 + i * 7.5;
      const panes = (colour) => {
        face(colour, [a, b + 4, 30], [a + 6, b + 4, 30], [a + 6, b + 4, 40], [a, b + 4, 40]);
        line([a, b + 4, 35], [a + 6, b + 4, 35], '#d7ddd5');
        line([a, b + 4, 30], [a, b + 4, 40], '#e6e8dc');
      };
      panes(['#718d98', '#8ba2aa', '#577886', '#adc1bb', '#829795'][i]);
      line([a + 2, b + 4, 36], [a + 4, b + 4, 39], '#eef8ee72');
      lit(() => panes(['#f5bd74', '#fcd58b', '#eda868', '#ffdb9a', '#ffb651'][i]));
    }
    for (const a of [u - 2, u + 36]) line([a, b + 4, 28], [a, b + 4, 49], '#285354', 2);
    // Door and two-line nameboard face the crossing, beside the switchback stairs.
    box(u - 3, v - 1, 1, 11, 28, 21, '#37363c', '#483e3e', '#40383b');
    box(u - 3, v + 12, 1, 10, 28, 15, '#45706e', '#c3c5b7', '#174442');
    box(u - 4, v + 13, 1, 8, 28, 14, '#b7c2b1', '#bdc9bd', '#2b3535');
    box(u - 5, v + 15, 1, 5, 32, 8, '#456a5e', '#405b60', '#577168');
    lit(() => box(u - 5, v + 15, 1, 5, 32, 8, '#c1b07c', '#7f7360', '#f5b65c'));
    windowPane(u - 2, v + 24, 30, 8, 10, false, true);
    box(u - 4, v + 11, 1, 12, 43, 6, '#25403a', '#193945', '#33464a');
    box(u - 5, v + 12, 1, 10, 44, 4, '#e4e4db', '#cccdbf', '#f0ebdc');
    for (let i = 0; i < 9; i += 2) {
      line([u - 5, v + 12 + i, 47], [u - 5, v + 13 + i, 47], '#29374a');
      if (i > 0 && i < 8) dot(...position(u - 5, v + 12 + i, 45), '#263644');
    }
    box(u - 3, v + 6, 1, 2, 39, 3, '#d0c19c', '#5c5949', '#edddac');
    box(u - 4, v - 3, 43, 39, 49, 2, '#414b4b', '#344242', '#263838');
    floor(u - 3, v - 2, 41, 37, '#697574', 51);
    floor(u - 1, v, 37, 33, '#646c6d', 51);
    for (let j = 0; j < 160; j++)
      dot(...position(u + roll(36), v + roll(31), 51), one(['#6a7171', '#5b6669', '#61696a']), 2);
    line([u - 4, v - 3, 51], [u + 39, v - 3, 51], '#8d9184');
    line([u - 4, v - 3, 51], [u - 4, v + 36, 51], '#7c897b');
    // Exterior stair returns to face the foot gate.
    const green = '#285453',
      highlight = '#679184';
    function flight(a, start, h, slope) {
      for (let j = 0; j < 8; j++) {
        const z = h + j * slope * 1.75;
        box(a, start + j * 2.4, 7, 2.5, z - 2, 2, '#ad906e', '#806e54', '#374e47');
      }
      for (const o of [a, a + 7]) {
        for (const level of [0, 6]) {
          line([o, start, h + level], [o, start + 19, h + 14 * slope + level], green, 2);
          line([o, start, h + level + 1], [o, start + 19, h + 14 * slope + level + 1], highlight);
        }
        for (const i of [0, 9, 19])
          line([o, start + i, h + i * 0.73 * slope], [o, start + i, h + i * 0.73 * slope + 6], green, 2);
      }
    }
    flight(-99, -61, 14, 1);
    box(-100, -43, 10, 10, 26, 2, '#8e745e', '#27504a', '#2d4d47');
    for (const z of [29, 33]) {
      line([-100, -43, z], [-100, -33, z], green, 2);
      line([-100, -33, z], [-91, -33, z], green, 2);
      line([-100, -33, z + 1], [-91, -33, z + 1], highlight);
    }
    line([-100, -33, 27], [-100, -33, 34], green, 2);
    box(-106, -65, 15, 6, 12, 2, '#7b7963', '#325652', '#2d5148');
    line([-106, -65, 20], [-91, -65, 20], highlight, 2);
    for (const a of [-106, -94]) line([a, -65, 0], [a, -65, 20], green, 2);
    flight(-106, -60, 14, -1);
    glow(u + 13, b + 4, 35, 27, '#ffbe64');
  }
  // Keep a small cutout for the traffic layer. Road vehicles pass behind the box.
  const cabin = createCanvas(100, 120).getContext('2d');
  const [left, top] = position(-120, -60, 105);
  cabin.translate(-left, -top);
  ctx = cabin;
  signalBox();
  ctx = ground;
  ground.drawImage(cabin.canvas, left, top);
  writeFileSync(new URL('./game/cabin.png', import.meta.url), cabin.canvas.toBuffer('image/png'));
  function shelter(u, v) {
    box(u, v, 22, 9, 5, 3, '#88494a', '#a84037', '#613637');
    box(u, v, 22, 1, 8, 10, '#d5d0bc', '#739498', '#737e77');
    for (const a of [u, u + 11, u + 21]) line([a, v + 9, 5], [a, v + 9, 18], '#40404a', 2);
    box(u - 1, v - 1, 24, 12, 17, 2, '#ab4843', '#662e36', '#753f40');
    for (let i = 0; i <= 18; i += 4) line([u + i, v, 19], [u + i, v + 10, 19], '#db7054');
    glow(u + 11, v + 8, 12, 13, '#eeac49');
  }
  shelter(50, -47);
  lamp(22, -47, 5);
  function stationBoard(u, v) {
    for (const x of [u, u + 16]) line([x, v, 5], [x, v, 14], '#283c49', 2);
    box(u - 2, v, 21, 1, 12, 5, '#fbf4db', '#2e4867', '#26384c');
    for (let i = 0; i < 17; i += 2) line([u + i, v + 1, 14], [u + i, v + 1, 15], '#e8ebd9');
  }
  stationBoard(-14, -48);
  function signal(u, v) {
    line([u, v, 0], [u, v, 27], '#3e4444', 3);
    line([u, v, 5], [u, v, 27], '#fcf6df', 2);
    for (let i = 1; i < 22; i += 3) line([u - 2, v, i], [u + 2, v, i], '#484a49');
  }
  signal(121, -29);
  signal(-172, -27);
  ctx = front;
  signal(-164, 29);
  signal(219, 32);
  arch();
  shelter(-38, 38);
  stationBoard(8, 48);
  lamp(-7, 48, 5);
  for (let i = -17; i <= 17; i++) {
    const u = i * 65;
    if (u < -165 || u > 130) railFence(u, 44, 65, 0, 5);
  }
  for (let n = 0; n < 205; n++) {
    const u = roll(2100) - 1050;
    if (u < -180 || u > 170) {
      if (roll(3)) bush(u, 54 + roll(9));
      else tree(u, 54 + roll(9), 0.75);
    }
  }
  ctx = ground;
  for (let n = 0; n < 1870; n++) {
    const u = roll(2080) - 1040,
      v = one([58, 154, 170, 174]) + roll(3);
    if (Math.abs(u + 126) > 24) dot(...position(u, v), one(['#fbde62', '#eee8b3', '#597e30', '#728532']), 2);
  }
  for (const [u, v] of [
    [-161, -63],
    [-149, 55],
    [-104, 162],
    [102, -71],
    [-200, -69],
  ])
    lamp(u, v, 0);
  south(tools);
  lights.globalCompositeOperation='destination-out';
  lights.drawImage(front.canvas,0,0);
  lights.globalCompositeOperation='source-over';
  lights.drawImage(frontLights.canvas,0,0);
  // The light pool and the halo both disappear with an obscured bulb.
  const visible=lamps.filter(halo=>{
    if(!bulbs.has(halo))return true;
    const [x,y]=bulbs.get(halo);
    const data=lights.getImageData(x+west,y,6,2).data;
    for(let i=0;i<data.length;i+=4)if(data[i]===255&&data[i+1]===248&&data[i+2]===204&&data[i+3])return true;
    return false;
  });
  const roof=[];
  for(const [x,y] of [...skyline].sort(([a],[b])=>a-b)){
    const prev=roof.at(-1);
    if(prev&&x===prev[0]+prev[2]&&prev[1]===y)prev[2]++;
    else roof.push([x,y,1]);
  }
  return { roof, doors:masks(), ground: ground.canvas, front: front.canvas, lamps:visible, lights: lights.canvas, 'golf-canopy':canopy };
}

const layers = createLandscape();
writeFileSync(
  new URL('./game/road.mjs', import.meta.url),
  'export const roadCurve = ' + JSON.stringify(roadCurve) + ';\n',
);
for (const name of ['ground', 'front', 'lights', 'golf-canopy']) {
  writeFileSync(new URL('./game/' + name + '.png', import.meta.url), layers[name].toBuffer('image/png'));
}
writeFileSync(
  new URL('./game/lamps.mjs', import.meta.url),
  'export const lamps = ' + JSON.stringify(layers.lamps, null, 2) + ';\n',
);

writeFileSync(
  new URL('./game/door-masks.mjs',import.meta.url),
  '// Generated by draw-scenery.mjs. One bit per visible row, bottom up.\n'+
  'export const visible = '+JSON.stringify(layers.doors)+';\n',
);

writeFileSync(
  new URL('./game/field-mask.mjs',import.meta.url),
  '// Generated by draw-scenery.mjs. Left, top and width of each run.\n'+
  'export const roof = '+JSON.stringify(layers.roof)+';\n',
);
